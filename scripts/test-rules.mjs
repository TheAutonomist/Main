// Verifies firestore.rules against the role model using the emulators.
// Usage: npm run test:rules

import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { adminSet, clearEmulators, createProfile, createUser } from './emulator.mjs';

const PASSWORD = 'password123';
const apps = [];
let n = 0;

function client() {
  const app = initializeApp({ apiKey: 'emulator', projectId: 'the-autonomist' }, `c${n++}`);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  return { app, auth, db };
}

async function as(email) {
  const c = client();
  if (email) await signInWithEmailAndPassword(c.auth, email, PASSWORD);
  return c.db;
}

const results = [];
async function expect(allowed, name, fn) {
  let ok;
  try {
    await fn();
    ok = allowed;
  } catch (e) {
    const denied = e?.code === 'permission-denied';
    if (!denied) {
      results.push({ name, pass: false, detail: `unexpected error: ${e?.code ?? e}` });
      return;
    }
    ok = !allowed;
  }
  results.push({ name, pass: ok });
}

const article = (status, extra = {}) => ({
  title: 't',
  subtitle: '',
  category: 'commentary',
  content: '<p>x</p>',
  appendix: '',
  excerpt: '',
  coverUrl: '',
  coverCaption: '',
  instagramUrl: '',
  threadsUrl: '',
  authorName: 'a',
  status,
  publishedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  createdBy: 'x',
  updatedBy: 'x',
  sourceContributionId: '',
  ...extra,
});

const contribution = (authorUid, extra = {}) => ({
  title: 'c',
  category: 'letters',
  content: 'body',
  penName: 'p',
  contact: '',
  links: '',
  authorUid,
  authorEmail: '',
  status: 'pending',
  createdAt: serverTimestamp(),
  ...extra,
});

const poll = (status, extra = {}) => ({
  year: 2026,
  title: 'p',
  description: '',
  status,
  results: 'closed',
  closesAt: null,
  ...extra,
});

const nominee = (extra = {}) => ({
  name: 'n',
  title: '',
  bio: '',
  photo: '',
  photoX: 50,
  photoY: 50,
  photoZoom: 1,
  order: 0,
  ...extra,
});

const honoree = (published, extra = {}) => ({
  year: 2025,
  name: 'h',
  title: '',
  citation: '<p>x</p>',
  articleId: '',
  pollId: '',
  published,
  photo: '',
  photoX: 50,
  photoY: 50,
  photoZoom: 1,
  ...extra,
});

/** Casts a ballot the way the app does: ballot + tally +1 in one batch */
function vote(db, pollId, uid, nomineeId, { tally = nomineeId, by = 1 } = {}) {
  const b = writeBatch(db);
  b.set(doc(db, `polls/${pollId}/votes/${uid}`), { nomineeId, at: serverTimestamp() });
  if (tally) b.update(doc(db, `polls/${pollId}/tallies/${tally}`), { count: increment(by) });
  return b.commit();
}

