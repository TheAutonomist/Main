// The tools Claude reads with: every Firestore collection except ballots (values.mjs), and the
// photo library in TheAutonomist/Storage. None of them writes. The server itself has the
// signed-in Google account's full access, so read-only is this file's promise: keep new tools
// read-only, or say otherwise in README.md.
//
// Each tool is { name, title, description, inputSchema, annotations?, firestore?, run(args,
// ctx) }; firestore: false skips the Google login check. run returns plain data (sent as JSON
// text) or { content: [...] } for images. ctx: { db }.
import { AggregateField } from 'firebase-admin/firestore';
import { PHOTO_BASE_URL, SITE_URL } from '../src/config/site.ts';
import {
  OPERATORS,
  OUTPUT_BUDGET,
  WIDE_CHAR_COST,
  SECRET_COLLECTIONS,
  SECRET_NOTE,
  ToolError,
  buildFilter,
  collectionPath,
  createGrouping,
  documentPath,
  encodeValue,
  fieldPathOf,
  groupName,
  htmlToText,
  jsonSize,
  outputCost,
  valueAt,
} from './values.mjs';

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

/* ---------- shared pieces ---------- */

const clampInt = (value, fallback, min, max) => {
  const number = Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : fallback;
  return Math.min(max, Math.max(min, number));
};

const stringList = (value, name, max = 50) => {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item)) {
    throw new ToolError(`${name} 必須是字串陣列`);
  }
  if (value.length > max) throw new ToolError(`${name} 最多 ${max} 個`);
  return value;
};

const isoOf = (timestamp) => (timestamp?.toDate ? timestamp.toDate().toISOString() : null);

function documentOut(snap) {
  return {
    path: snap.ref.path,
    id: snap.id,
    data: encodeValue(snap.data()),
    update_time: isoOf(snap.updateTime),
  };
}

// As many items as fit the output budget, in order
function fitItems(items, budget = OUTPUT_BUDGET) {
  const kept = [];
  let size = 0;
  for (const item of items) {
    const itemSize = outputCost(item);
    if (kept.length && size + itemSize > budget) return { kept, cut: true };
    kept.push(item);
    size += itemSize;
  }
  return { kept, cut: false };
}

// A document too big to send whole: its fields and their sizes instead
function oversizedDocument(out) {
  const fields = Object.entries(out.data || {}).map(([name, value]) => ({
    field: name,
    chars: jsonSize(value),
  }));
  fields.sort((a, b) => b.chars - a.chars);
  return {
    path: out.path,
    exists: true,
    too_large: `這份文件有 ${jsonSize(out.data)} 字元，超過一次能回傳的量；請用 fields 指定要的欄位（巢狀欄位用點）`,
    fields,
    update_time: out.update_time,
  };
}

const COLLECTION_PROPS = {
  collection: {
    type: 'string',
    description:
      '集合路徑，例如 articles、contributions、articles/ABC123/logs、polls/ABC/nominees；' +
      'collection_group 為 true 時只填集合名稱（例如 logs）',
  },
  collection_group: {
    type: 'boolean',
    description: 'true = 查所有同名的子集合（collection group），例如所有文章的 logs',
  },
  where: {
    type: ['array', 'object'],
    description:
      '篩選條件。單一條件 {"field":"status","op":"==","value":"published"}；陣列 = 全部成立（AND）；' +
      '{"or":[...]} / {"and":[...]} 可巢狀。運算子：' +
      OPERATORS.join(' ') +
      '。時間值寫 {"$timestamp":"2026-11-05T00:00:00+08:00"}，文件參照寫 {"$ref":"articles/ABC"}，文件 ID 用欄位 __name__',
  },
};

function baseQuery(args, db) {
  const query = args.collection_group
    ? db.collectionGroup(groupName(args.collection))
    : db.collection(collectionPath(args.collection));
  const filter = args.where === undefined ? null : buildFilter(args.where, db);
  return filter ? query.where(filter) : query;
}

