// Firestore values to JSON for Claude and back, paths, query filters and grouping.
// Values JSON cannot carry are tagged the same way out and in (as in the Tickets connector),
// so a value read can be put straight into a filter:
//   {"$timestamp": "2026-11-05T04:03:00.000Z"}   Timestamp (UTC)
//   {"$ref": "articles/ABC"}                      DocumentReference
//   {"$geo": {"latitude": 25, "longitude": 121}} GeoPoint
//   {"$bytes": "<base64>"}                        Bytes
import { DocumentReference, FieldPath, Filter, GeoPoint, Timestamp } from 'firebase-admin/firestore';

const MAX_BYTES_SHOWN = 4096;
// Portraits (editors, nominees, honorees) may be uploaded photos stored as data URLs
const MAX_DATA_URL_SHOWN = 512;

// A refusal Claude can act on: shown to it as the tool's error
export class ToolError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ToolError';
  }
}

export function encodeValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.length > MAX_DATA_URL_SHOWN) {
      return `${value.slice(0, value.indexOf(',') + 1)}…（內嵌檔案，共 ${value.length} 字元，已省略）`;
    }
    return value;
  }
  if (typeof value === 'boolean') return value;
  if (value instanceof Timestamp) return { $timestamp: value.toDate().toISOString() };
  if (value instanceof Date) return { $timestamp: value.toISOString() };
  if (value instanceof DocumentReference) return { $ref: value.path };
  if (value instanceof GeoPoint) {
    return { $geo: { latitude: value.latitude, longitude: value.longitude } };
  }
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    const buffer = Buffer.from(value);
    return buffer.length > MAX_BYTES_SHOWN
      ? {
          $bytes: buffer.subarray(0, MAX_BYTES_SHOWN).toString('base64'),
          truncated: true,
          size: buffer.length,
        }
      : { $bytes: buffer.toString('base64') };
  }
  if (Array.isArray(value)) return value.map(encodeValue);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encodeValue(v)]));
  }
  return String(value);
}

const onlyKey = (value, key) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).length === 1 &&
  key in value;

// JSON from Claude to a Firestore value; `db` makes $ref references
export function decodeValue(value, db) {
  if (Array.isArray(value)) return value.map((item) => decodeValue(item, db));
  if (!value || typeof value !== 'object') return value;
  if (onlyKey(value, '$timestamp')) {
    const date = new Date(value.$timestamp);
    if (Number.isNaN(date.getTime())) {
      throw new ToolError(`無法解讀的時間 ${JSON.stringify(value.$timestamp)}`);
    }
    return Timestamp.fromDate(date);
  }
  if (onlyKey(value, '$ref')) return db.doc(documentPath(value.$ref));
  if (onlyKey(value, '$geo')) {
    return new GeoPoint(Number(value.$geo.latitude), Number(value.$geo.longitude));
  }
  if (onlyKey(value, '$bytes')) return Buffer.from(String(value.$bytes), 'base64');
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decodeValue(v, db)]));
}

/* ---------- paths ---------- */

// Ballots (polls/{id}/votes) are secret in firestore.rules: staff see tallies, never who voted
// for whom. This server reads with the owner's Google account, which skips the rules, so it
// keeps that promise itself.
export const SECRET_COLLECTIONS = new Set(['votes']);
export const SECRET_NOTE =
  '選票是秘密（誰投給誰），這裡讀不到；票數請看 polls/{id}/tallies，或用 poll_results';

function assertNotSecret(segments) {
  for (let i = 0; i < segments.length; i += 2) {
    if (SECRET_COLLECTIONS.has(segments[i])) throw new ToolError(SECRET_NOTE);
  }
}

function segmentsOf(path) {
  if (typeof path !== 'string') throw new ToolError('路徑必須是字串');
  const segments = path
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .split('/');
  if (!segments[0] || segments.some((s) => !s)) {
    throw new ToolError(`無效的路徑 ${JSON.stringify(path)}`);
  }
  assertNotSecret(segments);
  return segments;
}

// "articles/ABC" (even number of segments)
export function documentPath(path) {
  const segments = segmentsOf(path);
  if (segments.length % 2) {
    throw new ToolError(
      `${path} 是集合，不是文件：文件路徑要有偶數段，例如 articles/ABC 或 polls/ABC/nominees/XYZ`,
    );
  }
  return segments.join('/');
}

