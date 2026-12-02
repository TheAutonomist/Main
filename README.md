# 自治學人 The Autonomist

Quasar v2 (Vue 3 + TypeScript + plain CSS) on Firebase (Auth + Firestore), hosted on GitHub Pages
at <https://theautonomist.github.io/Main/>.
Photos live in a separate repo: [TheAutonomist/Storage](https://github.com/TheAutonomist/Storage), served from GitHub Pages.

## Develop

```bash
npm install
npm run dev            # against the live Firebase project
```

Local, fully offline, with demo data:

```bash
npm run emulators      # terminal 1 (needs Java)
npm run seed           # terminal 2: demo accounts, articles, contributions
npm run dev:emu        # terminal 2
```

Sign in with Google and pick an account in the emulator popup:
`dev@` (開發者), `chief@` (主編), `editor@` (編輯), `reader@` (會員), all `@autonomist.test`.

```bash
npm run typecheck
npm run test:rules     # 44 checks of firestore.rules against the role model
```

## Roles

| Role | 繁中 | Access |
| --- | --- | --- |
| `developer` | 開發者 | Everything. Can't be changed, disabled or deleted from the app. Only a developer can make another developer. |
| `chief` | 主編 | Everything, including 帳號管理. |
| `editor` | 編輯 | Everything except 帳號管理. |
| `user` | 會員 | Submit and withdraw their own contributions. |

Enforced in `firestore.rules`; the UI only mirrors it.
New sign-ins get role `user`.

**First developer:** sign in once, then in the Firebase console open
Firestore → `users/{your uid}` and set `role` to `developer`.

## Pages

| Path | Page | Who |
| --- | --- | --- |
| `/` | 首頁 (lead story + latest) | everyone |
| `/category/:key` | 分類 (`analysis`, `observation`, `commentary`, `letters`) | everyone |
| `/articles/:id` | 文章 | everyone (drafts: staff) |
| `/about` | 關於 (editable in place by staff) | everyone |
| `/contributions` | 投稿 / 我的投稿 / 審核 (`?tab=review`) | signed in (審核: staff) |
| `/editor` | 編輯台 | staff |
| `/articles/:id/editor` | 文章管理 | staff |
| `/accounts` | 帳號管理 | developer, chief |
| `/team` | 編輯群 | staff |

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/pages.yml`). Firestore rules and indexes are deployed separately:

```bash
npm run deploy:rules   # firestore.rules + firestore.indexes.json
```

One-time setup:

- GitHub → repo Settings → Pages → Source: **GitHub Actions**.
- Firebase console → Authentication → enable **Google**, and add `theautonomist.github.io`
  under Authorized domains.

The base path comes from `SITE_URL` in `src/config/site.ts`. With a custom domain, set it to
the domain's root URL and add a `public/CNAME` file.

## Notes

- Client env vars need the `QCLI_` prefix (app-vite v3). `"true"` arrives as a boolean.
- vue-tsc 3.3 mis-parses a literal `//` inside template attributes (e.g. `placeholder="https://…"`),
  which breaks type-checking for the rest of the template. Put such strings in `<script>`.
