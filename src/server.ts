import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { ApiOptions, CPFHubApiError, getQuota, lookupCpf, lookupCpfRealtime } from './api.js';

export const VERSION = '1.1.0';

/** A subset of the remote server's tools (https://api.cpfhub.io/mcp), with the same names. */
export const TOOLS = [
  {
    name: 'lookup_cpf',
    title: 'Consulta Simples de CPF',
    description:
      'Consulta Simples de um CPF brasileiro na CPFHub.io (GET /cpf/{cpf}). Retorna nome, gênero e data de nascimento. ' +
      'Custa 1 crédito por CPF encontrado; CPF não encontrado não é cobrado. Não retorna situação cadastral: para isso use lookup_cpf_realtime.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        cpf: { type: 'string', description: 'CPF a ser consultado (apenas números ou formatado, ex.: 123.456.789-09)' },
      },
      required: ['cpf'],
    },
    annotations: { title: 'Consulta Simples de CPF', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'lookup_cpf_realtime',
    title: 'Consulta em Tempo Real na Receita Federal',
    description:
      'Consulta um CPF brasileiro em tempo real na Receita Federal pela CPFHub.io (POST /cpf/realtime). ' +
      'Retorna nome, data de nascimento, situação cadastral (REGULAR, PENDENTE DE REGULARIZAÇÃO, SUSPENSA, CANCELADA, NULA, TITULAR FALECIDO), ' +
      'deathYear (number | null, sempre presente; null não prova que a pessoa está viva) e, quando disponíveis, emissionDate, emissionTime, controlCode, validationUrl e validationHtmlUrl. ' +
      'Exige CPF e data de nascimento. Custa 1,5 crédito, só quando a consulta dá certo; data de nascimento divergente, limite por minuto e falhas da Receita não são cobrados. ' +
      'Não repita a chamada depois de um timeout.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        cpf: { type: 'string', description: 'CPF a ser consultado (apenas números ou formatado)' },
        birth_date: { type: 'string', description: 'Data de nascimento do titular no formato DD/MM/AAAA ou DDMMAAAA' },
      },
      required: ['cpf', 'birth_date'],
    },
    annotations: {
      title: 'Consulta em Tempo Real na Receita Federal',
      readOnlyHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: 'get_quota_info',
    title: 'Saldo de créditos',
    description:
      'Retorna o plano e o saldo de créditos da conta CPFHub.io (GET /quota): plan, remainingCredits, usedCredits, billingStatus. Não consome crédito.',
    inputSchema: { type: 'object' as const, properties: {} },
    annotations: { title: 'Saldo de créditos', readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  },
];

const BILLING_NOTE: Record<number, string> = {
  400: 'Not billed.',
  403: 'Not billed. Out of credits on a plan without overage, or account inactive.',
  404: 'CPF not found. Not billed.',
  422: 'Not billed. On real time this usually means the birth date does not match Receita Federal records.',
  429: 'Rate limit reached. Not billed.',
  502: 'Receita Federal did not answer in time. Not billed; try again in a few seconds.',
  503: 'Temporarily unavailable. Not billed; try again in a few seconds.',
};

function errorResult(err: unknown) {
  let text: string;
  if (err instanceof CPFHubApiError) {
    const parts = [err.status ? `HTTP ${err.status}: ${err.message}` : err.message];
    if (BILLING_NOTE[err.status]) parts.push(BILLING_NOTE[err.status]);
    if (err.retryAfter !== undefined) parts.push(`Retry after ${err.retryAfter}s.`);
    text = parts.join(' ');
  } else {
    text = (err as Error)?.message ?? String(err);
  }
  return { isError: true, content: [{ type: 'text' as const, text }] };
}

export function createServer(opts: ApiOptions = {}) {
  const apiOpts: ApiOptions = { userAgent: `cpfhub-mcp/${VERSION}`, ...opts };
  const server = new Server({ name: 'cpfhub', version: VERSION }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;
    try {
      let data: unknown;
      if (name === 'lookup_cpf') data = await lookupCpf(apiOpts, args.cpf);
      else if (name === 'lookup_cpf_realtime') data = await lookupCpfRealtime(apiOpts, args.cpf, args.birth_date);
      else if (name === 'get_quota_info') data = await getQuota(apiOpts);
      else return errorResult(new Error(`Unknown tool: ${name}`));
      return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
    } catch (err) {
      return errorResult(err);
    }
  });

  return server;
}
