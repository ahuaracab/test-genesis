/**
 * sync-tracker-issues — materializes a READ-ONLY local cache of User Stories from the active
 * Notion tracker into `.context/PBI/`, so `shift-left-testing` / `sprint-testing` /
 * `test-documentation` can grep/read a story's content locally instead of round-tripping to
 * Notion on every re-read within a session. Notion (the tracker) remains the source of truth;
 * every file this script writes is regenerated wholesale on each sync, never hand-edited.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY THIS SCRIPT EXISTS OUTSIDE `TrackerSystempter`
 * ─────────────────────────────────────────────────────────────────────────────
 * `TrackerSystempter` (`tests/tracker/TrackerSystempter.ts`) has no "list items" / "get an item's
 * title+status in one call" method — by design it only knows about single-item field access
 * (`readField`/`writeField`/`getRichContext`), not querying. Listing all User Stories therefore
 * has to go around the abstract interface and talk to the Notion SDK directly (`databases.query`)
 * — the same way `agentic-qa-boilerplate`'s `jira:sync-issues` script talked to Jira's JQL search
 * directly rather than through an abstract tracker interface. This script still reuses
 * `NotionSystempter.getRichContext()` for description/comments (no need to reimplement the block
 * walk), it just adds the listing + title/status/labels read that `TrackerSystempter` doesn't cover.
 *
 * This is why this script lives inside the `notion` Systempter's own template folder rather than
 * `scripts/` at the repo root: it is Notion-specific (raw `@notionhq/client` calls), gets pruned
 * along with the rest of `templates/Systempters/tracker/notion/` when a project picks a different
 * tracker, and would need its own rewrite (against a different SDK/CLI) to exist for Jira/ADO —
 * see `test-documentation/references/tms-setup.md` for the equivalent gap noted there.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * USAGE
 * ─────────────────────────────────────────────────────────────────────────────
 *   bun run scripts/sync-tracker-issues.ts get <page-id>   # one story
 *   bun run scripts/sync-tracker-issues.ts get-all         # every story in NOTION_DB_USER_STORIES
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * OUTPUT LAYOUT
 * ─────────────────────────────────────────────────────────────────────────────
 *   .context/PBI/
 *     index.md                        [SYNC] one row per synced story — regenerated in full
 *     stories/<slug>-<id6>/
 *       story.md                      [SYNC] frontmatter (id, status, labels, url, synced_at)
 *                                              + description body from getRichContext()
 *       comments.md                   [SYNC] comment thread from getRichContext(), or a
 *                                              one-line "(no comments)" placeholder
 *
 * `[SYNC]` = forbidden to hand-edit, per the convention `agentic-qa-boilerplate`'s
 * `.context/PBI/README.md` established: every file here is overwritten on the next sync, in
 * full, with no diffing or merging — Notion is the only place that content is authored.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@notionhq/client";
import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import { NotionSystempter } from "@tracker/providers/notion/NotionSystempter";

const OUTPUT_ROOT = join(process.cwd(), ".context/PBI");

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var ${name}. See tests/tracker/providers/notion/NOTION_SETUP.md.`);
  }
  return value;
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function titleOf(page: PageObjectResponse, titleProperty: string): string {
  const prop = page.properties[titleProperty];
  if (prop?.type !== "title") return "(untitled)";
  return prop.title.map((t) => t.plain_text).join("") || "(untitled)";
}

function statusOf(page: PageObjectResponse): string {
  const prop = page.properties["Status"];
  if (prop?.type === "select") return prop.select?.name ?? "(no status)";
  if (prop?.type === "status") return prop.status?.name ?? "(no status)";
  return "(no Status property)";
}

function labelsOf(page: PageObjectResponse): string[] {
  const prop = page.properties["Labels"];
  if (prop?.type === "multi_select") return prop.multi_select.map((o) => o.name);
  return [];
}

function writeStoryFiles(page: PageObjectResponse, richContext: Awaited<ReturnType<NotionSystempter["getRichContext"]>>) {
  const title = titleOf(page, "Name");
  const status = statusOf(page);
  const labels = labelsOf(page);
  const slug = slugify(title);
  const dir = join(OUTPUT_ROOT, "stories", `${slug}-${page.id.replace(/-/g, "").slice(0, 6)}`);
  mkdirSync(dir, { recursive: true });

  const storyMd = [
    "<!-- [SYNC] Generated by scripts/sync-tracker-issues.ts — do not hand-edit, re-run the sync instead. -->",
    "---",
    `id: ${page.id}`,
    `title: ${title}`,
    `status: ${status}`,
    `labels: [${labels.join(", ")}]`,
    `url: ${page.url}`,
    `synced_at: ${new Date().toISOString()}`,
    "---",
    "",
    richContext.description || "(no description content)",
  ].join("\n");
  writeFileSync(join(dir, "story.md"), storyMd, "utf-8");

  const commentsMd = [
    "<!-- [SYNC] Generated by scripts/sync-tracker-issues.ts — do not hand-edit, re-run the sync instead. -->",
    "",
    richContext.comments.length === 0
      ? "(no comments)"
      : richContext.comments
          .map((c) => `**${c.author}** — ${c.createdAt}\n\n${c.text}`)
          .join("\n\n---\n\n"),
  ].join("\n");
  writeFileSync(join(dir, "comments.md"), commentsMd, "utf-8");

  return { title, status, labels, dir, id: page.id, url: page.url };
}

async function syncOne(client: Client, tracker: NotionSystempter, pageId: string) {
  const page = (await client.pages.retrieve({ page_id: pageId })) as PageObjectResponse;
  const richContext = await tracker.getRichContext(pageId);
  const result = writeStoryFiles(page, richContext);
  console.log(`Synced: ${result.title} [${result.status}] -> ${result.dir}`);
  return result;
}

function writeIndex(rows: Array<{ title: string; status: string; labels: string[]; id: string; url: string }>) {
  mkdirSync(OUTPUT_ROOT, { recursive: true });
  const lines = [
    "<!-- [SYNC] Generated by scripts/sync-tracker-issues.ts — do not hand-edit, re-run the sync instead. -->",
    "",
    "# PBI index — synced User Stories",
    "",
    `Last synced: ${new Date().toISOString()}`,
    "",
    "| Title | Status | Labels | Link |",
    "|---|---|---|---|",
    ...rows.map((r) => `| ${r.title} | ${r.status} | ${r.labels.join(", ") || "—"} | [open](${r.url}) |`),
  ];
  writeFileSync(join(OUTPUT_ROOT, "index.md"), lines.join("\n") + "\n", "utf-8");
}

async function main() {
  const [mode, arg] = process.argv.slice(2);
  const apiKey = requireEnv("NOTION_API_KEY");
  const client = new Client({ auth: apiKey });
  const tracker = new NotionSystempter();

  if (mode === "get" && arg) {
    const result = await syncOne(client, tracker, arg);
    writeIndex([result]);
    return;
  }

  if (mode === "get-all") {
    const databaseId = requireEnv("NOTION_DB_USER_STORIES");
    const results: Array<{ title: string; status: string; labels: string[]; id: string; url: string }> = [];
    let cursor: string | undefined;
    do {
      const page = await client.databases.query({ database_id: databaseId, start_cursor: cursor });
      for (const p of page.results as PageObjectResponse[]) {
        results.push(await syncOne(client, tracker, p.id));
      }
      cursor = page.has_more ? (page.next_cursor ?? undefined) : undefined;
    } while (cursor);
    writeIndex(results);
    console.log(`\nSynced ${results.length} stories into ${OUTPUT_ROOT}`);
    return;
  }

  console.error("Usage: bun run scripts/sync-tracker-issues.ts get <page-id> | get-all");
  process.exit(1);
}

main().catch((err) => {
  console.error("FAIL:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
