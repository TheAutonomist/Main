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
npm run test:rules     # 96 checks of firestore.rules (roles, contributions, voting)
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
| `/person-of-the-year/:year?` | 年度人物 (latest year, or a past one) | everyone |
| `/person-of-the-year/vote` | 年度人物票選 (`?poll=<id>`; drafts preview for staff) | everyone (voting: signed in) |
| `/contributions` | 投稿 / 我的投稿 / 審核 (`?tab=review`) | signed in (審核: staff) |
| `/editor` | 編輯台 | staff |
| `/articles/:id/editor` | 文章管理 | staff |
| `/accounts` | 帳號管理 | developer, chief |
| `/team` | 編輯群 | staff |
| `/honorees` | 年度人物管理 | staff |
| `/polls` | 投票管理 | staff |

## 年度人物 voting

- `polls/{id}` is a poll: `draft` (staff only) → `open` → `closed`, with an optional deadline
  after which it counts as closed. `results` sets when counts go public: `live`, `closed`
  (after the deadline or close) or `hidden`.
- `nominees/{id}` and `tallies/{id}` (the vote count) live under the poll; staff create a
  tally at zero with each nominee.
- A vote is one batch: `votes/{uid}` (the ballot) plus `+1` on that nominee's tally. The rules
  check the two against each other (`getAfter`), so each account votes once, can't count a
  vote twice or for someone else, and no one (staff included) can edit a count.
- Ballots are readable only by the voter. Staff see totals, not who voted for whom.
- From a closed poll, 設為年度人物 turns a nominee into a draft in `honorees/{id}`,
  which 年度人物管理 publishes.
- One account per Google login is the only limit on voting; anyone can sign in.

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

## MCP (Claude Desktop and Claude Code)

`mcp/` is a read-only MCP server that lets Claude read Firestore and the photo library. It runs
on your own computer over stdio and reads with your Google login, so there is nothing to deploy
(no Cloud Functions, no Blaze plan). It doesn't appear on claude.ai web or mobile.

```bash
cd mcp && npm install
gcloud auth application-default login                       # an account that can view the-autonomist
gcloud auth application-default set-quota-project the-autonomist
```

**Claude Code** (CLI, IDE extensions, the desktop app's Code tab), in every project:

```bash
claude mcp add --scope user autonomist -- "$(which node)" "$PWD/server.mjs"   # run inside mcp/
```

**Claude Desktop** chat: Settings → Developer → Edit Config, then add to
`claude_desktop_config.json` and restart Claude Desktop:

```json
{
  "mcpServers": {
    "autonomist": {
      "command": "/usr/local/bin/node",
      "args": ["/absolute/path/to/Main/mcp/server.mjs"]
    }
  }
}
```

Use the full path to Node 22.18+ (`which node`): Claude Desktop doesn't load your shell's `PATH`.
To read the local emulator instead, set `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` (`"env"` in
the Desktop config, `-e` on `claude mcp add`).

- Tools: `get_article` (body as plain text), `poll_results`, `list_photos`, `view_photo`,
  `list_collections`, `get_document(s)`, `query`, `aggregate`, `group_by`, `scan`.
- Results stay under Claude Code's 25k-token limit for MCP output: lists end with a
  `next_cursor`, and a long article comes in parts (`get_article` with `from`).
- None of them writes, but the login behind them has full access (the Admin SDK skips
  `firestore.rules`), so keep new tools read-only.
- Ballots (`polls/*/votes`) are refused on every path, keeping the rules' promise that no one
  sees who voted for whom.
- Labels and URLs are imported straight from `src/constants.ts` and `src/config/site.ts` (Node
  strips the types). Keep those two files to erasable TypeScript: no `enum` or `namespace`.

## Notes

- Client env vars need the `QCLI_` prefix (app-vite v3). `"true"` arrives as a boolean.
- vue-tsc 3.3 mis-parses a literal `//` inside template attributes (e.g. `placeholder="https://…"`),
  which breaks type-checking for the rest of the template. Put such strings in `<script>`.


## TODO

- Domain
- mails
- privacy policies and user terms