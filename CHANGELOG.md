# Changelog

## 1.1.0 (unreleased)

- Three tools, a subset of the remote server at `https://api.cpfhub.io/mcp`: `lookup_cpf`, `lookup_cpf_realtime` (new: real-time Receita Federal check with `situation`, `deathYear` and optional proof fields) and `get_quota_info`.
- Fixed `get_quota_info`: now calls `GET /quota` with the `x-api-key` header (it was broken in 1.0.x).
- Real-time calls use a 60 s timeout and are never retried; errors say whether they were billed.
- The server starts without `CPFHUB_API_KEY` so clients can list tools; calls explain how to set the key.
- Removed the `axios` dependency (uses native `fetch`). Node 18+.
- Added unit tests, `server.json` (Official MCP Registry, with the remote endpoint) and `glama.json`.

## 1.0.1

- `lookup_cpf` and `get_quota_info` (quota broken).