async function main() {
  await clearEmulators();

  // ── Fixtures (written with rules bypassed) ───────────────
  const people = {};
  const mk = async (key, role, extra) => {
    const email = `${key}@t.test`;
    people[key] = { uid: await createUser(email, PASSWORD, key), email };
    if (role) await createProfile(people[key].uid, email, key, role, extra);
  };
  await mk('dev', 'developer');
  await mk('dev2', 'developer');
  await mk('chief', 'chief');
  await mk('chief2', 'chief');
  await mk('editor', 'editor');
  await mk('disabledEditor', 'editor', { disabled: true });
  await mk('reader', 'user');
  await mk('reader2', 'user');
  await mk('target', 'user');
  await mk('promo', 'user');
  await mk('newbie', null);
  await mk('sneaky', null);

  await adminSet('articles/pub', article('published'));
  await adminSet('articles/draft', article('draft'));
  await adminSet('contributions/r1', { ...contribution(people.reader.uid), createdAt: new Date() });
  await adminSet('contributions/r1b', { ...contribution(people.reader.uid), createdAt: new Date() });
  await adminSet('contributions/r2', {
    ...contribution(people.reader.uid),
    status: 'accepted',
    createdAt: new Date(),
  });

  const hourAgo = new Date(Date.now() - 3600 * 1000);
  for (const [id, data] of [
    ['open', poll('open')],
    ['live', poll('open', { results: 'live' })],
    ['draft', poll('draft', { results: 'live' })],
    ['expired', poll('open', { closesAt: hourAgo })],
    ['closed', poll('closed')],
    ['secret', poll('closed', { results: 'hidden' })],
  ]) {
    await adminSet(`polls/${id}`, data);
    for (const n of ['a', 'b']) {
      await adminSet(`polls/${id}/nominees/${n}`, nominee());
      await adminSet(`polls/${id}/tallies/${n}`, { count: 0 });
    }
  }
  // A tally left behind without its nominee
  await adminSet('polls/open/tallies/ghost', { count: 0 });
  await adminSet('honorees/pub', honoree(true));
  await adminSet('honorees/hidden', honoree(false));

  const anon = await as(null);
  const dev = await as(people.dev.email);
  const chief = await as(people.chief.email);
  const editor = await as(people.editor.email);
  const disabled = await as(people.disabledEditor.email);
  const reader = await as(people.reader.email);
  const reader2 = await as(people.reader2.email);
  const newbie = await as(people.newbie.email);
  const sneaky = await as(people.sneaky.email);
  const U = (db, key) => doc(db, 'users', people[key].uid);

  // ── Articles ─────────────────────────────────────────────
  await expect(true, 'anon reads published article', () => getDoc(doc(anon, 'articles/pub')));
  await expect(false, 'anon reads draft', () => getDoc(doc(anon, 'articles/draft')));
  await expect(false, 'user reads draft', () => getDoc(doc(reader, 'articles/draft')));
  await expect(true, 'editor reads draft', () => getDoc(doc(editor, 'articles/draft')));
  await expect(false, 'user creates article', () =>
    addDoc(collection(reader, 'articles'), article('draft')),
  );
  await expect(true, 'editor creates article', () =>
    addDoc(collection(editor, 'articles'), article('draft')),
  );
  await expect(false, 'editor creates article with bad category', () =>
    addDoc(collection(editor, 'articles'), article('draft', { category: 'spam' })),
  );
  await expect(false, 'editor creates article with oversized appendix', () =>
    addDoc(collection(editor, 'articles'), article('draft', { appendix: 'x'.repeat(100001) })),
  );
  await expect(false, 'editor creates article with oversized Threads link', () =>
    addDoc(collection(editor, 'articles'), article('draft', { threadsUrl: 'x'.repeat(501) })),
  );
  await expect(false, 'disabled editor creates article', () =>
    addDoc(collection(disabled, 'articles'), article('draft')),
  );
  await expect(true, 'chief publishes article', () =>
    updateDoc(doc(chief, 'articles/draft'), { status: 'published' }),
  );
  await expect(false, 'editor writes log as someone else', () =>
    addDoc(collection(editor, 'articles/pub/logs'), { action: 'update', byUid: 'other' }),
  );
  await expect(true, 'editor writes own log', () =>
    addDoc(collection(editor, 'articles/pub/logs'), {
      action: 'update',
      byUid: people.editor.uid,
    }),
  );

  // ── Profiles ─────────────────────────────────────────────
  await expect(true, 'new user creates own profile as member', () =>
    setDoc(U(newbie, 'newbie'), {
      email: people.newbie.email,
      displayName: 'n',
      photoURL: '',
      role: 'user',
      disabled: false,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    }),
  );
  await expect(false, 'new user creates own profile as chief', () =>
    setDoc(U(sneaky, 'sneaky'), {
      email: people.sneaky.email,
      displayName: 's',
      photoURL: '',
      role: 'chief',
      disabled: false,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    }),
  );
  await expect(true, 'user renames self', () => updateDoc(U(reader, 'reader'), { displayName: 'R' }));
  await expect(false, 'user promotes self', () => updateDoc(U(reader, 'reader'), { role: 'chief' }));
  await expect(false, 'user reads another profile', () => getDoc(U(reader, 'reader2')));
  await expect(false, 'editor lists accounts', () => getDocs(collection(editor, 'users')));
  await expect(false, 'editor changes a role', () => updateDoc(U(editor, 'target'), { role: 'editor' }));
  await expect(true, 'chief lists accounts', () => getDocs(collection(chief, 'users')));
  await expect(true, 'chief makes user an editor', () =>
    updateDoc(U(chief, 'target'), { role: 'editor' }),
  );
  await expect(true, 'chief disables a user', () => updateDoc(U(chief, 'reader2'), { disabled: true }));
  await expect(false, 'chief promotes user to developer', () =>
    updateDoc(U(chief, 'promo'), { role: 'developer' }),
  );
  await expect(true, 'developer promotes user to developer', () =>
    updateDoc(U(dev, 'promo'), { role: 'developer' }),
  );
  await expect(false, 'chief demotes developer', () => updateDoc(U(chief, 'dev'), { role: 'user' }));
  await expect(false, 'chief disables developer', () =>
    updateDoc(U(chief, 'dev'), { disabled: true }),
  );
  await expect(false, 'chief deletes developer', () => deleteDoc(U(chief, 'dev')));
  await expect(false, 'developer deletes another developer', () => deleteDoc(U(dev, 'dev2')));
  await expect(false, 'developer demotes another developer', () =>
    updateDoc(U(dev, 'dev2'), { role: 'user' }),
  );
  await expect(false, 'chief changes own role', () => updateDoc(U(chief, 'chief'), { role: 'developer' }));
  await expect(true, 'chief deletes another chief', () => deleteDoc(U(chief, 'chief2')));

  // ── Contributions ────────────────────────────────────────
  await expect(true, 'user submits contribution', () =>
    addDoc(collection(reader, 'contributions'), contribution(people.reader.uid)),
  );
  await expect(false, 'user submits as someone else', () =>
    addDoc(collection(reader, 'contributions'), contribution(people.reader2.uid)),
  );
  await expect(false, 'user submits pre-accepted contribution', () =>
    addDoc(collection(reader, 'contributions'), contribution(people.reader.uid, { status: 'accepted' })),
  );
  await expect(false, 'disabled user submits contribution', () =>
    addDoc(collection(disabled, 'contributions'), contribution(people.disabledEditor.uid)),
  );
  await expect(false, 'anon submits contribution', () =>
    addDoc(collection(anon, 'contributions'), contribution('x')),
  );
  await expect(true, 'user reads own contribution', () => getDoc(doc(reader, 'contributions/r1')));
  await expect(false, 'user reads others’ contribution', () =>
    getDoc(doc(reader2, 'contributions/r1')),
  );
  await expect(true, 'editor reviews contribution', () =>
    updateDoc(doc(editor, 'contributions/r1'), { status: 'rejected', reviewNote: 'n' }),
  );
  await expect(false, 'user edits own contribution status', () =>
    updateDoc(doc(reader, 'contributions/r1b'), { status: 'accepted' }),
  );
  await expect(true, 'user withdraws own pending contribution', () =>
    deleteDoc(doc(reader, 'contributions/r1b')),
  );
  await expect(false, 'user deletes own accepted contribution', () =>
    deleteDoc(doc(reader, 'contributions/r2')),
  );

  // ── Person of the year ───────────────────────────────────
  await expect(true, 'anon reads published honoree', () => getDoc(doc(anon, 'honorees/pub')));
  await expect(false, 'anon reads unpublished honoree', () => getDoc(doc(anon, 'honorees/hidden')));
  await expect(true, 'anon lists published honorees', () =>
    getDocs(query(collection(anon, 'honorees'), where('published', '==', true))),
  );
  await expect(false, 'anon lists all honorees', () => getDocs(collection(anon, 'honorees')));
  await expect(true, 'editor reads unpublished honoree', () =>
    getDoc(doc(editor, 'honorees/hidden')),
  );
  await expect(true, 'editor creates honoree', () =>
    addDoc(collection(editor, 'honorees'), honoree(false)),
  );
  await expect(false, 'editor creates honoree with bad year', () =>
    addDoc(collection(editor, 'honorees'), honoree(false, { year: 1900 })),
  );
  await expect(false, 'user creates honoree', () =>
    addDoc(collection(reader, 'honorees'), honoree(true)),
  );

  // ── Polls ────────────────────────────────────────────────
  await expect(true, 'anon reads open poll', () => getDoc(doc(anon, 'polls/open')));
  await expect(false, 'anon reads draft poll', () => getDoc(doc(anon, 'polls/draft')));
  await expect(true, 'editor reads draft poll', () => getDoc(doc(editor, 'polls/draft')));
  await expect(true, 'anon lists public polls', () =>
    getDocs(query(collection(anon, 'polls'), where('status', 'in', ['open', 'closed']))),
  );
  await expect(false, 'anon lists all polls', () => getDocs(collection(anon, 'polls')));
  await expect(true, 'anon lists nominees of open poll', () =>
    getDocs(collection(anon, 'polls/open/nominees')),
  );
  await expect(false, 'anon lists nominees of draft poll', () =>
    getDocs(collection(anon, 'polls/draft/nominees')),
  );
  await expect(false, 'anon reads counts before close', () =>
    getDocs(collection(anon, 'polls/open/tallies')),
  );
  await expect(true, 'anon reads live counts', () => getDocs(collection(anon, 'polls/live/tallies')));
  await expect(false, 'anon reads live counts of draft poll', () =>
    getDocs(collection(anon, 'polls/draft/tallies')),
  );
  await expect(true, 'anon reads counts after deadline', () =>
    getDocs(collection(anon, 'polls/expired/tallies')),
  );
  await expect(true, 'anon reads counts after close', () =>
    getDocs(collection(anon, 'polls/closed/tallies')),
  );
  await expect(false, 'anon reads hidden counts', () =>
    getDocs(collection(anon, 'polls/secret/tallies')),
  );
  await expect(true, 'editor reads counts before close', () =>
    getDocs(collection(editor, 'polls/open/tallies')),
  );
  await expect(false, 'user creates poll', () => addDoc(collection(reader, 'polls'), poll('draft')));
  await expect(true, 'editor creates poll', () => addDoc(collection(editor, 'polls'), poll('draft')));
  await expect(false, 'editor creates poll with bad results setting', () =>
    addDoc(collection(editor, 'polls'), poll('draft', { results: 'sometimes' })),
  );
  await expect(true, 'editor adds nominee with zero tally', async () => {
    const b = writeBatch(editor);
    b.set(doc(editor, 'polls/open/nominees/c'), nominee({ order: 2 }));
    b.set(doc(editor, 'polls/open/tallies/c'), { count: 0 });
    await b.commit();
  });
  await expect(false, 'editor opens a tally above zero', () =>
    setDoc(doc(editor, 'polls/open/tallies/d'), { count: 5 }),
  );
  await expect(false, 'user adds nominee', () =>
    setDoc(doc(reader, 'polls/open/nominees/x'), nominee()),
  );

  // ── Voting ───────────────────────────────────────────────
  const R = people.reader.uid;
  const R2 = people.reader2.uid;
  const reader3 = await as(people.target.email);
  const R3 = people.target.uid;
  await expect(true, 'user votes', () => vote(reader, 'open', R, 'a'));
  await expect(false, 'user votes twice', () => vote(reader, 'open', R, 'b'));
  await expect(false, 'user changes ballot', () =>
    updateDoc(doc(reader, `polls/open/votes/${R}`), { nomineeId: 'b' }),
  );
  await expect(false, 'user deletes ballot', () => deleteDoc(doc(reader, `polls/open/votes/${R}`)));
  await expect(false, 'user adds to tally again', () =>
    updateDoc(doc(reader, 'polls/open/tallies/a'), { count: increment(1) }),
  );
  await expect(false, 'user votes for a, counts b', () =>
    vote(reader3, 'open', R3, 'a', { tally: 'b' }),
  );
  await expect(false, 'user counts own vote twice', () =>
    vote(reader3, 'open', R3, 'a', { by: 2 }),
  );
  await expect(false, 'user casts ballot without counting it', () =>
    vote(reader3, 'open', R3, 'a', { tally: null }),
  );
  await expect(false, 'user votes as someone else', () =>
    vote(reader3, 'open', people.promo.uid, 'a'),
  );
  await expect(false, 'user votes for removed nominee', () => vote(reader3, 'open', R3, 'ghost'));
  await expect(false, 'user votes in draft poll', () => vote(reader3, 'draft', R3, 'a'));
  await expect(false, 'user votes after deadline', () => vote(reader3, 'expired', R3, 'a'));
  await expect(false, 'user votes in closed poll', () => vote(reader3, 'closed', R3, 'a'));
  await expect(false, 'disabled user votes', () =>
    vote(disabled, 'open', people.disabledEditor.uid, 'a'),
  );
  await expect(false, 'anon votes', () => vote(anon, 'open', 'anon', 'a'));
  await expect(true, 'another user votes', () => vote(reader3, 'open', R3, 'b'));
  await expect(true, 'user reads own ballot', () => getDoc(doc(reader, `polls/open/votes/${R}`)));
  await expect(false, 'user reads another ballot', () =>
    getDoc(doc(reader2, `polls/open/votes/${R}`)),
  );
  await expect(false, 'editor reads a ballot', () => getDoc(doc(editor, `polls/open/votes/${R}`)));
  await expect(false, 'editor lists ballots', () => getDocs(collection(editor, 'polls/open/votes')));
  await expect(false, 'editor rewrites a count', () =>
    updateDoc(doc(editor, 'polls/open/tallies/a'), { count: 99 }),
  );
  await expect(true, 'counts add up', async () => {
    const snap = await getDocs(collection(editor, 'polls/open/tallies'));
    const counts = Object.fromEntries(snap.docs.map((d) => [d.id, d.data().count]));
    if (counts.a !== 1 || counts.b !== 1) throw new Error(`counts ${JSON.stringify(counts)}`);
  });
  void R2;

  // ── Site ─────────────────────────────────────────────────
  await expect(true, 'anon reads about page', () => getDoc(doc(anon, 'site/about')));
  await expect(false, 'user edits about page', () =>
    setDoc(doc(reader, 'site/about'), { content: 'x' }),
  );
  await expect(true, 'editor edits about page', () =>
    setDoc(doc(editor, 'site/about'), { content: 'x' }),
  );

  // ── Report ───────────────────────────────────────────────
  const failed = results.filter((r) => !r.pass);
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
  }
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  await Promise.all(apps.map((a) => deleteApp(a)));
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