function withOrder(query, orderBy) {
  if (orderBy === undefined) return query;
  const list = Array.isArray(orderBy) ? orderBy : [orderBy];
  for (const item of list) {
    const { field, direction = 'asc' } = typeof item === 'string' ? { field: item } : item || {};
    if (!['asc', 'desc'].includes(direction)) throw new ToolError('direction 只能是 asc 或 desc');
    query = query.orderBy(fieldPathOf(field), direction);
  }
  return query;
}

// The top-level fields a set of dotted paths needs, for select()
const topFields = (paths) => [...new Set(paths.filter(Boolean).map((p) => p.split('.')[0]))];

const articleUrl = (id) => `${SITE_URL}articles/${encodeURIComponent(id)}`;

/* ---------- photo library ---------- */

// Claude reads these image types; base64 grows a file by a third, under the 5 MB image limit
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_IMAGE_BYTES = 3_750_000;

async function fetchManifest() {
  const res = await fetch(`${PHOTO_BASE_URL}manifest.json`, { cache: 'no-cache' });
  if (!res.ok) throw new ToolError(`讀不到圖庫的 manifest.json（HTTP ${res.status}）`);
  const json = await res.json();
  return Array.isArray(json?.items) ? json.items : [];
}

const photoUrl = (path) => PHOTO_BASE_URL + String(path).replace(/^\/+/, '');

/* ---------- polls ---------- */

const pollEnded = (poll, now = Date.now()) =>
  poll.status === 'closed' ||
  (poll.status === 'open' && !!poll.closesAt && poll.closesAt.toMillis() <= now);

// When the site shows a poll's counts to the public (firestore.rules, resultsPublic)
const pollResultsPublic = (poll) =>
  (poll.results === 'live' && ['open', 'closed'].includes(poll.status)) ||
  (poll.results === 'closed' && pollEnded(poll));

/* ---------- the tools ---------- */

