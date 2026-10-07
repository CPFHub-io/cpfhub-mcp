#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer, VERSION } from './server.js';

const apiKey = process.env.CPFHUB_API_KEY;
if (!apiKey) {
  // Keep running so clients and directories can list the tools; each call explains how to set the key.
  console.error('Warning: CPFHUB_API_KEY is not set. Get a free key at https://app.cpfhub.io');
}

const server = createServer({ apiKey, baseUrl: process.env.CPFHUB_BASE_URL || undefined });

async function main() {
  await server.connect(new StdioServerTransport());
  console.error(`CPFHub MCP server ${VERSION} running on stdio`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
