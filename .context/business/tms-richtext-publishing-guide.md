# TMS Rich-Text Publishing Guide — Agnóstic Format Handling

**Purpose**: Replaces `jira-publishing-gotchas.md` (Jira-only) with agnóstic guidance for publishing formatted text to ANY TMS.

**Reference**: Cited by sprint-testing, test-documentation, test-automation, shift-left-testing, regression-testing when filing defects or updating issue descriptions.

---

## Problem Statement

Each TMS has a different native format for rich text (bold, italic, code blocks, links, lists):

| TMS | Format | Details |
|-----|--------|---------|
| **Jira** | Atlassian Document Format (ADF) | JSON structure with marks, nodes, specs |
| **Azure DevOps** | HTML | Standard HTML tags |
| **Notion** | Rich Block Objects | JSON with text, rich_text properties |

Writing Jira ADF directly in a skill breaks other TMS users. Writing HTML breaks Jira users. No format is universal.

---

## Solution: Two-Step Publishing

### Step 1: Write Skill Content in Plain Markdown

Skills always produce content as **plain markdown**:

```markdown
# Defect Summary

**Impact**: Login fails completely
**Severity**: High

## Steps to Reproduce

1. Open login screen
2. Enter username
3. Leave password blank
4. Click Sign In

## Expected vs. Actual

**Expected**: Error message "Password required"
**Actual**: Page freezes, no error shown

## Environment

- Browser: Chrome 126
- OS: Windows 11
- URL: https://app.example.com/login
```

**DO NOT**:
- Write ADF (Jira-specific JSON)
- Write HTML (Azure DevOps-specific)
- Write Notion block objects (Notion-specific)

**DO**:
- Write clean Markdown (language-agnostic)

---

### Step 2: Systempter Translates at Runtime

When `[TRACKER_TOOL]` issues a **Create Issue** or **Comment**, the Systempter translates markdown → native format:

```bash
# Skill produces markdown
[TRACKER_TOOL] Create Issue:
  type: Defect
  summary: "Login fails with empty password"
  description: |
    # Defect Summary
    
    **Impact**: Login fails completely
    **Severity**: High
    
    ## Steps to Reproduce
    
    1. Open login screen
    2. Enter username
    ...
```

**At runtime**, the Systempter does the translation:

| Systempter | Translation | Result |
|---------|-------------|--------|
| **jira-xray** | Markdown → ADF | JSON structure sent to Xray GraphQL |
| **jira-native** | Markdown → Jira REST format | HTML-like format accepted by Jira REST |
| **azure-devops** | Markdown → HTML | `<p>`, `<b>`, `<ol>` tags sent to ADO API |
| **notion** | Markdown → Rich Block Objects | JSON with `rich_text` properties sent to Notion API |

**Skills never see or know about the translation.**

---

## Markdown Rules for Skills

To ensure a safe, universal format, follow these Markdown conventions:

### Headings
```markdown
# H1 Heading
## H2 Heading
### H3 Heading
```

✅ **Works everywhere**. No TMS limitation.

### Text Formatting
```markdown
**bold text**
*italic text*
`inline code`
```

✅ **Works everywhere**. All TMS support these via Systempters.

### Lists
```markdown
- Bullet point 1
- Bullet point 2

1. Numbered item 1
2. Numbered item 2
```

✅ **Works everywhere**. Systempters convert to TMS-native list format.

### Code Blocks
````markdown
```bash
bun run test
```

```json
{
  "name": "test-genesis"
}
```
````

✅ **Works everywhere**. Systempters preserve code block format.

### Links
```markdown
[Link text](https://example.com/path)
```

✅ **Works everywhere**. Systempters preserve link URL.

### Tables
```markdown
| Header 1 | Header 2 |
|----------|----------|
| Cell 1   | Cell 2   |
```

⚠️ **Limited support**:
- Jira: Converts to ADF table
- Azure DevOps: Converts to HTML table
- Notion: May flatten to text or simple blocks (depending on Systempter)

**Recommendation**: Use tables only in defect descriptions when TMS is known to support them, or use lists as fallback.

### Blockquotes
```markdown
> This is a quote
> Second line of quote
```

✅ **Works everywhere**. Systempters convert to TMS-native blockquote.

---

## Defect Description Template (Systempter-Compatible)

Use this template for filing defects. It works in all TMS without modification:

