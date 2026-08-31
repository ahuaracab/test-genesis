#!/usr/bin/env bun
/**
 * test-genesis scaffold CLI — creates a NEW project directory containing only
 * `templates/base` plus the concrete Systempter(s) the user selects, discovered
 * dynamically from each `templates/Systempters/<kind>/<option>/Systempter.manifest.yaml`.
 *
 * "Copy only what's selected" by design (never copy-everything-then-delete): the
 * generator never even reads the files of an unselected Systempter, so there is no
 * window where dead code from a discarded option could leak into the output.
 *
 * Usage:
 *   bun cli/scaffold.ts <target-dir> [--ui=playwright] [--tracker=notion]
 *     [--mobile=<id>] [--evaluation=<id>] [--name=<project-name>]
 *     [--non-interactive] [--no-install] [--dry-run]
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile, cp } from "node:fs/promises";
import { basename, join, relative, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { select } from "@inquirer/prompts";

const REPO_ROOT = resolve(import.meta.dirname, "..");
const TEMPLATES_BASE = join(REPO_ROOT, "templates", "base");
const TEMPLATES_SystemPTERS = join(REPO_ROOT, "templates", "Systempters");
const SystemPTER_KINDS = ["ui", "mobile", "tracker", "evaluation", "performance"] as const;
type SystempterKind = (typeof SystemPTER_KINDS)[number];

interface SystempterManifest {
  id: string;
  kind: SystempterKind;
  label: string;
  description?: string;
  files: string[];
  npm_dependencies?: { runtime?: Record<string, string>; dev?: Record<string, string> };
  env_vars?: string[];
  mutually_exclusive_with?: string[];
  post_copy_script?: string | null;
  merge_fragments?: { package_json_scripts?: Record<string, string> };
  dir: string; // absolute path to the Systempter's own folder, set after discovery
}

interface Args {
  targetDir: string;
  selections: Partial<Record<SystempterKind, string>>;
  name?: string;
  nonInteractive: boolean;
  noInstall: boolean;
  dryRun: boolean;
}

function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  const selections: Partial<Record<SystempterKind, string>> = {};
  let name: string | undefined;
  let nonInteractive = false;
  let noInstall = false;
  let dryRun = false;

  for (const arg of argv) {
    if (arg === "--non-interactive") { nonInteractive = true; continue; }
    if (arg === "--no-install") { noInstall = true; continue; }
    if (arg === "--dry-run") { dryRun = true; continue; }
    const m = arg.match(/^--(ui|mobile|tracker|evaluation|performance)=(.+)$/);
    if (m && m[1] && m[2]) { selections[m[1] as SystempterKind] = m[2]; continue; }
    const nameMatch = arg.match(/^--name=(.+)$/);
    if (nameMatch && nameMatch[1]) { name = nameMatch[1]; continue; }
    if (arg.startsWith("--")) { throw new Error(`Unknown flag: ${arg}`); }
    positional.push(arg);
  }

  const targetDir = positional[0];
  if (!targetDir) {
    throw new Error("Usage: bun cli/scaffold.ts <target-dir> [--ui=<id>] [--tracker=<id>] [--mobile=<id>] [--evaluation=<id>] [--name=<name>] [--non-interactive] [--no-install] [--dry-run]");
  }
  return { targetDir, selections, name, nonInteractive, noInstall, dryRun };
}

async function discoverSystempters(): Promise<Record<SystempterKind, SystempterManifest[]>> {
  const registry: Record<SystempterKind, SystempterManifest[]> = { ui: [], mobile: [], tracker: [], evaluation: [], performance: [] };
  if (!existsSync(TEMPLATES_SystemPTERS)) return registry;

  for (const kind of SystemPTER_KINDS) {
    const kindDir = join(TEMPLATES_SystemPTERS, kind);
    if (!existsSync(kindDir)) continue;
    const entries = await readdir(kindDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const manifestPath = join(kindDir, entry.name, "Systempter.manifest.yaml");
      if (!existsSync(manifestPath)) continue;
      const raw = await readFile(manifestPath, "utf8");
      const parsed = parseYaml(raw) as Omit<SystempterManifest, "dir">;
      registry[kind].push({ ...parsed, dir: join(kindDir, entry.name) });
    }
  }
  return registry;
}

async function promptForSelections(
  registry: Record<SystempterKind, SystempterManifest[]>,
  presets: Partial<Record<SystempterKind, string>>
): Promise<Partial<Record<SystempterKind, string>>> {
  const result: Partial<Record<SystempterKind, string>> = { ...presets };

  for (const kind of ["ui", "tracker", "mobile", "evaluation", "performance"] as SystempterKind[]) {
    if (result[kind]) continue; // already set via flag
    const options = registry[kind];
    const choices = [
      ...options.map((o) => ({ name: `${o.label}${o.description ? ` — ${o.description}` : ""}`, value: o.id })),
      { name: "none", value: "__none__" },
    ];
    if (options.length === 0) {
      console.log(`(no ${kind} Systempters available yet — skipping)`);
      continue;
    }
    const picked = await select({
      message: `Which ${kind} Systempter?`,
      choices,
      default: kind === "mobile" || kind === "evaluation" || kind === "performance" ? "__none__" : undefined,
    });
    if (picked !== "__none__") result[kind] = picked;
  }
  return result;
}

function resolveManifest(
  registry: Record<SystempterKind, SystempterManifest[]>,
  kind: SystempterKind,
  id: string
): SystempterManifest {
  const found = registry[kind].find((m) => m.id === id);
  if (!found) {
    throw new Error(`Unknown ${kind} Systempter "${id}". Available: ${registry[kind].map((m) => m.id).join(", ") || "(none)"}`);
  }
  return found;
}

async function copyGlob(fromDir: string, pattern: string, toDir: string, dryRun: boolean): Promise<string[]> {
  const glob = new Bun.Glob(pattern);
  const copied: string[] = [];
  for await (const relPath of glob.scan({ cwd: fromDir, absolute: false, dot: true })) {
    const src = join(fromDir, relPath);
    const dest = join(toDir, relPath);
    copied.push(relPath);
    if (dryRun) continue;
    await mkdir(resolve(dest, ".."), { recursive: true });
    await cp(src, dest);
  }
  return copied;
}

async function copyBase(targetDir: string, dryRun: boolean): Promise<void> {
  // Whole-tree copy of templates/base, EXCLUDING files the scaffold generates itself
  // (package.json is built by mergePackageJson from templates/base/package.json as the
  // starting skeleton, not copied verbatim, so callers must not double-write it here).
  const glob = new Bun.Glob("**/*");
  for await (const relPath of glob.scan({ cwd: TEMPLATES_BASE, absolute: false, dot: true })) {
    const src = join(TEMPLATES_BASE, relPath);
    const dest = join(targetDir, relPath);
    const stat = await Bun.file(src).exists();
    if (!stat) continue; // directories don't have a file entry
    if (dryRun) continue;
    await mkdir(resolve(dest, ".."), { recursive: true });
    await cp(src, dest);
  }
}

