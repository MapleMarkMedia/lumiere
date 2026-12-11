#!/usr/bin/env node
/**
 * Non-destructive theme rollout.  No dependencies; needs Node 18+ and Shopify CLI (3.x).
 *
 *   node scripts/rollout.mjs preview  --store <shop>.myshopify.com --theme "Lumiere preview"
 *   node scripts/rollout.mjs deploy   --store <shop>.myshopify.com --theme <live-theme-id>
 *   node scripts/rollout.mjs rollback --store <shop>.myshopify.com --theme <id> --backup <dir>
 *   node scripts/rollout.mjs stage    --live-dir <path-to-a-live-theme-copy>     (offline)
 *
 * Options:  --dry-run   build + report, never push        --yes   skip the confirmation prompt
 *
 * HOW MERCHANT DATA IS PROTECTED
 *   Code (liquid, css, js, schemas) comes from this repo. Merchant-owned data comes from the
 *   LIVE theme and is re-uploaded unchanged:
 *     - config/settings_data.json           (all Theme Editor global settings + colour schemes)
 *     - templates/**.json, sections/*.json  (page layouts, section order, blocks, section groups)
 *     - locales/*.json                      (merged: live values win, only NEW keys are added)
 *   Then we push with --nodelete, so files that exist only on the live theme are never removed.
 *
 * SAFETY GATES (deploy aborts, nothing is pushed, if any fails)
 *   1. A full backup of the live theme is pulled first (rollback = push it back).
 *   2. The update must not remove any section type, block type, section setting id, block
 *      setting id, or global setting id that exists in the live theme's schemas.
 *   3. Every section/block type used by live templates must still exist.
 *   4. After pushing, merchant-owned files are pulled again and compared with the backup.
 */
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const THEME_DIRS = ['assets', 'blocks', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates'];
const WORK = join(ROOT, '.rollout');

// ───────────────────────── helpers ─────────────────────────
const BANNER = /^\s*\/\*[\s\S]*?\*\/\s*/;
const parseJson = (text) => JSON.parse(text.replace(/^﻿/, '').replace(BANNER, ''));
const read = (p) => readFileSync(p, 'utf8');
const posix = (p) => p.replaceAll('\\', '/');
const log = (...a) => console.log(...a);
const die = (m) => { console.error(`\n✖ ${m}`); process.exit(1); };

function walk(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    statSync(p).isDirectory() ? walk(p, base, out) : out.push(posix(relative(base, p)));
  }
  return out;
}

const stable = (v) => JSON.stringify(v, (_, x) =>
  x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x);

function args() {
  const [cmd, ...rest] = process.argv.slice(2);
  const o = { cmd, flags: new Set() };
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith('--')) continue;
    const k = rest[i].slice(2);
    if (rest[i + 1] && !rest[i + 1].startsWith('--')) o[k] = rest[++i]; else o.flags.add(k);
  }
  return o;
}

