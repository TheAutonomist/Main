// Seeds the local emulators with demo accounts, articles, contributions and 年度人物 polls.
// Usage: npm run emulators   (terminal 1)
//        npm run seed        (terminal 2)
//        npm run dev:emu     (terminal 2)
// Demo accounts are Google accounts: pick one in the emulator's Google sign-in popup.

import { adminSet, clearEmulators, createGoogleUser, createProfile } from './emulator.mjs';

const ACCOUNTS = [
  { key: 'dev', email: 'dev@autonomist.test', name: '開發者', role: 'developer' },
  { key: 'chief', email: 'chief@autonomist.test', name: '主編', role: 'chief' },
  { key: 'editor', email: 'editor@autonomist.test', name: '編輯', role: 'editor' },
  { key: 'reader', email: 'reader@autonomist.test', name: '讀者', role: 'user' },
];

const P = (...lines) => lines.map((l) => `<p>${l}</p>`).join('');

const BODY = (topic) =>
  P(
    `（範例內容）本文為示範用文章，用以呈現「${topic}」的版面與排版效果。`,
    '段落之間保留舒適的行距，內文採用襯線字體，閱讀寬度控制在約四十個全形字，適合長文閱讀。',
  ) +
  '<h2>小標題</h2>' +
  P('編輯可以在文章管理頁使用工具列插入小標、引言、清單與圖片，圖片來源為獨立的圖庫倉庫。') +
  '<blockquote>引言段落會以品牌綠色的左側線條標示，與一般內文區隔。</blockquote>' +
  P('文章發布後即會出現在首頁與對應的分類頁，並可隨時取消發布或封存。');

const img = (seed) => `https://picsum.photos/seed/${seed}/1600/1000`;

const ARTICLES = [
  { id: 'a1', category: 'analysis', title: '學生自治的邊界：從校規修訂看參與機制', subtitle: '當規則由被規範者共同制定，程序本身就是內容', cover: img('autonomist-1') },
  { id: 'a2', category: 'observation', title: '班聯會預算審議現場紀錄', cover: img('autonomist-2') },
  { id: 'a3', category: 'commentary', title: '當公共討論只剩下按讚', cover: '' },
  { id: 'a4', category: 'letters', title: '我們需要更透明的社團評鑑', cover: img('autonomist-4') },
  { id: 'a5', category: 'analysis', title: '午休制度的十年變遷', cover: img('autonomist-5') },
  { id: 'a6', category: 'observation', title: '校務會議學生代表選舉結果出爐', cover: '' },
  { id: 'a7', category: 'commentary', title: '制服之外，我們還能討論什麼', cover: img('autonomist-7') },
  { id: 'a8', category: 'letters', title: '一位高三生對學習歷程檔案的觀察', cover: img('autonomist-8') },
];