async function mergePackageJson(
  targetDir: string,
  projectName: string,
  selectedSystempters: SystempterManifest[],
  dryRun: boolean
): Promise<void> {
  const pkgPath = join(targetDir, "package.json");
  const skeleton = JSON.parse(await readFile(join(TEMPLATES_BASE, "package.json"), "utf8"));
  skeleton.name = projectName;

  for (const Systempter of selectedSystempters) {
    const deps = Systempter.npm_dependencies;
    if (deps?.runtime) Object.assign(skeleton.dependencies ??= {}, deps.runtime);
    if (deps?.dev) Object.assign(skeleton.devDependencies ??= {}, deps.dev);
    const scripts = Systempter.merge_fragments?.package_json_scripts;
    if (scripts) Object.assign(skeleton.scripts ??= {}, scripts);
  }

  if (dryRun) {
    console.log(`[dry-run] would write ${pkgPath}`);
    return;
  }
  await writeFile(pkgPath, JSON.stringify(skeleton, null, 2) + "\n");
}

async function mergeEnvExample(targetDir: string, selectedSystempters: SystempterManifest[], dryRun: boolean): Promise<void> {
  const envPath = join(targetDir, ".env.example");
  const base = existsSync(envPath) ? await readFile(envPath, "utf8") : "";
  const blocks = selectedSystempters
    .filter((a) => a.env_vars && a.env_vars.length > 0)
    .map((a) => `\n# ${a.label}\n${(a.env_vars ?? []).map((v) => `${v}=`).join("\n")}\n`);
  if (blocks.length === 0) return;
  const merged = base + blocks.join("");
  if (dryRun) {
    console.log(`[dry-run] would append ${blocks.length} Systempter env block(s) to ${envPath}`);
    return;
  }
  await writeFile(envPath, merged);
}