export const TOOLS = [
  {
    name: 'get_article',
    title: '讀文章',
    description:
      '讀一篇文章：基本資料、網站上的網址、內文與附錄（轉成純文字，保留段落、小標、引言、清單、連結與圖片網址），' +
      '以及最近的編輯紀錄。找文章用 query（articles，依 status / category / publishedAt）或 scan（標題、內文的字）。' +
      '要原始 HTML 時設 html: true。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '文章 ID（articles/{id}）' },
        logs: { type: 'integer', description: '附上最近幾筆編輯紀錄，預設 20，0 = 不要' },
        from: { type: 'integer', description: '長文分段讀：content_text 從第幾個字開始（上一段回傳的 content_range.to）' },
        html: { type: 'boolean', description: '也回傳原始 HTML（content_html、appendix_html）' },
      },
      required: ['id'],
    },
    async run(args, { db }) {
      const ref = db.doc(documentPath(`articles/${args.id}`));
      const logCount = clampInt(args.logs, 20, 0, 200);
      const [snap, logs] = await Promise.all([
        ref.get(),
        logCount ? ref.collection('logs').orderBy('at', 'desc').limit(logCount).get() : null,
      ]);
      if (!snap.exists) return { path: ref.path, exists: false };

      const { content = '', appendix = '', ...rest } = snap.data();
      const out = {
        path: ref.path,
        id: snap.id,
        url: articleUrl(snap.id),
        editor_url: `${articleUrl(snap.id)}/editor`,
        ...encodeValue(rest),
        content_text: htmlToText(content),
        appendix_text: htmlToText(appendix),
      };
      if (args.html) {
        out.content_html = content;
        out.appendix_html = appendix;
      }
      if (logs) {
        out.logs = logs.docs.map((d) => ({ id: d.id, ...encodeValue(d.data()) }));
      }
      // Long articles come in parts: content_text from `from`, as much as fits
      const total = out.content_text.length;
      const from = clampInt(args.from, 0, 0, total);
      out.content_text = out.content_text.slice(from);
      let to = total;
      if (outputCost(out) > OUTPUT_BUDGET && 'content_html' in out) {
        delete out.content_html;
        delete out.appendix_html;
        out.html_omitted = '原始 HTML 太長，已省略；要 HTML 請用 get_document 加 fields: ["content"]';
      }
      if (outputCost(out) > OUTPUT_BUDGET) {
        const room = Math.max(1000, OUTPUT_BUDGET - outputCost({ ...out, content_text: '' }));
        to = Math.min(total, from + Math.floor(room / WIDE_CHAR_COST));
        out.content_text = out.content_text.slice(0, to - from);
      }
      if (from || to < total) {
        out.content_range = { from, to, total };
        if (to < total) out.note = `內文太長，這裡是第 ${from}–${to} 字（共 ${total} 字）；用 from: ${to} 讀下一段`;
      }
      return out;
    },
  },
  {
    name: 'poll_results',
    title: '票選結果',
    description:
      '看一場年度人物票選：設定、是否已截止、網站是否公開票數、每位候選人的票數與得票率（由高到低），' +
      '以及由它產生的年度人物。不填 id 就看最新一年的；也會列出其他票選。選票本身（誰投給誰）是秘密，讀不到。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '票選 ID（polls/{id}）' },
        year: { type: 'integer', description: '不填 id 時，看這一年的票選' },
      },
    },
    async run(args, { db }) {
      const all = (await db.collection('polls').get()).docs;
      all.sort(
        (a, b) =>
          (b.get('year') ?? 0) - (a.get('year') ?? 0) ||
          (b.get('createdAt')?.toMillis?.() ?? 0) - (a.get('createdAt')?.toMillis?.() ?? 0),
      );
      const list = all.map((d) => ({
        id: d.id,
        year: d.get('year') ?? null,
        title: d.get('title') ?? '',
        status: d.get('status') ?? null,
      }));

      let snap;
      if (args.id) {
        snap = await db.doc(documentPath(`polls/${args.id}`)).get();
      } else {
        snap = args.year ? all.find((d) => d.get('year') === Number(args.year)) : all[0];
      }
      if (!snap?.exists) return { found: false, polls: list };

      const [nominees, tallies, honorees] = await Promise.all([
        snap.ref.collection('nominees').get(),
        snap.ref.collection('tallies').get(),
        db.collection('honorees').where('pollId', '==', snap.id).get(),
      ]);
      const counts = new Map(tallies.docs.map((d) => [d.id, Number(d.get('count')) || 0]));
      const total = [...counts.values()].reduce((a, b) => a + b, 0);
      const rows = nominees.docs.map((d) => {
        const votes = counts.get(d.id) ?? 0;
        return {
          id: d.id,
          name: d.get('name') ?? '',
          title: d.get('title') ?? '',
          votes,
          share_percent: total ? Math.round((votes / total) * 1000) / 10 : 0,
          ...(counts.has(d.id) ? {} : { note: '沒有對應的 tally' }),
        };
      });
      rows.sort((a, b) => b.votes - a.votes);
      const orphans = tallies.docs.filter((d) => !nominees.docs.some((n) => n.id === d.id));

      const poll = snap.data();
      const { description = '', ...pollRest } = poll;
      return {
        poll: {
          path: snap.ref.path,
          id: snap.id,
          ...encodeValue(pollRest),
          description_text: htmlToText(description),
          ended: pollEnded(poll),
          results_public: pollResultsPublic(poll),
        },
        total_votes: total,
        nominees: rows,
        ...(orphans.length
          ? { tallies_without_nominee: orphans.map((d) => ({ id: d.id, count: d.get('count') })) }
          : {}),
        honorees: honorees.docs.map((d) => ({
          id: d.id,
          year: d.get('year') ?? null,
          name: d.get('name') ?? '',
          published: !!d.get('published'),
        })),
        other_polls: list.filter((p) => p.id !== snap.id),
      };
    },
  },
  {
    name: 'list_photos',
    title: '列出圖庫照片',
    description:
      '列出圖庫（GitHub 上的 TheAutonomist/Storage，不在 Firebase）的照片：路徑、網址、尺寸、加入時間。' +
      '文章封面與內文圖片、編輯群與年度人物的照片都從這裡選。看照片內容用 view_photo。',
    inputSchema: {
      type: 'object',
      properties: {
        folder: { type: 'string', description: '只列這個資料夾，例如 brand/' },
        text: { type: 'string', description: '路徑裡含有這段文字（不分大小寫）' },
        sort: { type: 'string', enum: ['newest', 'path'], description: '預設 newest（新加入的在前）' },
        limit: { type: 'integer', description: '最多幾張，預設 200' },
      },
    },
    annotations: { ...READ_ONLY, openWorldHint: true },
    firestore: false,
    async run(args) {
      const items = await fetchManifest();
      const folder = (args.folder || '').replace(/^\/+/, '');
      const text = (args.text || '').toLowerCase();
      const matched = items.filter(
        (it) =>
          typeof it.path === 'string' &&
          it.path.startsWith(folder) &&
          it.path.toLowerCase().includes(text),
      );
      if (args.sort === 'path') matched.sort((a, b) => a.path.localeCompare(b.path));
      else matched.sort((a, b) => String(b.addedAt ?? '').localeCompare(String(a.addedAt ?? '')));
      const limit = clampInt(args.limit, 200, 1, 5000);
      const photos = matched.slice(0, limit).map((it) => ({
        path: it.path,
        url: photoUrl(it.path),
        width: it.width ?? null,
        height: it.height ?? null,
        addedAt: it.addedAt ?? null,
      }));
      const { kept, cut } = fitItems(photos);
      return {
        total: items.length,
        matched: matched.length,
        photos: kept,
        ...(cut || matched.length > kept.length
          ? { note: `只列出 ${kept.length} 張；用 folder、text 或 limit 縮小` }
          : {}),
      };
    },
  },
  {
    name: 'view_photo',
    title: '看照片',
    description:
      '把一張照片拿來看（JPEG、PNG、GIF、WebP，3.75 MB 以內）。給圖庫路徑（list_photos 的 path），' +
      '或任何圖片網址（例如文章的 coverUrl）。',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '圖庫路徑，例如 brand/banner.png' },
        url: { type: 'string', description: '圖片網址（http/https）' },
      },
    },
    annotations: { ...READ_ONLY, openWorldHint: true },
    firestore: false,
    async run(args) {
      const url = args.path ? photoUrl(args.path) : String(args.url || '');
      if (!/^https?:\/\//i.test(url)) throw new ToolError('請給 path（圖庫路徑）或 http/https 的 url');
      const res = await fetch(url);
      if (!res.ok) throw new ToolError(`讀不到 ${url}（HTTP ${res.status}）`);
      const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!IMAGE_TYPES.includes(type)) {
        throw new ToolError(`${url} 的類型是 ${type || '未知'}，只能看 ${IMAGE_TYPES.join('、')}`);
      }
      const size = Number(res.headers.get('content-length')) || 0;
      if (size > MAX_IMAGE_BYTES) {
        throw new ToolError(`${url} 有 ${size} bytes，超過 ${MAX_IMAGE_BYTES}，太大了`);
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > MAX_IMAGE_BYTES) {
        throw new ToolError(`${url} 有 ${buffer.length} bytes，超過 ${MAX_IMAGE_BYTES}，太大了`);
      }
      return {
        content: [
          { type: 'text', text: JSON.stringify({ url, contentType: type, bytes: buffer.length }) },
          { type: 'image', data: buffer.toString('base64'), mimeType: type },
        ],
      };
    },
  },
  {
    name: 'list_collections',
    title: '列出集合',
    description: '列出最上層的集合，或某份文件底下的子集合；counts 為 true 時順便算每個集合有幾份文件。',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件路徑（例如 polls/ABC）；不填 = 最上層' },
        counts: { type: 'boolean', description: '是否計算每個集合的文件數' },
      },
    },
    async run(args, { db }) {
      const refs = args.path
        ? await db.doc(documentPath(args.path)).listCollections()
        : await db.listCollections();
      const items = refs.map((ref) =>
        SECRET_COLLECTIONS.has(ref.id)
          ? { id: ref.id, path: ref.path, secret: SECRET_NOTE }
          : { id: ref.id, path: ref.path },
      );
      if (args.counts) {
        await Promise.all(
          items
            .filter((item) => !item.secret)
            .map(async (item) => {
              item.count = (await db.collection(item.path).count().get()).data().count;
            }),
        );
      }
      return { collections: items };
    },
  },
  {
    name: 'get_document',
    title: '讀取文件',
    description:
      '讀一份文件的完整內容（任何路徑，包括子集合裡的），並列出它底下的子集合。很大的文件可用 fields 只拿部分欄位。' +
      '內嵌的照片（data: 網址）只顯示開頭與長度。',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: '文件路徑，例如 articles/ABC、site/about、users/{uid}、polls/ABC/nominees/XYZ',
        },
        fields: {
          type: 'array',
          items: { type: 'string' },
          description: '只回傳這些欄位（巢狀用點）',
        },
        subcollections: { type: 'boolean', description: '是否列出子集合，預設 true' },
      },
      required: ['path'],
    },
    async run(args, { db }) {
      const ref = db.doc(documentPath(args.path));
      const fields = stringList(args.fields, 'fields');
      const [snap, subs] = await Promise.all([
        fields.length ? db.getAll(ref, { fieldMask: fields }).then(([item]) => item) : ref.get(),
        args.subcollections === false ? null : ref.listCollections(),
      ]);
      const out = snap.exists
        ? { exists: true, ...documentOut(snap), create_time: isoOf(snap.createTime) }
        : { path: ref.path, exists: false };
      if (subs) out.subcollections = subs.map((item) => item.id);
      return outputCost(out) > OUTPUT_BUDGET
        ? { ...oversizedDocument(out), subcollections: out.subcollections }
        : out;
    },
  },
  {
    name: 'get_documents',
    title: '讀取多份文件',
    description: '一次讀很多份文件（最多 300 份，可跨不同集合），例如把投稿和由它產生的文章、或幾個帳號串在一起看。',
    inputSchema: {
      type: 'object',
      properties: {
        paths: { type: 'array', items: { type: 'string' }, description: '文件路徑陣列' },
        fields: { type: 'array', items: { type: 'string' }, description: '只回傳這些欄位' },
      },
      required: ['paths'],
    },
    async run(args, { db }) {
      const paths = stringList(args.paths, 'paths', 300);
      if (!paths.length) throw new ToolError('paths 不能是空的');
      const fields = stringList(args.fields, 'fields');
      const refs = paths.map((path) => db.doc(documentPath(path)));
      const snaps = await db.getAll(...refs, ...(fields.length ? [{ fieldMask: fields }] : []));
      const docs = snaps.map((snap) =>
        snap.exists ? documentOut(snap) : { path: snap.ref.path, exists: false },
      );
      const { kept, cut } = fitItems(docs);
      return {
        docs: kept,
        ...(cut
          ? {
              omitted_paths: docs.slice(kept.length).map((doc) => doc.path),
              note: '超過一次能回傳的量，其餘路徑請再呼叫一次，或用 fields 縮小',
            }
          : {}),
      };
    },
  },
  {
    name: 'query',
    title: '查詢',
    description:
      'Firestore 查詢：任意條件（AND/OR 巢狀）、排序、fields 只拿部分欄位、collection group、分頁。' +
      '回傳 next_cursor 時，把它放進 start_after 再呼叫一次就能拿下一頁。' +
      '需要複合索引時錯誤訊息會附上建立索引的連結；那時可以改用 scan 或 group_by（不需要索引）。' +
      '列文章時建議 fields 排除 content（例如只拿 title、status、category、publishedAt），內文用 get_article 讀。',
    inputSchema: {
      type: 'object',
      properties: {
        ...COLLECTION_PROPS,
        order_by: {
          type: ['array', 'object', 'string'],
          description: '排序：欄位名稱，或 [{"field":"publishedAt","direction":"desc"}]',
        },
        limit: { type: 'integer', description: '最多幾份，預設 50，上限 1000（回傳量太大時會提早截斷並給 next_cursor）' },
        start_after: { type: 'string', description: '上一頁的 next_cursor（一份文件的路徑）' },
        offset: { type: 'integer', description: '略過前幾份' },
        fields: { type: 'array', items: { type: 'string' }, description: '只回傳這些欄位（select）' },
      },
      required: ['collection'],
    },
    async run(args, { db }) {
      const limit = clampInt(args.limit, 50, 1, 1000);
      let query = withOrder(baseQuery(args, db), args.order_by);
      const fields = stringList(args.fields, 'fields');
      if (fields.length) query = query.select(...fields);
      if (args.start_after) {
        const cursor = await db.doc(documentPath(args.start_after)).get();
        if (!cursor.exists) throw new ToolError('start_after 指向的文件不存在');
        query = query.startAfter(cursor);
      }
      if (args.offset) query = query.offset(clampInt(args.offset, 0, 0, 100_000));
      const snap = await query.limit(limit).get();
      const docs = snap.docs.map(documentOut);
      const { kept, cut } = fitItems(docs);
      const more = cut || snap.size === limit;
      return {
        returned: kept.length,
        docs: kept,
        ...(more && kept.length ? { next_cursor: kept.at(-1).path } : {}),
        ...(cut ? { note: '回傳量太大，已在這裡截斷；用 next_cursor 繼續，或用 fields 只拿需要的欄位' } : {}),
      };
    },
  },
  {
    name: 'aggregate',
    title: '計數與加總',
    description: '在伺服器上算符合條件的文件數（count）、數字欄位的加總（sum）與平均（avg），不必讀出每份文件。最多 5 項。',
    inputSchema: {
      type: 'object',
      properties: {
        ...COLLECTION_PROPS,
        sum: { type: 'array', items: { type: 'string' }, description: '要加總的數字欄位，例如 count（tallies）' },
        avg: { type: 'array', items: { type: 'string' }, description: '要平均的數字欄位' },
      },
      required: ['collection'],
    },
    async run(args, { db }) {
      const sum = stringList(args.sum, 'sum');
      const avg = stringList(args.avg, 'avg');
      if (sum.length + avg.length > 4) throw new ToolError('sum 加 avg 最多 4 個（連同 count 共 5 項）');
      const spec = { count: AggregateField.count() };
      sum.forEach((field, i) => {
        spec[`sum${i}`] = AggregateField.sum(field);
      });
      avg.forEach((field, i) => {
        spec[`avg${i}`] = AggregateField.average(field);
      });
      const data = (await baseQuery(args, db).aggregate(spec).get()).data();
      return {
        count: data.count,
        ...(sum.length ? { sum: Object.fromEntries(sum.map((f, i) => [f, data[`sum${i}`]])) } : {}),
        ...(avg.length ? { avg: Object.fromEntries(avg.map((f, i) => [f, data[`avg${i}`]])) } : {}),
      };
    },
  },
  {
    name: 'group_by',
    title: '分組統計',
    description:
      '把符合條件的文件依欄位分組，算每組的數量、加總與最小／最大值（例如各分類各狀態的文章數、每月發布幾篇、各編輯建立幾篇）。' +
      'unwind 把陣列欄位的每個元素當成一列；time_bucket 依台灣時間的時／日／週／月／年分組。逐份讀取文件，不需要索引。',
    inputSchema: {
      type: 'object',
      properties: {
        ...COLLECTION_PROPS,
        group_by: {
          type: 'array',
          items: { type: 'string' },
          description: '分組的欄位，例如 ["category","status"]',
        },
        unwind: { type: 'string', description: '展開的陣列欄位' },
        time_bucket: {
          type: 'object',
          properties: {
            field: { type: 'string', description: '時間欄位，例如 publishedAt、createdAt' },
            unit: { type: 'string', enum: ['hour', 'day', 'week', 'month', 'year'] },
          },
          description: '依時間分組（台灣時間）',
        },
        sum: { type: 'array', items: { type: 'string' }, description: '每組要加總的數字欄位' },
        min_max: {
          type: 'array',
          items: { type: 'string' },
          description: '每組要找最小／最大值的欄位，例如 publishedAt',
        },
        sort: { type: 'string', description: 'count（預設，數量多的在前）、group（依分組值），或 sum 裡的一個欄位' },
        limit: { type: 'integer', description: '最多回傳幾組，預設 200' },
        max_docs: { type: 'integer', description: '最多讀幾份文件，預設 20000，上限 200000' },
      },
      required: ['collection'],
    },
    async run(args, { db }) {
      const groupBy = stringList(args.group_by, 'group_by');
      const sum = stringList(args.sum, 'sum');
      const minMax = stringList(args.min_max, 'min_max');
      const bucket = args.time_bucket?.field
        ? { field: args.time_bucket.field, unit: args.time_bucket.unit || 'day' }
        : null;
      const maxDocs = clampInt(args.max_docs, 20_000, 1, 200_000);
      const fields = topFields([...groupBy, ...sum, ...minMax, args.unwind, bucket?.field]);
      const grouping = createGrouping({ groupBy, sum, minMax, unwind: args.unwind || '', bucket });
      let docs = 0;
      for await (const snap of baseQuery(args, db).select(...fields).limit(maxDocs).stream()) {
        docs += 1;
        grouping.add(encodeValue(snap.data()));
      }
      const result = grouping.result(clampInt(args.limit, 200, 1, 2000), args.sort || 'count');
      const { kept, cut } = fitItems(result.groups);
      return {
        docs_read: docs,
        ...(docs === maxDocs ? { stopped_at_max_docs: true } : {}),
        rows: result.rows,
        group_count: result.groupCount,
        groups: kept,
        ...(cut || result.truncatedGroups
          ? { note: `只列出前 ${kept.length} 組；用 limit 或更多 where 條件縮小` }
          : {}),
      };
    },
  },
  {
    name: 'scan',
    title: '全文搜尋',
    description:
      '逐份讀取集合裡的文件，找出內容含有某段文字的（不分大小寫，忽略空白與連字號）。' +
      '適合 Firestore 做不到的部分比對：標題或內文裡的字、筆名、Email 的一部分。也可以只比對指定欄位。',
    inputSchema: {
      type: 'object',
      properties: {
        ...COLLECTION_PROPS,
        text: { type: 'string', description: '要找的文字' },
        in_fields: {
          type: 'array',
          items: { type: 'string' },
          description: '只在這些欄位裡找（預設整份文件），例如 ["title","content"]',
        },
        fields: {
          type: 'array',
          items: { type: 'string' },
          description: '找到的文件只回傳這些欄位（預設全部；文章建議只拿 title、status 等，內文用 get_article）',
        },
        limit: { type: 'integer', description: '最多回傳幾份，預設 50' },
        max_docs: { type: 'integer', description: '最多讀幾份文件，預設 20000，上限 200000' },
      },
      required: ['collection', 'text'],
    },
    async run(args, { db }) {
      const loose = (value) =>
        String(value)
          .normalize('NFKC')
          .toLowerCase()
          .replace(/[\s\-‐‑–—]/g, '');
      const needle = loose(args.text || '');
      if (!needle) throw new ToolError('text 不能是空的');
      const inFields = stringList(args.in_fields, 'in_fields');
      const fields = stringList(args.fields, 'fields');
      const limit = clampInt(args.limit, 50, 1, 500);
      const maxDocs = clampInt(args.max_docs, 20_000, 1, 200_000);
      const found = [];
      let docs = 0;
      for await (const snap of baseQuery(args, db).limit(maxDocs).stream()) {
        docs += 1;
        const data = encodeValue(snap.data());
        const haystack = inFields.length
          ? inFields.map((field) => JSON.stringify(valueAt(data, field) ?? '')).join(' ')
          : JSON.stringify(data);
        if (!loose(haystack).includes(needle)) continue;
        const shown = fields.length
          ? Object.fromEntries(fields.map((field) => [field, valueAt(data, field) ?? null]))
          : data;
        found.push({ path: snap.ref.path, id: snap.id, data: shown });
        if (found.length >= limit) break;
      }
      const { kept, cut } = fitItems(found);
      return {
        docs_read: docs,
        matched: kept.length,
        docs: kept,
        ...(found.length >= limit || cut
          ? { note: '可能還有更多符合的文件；加大 limit、加 where 條件，或用 fields 縮小回傳' }
          : {}),
        ...(docs === maxDocs ? { stopped_at_max_docs: true } : {}),
      };
    },
  },
];
