# MCP Verification Guide

**Purpose**: Step-by-step instructions for testing each MCP (Model Context Protocol) integration after setup.

**When to use**: After configuring MCPs in `.claude/mcp.json` or during troubleshooting.

---

## GitHub MCP

### Setup Check

```bash
cat .claude/mcp.json | grep -A 5 '"github"'
# Should show:
#   "github": {
#       "uri": "...",
#       "env": { "GITHUB_TOKEN": "..." }
#   }
```

### Test Commands

1. **List repositories**:
   ```bash
   bun run gh -- repo list --limit 5
   ```
   Expected: List of GitHub repositories for the authenticated account.

2. **Get issues**:
   ```bash
   bun run gh -- issues list --repo owner/repo --limit 3
   ```
   Expected: Recent issues from specified repository.

3. **Read file from repo**:
   ```bash
   bun run gh -- read --repo owner/repo --path README.md
   ```
   Expected: File contents (or error if file missing).

4. **Create issue** (test PR):
   ```bash
   bun run gh -- create-issue --repo owner/repo \
     --title "Test Issue" \
     --body "Automated MCP verification test"
   ```
   Expected: Issue created; verify in GitHub web UI, then close.

### If Failed

- **"Invalid token"**: GitHub token expired or revoked. Regenerate at https://github.com/settings/tokens → New token → paste into `.env` or `.claude/mcp.json`
- **"Repository not found"**: Insufficient permissions or wrong repo name. Verify token has `repo` scope.
- **"Connection refused"**: Network or proxy issue. Test: `curl https://api.github.com` (should return GitHub API metSystemta).

---

## OpenAPI / REST API MCP

### Setup Check

```bash
cat .claude/mcp.json | grep -A 10 '"openapi"'
# Should show connection to your API server
```

### Test Commands

1. **List available operations**:
   ```bash
   bun run openapi -- list --spec /path/to/openapi.json
   ```
   Expected: List of all API endpoints defined in spec.

2. **Test GET endpoint**:
   ```bash
   bun run openapi -- call GET /api/users \
     --server http://localhost:3000 \
     --auth-token YOUR_TOKEN
   ```
   Expected: Response from your API (list of users or equivalent).

3. **Test POST endpoint**:
   ```bash
   bun run openapi -- call POST /api/users \
     --body '{"name":"Test User","email":"test@example.com"}' \
     --server http://localhost:3000 \
     --auth-token YOUR_TOKEN
   ```
   Expected: 201 Created or equivalent success response.

### If Failed

- **"Spec not found"**: OpenAPI spec file path wrong or spec not generated. Verify file exists: `ls -la openapi.json`
- **"Connection refused"**: API server not running. Start it: `bun run dev` (or equivalent).
- **"Unauthorized"**: Token missing or invalid. Check `.env` for `API_TOKEN`, regenerate if needed.
- **"Spec validation error"**: OpenAPI spec malformed. Validate: `npx swagger-cli validate openapi.json`

---

## DBHub / Database MCP

### Setup Check

```bash
cat .claude/mcp.json | grep -A 5 '"dbhub"'
# Should show database connection details
```

### Test Commands

1. **List databases**:
   ```bash
   bun run dbhub -- list
   ```
   Expected: List of accessible databases.

2. **Query database**:
   ```bash
   bun run dbhub -- query --db mydb \
     --sql "SELECT COUNT(*) as user_count FROM users"
   ```
   Expected: Query result (e.g., `{ user_count: 42 }`).

3. **Get table schema**:
   ```bash
   bun run dbhub -- schema --db mydb --table users
   ```
   Expected: Column names, types, constraints.

### If Failed

- **"Connection refused"**: Database server not running. Start it: `docker-compose up postgres` (or equivalent).
- **"Authentication failed"**: DB credentials wrong. Check `.env`: `DATABASE_URL`, `DB_USER`, `DB_PASSWORD`.
- **"Database not found"**: Wrong database name or schema not created yet. Run migrations: `bun run migrate:latest`
- **"Permission denied"**: Database user lacks query permissions. Connect as admin, grant permissions, test again.

---

## Slack MCP

### Setup Check

```bash
cat .claude/mcp.json | grep -A 5 '"slack"'
# Should show Slack workspace + token
```

