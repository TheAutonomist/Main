#!/usr/bin/env node
// 自治學人 MCP server: read-only access to the site's Firestore and photo library for Claude
// Desktop, over stdio. It runs on your own computer and reads with your Google login
// (Application Default Credentials), so there are no Cloud Functions and nothing to host.
// Setup: README.md, "MCP (Claude Desktop)".
//
// FIRESTORE_EMULATOR_HOST (e.g. 127.0.0.1:8080) points it at the local emulator instead.
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { INSTRUCTIONS } from './guide.mjs';
import { TOOLS } from './tools.mjs';
import { ToolError } from './values.mjs';

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || 'the-autonomist';

const credential = applicationDefault();
initializeApp({ projectId: PROJECT_ID, credential });
const db = getFirestore();

// The Firestore client throws a missing or expired Google login where no caller can catch it,
// which ends the server. Getting a token first (cached until it expires) turns that into an
// error Claude can show.
async function checkLogin() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) await credential.getAccessToken();
}
process.on('unhandledRejection', (error) => console.error('[unhandled]', error));

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));

// Errors Claude can explain to the user, instead of a stack trace
function explain(error) {
  if (error instanceof ToolError) return error.message;
  const message = String(error?.message || error);
  if (/default credentials|invalid_grant|reauth|invalid_rapt/i.test(message)) {
    return (
      '沒有可用的 Google 登入。請在終端機執行 gcloud auth application-default login ' +
      `（用有 ${PROJECT_ID} 專案權限的帳號）後再試一次；還是不行就重新啟動 Claude Desktop。\n` +
      message
    );
  }
  if (/PERMISSION_DENIED/i.test(message)) {
    return `登入的 Google 帳號沒有讀取 ${PROJECT_ID} 的權限（需要 Firebase 專案的檢視者以上）。\n${message}`;
  }
  return message;
}

const server = new Server(
  { name: 'autonomist', title: '自治學人', version: '0.1.0' },
  { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({
    name,
    title,
    description,
    inputSchema,
    annotations: { title, ...(annotations || READ_ONLY) },
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const tool = byName.get(request.params.name);
  if (!tool) {
    return { isError: true, content: [{ type: 'text', text: `沒有 ${request.params.name} 這個工具` }] };
  }
  try {
    if (tool.firestore !== false) await checkLogin();
    const result = await tool.run(request.params.arguments || {}, { db });
    if (result && Array.isArray(result.content)) return result;
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 1) }] };
  } catch (error) {
    if (!(error instanceof ToolError)) console.error(`[${tool.name}]`, error);
    return { isError: true, content: [{ type: 'text', text: explain(error) }] };
  }
});

await server.connect(new StdioServerTransport());
console.error(`autonomist MCP ready (${process.env.FIRESTORE_EMULATOR_HOST || PROJECT_ID})`);
