# CPFHub MCP Server — Brazilian CPF lookup for AI agents

🇺🇸 English · [🇧🇷 Português](#-português)

[![npm](https://img.shields.io/npm/v/@cpfhub/mcp)](https://www.npmjs.com/package/@cpfhub/mcp)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-io.github.cpfhub%2Fcpfhub-7b61ff)](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.cpfhub/cpfhub)
[![cpfhub/cpfhub-mcp MCP server](https://glama.ai/mcp/servers/cpfhub/cpfhub-mcp/badges/score.svg)](https://glama.ai/mcp/servers/cpfhub/cpfhub-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Official [Model Context Protocol](https://modelcontextprotocol.io) server for [CPFHub.io](https://www.cpfhub.io), the Brazilian CPF lookup API. Lets Claude, Cursor, VS Code, Windsurf and any MCP client:

- look up a **CPF** (Brazilian taxpayer ID) and get **name, gender and birth date** (about 150 ms typical, not an SLA);
- check the CPF's **situação cadastral (registration status) at Receita Federal in real time**, plus the death year and the official proof (about 1 s typical, not an SLA);
- read the account's **credit balance**.

**6,000+ companies · 30M+ CPFs · Free plan: 50 credits/month, no credit card**

## Tools

| Tool | Input | Returns | Cost |
|---|---|---|---|
| `lookup_cpf` | `cpf` | `name`, `nameUpper`, `gender`, `birthDate`, `day`, `month`, `year` | 1 credit per CPF found (not found = free) |
| `lookup_cpf_realtime` | `cpf`, `birth_date` (`DD/MM/AAAA` or `DDMMAAAA`) | `name`, `birthDate`, `situation`, `deathYear`, and when available `emissionDate`, `emissionTime`, `controlCode`, `validationUrl`, `validationHtmlUrl` | 1.5 credits, only on success |
| `get_quota_info` | — | `plan`, `remainingCredits`, `usedCredits`, `billingStatus` | free |

`situation` is one of `REGULAR`, `PENDENTE DE REGULARIZAÇÃO`, `SUSPENSA`, `CANCELADA`, `NULA`, `TITULAR FALECIDO`. `deathYear` is always present (integer or `null`); `null` is not proof of life. A birth date that doesn't match, rate limits and Receita Federal outages are not billed.

## Option 1 — Remote server (recommended, nothing to install)

Endpoint: `https://api.cpfhub.io/mcp` (Streamable HTTP). Send your API key in the `x-api-key` header.

**Claude Code**

```bash
claude mcp add cpfhub --transport http https://api.cpfhub.io/mcp --header "x-api-key: $CPFHUB_API_KEY"
```

**Cursor / VS Code (`mcp.json`)**

```json
{
  "mcpServers": {
    "cpfhub": {
      "url": "https://api.cpfhub.io/mcp",
      "headers": { "x-api-key": "YOUR_API_KEY" }
    }
  }
}
```

**Claude Desktop / claude.ai:** Settings → Connectors → Add custom connector → URL `https://api.cpfhub.io/mcp?api_key=YOUR_API_KEY`. The key is stored in the URL: don't share it or screenshot it.

Test without spending credits:

```bash
curl -s https://api.cpfhub.io/mcp -H "x-api-key: $CPFHUB_API_KEY" \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Option 2 — Local package (stdio via npx)

For clients without HTTP support. Each call still goes to the CPFHub.io API, so you need internet and an API key.

```json
{
  "mcpServers": {
    "cpfhub": {
      "command": "npx",
      "args": ["-y", "@cpfhub/mcp"],
      "env": { "CPFHUB_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

Version 1.1.0 or later has the same three tools as the remote server. On the older `1.0.1`, only `lookup_cpf` works: update (`npx -y @cpfhub/mcp@latest`) or use the remote server.

The local server starts without a key (so clients can list the tools); each call then explains how to set `CPFHUB_API_KEY`. Real-time calls wait up to 60 s and are never retried automatically.

## Example prompts

- "Check CPF 123.456.789-09 and tell me the holder's name and birth date."
- "Is CPF 123.456.789-09 (born 15/06/1990) regular at Receita Federal?"
- "How many CPFHub credits do I have left?"

## Good practice for agents

- Confirm the CPF with the user before looking it up, and don't repeat full CPFs in the chat.
- For real-time checks, ask for the birth date; a mismatch returns an error and costs nothing.
- Don't retry a real-time lookup after a client timeout (the call may have completed and been billed). Check `get_quota_info` first.
- Need many CPFs? Use the REST bulk endpoint (`POST /cpf/bulk`, up to 10,000) instead of looping the tool.

## Links

[Get a free API key](https://app.cpfhub.io) · [MCP docs](https://www.cpfhub.io/documentacao/ai/mcp) · [API docs](https://www.cpfhub.io/documentacao) · [Pricing](https://www.cpfhub.io/precos) · [OpenAPI](https://www.cpfhub.io/openapi.yaml) · [llms.txt](https://www.cpfhub.io/llms.txt) · [Status](https://app.cpfhub.io/status)

## Pricing

Free: 50 credits/month, no card (SLA 95%). Pro: monthly credit tiers, e.g. R$ 149/month for 1,000 credits (SLA 99%). Corporate: custom (SLA 99.9%). `lookup_cpf` = 1 credit, `lookup_cpf_realtime` = 1.5 credits. [cpfhub.io/precos](https://www.cpfhub.io/precos)

CPFHub does not offer CNPJ, address, mother's name, reverse (name → CPF) lookup or biometrics.

## Development

```bash
npm install
npm test        # builds and runs the unit tests (mocked HTTP, no credits)
```

## License

MIT

---

## 🇧🇷 Português

Servidor MCP oficial da [CPFHub.io](https://www.cpfhub.io). Com ele, Claude, Cursor e outros agentes consultam CPF direto na conversa:

- `lookup_cpf`: Consulta Simples (nome, gênero e data de nascimento; cerca de 150 ms, tempo típico, não é SLA; 1 crédito por CPF encontrado).
- `lookup_cpf_realtime`: Consulta em Tempo Real na Receita Federal (situação cadastral, ano do óbito e comprovante; cerca de 1 segundo, tempo típico, não é SLA; 1,5 crédito só quando dá certo). Exige a data de nascimento.
- `get_quota_info`: saldo de créditos (não consome crédito).

Servidor remoto (recomendado): `https://api.cpfhub.io/mcp` com o header `x-api-key`. Plano grátis com 50 créditos por mês, sem cartão: [app.cpfhub.io](https://app.cpfhub.io) · [Documentação do MCP](https://www.cpfhub.io/documentacao/ai/mcp)