### Test Commands

1. **List channels**:
   ```bash
   bun run slack -- channels list
   ```
   Expected: List of Slack channels the bot has access to.

2. **Send test message**:
   ```bash
   bun run slack -- message send \
     --channel #test-automation \
     --text "MCP verification test from automation"
   ```
   Expected: Message appears in #test-automation channel.

3. **Read messages**:
   ```bash
   bun run slack -- messages read --channel #test-automation --limit 5
   ```
   Expected: Last 5 messages from channel.

### If Failed

- **"Invalid token"**: Slack bot token expired or revoked. Regenerate at Workspace Settings → Integrations → Bots.
- **"Channel not found"**: Channel name wrong or bot not added to channel. Join channel and re-test.
- **"Permission denied"**: Bot lacks `chat:write` or `channels:read` scope. Reinstall bot with correct scopes.

---

## Notion MCP

### Setup Check

```bash
cat .claude/mcp.json | grep -A 5 '"notion"'
# Should show Notion workspace + API token
```

### Test Commands

1. **List pages**:
   ```bash
   bun run notion -- pages list
   ```
   Expected: List of Notion pages accessible to the integration.

2. **Read page**:
   ```bash
   bun run notion -- page get --id NOTION_PAGE_ID
   ```
   Expected: Page title, properties, content blocks.

3. **Create page**:
   ```bash
   bun run notion -- page create \
     --parent NOTION_DATABASE_ID \
     --title "MCP Test Page" \
     --properties '{"Status":"Verified"}'
   ```
   Expected: Page created in database; verify in Notion web UI.

### If Failed

- **"Invalid token"**: Notion integration token invalid or expired. Regenerate at https://www.notion.com/my-integrations → select integration → Show token → copy new token.
- **"Page not found"**: Page ID wrong or integration not shared to page. In Notion, right-click page → "Add connections" → select your integration.
- **"Permission denied"**: Integration not granted access. Share parent database with integration (Notion web UI → share → select integration).

---

## Summary Verification Checklist

After testing each MCP, run this checklist:

- [ ] GitHub MCP: List repos, read file, create/close test issue
- [ ] OpenAPI MCP: Call GET endpoint, call POST endpoint
- [ ] DBHub MCP: Query database, retrieve schema
- [ ] Slack MCP: Send message to #test channel, read messages
- [ ] Notion MCP: List pages, read page, create test page
- [ ] All MCPs: Check `.claude/mcp.json` for correct token references
- [ ] All MCPs: Verify each token is not hardcoded (should reference `.env`)

---

## Common Issues & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| "MCP not found" / "Unknown command" | MCP not installed or wrong URI in config | Check `.claude/mcp.json`; reinstall via `claude mcp add` |
| "Connection timed out" | Network unreachable, firewall, or server down | Verify server running; test network: `ping api.server.com` |
| "Authentication failed" | Invalid token, expired, or wrong scope | Regenerate token; check scopes match MCP requirements |
| "Permission denied" | Token has insufficient permissions | Regenerate with broader scopes (e.g., `admin:repo_hook` for GitHub) |
| "Rate limit exceeded" | Too many API calls in short time | Backoff and retry; check rate limit in MCP config |

---

## Environment Variables Reference

Add these to `.env` (never commit):

```bash
# GitHub
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxx

# Slack
SLACK_BOT_TOKEN=xoxb-xxxxxxxxxxxxxxxxxxxx

# Notion
NOTION_API_KEY=secret_xxxxxxxxxxxxxxxxxxxx

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/mydb

# API (Generic)
API_TOKEN=sk-xxxxxxxxxxxxxxxxxxxx
API_BASE_URL=https://api.example.com
```

Verify no tokens in `.claude/mcp.json` — only reference env vars:

```json
{
  "github": {
    "env": { "GITHUB_TOKEN": "$GITHUB_TOKEN" }
  }
}
```

---

## Reference

- GitHub API: https://docs.github.com/en/rest
- OpenAPI Spec: https://spec.openapis.org/
- Slack API: https://api.slack.com/
- Notion API: https://developers.notion.com/
- DBHub docs: (varies by database — PostgreSQL, MySQL, SQLite)
- Claude MCP docs: https://modelcontextprotocol.io/