function shopify(argv) {
  const q = (a) => (process.platform === 'win32' && /[\s&|<>^"]/.test(a) ? `"${a.replaceAll('"', '\\"')}"` : a);
  log(`\n$ shopify ${argv.join(' ')}`);
  const r = spawnSync('shopify', argv.map(q), { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) die(`shopify ${argv[0]} ${argv[1]} failed (exit ${r.status}).`);
}

async function confirm(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question(`${question} Type "deploy" to continue: `)).trim();
  rl.close();
  return a === 'deploy';
}

// ───────────────────────── merchant-owned files ─────────────────────────
const isMerchantJson = (f) =>
  f === 'config/settings_data.json' ||
  /^templates\/.+\.json$/.test(f) ||
  /^sections\/[^/]+\.json$/.test(f);
const isLocale = (f) => /^locales\/[^/]+\.json$/.test(f) && !f.endsWith('.schema.json');

function deepMergeKeepLive(live, repo) {
  // live wins everywhere; keys only present in repo are added.
  if (live && typeof live === 'object' && repo && typeof repo === 'object' && !Array.isArray(live)) {
    const out = { ...live };
    for (const k of Object.keys(repo)) out[k] = k in live ? deepMergeKeepLive(live[k], repo[k]) : repo[k];
    return out;
  }
  return live;
}

function schemaOf(liquidSrc) {
  const m = liquidSrc.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/);
  return m ? JSON.parse(m[1]) : null;
}
const settingIds = (arr = []) => arr.filter((s) => s.id).map((s) => s.id);

// ───────────────────────── build the merge-safe package ─────────────────────────
function stage(liveDir, stageDir, report) {
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });
  for (const d of THEME_DIRS) if (existsSync(join(ROOT, d))) cpSync(join(ROOT, d), join(stageDir, d), { recursive: true });

  const liveFiles = walk(liveDir);
  const repoFiles = new Set(walk(stageDir));

  // 1. overlay merchant-owned JSON from live
  for (const f of liveFiles.filter(isMerchantJson)) {
    if (!repoFiles.has(f)) continue; // live-only file: leave alone (we never delete it)
    mkdirSync(dirname(join(stageDir, f)), { recursive: true });
    cpSync(join(liveDir, f), join(stageDir, f));
    report.kept.push(f);
  }
  // 1b. live-only code (e.g. a section created in the admin or by Shopify's AI): keep it, so templates that
  //     use it still resolve. Re-uploaded unchanged; never deleted.
  for (const f of liveFiles.filter((x) => /^(sections|blocks|snippets)\/.+\.liquid$/.test(x))) {
    if (repoFiles.has(f)) continue;
    mkdirSync(dirname(join(stageDir, f)), { recursive: true });
    cpSync(join(liveDir, f), join(stageDir, f));
    report.liveOnly.push(f);
  }
  // 1c. code that exists in both but differs: the deploy will overwrite the live copy with this repo's version
  const norm = (t) => t.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trim();
  for (const f of liveFiles.filter((x) => /^(sections|snippets|layout|blocks)\/.+\.liquid$|^assets\/.+\.(css|js)$/.test(x))) {
    if (!repoFiles.has(f)) continue;
    if (norm(read(join(liveDir, f))) !== norm(read(join(ROOT, f)))) report.codeDiffers.push(f);
  }
  // 2. merge locales: live values win, add only new keys
  for (const f of liveFiles.filter(isLocale)) {
    if (!repoFiles.has(f)) continue;
    const liveText = read(join(liveDir, f));
    const live = parseJson(liveText);
    const repo = parseJson(read(join(stageDir, f)));
    const merged = deepMergeKeepLive(live, repo);
    if (stable(merged) === stable(live)) { writeFileSync(join(stageDir, f), liveText); continue; }
    const banner = liveText.match(BANNER)?.[0] ?? '';
    writeFileSync(join(stageDir, f), `${banner}${JSON.stringify(merged, null, 2)}\n`);
    report.localeAdded.push(f);
  }
  return { liveFiles };
}