async function main() {
  await clearEmulators();

  const uid = {};
  for (const a of ACCOUNTS) {
    uid[a.key] = await createGoogleUser(a.email, a.name);
    await createProfile(uid[a.key], a.email, a.name, a.role);
  }

  const day = 24 * 3600 * 1000;
  const now = Date.now();

  for (const [i, a] of ARTICLES.entries()) {
    const at = new Date(now - (i + 1) * day * 1.5);
    const content = BODY(a.title);
    await adminSet(`articles/${a.id}`, {
      title: a.title,
      subtitle: a.subtitle ?? '',
      category: a.category,
      content,
      excerpt: '（範例內容）本文為示範用文章，用以呈現版面與排版效果。段落之間保留舒適的行距，內文採用襯線字體。',
      coverUrl: a.cover,
      coverCaption: a.cover ? '（範例圖片）' : '',
      authorName: a.category === 'letters' ? '投稿者' : '編輯部',
      status: 'published',
      publishedAt: at,
      createdAt: at,
      updatedAt: at,
      createdBy: uid.editor,
      updatedBy: uid.editor,
      sourceContributionId: a.id === 'a8' ? 'c4' : '',
    });
    await adminSet(`articles/${a.id}/logs/l1`, {
      action: 'publish',
      byUid: uid.editor,
      byName: '編輯',
      at,
    });
  }

  const draftAt = new Date(now - 3 * 3600 * 1000);
  await adminSet('articles/d1', {
    title: '宿舍門禁調查（草稿）',
    subtitle: '',
    category: 'analysis',
    content: P('草稿內容。'),
    excerpt: '',
    coverUrl: '',
    coverCaption: '',
    authorName: '編輯部',
    status: 'draft',
    publishedAt: null,
    createdAt: draftAt,
    updatedAt: draftAt,
    createdBy: uid.editor,
    updatedBy: uid.editor,
    sourceContributionId: '',
  });
  await adminSet('articles/x1', {
    title: '封存文章範例',
    subtitle: '',
    category: 'commentary',
    content: P('封存內容。'),
    excerpt: '',
    coverUrl: '',
    coverCaption: '',
    authorName: '編輯部',
    status: 'archived',
    publishedAt: new Date(now - 60 * day),
    createdAt: new Date(now - 60 * day),
    updatedAt: new Date(now - 30 * day),
    createdBy: uid.chief,
    updatedBy: uid.chief,
    sourceContributionId: '',
  });

  const contribution = (id, title, status, extra = {}) =>
    adminSet(`contributions/${id}`, {
      title,
      category: 'letters',
      content: '（範例投稿）\n\n這是一篇示範投稿的內文。\n\n第二段內容。',
      penName: '高二讀者',
      contact: 'reader@autonomist.test',
      links: '',
      authorUid: uid.reader,
      authorEmail: 'reader@autonomist.test',
      status,
      createdAt: new Date(now - Math.random() * 5 * day),
      ...extra,
    });

  await contribution('c1', '關於圖書館開放時間的建議', 'pending');
  await contribution('c2', '畢業典禮應該由誰來規劃？', 'pending', {
    links: 'https://example.com/survey',
  });
  await contribution('c3', '對午餐外訂制度的看法', 'rejected', {
    reviewNote: '主題與近期文章重複',
    reviewedBy: '主編',
    reviewedAt: new Date(),
  });
  await contribution('c4', '一位高三生對學習歷程檔案的觀察', 'accepted', {
    articleId: 'a8',
    reviewedBy: '編輯',
    reviewedAt: new Date(),
  });

  await adminSet('site/about', {
    content: P('（範例內容）此區塊可由編輯以上的帳號直接在關於頁編輯。'),
    email: 'hello@autonomist.test',
    instagram: '',
  });

  // ── Person of the year ─────────────────────────────────
  const face = (seed) => `https://picsum.photos/seed/${seed}/600/600`;
  const crop = { photoX: 50, photoY: 50, photoZoom: 1 };
  const polls = [
    {
      id: 'p2026',
      year: 2026,
      status: 'open',
      results: 'live',
      closesAt: new Date(now + 14 * day),
      description: '（範例內容）年度人物由讀者票選，每個帳號一票。',
      nominees: [
        { id: 'n1', name: '林以安', title: '班聯會議長', votes: 42 },
        { id: 'n2', name: '陳思齊', title: '校刊社社長', votes: 35 },
        { id: 'n3', name: '張語涵', title: '學生權益小組召集人', votes: 18 },
      ],
    },
    {
      id: 'p2025',
      year: 2025,
      status: 'closed',
      results: 'closed',
      closesAt: new Date(now - 300 * day),
      description: '',
      nominees: [
        { id: 'm1', name: '王柏宇', title: '午休制度改革連署發起人', votes: 128 },
        { id: 'm2', name: '黃品妤', title: '社團聯合會會長', votes: 97 },
      ],
    },
  ];
  for (const p of polls) {
    await adminSet(`polls/${p.id}`, {
      year: p.year,
      title: `${p.year} 年度人物票選`,
      description: p.description,
      status: p.status,
      results: p.results,
      closesAt: p.closesAt,
      createdAt: new Date(now - 30 * day),
      updatedAt: new Date(now - 30 * day),
      updatedBy: uid.chief,
    });
    for (const [i, n] of p.nominees.entries()) {
      await adminSet(`polls/${p.id}/nominees/${n.id}`, {
        name: n.name,
        title: n.title,
        bio: '（範例內容）提名理由：長期投入校園公共事務，推動制度透明化。',
        photo: face(`autonomist-${n.id}`),
        ...crop,
        order: i,
      });
      await adminSet(`polls/${p.id}/tallies/${n.id}`, { count: n.votes });
    }
  }

  const honoree = (id, year, name, title, extra = {}) =>
    adminSet(`honorees/${id}`, {
      year,
      name,
      title,
      citation: P(
        `（範例內容）${name}在這一年推動了多項校園制度改革，讓學生的聲音被聽見。`,
        '從發起連署、整理意見，到與校方協商，每一步都公開透明。',
      ),
      articleId: '',
      pollId: '',
      published: true,
      photo: face(`autonomist-${id}`),
      ...crop,
      createdAt: new Date(now - 60 * day),
      updatedAt: new Date(now - 60 * day),
      updatedBy: uid.chief,
      ...extra,
    });
  await honoree('h2025', 2025, '王柏宇', '午休制度改革連署發起人', { pollId: 'p2025', articleId: 'a5' });
  await honoree('h2024', 2024, '李承恩', '第一屆學生代表');
  await honoree('h2023', 2023, '吳冠廷', '校務會議學生代表', { photo: '' });

  console.log('Seeded emulators. Google accounts (choose one in the sign-in popup):');
  for (const a of ACCOUNTS) console.log(`  ${a.role.padEnd(9)} ${a.email}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