// "articles" or "articles/ABC/logs" (odd number of segments)
export function collectionPath(path) {
  const segments = segmentsOf(path);
  if (!(segments.length % 2)) {
    throw new ToolError(
      `${path} 是文件，不是集合：集合路徑要有奇數段，例如 articles 或 articles/ABC/logs`,
    );
  }
  return segments.join('/');
}

// A collection group's name ("logs", "nominees")
export function groupName(name) {
  if (typeof name !== 'string' || !/^[^/]+$/.test(name.trim())) {
    throw new ToolError('collection_group 為 true 時，collection 只能是集合名稱（不含 /）');
  }
  assertNotSecret([name.trim()]);
  return name.trim();
}

/* ---------- filters ---------- */

export const OPERATORS = [
  '<',
  '<=',
  '==',
  '!=',
  '>=',
  '>',
  'array-contains',
  'in',
  'not-in',
  'array-contains-any',
];
const OPERATOR_ALIASES = { '=': '==', '<>': '!=' };

export const fieldPathOf = (field) => {
  if (typeof field !== 'string' || !field) {
    throw new ToolError('field 必須是欄位名稱，巢狀欄位用點，例如 author.name');
  }
  return field === '__name__' ? FieldPath.documentId() : field;
};

// [cond, ...] (all of them), {and: [...]}, {or: [...]} or a condition {field, op, value},
// nested as deep as Firestore allows
export function buildFilter(where, db) {
  if (Array.isArray(where)) {
    if (!where.length) return null;
    const filters = where.map((item) => buildFilter(item, db));
    return filters.length === 1 ? filters[0] : Filter.and(...filters);
  }
  if (!where || typeof where !== 'object') {
    throw new ToolError('where 必須是條件、條件陣列，或 {and: [...]} / {or: [...]}');
  }
  if (Array.isArray(where.and)) return Filter.and(...where.and.map((w) => buildFilter(w, db)));
  if (Array.isArray(where.or)) return Filter.or(...where.or.map((w) => buildFilter(w, db)));

  const op = OPERATOR_ALIASES[where.op] || where.op;
  if (!OPERATORS.includes(op)) {
    throw new ToolError(`不支援的運算子 ${JSON.stringify(where.op)}，可用：${OPERATORS.join(' ')}`);
  }
  if (!('value' in where)) throw new ToolError(`條件 ${where.field} 少了 value`);
  return Filter.where(fieldPathOf(where.field), op, decodeValue(where.value, db));
}

/* ---------- grouping ---------- */

// A dotted path's value in plain (encoded) data
export function valueAt(data, path) {
  let value = data;
  for (const part of path.split('.')) {
    if (value === null || value === undefined || typeof value !== 'object') return undefined;
    value = value[part];
  }
  return value;
}

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

// A time's bucket in Taiwan time: 2026-11-05 (day), 2026-11-05 14:00 (hour), 2026-11
// (month), 2026-W45 (ISO week)
export function timeBucket(value, unit) {
  const iso = value && typeof value === 'object' ? value.$timestamp : value;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const local = new Date(ms + TAIPEI_OFFSET_MS);
  const text = local.toISOString();
  if (unit === 'hour') return `${text.slice(0, 10)} ${text.slice(11, 13)}:00`;
  if (unit === 'month') return text.slice(0, 7);
  if (unit === 'year') return text.slice(0, 4);
  if (unit === 'week') {
    const day = new Date(
      Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()),
    );
    const weekday = day.getUTCDay() || 7;
    day.setUTCDate(day.getUTCDate() + 4 - weekday);
    const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
    const week = Math.ceil(((day - yearStart) / 86400000 + 1) / 7);
    return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
  }
  return text.slice(0, 10);
}

const groupKeyPart = (value) => {
  if (value === undefined) return null;
  if (value && typeof value === 'object') return JSON.stringify(value);
  return value;
};

