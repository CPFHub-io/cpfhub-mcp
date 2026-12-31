# CPFHub.io MCP Server: CPF and CNPJ lookup for AI agents

🇺🇸 English · [🇧🇷 Português](#-português)

[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-io.github.cpfhub%2Fcpfhub-7b61ff)](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.cpfhub/cpfhub)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Official [Model Context Protocol](https://modelcontextprotocol.io) server for [CPFHub.io](https://www.cpfhub.io/en). Claude, Cursor, VS Code and other MCP clients can verify people and companies in Brazil during a conversation:

- **CPF lookup:** get the name, gender and date of birth from a CPF (individual taxpayer ID), or check it at Receita Federal in real time.
- **CNPJ lookup (KYB):** look up a CNPJ (company ID) and get legal name, status, address, activities and partners, with partners' CPFs masked.
- **Identity verification (KYC):** create links with ID document, selfie and liveness check.
- **Electronic signature:** create, send and track documents.
- **At scale:** run batches of up to 10,000 records and manage webhooks.

**10,000+ companies · 50M+ validations · Free plan with 50 credits/month, no credit card**

## Connect

| Item | Value |
|---|---|
| URL | `https://api.cpfhub.io/mcp` |
| Transport | Streamable HTTP |
| Authentication | `x-api-key` header |

Create your key at [app.cpfhub.io/api-keys](https://app.cpfhub.io/api-keys). Keep it in the header: never put it in the URL or in the conversation.

**Claude (app and claude.ai):** open **Settings > Connectors**, add a custom connector with the URL above, choose **API key** as the sign-in method and send the key in a custom header named `x-api-key`.

**Claude Code**

```bash
claude mcp add cpfhub --transport http https://api.cpfhub.io/mcp --header "x-api-key: $CPFHUB_API_KEY"
```

**Cursor** (`~/.cursor/mcp.json`)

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

**VS Code with Copilot** (`.mcp.json` in the project root, or `~/.copilot/mcp-config.json` for all projects)

```json
{
  "mcpServers": {
    "cpfhub": {
      "type": "http",
      "url": "https://api.cpfhub.io/mcp",
      "headers": { "x-api-key": "YOUR_API_KEY" },
      "tools": ["*"]
    }
  }
}
```

If the file goes into a repository, do not store the key in it.

Windsurf, Gemini CLI, Codex CLI, Cline and Zed: see the [setup guide](https://www.cpfhub.io/en/documentation/ai/mcp). ChatGPT connectors do not accept API keys, so this server does not work there yet.

## Tools

Costs are the defaults and match the REST API.

### People: CPF and identity

| Tool | What it does | Cost |
|---|---|---|
| `lookup_cpf` | Name, gender and date of birth from a CPF | 1 credit per CPF found |
| `lookup_cpf_realtime` | Registration status and year of death at Receita Federal. Requires the date of birth | 1.5 credits per confirmed lookup |
| `create_kyc_link` | Creates an Identity Verification link: ID document, selfie and liveness | Free to create; 5 credits per processed session |
| `get_kyc_link` | Status and decision of a verification | Free |

### Companies: CNPJ

| Tool | What it does | Cost |
|---|---|---|
| `lookup_cnpj` | Legal name, status, address, activities and partners | 1 credit per CNPJ found |

### Batches

| Tool | What it does | Cost |
|---|---|---|
| `bulk_lookup_cpf` | Up to 10,000 CPFs | 1 credit per CPF found |
| `bulk_lookup_cpf_realtime` | Up to 10,000 CPFs at Receita Federal | 1.5 credits per CPF confirmed |
| `bulk_lookup_cnpj` | Up to 10,000 CNPJs | 1 credit per CNPJ found |
| `get_bulk_job` | Status and results of a batch | Free |

### Electronic signature

| Tool | What it does | Cost |
|---|---|---|
| `create_sign_document` | Creates a draft from a PDF of up to 20 MB | Free |
| `send_sign_document` | Sends the draft to the signers | 3 credits per completed document, plus any verifications requested |
| `get_sign_document` | Status of the document and its signers | Free |
| `download_sign_document` | Original PDF, signed PDF or manifest | Free |
| `cancel_sign_document` | Cancels a document | Free |

### Account, docs and webhooks

| Tool | What it does | Cost |
|---|---|---|
| `get_quota_info` | Plan and credit balance | Free |
| `read_docs` | CPFHub.io documentation in Markdown | Free |
| `list_webhooks` | Webhooks and the events available to the account | Free |
| `create_webhook` | Creates a paused webhook; you activate it in the dashboard | Free |
| `update_webhook` | Changes events or description, or pauses a webhook | Free |
| `test_webhook` | Sends a test event | Free |
| `list_webhook_deliveries` | Recent deliveries and errors | Free |

The tools you see depend on the products available to your account. The electronic signature tools appear only when the connection has a valid key.

Per-minute limits are shared with the REST API. By default, each key has 30 requests per minute for `lookup_cpf` and `lookup_cnpj` combined, and 5 for `lookup_cpf_realtime`. When an error includes `retry_after`, wait that many seconds.

## Try it

- "How many CPFHub.io credits do I have left?" (free)
- "I need to check whether a company is active. What do you need from me?"
- "Create an identity verification link for a new customer."
- "Read the CPFHub.io docs and add CPF validation to my signup form."

## Good practice for agents

- Ask before any call that uses credits.
- A name and a CPF do not prove identity. To confirm who is on the other side, use `create_kyc_link`.
- "Not found" is a normal result and uses no credits. Do not retry it.
- Do not repeat a paid lookup or a batch after a timeout: it may have completed and been charged.
- For a list, use a batch tool instead of calling the lookup in a loop.
- Do not repeat full CPFs in the conversation or write them to logs.

## Local package (npm)

Use the remote server. The npm package `@cpfhub/mcp` is a smaller local alternative: this repository has the code for its next version, with `lookup_cpf`, `lookup_cpf_realtime` and `get_quota_info`. In the version published today (1.0.1), the balance tool does not work.

## Links

[MCP docs](https://www.cpfhub.io/en/documentation/ai/mcp) · [API docs](https://www.cpfhub.io/en/documentation) · [Pricing](https://www.cpfhub.io/en/pricing) · [KYB in Brazil](https://www.cpfhub.io/en/blog/kyb-brazil-cnpj) · [Status](https://app.cpfhub.io/status) · [Privacy](https://www.cpfhub.io/en/privacy)

CPFHub.io is a private company and is not affiliated with Receita Federal. Every lookup requires a legitimate purpose and a legal basis under Brazil's data protection law (LGPD).

---

## 🇧🇷 Português

Servidor MCP oficial da [CPFHub.io](https://www.cpfhub.io). Com ele, Claude, Cursor, VS Code e outros agentes verificam pessoas e empresas na conversa:

- **Consulta de CPF:** nome, gênero e data de nascimento, ou situação cadastral em tempo real na Receita Federal.
- **Consulta de CNPJ (KYB):** razão social, situação cadastral, endereço, atividades e sócios.
- **Verificação de identidade (KYC):** links com documento, selfie e prova de vida.
- **Assinatura eletrônica:** crie, envie e acompanhe documentos.
- **Lote e webhooks:** até 10.000 registros por envio e avisos automáticos para o seu sistema.

Mais de 10.000 empresas e 50 milhões de validações. O plano Grátis tem 50 créditos por mês, sem cartão.

Conecte em `https://api.cpfhub.io/mcp` com a chave no header `x-api-key`. Nunca coloque a chave na URL nem na conversa. [Veja como configurar cada cliente](https://www.cpfhub.io/documentacao/ai/mcp).
