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

## Git branches: read this before committing

- `main` has a `post-commit` hook that **pushes and auto-merges `main` into `jerah-beauty`** (the live client
  branch, which Shopify writes editor changes into). If `jerah-beauty` is connected to the store through
  Shopify's GitHub integration, every commit to `main` deploys, with no preview and no merchant-data guard.
  **Recommendation:** delete `.git/hooks/post-commit` and deploy only with the script above. Until then, work
  on a branch (this update is on `update/non-destructive-rollout`) so the hook does not fire.
- `main` and `jerah-beauty` differ in `templates/index.json`, `templates/product.json`,
  `config/settings_data.json` (merchant data) and `sections/footer.liquid` (now aligned with the live footer).
  `main`'s `templates/product.json` has no blocks, so a *fresh* install would show an empty product info
  column; copy the block list from the live file when onboarding a new store.

## Carried-over live customisations (kept as-is, candidates to become settings)

- Footer: text colour is forced to `#2C2420 !important` and a "Built by MapleSolutions" credit is appended.
- `templates/index.json` stores `color_scheme` / `padding_*` for sections whose schemas do not declare them,
  and `color_scheme` settings exist without a `color_scheme_group` or CSS. They are inert today; the rollout
  leaves the saved values alone.