// Rows of encoded documents to groups: { group, count, sum, min, max }. `unwind` turns each
// element of that array field into a row of its own.
export function createGrouping({ groupBy = [], sum = [], minMax = [], unwind = '', bucket = null }) {
  const groups = new Map();
  let rows = 0;

  function addRow(row) {
    rows += 1;
    const group = {};
    for (const field of groupBy) group[field] = groupKeyPart(valueAt(row, field));
    if (bucket) {
      group[`${bucket.field}(${bucket.unit})`] = timeBucket(valueAt(row, bucket.field), bucket.unit);
    }
    const key = JSON.stringify(group);

    let entry = groups.get(key);
    if (!entry) {
      entry = { group, count: 0, sum: Object.fromEntries(sum.map((f) => [f, 0])), min: {}, max: {} };
      groups.set(key, entry);
    }
    entry.count += 1;
    for (const field of sum) {
      const number = Number(valueAt(row, field));
      if (Number.isFinite(number)) entry.sum[field] += number;
    }
    for (const field of minMax) {
      const raw = valueAt(row, field);
      const value = raw && typeof raw === 'object' && raw.$timestamp ? raw.$timestamp : raw;
      if (value === undefined || value === null) continue;
      if (!(field in entry.min) || value < entry.min[field]) entry.min[field] = value;
      if (!(field in entry.max) || value > entry.max[field]) entry.max[field] = value;
    }
  }

  return {
    add(data) {
      if (!unwind) return addRow(data);
      const list = valueAt(data, unwind);
      if (!Array.isArray(list) || !list.length) return;
      for (const element of list) addRow({ ...data, [unwind]: element });
    },
    result(limit = 500, sortBy = 'count') {
      const list = [...groups.values()].map((entry) => {
        const out = { group: entry.group, count: entry.count };
        if (sum.length) out.sum = entry.sum;
        if (minMax.length) {
          out.min = entry.min;
          out.max = entry.max;
        }
        return out;
      });
      const keyOf = (entry) => (sortBy === 'count' ? entry.count : (entry.sum?.[sortBy] ?? 0));
      if (sortBy === 'group') {
        list.sort((a, b) => JSON.stringify(a.group).localeCompare(JSON.stringify(b.group)));
      } else {
        list.sort((a, b) => keyOf(b) - keyOf(a));
      }
      return {
        rows,
        groupCount: list.length,
        groups: list.slice(0, limit),
        truncatedGroups: list.length > limit,
      };
    },
  };
}

/* ---------- article HTML to text ---------- */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntity(match, code) {
  if (code[0] === '#') {
    const hex = code[1] === 'x' || code[1] === 'X';
    const n = parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
  }
  return ENTITIES[code.toLowerCase()] ?? match;
}

const attr = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag)?.[1] ?? '';

// The editor's rich text (paragraphs, h2/h3, blockquotes, lists, links, images) as plain text
// with Markdown-ish marks, which reads far shorter than the HTML
export function htmlToText(html) {
  if (typeof html !== 'string' || !html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const src = attr(tag, 'src');
      const alt = attr(tag, 'alt');
      return `\n[圖片${alt ? `：${alt}` : ''}] ${src.startsWith('data:') ? '（內嵌圖片）' : src}\n`;
    })
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (tag, text) => {
      const href = attr(tag, 'href');
      return href ? `${text} (${href})` : text;
    })
    .replace(/<h([1-6])\b[^>]*>/gi, (_, level) => `\n\n${'#'.repeat(Number(level))} `)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<blockquote\b[^>]*>/gi, '\n\n> ')
    .replace(/<\/(p|h[1-6]|blockquote|ul|ol|figure|figcaption|div|table|tr)>/gi, '\n\n')
    .replace(/<\/(td|th)>/gi, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, decodeEntity)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* ---------- output size ---------- */

// Claude Code refuses a tool result over 25k tokens by default (MAX_MCP_OUTPUT_TOKENS), and
// article text is mostly Chinese, which costs about a token a character where JSON's ASCII
// costs about one per 3. Budgets are in those estimated tokens, rounded up.
export const OUTPUT_BUDGET = 20_000;
export const WIDE_CHAR_COST = 1.2;

export function outputCost(value) {
  const text = JSON.stringify(value) ?? '';
  let wide = 0;
  for (let i = 0; i < text.length; i += 1) if (text.charCodeAt(i) > 0x7f) wide += 1;
  return Math.ceil((text.length - wide) / 3 + wide * WIDE_CHAR_COST);
}

export const jsonSize = (value) => JSON.stringify(value).length;
