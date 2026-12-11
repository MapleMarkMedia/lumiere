# Rolling out theme updates without touching merchant settings

## The model

| Owned by | Files | On update |
|---|---|---|
| **This repo (code)** | `assets/`, `layout/`, `sections/*.liquid`, `snippets/`, `templates/*.liquid`, `config/settings_schema.json` | replaced |
| **The merchant (data)** | `config/settings_data.json`, `templates/**/*.json`, `sections/*.json` | re-uploaded **unchanged from the live theme** |
| **Shared** | `locales/*.json` | live text wins; only **new keys** are added |

`scripts/rollout.mjs` enforces this. It never copies merchant data *from* the repo; it pulls the live
theme, overlays the merchant files on top of your new code, and pushes with `--nodelete`.

## One-time setup

```powershell
npm install -g @shopify/cli@latest      # 3.92+ works
shopify auth logout; shopify theme list --store <shop>.myshopify.com    # logs in, shows theme ids
```

## Every update (3 commands)

```powershell
# 1. Dry run – no store changes. Shows the safety report. (add --live-dir <copy> to run offline)
node scripts/rollout.mjs deploy --store <shop>.myshopify.com --theme <LIVE_ID> --dry-run

# 2. Preview on real settings – creates an UNPUBLISHED copy carrying the live data. Review it in the admin.
node scripts/rollout.mjs preview --store <shop>.myshopify.com --theme "Lumiere 1.1 preview" --from-theme <LIVE_ID>

# 3. Ship – backs up live, pushes, then verifies merchant data is identical to the backup.
node scripts/rollout.mjs deploy --store <shop>.myshopify.com --theme <LIVE_ID>
```

Roll back (the backup path is printed by `deploy`; backups live in `.rollout/backups/`):

```powershell
node scripts/rollout.mjs rollback --store <shop>.myshopify.com --theme <LIVE_ID> --backup .rollout\backups\<folder>
```

## What blocks a deploy (nothing is pushed)

- A section type, block type, section/block setting id or global setting id that exists on the live theme
  is missing from the update (rename = removal).
- A live template uses a section or block type that no longer exists.
- `scripts/check.mjs` fails: invalid JSON/schema, duplicate ids, or a `| t` key missing from `en.default.json`.

`FYI` lines in the report list settings merchants saved that no schema declares (pre-existing). They are
left untouched.

## Rules for maintainers (what "non-destructive" means in practice)

1. **Never rename or delete** a setting id, block type, section file name or locale key. Add new ones; if
   something must go, keep the id in the schema, mark the label `(deprecated)` and stop using it.
2. New capabilities are **opt-in**: new settings with defaults that reproduce current behaviour.
3. Don't edit `templates/*.json`, `config/settings_data.json` or `sections/*.json` to ship features. They are
   defaults for *new* installs only; the rollout never pushes them over a live store.
4. Text lives in settings or `locales/en.default.json`, not in Liquid. Dynamic content comes from settings,
   blocks or metafields.
5. Run `node scripts/check.mjs --baseline-ref <live-branch>` before committing; it fails if any locale key vanished.

## Baseline: the repo must match what is deployed

This repo had drifted from the real theme (the Shopify draft has ~14 more sections, a colour-scheme system and
header/announcement settings that the old repo lacked). Version 1.1.0 was rebuilt on a pull of that draft.
Deploying from a stale repo is exactly what the safety gates are there to stop. Before each release:

1. `shopify theme pull --store <shop> --theme <LIVE_ID> --only "sections/*" --only "snippets/*" --only "assets/*" --only "layout/*" --only "config/settings_schema.json"`
   into a scratch folder and diff it against the repo (the rollout report also lists "Code that differs from live").
2. Fold any admin-side code edits into the repo first, then release.

## Git branches: read this before committing

- `main` has a `post-commit` hook that **pushes and auto-merges `main` into `jerah-beauty`** (the live client
  branch). If `jerah-beauty` is connected to the store through Shopify's GitHub integration, every commit to
  `main` deploys, with no preview and no merchant-data guard. **Recommendation:** delete
  `.git/hooks/post-commit`, deploy only with the script above, and work on feature branches.
- `jerah-beauty` holds the live client's editor-saved JSON; do not merge code branches into it.
