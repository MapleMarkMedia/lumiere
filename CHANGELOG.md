# Changelog

## 1.1.0

Every change is additive. No setting id, block type, section file or locale key was renamed or removed.
No `templates/*.json` or `config/settings_data.json` file was modified.

### Fixed
- Contact form, gift card page and empty collection list showed "Translation missing": 15 locale keys added.
- Gift card page applied `money`/`date` filters to the translated string instead of the value (balance, title, expiry).
- Header showed a hardcoded "Free shipping over $75 · Use code LUMIERE10" bar when the announcement text was blank.
- Overlay close handler re-entered itself (stack overflow) when closing the menu or cart.
- Removed a dead, unescaped `settings.custom_css` output from `layout/theme.liquid`.
- Added `sections/apps.liquid` so the existing `apps` section in `templates/index.json` (Instagram feed app block) resolves.

### Accessibility (WCAG 2.1 AA)
- `prefers-reduced-motion` support (animations, reveal, marquee).
- Product tabs rebuilt as an ARIA tabs widget with arrow/Home/End keys, no inline script/styles, readable inactive-tab contrast.
- Off-screen menu, search bar and cart drawer are now `inert` while closed (no focus on hidden controls).
- About 30 hardcoded English labels moved to `locales/en.default.json` (`accessibility.*`, `cart.general.*`, `navigation.*`) with unchanged default text.
- `aria-controls` added to search and cart toggles.

### Compatibility
- Footer schema now includes `logo_invert` and `color_scheme` (already saved on the live theme).

### Tooling
- `scripts/rollout.mjs` (backup → merge-safe package → gates → push → verify → rollback), `scripts/check.mjs`,
  `.shopifyignore`, `ROLLOUT.md`.