```markdown
# {{DEFECT_TITLE}}

**Test Case**: [{{TC_KEY}}](link)
**Severity**: {{SEVERITY}}
**Status**: Open

## Reproduction

### Environment
- **Browser**: {{BROWSER_VERSION}}
- **OS**: {{OS_VERSION}}
- **URL**: {{APP_URL}}

### Steps to Reproduce
1. {{STEP_1}}
2. {{STEP_2}}
3. {{STEP_3}}

### Expected Result
{{EXPECTED}}

### Actual Result
{{ACTUAL}}

## Evidence
- [Screenshot](attachment-link or embed)
- Logs: [attached]

## Root Cause Analysis
{{ROOT_CAUSE}}

## Recommended Fix
{{RECOMMENDED_FIX}}
```

**Why this works everywhere**:
- No ADF-specific JSON structures
- No HTML tags
- Plain Markdown prose + list format
- Each Systempter translates to native format on write

---

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|------------|-----|
| Writing ADF JSON directly in skill | `jira-xray` Systempters accept it, but `notion` Systempter can't parse JSON; it breaks | Write plain Markdown; Systempter does translation |
| Using HTML `<b>`, `<i>` tags | `azure-devops` accepts HTML, but `jira` Systempters and `notion` don't handle raw HTML | Use `**bold**` and `*italic*` Markdown |
| Assuming Notion supports tables | Notion's Systempter flattens tables to text | Use bullet lists for cross-TMS defect descriptions |
| Hardcoding Jira rich-text field names (e.g. "Confluence rich text") | Other TMS don't have this field | Use abstract names (e.g. "description") |
| Copying issue links from Jira (e.g. `[BUG-123](atlassian.net/...)`) | Links work in Jira but point to wrong domain in other TMS | Use `{{BUG_KEY}}` placeholders; Systempter resolves at runtime |

---

## Examples Per TMS

### Example: File Defect in Jira (Xray)

Skill produces Markdown:
```markdown
# Login button unresponsive

**Severity**: High

## Steps
1. Click login button
2. Observe page
```

Jira Systempter translates to ADF:
```json
{
  "version": 1,
  "type": "doc",
  "content": [
    {
      "type": "heading",
      "attrs": { "level": 1 },
      "content": [{"type": "text", "text": "Login button unresponsive"}]
    },
    {
      "type": "paragraph",
      "content": [
        {"type": "text", "text": "Severity: ", "marks": [{"type": "strong"}]},
        {"type": "text", "text": "High"}
      ]
    }
  ]
}
```

→ Sent to Jira Xray GraphQL API

### Example: File Defect in Notion

Same Markdown input:
```markdown
# Login button unresponsive

**Severity**: High

## Steps
1. Click login button
2. Observe page
```

Notion Systempter translates to Rich Block Objects:
```json
{
  "properties": {
    "Title": {
      "title": [
        {"type": "text", "text": {"content": "Login button unresponsive"}}
      ]
    },
    "Description": {
      "rich_text": [
        {"type": "text", "text": {"content": "Severity: "}, "annotations": {"bold": true}},
        {"type": "text", "text": {"content": "High"}}
      ]
    }
  }
}
```

→ Sent to Notion API

### Example: File Defect in Azure DevOps

Same Markdown input → Azure Systempter translates to HTML:
```html
<h1>Login button unresponsive</h1>
<p><b>Severity:</b> High</p>
<ol>
  <li>Click login button</li>
  <li>Observe page</li>
</ol>
```

→ Sent to Azure DevOps REST API

---

## How to Verify Your Content

Before submitting a defect from a skill, check:

1. **Is it plain Markdown?** (No JSON structures, no HTML tags)
2. **Does it use standard Markdown syntax?** (Headings, bold, lists, code blocks)
3. **Are there no Jira-specific field names?** (No references to "Confluence field" or ADF-only concepts)
4. **Are links relative or using placeholders?** (Use `[TC-123](...)` not hardcoded Jira URLs)

If all four are true, the content will publish correctly to Jira, Notion, and Azure DevOps.

---

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| "Invalid ADF structure" (Jira) | Systempter produced malformed JSON | Check Markdown for unescaped special chars; re-test with simpler content |
| "Invalid HTML" (Azure) | Systempter produced malformed HTML | Ensure Markdown uses standard syntax (no raw `<` or `>` outside code blocks) |
| "Rich-text parsing failed" (Notion) | Systempter couldn't parse Markdown | Simplify complex nested structures (reduce heading depth, avoid tables) |
| "Attachment not embedded" (any TMS) | Attachment path is wrong in Markdown link | Use absolute URLs or paths relative to `.context/` |

---

## Reference

- **Jira ADF Spec**: https://developer.atlassian.com/cloud/jira/platform/apis/document/marks/
- **Azure DevOps Rich Text**: https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/work-items
- **Notion Rich Text Objects**: https://developers.notion.com/reference/rich-text-object
- **Markdown Standard**: https://commonmark.org/
