// Helpers for talking to the local Firebase emulators (auth :9099, firestore :8080).
// "Bearer owner" bypasses security rules, so this is only for seeding/test setup.

export const PROJECT = 'the-autonomist';
export const AUTH_URL = 'http://127.0.0.1:9099';
export const FS_URL = 'http://127.0.0.1:8080';

const DOCS = `${FS_URL}/v1/projects/${PROJECT}/databases/(default)/documents`;

function encode(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  return { mapValue: { fields: encodeFields(v) } };
}

function encodeFields(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, encode(v)]));
}

export async function adminSet(path, data) {
  const res = await fetch(`${DOCS}/${path}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!res.ok) throw new Error(`adminSet ${path}: ${res.status} ${await res.text()}`);
}

export async function createUser(email, password, displayName) {
  const res = await fetch(
    `${AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, displayName, returnSecureToken: true }),
    },
  );
  const json = await res.json();
  if (!res.ok) throw new Error(`createUser ${email}: ${JSON.stringify(json)}`);
  return json.localId;
}

export async function clearEmulators() {
  await fetch(`${FS_URL}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: 'DELETE',
  });
  await fetch(`${AUTH_URL}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
}

export async function createProfile(uid, email, displayName, role, extra = {}) {
  const now = new Date();
  await adminSet(`users/${uid}`, {
    email,
    displayName,
    photoURL: '',
    role,
    disabled: false,
    createdAt: now,
    lastLoginAt: now,
    ...extra,
  });
}

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

// Creates a google.com-provider account; it then appears in the emulator's
// "Sign in with Google" popup, matching the app's Google-only login.
export async function createGoogleUser(email, displayName) {
  const idToken = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({
    sub: `google-${email}`,
    email,
    email_verified: true,
    name: displayName,
  })}.`;
  const res = await fetch(
    `${AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=emulator`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        postBody: `id_token=${idToken}&providerId=google.com`,
        requestUri: 'http://localhost',
        returnSecureToken: true,
      }),
    },
  );
  const json = await res.json();
  if (!res.ok) throw new Error(`createGoogleUser ${email}: ${JSON.stringify(json)}`);
  return json.localId;
}
