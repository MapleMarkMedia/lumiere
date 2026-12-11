#!/usr/bin/env node
/**
 * Local theme sanity check. No dependencies, no network.
 *   node scripts/check.mjs
 *
 * Verifies: JSON files parse, every {% schema %} block is valid JSON, setting IDs are
 * unique per section, locale keys used with `| t` exist in en.default.json, and the
 * locale file has not lost keys compared with a reference (git ref or file) if given:
 *   node scripts/check.mjs --baseline-ref jerah-beauty
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

export function parseShopifyJson(text) {
  // Shopify-generated JSON files start with a /* ... */ banner comment.
  return JSON.parse(text.replace(/^﻿/, '').replace(/^\s*\/\*[\s\S]*?\*\/\s*/, ''));
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (['.git', 'scripts', 'node_modules'].includes(name) || name.startsWith('.')) continue;
    const p = join(dir, name);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}

const rel = (p) => relative(ROOT, p).replaceAll('\\', '/');
const files = walk(ROOT);

// 1. JSON files
for (const f of files.filter((f) => f.endsWith('.json'))) {
  try { parseShopifyJson(readFileSync(f, 'utf8')); } catch (e) { err(`${rel(f)}: invalid JSON (${e.message})`); }
}

// 2. Section schemas
for (const f of files.filter((f) => /\/sections\/[^/]+\.liquid$/.test(f.replaceAll('\\', '/')))) {
  const src = readFileSync(f, 'utf8');
  const m = src.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/);
  if (!m) { warn(`${rel(f)}: no {% schema %}`); continue; }
  let schema;
  try { schema = JSON.parse(m[1]); } catch (e) { err(`${rel(f)}: invalid schema JSON (${e.message})`); continue; }
  const ids = (schema.settings || []).filter((s) => s.id).map((s) => s.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) err(`${rel(f)}: duplicate setting ids ${[...new Set(dup)].join(', ')}`);
  const types = (schema.blocks || []).map((b) => b.type);
  const dupT = types.filter((t, i) => types.indexOf(t) !== i);
  if (dupT.length) err(`${rel(f)}: duplicate block types ${[...new Set(dupT)].join(', ')}`);
}

// 3. Locale coverage
const localePath = join(ROOT, 'locales/en.default.json');
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) =>
  v && typeof v === 'object' && !Object.keys(v).every((x) => ['zero', 'one', 'two', 'few', 'many', 'other'].includes(x))
    ? flat(v, `${p}${k}.`) : [`${p}${k}`]);
let defined = new Set();
if (existsSync(localePath)) {
  const loc = parseShopifyJson(readFileSync(localePath, 'utf8'));
  defined = new Set(flat(loc));
  for (const f of files.filter((f) => /\.(liquid|js)$/.test(f))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/['"]([a-z_]+(?:\.[a-z_0-9]+)+)['"]\s*\|\s*t\b/g)) {
      if (!defined.has(m[1])) err(`${rel(f)}: locale key "${m[1]}" missing from locales/en.default.json`);
    }
  }
}

// 4. Optional: no locale key may disappear versus a baseline git ref (non-destructive rule)
const refIdx = process.argv.indexOf('--baseline-ref');
if (refIdx > -1 && process.argv[refIdx + 1]) {
  try {
    const old = parseShopifyJson(execFileSync('git', ['show', `${process.argv[refIdx + 1]}:locales/en.default.json`], { cwd: ROOT, encoding: 'utf8' }));
    for (const k of flat(old)) if (!defined.has(k)) err(`locale key removed vs ${process.argv[refIdx + 1]}: ${k}`);
  } catch (e) { warn(`baseline check skipped: ${e.message.split('\n')[0]}`); }
}

warns.forEach((w) => console.warn('WARN ', w));
errors.forEach((e) => console.error('ERROR', e));
console.log(`\ncheck: ${files.length} files scanned, ${errors.length} error(s), ${warns.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
