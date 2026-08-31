# MCP Roster — the 6 servers configured in `.mcp.json`

Cited by: `SKILL.md` Phase 1.

An MCP (Model Context Protocol) server gives an AI agent a tool it wouldn't otherwise have — a way to query a real database, hit a real API, or drive a real browser, instead of guessing from static text. test-genesis ships six, all declared in `.mcp.json` at the repo root. None of them are optional decoration — each backs a specific step some workflow skill actually performs.

---

| MCP | What it actually does | Which skills lean on it |
|---|---|---|
| **context7** | Pulls current, version-accurate library/framework documentation on demand, instead of relying on training-data knowledge that may be stale. | Any skill writing code against a specific library version — most often `test-automation` when the concrete UI/API adapter has version-specific API surface. |
| **tavily** | General web search and page-content retrieval. | `project-discovery` when a target repo's own docs don't explain something and an external reference is needed; any skill that needs to check a real, current standard rather than assume one. |
| **playwright** | Drives a real (headless or headed) browser — navigate, click, fill, screenshot — via the Playwright MCP server (configured with `vision`, `pdf`, `testing`, `tracing`, `tabs` capabilities). | `test-automation`'s Playwright adapter path; `bug-screenshot-annotation`'s local capture step (`bug-screenshot-annotation/references/rendering-mechanism.md`) when a project doesn't already have its own Playwright UI adapter installed. |
| **dbhub** | Talks to the project's configured database directly (via `dbhub.toml`), so a skill can verify data state instead of only trusting UI/API assertions. | `sprint-testing` and `test-automation` when a test needs to assert on underlying data, not just a rendered response. |
| **openapi** | Reads a project's OpenAPI spec dynamically and exposes its endpoints as callable tools, so API structure comes from the real spec instead of a hand-maintained list. | `test-automation` when planning or writing API-surface Test Cases; `project-discovery` when cataloguing a target repo's API surface. |
| **postman** | Talks to Postman's hosted API (collections, environments, mock servers) via `mcp.postman.com`. | `test-automation` and `regression-testing` for projects that keep their API test collections in Postman rather than purely in this repo's own `ApiClient` layer. |

---

## Why these six and not others

This roster is deliberately tool-agnostic where it can be: `dbhub`, `openapi`, and `postman` each cover one integration surface (database, API spec, API test tooling) without hardcoding a single vendor beyond what the project itself already chose — `dbhub.toml` and the `OPENAPI_SPEC_PATH`/`API_BASE_URL` env vars point at whatever the project actually uses. `context7` and `tavily` exist so an agent session never has to guess at current library behavior or an external standard from stale training data. `playwright` is the one MCP tied to a specific automation framework, because it doubles as both a UI-automation adapter path and the local rendering engine `bug-screenshot-annotation` needs — not because this framework favors Playwright architecturally (the automation layer stays adapter-agnostic; see `test-automation`'s doctrine).

## Using these servers from a non-Claude-Code agent

`.mcp.json`'s format and its `${VAR}` env-var expansion are Claude-Code-specific. Cursor, OpenCode,
Codex CLI, and GitHub Copilot CLI each read a different config file with different env-var
syntax (some don't expand env vars at all) — equivalent per-tool templates for all 6 servers
above, plus a syntax-difference table cited to each tool's official docs, live in
[`docs/mcp/`](../../../../docs/mcp/README.md).

## If an MCP fails auth or a required env var is missing

Per `AGENTS.md` Rule 10: that's a hard stop, not a workaround. Report the exact missing env var, point at `.env` / `.env.example`, and note that the session needs a restart once it's fixed — MCP servers read env vars at spawn time, not on every call.