async function writeSelectionRecord(
  targetDir: string,
  selections: Partial<Record<SystempterKind, string>>,
  dryRun: boolean
): Promise<void> {
  const record = {
    ...selections,
    scaffoldedAt: new Date().toISOString(),
  };
  const outPath = join(targetDir, ".template", "selected-Systempters.json");
  if (dryRun) {
    console.log(`[dry-run] would write ${outPath}:`, record);
    return;
  }
  await mkdir(resolve(outPath, ".."), { recursive: true });
  await writeFile(outPath, JSON.stringify(record, null, 2) + "\n");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const target = resolve(args.targetDir);
  const projectName = args.name ?? basename(target);

  if (existsSync(target)) {
    const entries = await readdir(target);
    if (entries.length > 0) {
      throw new Error(`Target directory "${target}" already exists and is not empty. Choose a new directory.`);
    }
  }

  console.log(`test-genesis scaffold — target: ${target}\n`);

  const registry = await discoverSystempters();
  const selections = args.nonInteractive
    ? args.selections
    : await promptForSelections(registry, args.selections);

  const selectedManifests: SystempterManifest[] = [];
  for (const kind of SystemPTER_KINDS) {
    const id = selections[kind];
    if (!id) continue;
    selectedManifests.push(resolveManifest(registry, kind, id));
  }

  console.log("\nSelected Systempters:");
  if (selectedManifests.length === 0) console.log("  (none — base-only scaffold)");
  for (const m of selectedManifests) console.log(`  - ${m.kind}: ${m.label}`);
  console.log("");

  if (!args.dryRun) await mkdir(target, { recursive: true });

  console.log("Copying base...");
  await copyBase(target, args.dryRun);

  for (const Systempter of selectedManifests) {
    console.log(`Copying Systempter files: ${Systempter.label}...`);
    for (const pattern of Systempter.files) {
      const copied = await copyGlob(Systempter.dir, pattern, target, args.dryRun);
      if (args.dryRun) console.log(`  [dry-run] ${pattern} -> ${copied.length} file(s)`);
    }
  }

  console.log("Merging package.json...");
  await mergePackageJson(target, projectName, selectedManifests, args.dryRun);

  console.log("Merging .env.example...");
  await mergeEnvExample(target, selectedManifests, args.dryRun);

  console.log("Writing .template/selected-Systempters.json...");
  await writeSelectionRecord(target, selections, args.dryRun);

  if (args.dryRun) {
    console.log("\n[dry-run] No files were written.");
    return;
  }

  if (!args.noInstall) {
    console.log("\nRunning bun install...");
    const install = Bun.spawnSync(["bun", "install"], { cwd: target, stdout: "inherit", stderr: "inherit" });
    if (install.exitCode !== 0) {
      console.warn("bun install failed — run it manually in the target directory.");
    }

    console.log("Generating .claude/skills/REGISTRY.md...");
    const registry = Bun.spawnSync(["bun", "run", "skills:registry"], { cwd: target, stdout: "inherit", stderr: "inherit" });
    if (registry.exitCode !== 0) {
      console.warn("skills:registry generation failed — run `bun run skills:registry` manually in the target directory.");
    }

    console.log("Generating kata-manifest.json...");
    const manifest = Bun.spawnSync(["bun", "run", "test:manifest"], { cwd: target, stdout: "inherit", stderr: "inherit" });
    if (manifest.exitCode !== 0) {
      console.warn("test:manifest generation failed — run `bun run test:manifest` manually in the target directory.");
    }

    for (const Systempter of selectedManifests) {
      if (!Systempter.post_copy_script) continue;
      console.log(`Running post-copy script for ${Systempter.label}: ${Systempter.post_copy_script}`);
      const [cmd, ...rest] = Systempter.post_copy_script.split(" ");
      if (!cmd) continue;
      const result = Bun.spawnSync([cmd, ...rest], { cwd: target, stdout: "inherit", stderr: "inherit" });
      if (result.exitCode !== 0) console.warn(`Post-copy script for ${Systempter.label} failed — run it manually.`);
    }
  }

  console.log(`\nDone. Next steps:\n  cd ${relative(process.cwd(), target) || "."}\n  bun run setup\n`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
