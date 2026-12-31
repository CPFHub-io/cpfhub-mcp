import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer, VERSION } from '../dist/server.js';

/** Mock fetch: records calls and replays queued responses. No network, no credits. */
function mockFetch(...responses) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : undefined });
    const r = responses.shift();
    if (!r) throw new Error('unexpected call');
    if (r instanceof Error) throw r;
    if (r.hang) return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted'))));
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'content-type': 'application/json', ...(r.headers ?? {}) } });
  };
  fn.calls = calls;
  return fn;
}

async function connect(opts) {
  const server = createServer(opts);
  const client = new Client({ name: 'test', version: '0.0.0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

test('lists the same 3 tools as the remote server', async () => {
  const client = await connect({ apiKey: 'k', fetch: mockFetch() });
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name), ['lookup_cpf', 'lookup_cpf_realtime', 'get_quota_info']);
  const rt = tools.find((t) => t.name === 'lookup_cpf_realtime');
  assert.deepEqual(rt.inputSchema.required, ['cpf', 'birth_date']);
  assert.equal(client.getServerVersion().version, VERSION);
});

test('lookup_cpf: GET /cpf/{digits} with x-api-key', async () => {
  const f = mockFetch({ body: { success: true, data: { cpf: '12345678909', name: 'Fulano de Tal', gender: 'M', birthDate: '15/06/1990' } } });
  const client = await connect({ apiKey: 'k', fetch: f });
  const res = await client.callTool({ name: 'lookup_cpf', arguments: { cpf: '123.456.789-09' } });
  assert.equal(res.isError, undefined);
  assert.equal(JSON.parse(res.content[0].text).name, 'Fulano de Tal');
  assert.equal(f.calls[0].url, 'https://api.cpfhub.io/cpf/12345678909');
  assert.equal(f.calls[0].init.method, 'GET');
  assert.equal(f.calls[0].init.headers['x-api-key'], 'k');
});

test('redirects and network errors do not leak the key or the CPF', async () => {
  const f = mockFetch({ status: 302, body: {}, headers: { location: 'https://example.com/' } }, new Error('failed https://api.cpfhub.io/cpf/12345678909'));
  const client = await connect({ apiKey: 'k', fetch: f });
  const call = () => client.callTool({ name: 'lookup_cpf', arguments: { cpf: '12345678909' } });
  assert.equal((await call()).isError, true);
  assert.equal(f.calls[0].init.redirect, 'manual');
  const res = await call();
  assert.equal(res.isError, true);
  assert.ok(!res.content[0].text.includes('12345678909'));
});

test('lookup_cpf_realtime: POST /cpf/realtime, deathYear kept as null', async () => {
  const f = mockFetch({ body: { success: true, data: { cpf: '12345678909', name: 'FULANO', birthDate: '15/06/1990', situation: 'REGULAR' } } });
  const client = await connect({ apiKey: 'k', fetch: f });
  const res = await client.callTool({ name: 'lookup_cpf_realtime', arguments: { cpf: '12345678909', birth_date: '15061990' } });
  const data = JSON.parse(res.content[0].text);
  assert.equal(data.situation, 'REGULAR');
  assert.equal(data.deathYear, null);
  assert.equal(f.calls[0].url, 'https://api.cpfhub.io/cpf/realtime');
  assert.equal(f.calls[0].init.method, 'POST');
  assert.deepEqual(f.calls[0].body, { cpf: '12345678909', birthDate: '15/06/1990' });
});

test('lookup_cpf_realtime: 422 is reported as not billed and not retried', async () => {
  const f = mockFetch({ status: 422, body: { success: false, data: null, error: { message: 'Data de nascimento informada está divergente' } } }, { body: {} });
  const client = await connect({ apiKey: 'k', fetch: f });
  const res = await client.callTool({ name: 'lookup_cpf_realtime', arguments: { cpf: '12345678909', birth_date: '15/06/1990' } });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /HTTP 422: Data de nascimento informada está divergente/);
  assert.match(res.content[0].text, /Not billed/);
  assert.equal(f.calls.length, 1);
});

test('lookup_cpf_realtime: timeout says do not retry', async () => {
  const f = mockFetch({ hang: true });
  const client = await connect({ apiKey: 'k', fetch: f, realtimeTimeoutMs: 20 });
  const res = await client.callTool({ name: 'lookup_cpf_realtime', arguments: { cpf: '12345678909', birth_date: '15/06/1990' } });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /do not retry/);
});

test('get_quota_info: GET /quota (not /mcp)', async () => {
  const q = { plan: 'Básico', remainingCredits: 750, usedCredits: 250, billingStatus: 'active' };
  const f = mockFetch({ body: { success: true, data: q } });
  const client = await connect({ apiKey: 'k', fetch: f });
  const res = await client.callTool({ name: 'get_quota_info', arguments: {} });
  assert.deepEqual(JSON.parse(res.content[0].text), q);
  assert.equal(f.calls[0].url, 'https://api.cpfhub.io/quota');
});

test('errors: both body formats and Retry-After', async () => {
  const f = mockFetch(
    { status: 401, body: { success: false, error: 'API Key inválida' } },
    { status: 429, headers: { 'retry-after': '12' }, body: { success: false, data: null, error: { message: 'Limite de requisições por minuto excedido.' } } },
  );
  const client = await connect({ apiKey: 'k', fetch: f });
  const r1 = await client.callTool({ name: 'lookup_cpf', arguments: { cpf: '12345678909' } });
  assert.match(r1.content[0].text, /HTTP 401: API Key inválida/);
  const r2 = await client.callTool({ name: 'lookup_cpf', arguments: { cpf: '12345678909' } });
  assert.match(r2.content[0].text, /HTTP 429/);
  assert.match(r2.content[0].text, /Retry after 12s/);
});

test('invalid input and missing key fail without a request', async () => {
  const f = mockFetch();
  const c1 = await connect({ apiKey: 'k', fetch: f });
  const r1 = await c1.callTool({ name: 'lookup_cpf', arguments: { cpf: '123' } });
  assert.equal(r1.isError, true);
  const c2 = await connect({ fetch: f });
  const r2 = await c2.callTool({ name: 'get_quota_info', arguments: {} });
  assert.match(r2.content[0].text, /CPFHUB_API_KEY is not set/);
  assert.equal(f.calls.length, 0);
});

test('stdio binary starts without a key and answers tools/list', async () => {
  const child = spawn(process.execPath, ['dist/index.js'], { env: { ...process.env, CPFHUB_API_KEY: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
  const send = (msg) => child.stdin.write(JSON.stringify(msg) + '\n');
  const lines = [];
  const got = new Promise((resolve, reject) => {
    let buf = '';
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        const msg = JSON.parse(line); lines.push(msg);
        if (msg.id === 2) resolve(msg);
      }
    });
    setTimeout(() => reject(new Error('timeout')), 5000);
  });
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } } });
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const res = await got;
  child.kill();
  assert.equal(res.result.tools.length, 3);
  assert.equal(lines[0].result.serverInfo.name, 'cpfhub');
});
