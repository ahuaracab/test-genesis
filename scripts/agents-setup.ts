#!/usr/bin/env bun
/**
 * agents:setup — interactive walkthrough that fills `.agents/project.yaml`.
 *
 * Reads `templates/base/.agents/project.yaml` as the schema/seed template (it
 * ships every field as `null` plus a `# TODO: …` hint comment) if the repo's
 * own `.agents/project.yaml` doesn't exist yet, copies it into place, then
 * walks the flat sections (`project`, `backend`, `frontend`, `database`,
 * `tracker`, `automation`, `testing`) asking the user for every field that is
 * still `null`. `qa`, `git_strategy`, and `environments` are intentionally
 * skipped — see templates/base/.agents/README.md for why (qa is
 * runtime-cached ids, git_strategy is owned by git-flow-master, environments
 * has its own per-env flow).
 *
 * Values are written back with `yaml`'s Document API (not
 * parse+stringify) specifically so the `# TODO: …` comments attached to
 * every leaf survive the round-trip for any field the user chooses to skip.
 *
 * Usage:
 *   bun run agents:setup
 *   bun scripts/agents-setup.ts
 *   bun scripts/agents-setup.ts --non-interactive   # seed the file only, prompt nothing
 *
 * Non-interactive / no-TTY: creates the file from the template if missing and
 * exits 0 without prompting (mirrors how `cli/install.ts` drives this script
 * when INSTALL_SKIP_AGENTS_SETUP isn't set but stdin isn't a TTY).
 */

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { input } from '@inquirer/prompts';
import { Document, isScalar, parseDocument } from 'yaml';

const REPO_ROOT = resolve(import.meta.dir, '..');
const TARGET_PATH = join(REPO_ROOT, '.agents', 'project.yaml');
const TEMPLATE_PATH = join(REPO_ROOT, 'templates', 'base', '.agents', 'project.yaml');

// Kept in sync with cli/doctor.ts's PROJECT_YAML_FLAT_SECTIONS.
const FLAT_SECTIONS = ['project', 'backend', 'frontend', 'database', 'tracker', 'automation', 'testing'] as const;

const NON_INTERACTIVE = process.argv.includes('--non-interactive') || !process.stdin.isTTY;

const FALLBACK_TEMPLATE = `# Project configuration consumed by AI agents (Claude Code, Cursor, Copilot, Codex, OpenCode, etc.)
# when they encounter {{VAR_NAME}} references in skills, commands, templates and docs.
# Edit values manually, or run \`bun run agents:setup\` for an interactive walkthrough.

project:
  project_name: null # TODO: Project name (e.g. MyProject)
  project_key: null # TODO: Project key/short id in your tracker, if it has one (e.g. PROJ, ACME)
  webapp_domain: null # TODO: Domain of the web application under test (e.g. myproject.com)

backend:
  backend_repo: null # TODO: Relative path to backend repository (e.g. ../my-backend)
  backend_stack: null # TODO: Backend technology stack (e.g. Node.js + Express)
  backend_entry: null # TODO: Backend source entry point (e.g. src/)

frontend:
  frontend_repo: null # TODO: Relative path to frontend repository (e.g. ../my-frontend)
  frontend_stack: null # TODO: Frontend technology stack (e.g. React + TypeScript)
  frontend_entry: null # TODO: Frontend source entry point (e.g. src/)

database:
  db_type: null # TODO: Database engine (e.g. PostgreSQL)

tracker:
  provider: null # TODO: one of: jira-xray | jira-native | azure-devops | notion
  tracker_cli: null # TODO: CLI/tool used to query/write the tracker (e.g. acli, az boards, notion-cli)
  base_url: null # TODO: Base URL of the tracker instance

automation:
  ui_framework: null # TODO: one of: playwright | cypress | selenium
  mobile_framework: null # TODO: one of: appium | none
  evaluation_provider: null # TODO: one of: promptfoo | deepeval | ragas | none

testing:
  default_env: null # TODO: Default testing environment — must match a key under \`environments:\`
`;

// ----------------------------------------------------------------------------
// Ensure target exists
// ----------------------------------------------------------------------------

async function ensureTargetExists(): Promise<void> {
  if (existsSync(TARGET_PATH)) { return; }

  await mkdir(dirname(TARGET_PATH), { recursive: true });

  if (existsSync(TEMPLATE_PATH)) {
    const tmpl = await readFile(TEMPLATE_PATH, 'utf8');
    await writeFile(TARGET_PATH, tmpl, 'utf8');
    console.log(`Created .agents/project.yaml from templates/base/.agents/project.yaml`);
    return;
  }

  await writeFile(TARGET_PATH, FALLBACK_TEMPLATE, 'utf8');
  console.log('templates/base/.agents/project.yaml not found — created .agents/project.yaml from a built-in fallback schema.');
}

// ----------------------------------------------------------------------------
// Prompt loop
// ----------------------------------------------------------------------------

function commentHint(raw: string | null | undefined): string {
  if (!raw) { return ''; }
  // yaml stores the trailing "# TODO: ..." comment WITHOUT the leading "#".
  return raw.trim().replace(/^#\s*/, '');
}

async function promptFlatSections(doc: Document): Promise<number> {
  let filled = 0;

  for (const section of FLAT_SECTIONS) {
    const sectionNode = doc.get(section, true);
    if (!sectionNode || typeof (sectionNode as { items?: unknown }) !== 'object' || !('items' in (sectionNode as object))) {
      continue;
    }
    const map = sectionNode as { items: Array<{ key: { value: string }, value: unknown }> };

    for (const pair of map.items) {
      const key = String(pair.key.value);
      const valueNode = pair.value;
      if (!isScalar(valueNode) || valueNode.value !== null) { continue; }

      const hint = commentHint(valueNode.comment);
      const label = hint ? `${section}.${key} — ${hint}` : `${section}.${key}`;
      const answer = await input({
        message: `${label}\n  Value (Enter to skip, fill later):`,
      });
      const trimmed = answer.trim();
      if (trimmed.length === 0) { continue; }

      valueNode.value = trimmed;
      filled++;
    }
  }

  return filled;
}

// ----------------------------------------------------------------------------
// Entry
// ----------------------------------------------------------------------------

async function main(): Promise<void> {
  await ensureTargetExists();

  if (NON_INTERACTIVE) {
    console.log('Non-interactive mode: .agents/project.yaml seeded, no fields prompted.');
    console.log('Re-run `bun run agents:setup` in a TTY to fill fields interactively.');
    return;
  }

  const raw = await readFile(TARGET_PATH, 'utf8');
  const doc = parseDocument(raw);

  console.log('\nagents:setup — fill .agents/project.yaml\n');
  console.log('Press Enter on any field to leave it null and fill it in later.\n');

  const filled = await promptFlatSections(doc);

  if (filled > 0) {
    // lineWidth: 0 disables line-wrapping so long TODO comments stay intact.
    await writeFile(TARGET_PATH, doc.toString({ lineWidth: 0 }), 'utf8');
    console.log(`\nWrote ${filled} field(s) to .agents/project.yaml.`);
  }
  else {
    console.log('\nNo changes made — every field was either already filled or skipped.');
  }

  console.log('Run `bun run vars:check` to confirm nothing references an undeclared variable.');
}

void main();