// ───────────────────────── safety gates ─────────────────────────
function gates(liveDir, stageDir, report) {
  const problems = [];
  const liveSections = new Map();
  const stageSections = new Map();
  for (const [dir, map] of [[liveDir, liveSections], [stageDir, stageSections]]) {
    for (const f of walk(join(dir, 'sections')).filter((x) => x.endsWith('.liquid'))) {
      try { map.set(f.replace('.liquid', ''), schemaOf(read(join(dir, 'sections', f)))); }
      catch (e) { problems.push(`Cannot parse schema of ${dir === liveDir ? 'LIVE' : 'NEW'} sections/${f}: ${e.message}`); }
    }
  }
  // Gate 2: no id/type removed relative to the live theme
  for (const [name, live] of liveSections) {
    if (!live) continue;
    const next = stageSections.get(name);
    if (next === undefined) { problems.push(`Section "${name}" exists live but not in this update (would be orphaned).`); continue; }
    if (!next) continue;
    for (const id of settingIds(live.settings)) if (!settingIds(next.settings).includes(id)) problems.push(`sections/${name}: setting id "${id}" removed/renamed.`);
    const nextBlocks = new Map((next.blocks || []).map((b) => [b.type, b]));
    for (const b of live.blocks || []) {
      const nb = nextBlocks.get(b.type);
      if (!nb) { problems.push(`sections/${name}: block type "${b.type}" removed/renamed.`); continue; }
      for (const id of settingIds(b.settings)) if (!settingIds(nb.settings).includes(id)) problems.push(`sections/${name}: block "${b.type}" setting id "${id}" removed/renamed.`);
    }
  }
  const liveGlobal = join(liveDir, 'config/settings_schema.json');
  if (existsSync(liveGlobal)) {
    const ids = (f) => parseJson(read(f)).flatMap((g) => settingIds(g.settings));
    const nextIds = new Set(ids(join(stageDir, 'config/settings_schema.json')));
    for (const id of ids(liveGlobal)) if (!nextIds.has(id)) problems.push(`config/settings_schema.json: global setting id "${id}" removed/renamed.`);
  }
  // Gate 3: live templates must only use section/block types that still exist
  for (const f of walk(stageDir).filter((x) => /^(templates\/.+|sections\/[^/]+)\.json$/.test(x))) {
    let tpl; try { tpl = parseJson(read(join(stageDir, f))); } catch (e) { problems.push(`${f}: invalid JSON (${e.message})`); continue; }
    for (const [sid, sec] of Object.entries(tpl.sections || {})) {
      if (!sec.type) continue;
      const schema = stageSections.get(sec.type);
      if (schema === undefined) { problems.push(`${f}: section "${sid}" uses type "${sec.type}" which does not exist.`); continue; }
      const allowed = new Set((schema?.blocks || []).map((b) => b.type));
      for (const [bid, blk] of Object.entries(sec.blocks || {})) {
        if (blk.type && !allowed.has(blk.type) && !allowed.has('@app') && !String(blk.type).startsWith('shopify://apps/')) problems.push(`${f}: section "${sid}" block "${bid}" uses removed type "${blk.type}".`);
      }
      // informational: settings saved by the merchant that the schema does not declare (pre-existing orphans)
      const declared = new Set(settingIds(schema?.settings));
      for (const k of Object.keys(sec.settings || {})) if (!declared.has(k)) report.orphans.push(`${f} → ${sid}.${k}`);
    }
  }
  return problems;
}

// ───────────────────────── commands ─────────────────────────
function themeVersion() {
  try { return parseJson(read(join(ROOT, 'config/settings_schema.json'))).find((g) => g.name === 'theme_info')?.theme_version ?? '?'; } catch { return '?'; }
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

async function main() {
  const o = args();
  if (!['stage', 'preview', 'deploy', 'rollback'].includes(o.cmd)) die('Usage: rollout.mjs <stage|preview|deploy|rollback> [--store s] [--theme t] [--live-dir d] [--dry-run] [--yes]');
  const dry = o.flags.has('dry-run') || o.cmd === 'stage';
  const stageDir = join(WORK, 'stage');

  if (o.cmd === 'rollback') {
    if (!o.backup || !o.store || !o.theme) die('rollback needs --store, --theme and --backup <dir>');
    if (!o.flags.has('yes') && !(await confirm(`Push backup ${o.backup} to theme ${o.theme}.`))) die('Aborted.');
    return shopify(['theme', 'push', '--path', resolve(o.backup), '--store', o.store, '--theme', o.theme, '--allow-live']);
  }

  // 0. repo must be sane
  const chk = spawnSync(process.execPath, [join(ROOT, 'scripts/check.mjs')], { stdio: 'inherit' });
  if (chk.status !== 0) die('scripts/check.mjs failed — fix the errors above first.');

  // 1. get live copy (backup)
  let liveDir = o['live-dir'] ? resolve(o['live-dir']) : null;
  const backupDir = join(WORK, 'backups', `${(o.theme ?? 'live').replace(/[^\w.-]+/g, '_')}-${stamp()}`);
  if (!liveDir) {
    if (!o.store || !o.theme) die('--store and --theme are required (or use --live-dir for an offline run).');
    if (o.cmd === 'preview' && !/^\d+$/.test(o['from-theme'] ?? '')) die('preview needs --from-theme <live theme id> so the preview carries your real settings.');
    mkdirSync(backupDir, { recursive: true });
    shopify(['theme', 'pull', '--path', backupDir, '--store', o.store, '--theme', o.cmd === 'preview' ? o['from-theme'] : o.theme, '--force']);
    liveDir = backupDir;
    log(`\n✔ Backup of live theme saved to ${backupDir}`);
  }

  // 2. stage + gates
  const report = { kept: [], localeAdded: [], orphans: [], liveOnly: [], codeDiffers: [] };
  stage(liveDir, stageDir, report);
  const problems = gates(liveDir, stageDir, report);

  log(`\n── Rollout report (theme version ${themeVersion()}) ──`);
  log(`Merchant files preserved unchanged (${report.kept.length}): ${report.kept.join(', ') || '—'}`);
  log(`Locale files with NEW keys merged in (live text untouched): ${report.localeAdded.join(', ') || '—'}`);
  if (report.liveOnly.length) log(`Live-only code kept (created in the admin/AI, not in this repo): ${report.liveOnly.join(', ')}`);
  if (report.codeDiffers.length) log(`Code that differs from live and WILL BE OVERWRITTEN (check nothing client-specific is lost):\n  ${report.codeDiffers.join('\n  ')}`);
  if (report.orphans.length) log(`Pre-existing saved settings with no schema entry (not touched, FYI): \n  ${[...new Set(report.orphans)].join('\n  ')}`);
  if (problems.length) {
    log('\nBLOCKED — this update would break existing merchant data:');
    problems.forEach((p) => log(`  ✖ ${p}`));
    die('Nothing was pushed. Restore the removed ids/types (or add a migration) and run again.');
  }
  log('✔ Safety gates passed: no setting/block/section ids removed, all live templates still resolve.');
  if (dry) return log(`\nDry run: package built at ${stageDir} — nothing pushed.`);

  // 3. push
  if (o.cmd === 'deploy' && !o.flags.has('yes') && !(await confirm(`Push to theme ${o.theme} on ${o.store}.`))) die('Aborted.');
  if (o.cmd === 'preview') shopify(['theme', 'push', '--path', stageDir, '--store', o.store, '--unpublished', '--theme', o.theme]);
  else shopify(['theme', 'push', '--path', stageDir, '--store', o.store, '--theme', o.theme, '--nodelete', '--allow-live']);

  // 4. verify merchant files unchanged
  if (o.cmd === 'deploy') {
    const verifyDir = join(WORK, 'verify');
    rmSync(verifyDir, { recursive: true, force: true });
    mkdirSync(verifyDir, { recursive: true });
    shopify(['theme', 'pull', '--path', verifyDir, '--store', o.store, '--theme', o.theme, '--force']);
    const bad = [];
    for (const f of report.kept) {
      const a = join(liveDir, f); const b = join(verifyDir, f);
      if (!existsSync(b) || stable(parseJson(read(a))) !== stable(parseJson(read(b)))) bad.push(f);
    }
    if (bad.length) die(`VERIFY FAILED — changed after push: ${bad.join(', ')}. Roll back with: node scripts/rollout.mjs rollback --store ${o.store} --theme ${o.theme} --backup "${backupDir}"`);
    log(`\n✔ Verified: ${report.kept.length} merchant data file(s) identical to the pre-update backup.`);
    log(`  Rollback if needed: node scripts/rollout.mjs rollback --store ${o.store} --theme ${o.theme} --backup "${backupDir}"`);
  }
}

main().catch((e) => die(e.stack || e.message));
