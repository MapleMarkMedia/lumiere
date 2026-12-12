# Changelog

## 1.1.0

Built on top of the current Shopify draft theme (see ROLLOUT.md, "Baseline"). Every change is additive:
no setting id, block type, section file or locale key was renamed or removed, and no
`templates/*.json` or `config/settings_data.json` file is touched by a deploy.

### Added (optional)
- Cart drawer and cart page now show the subscription plan name on subscription lines, with the original price struck through when a plan discount applies. No existing setting or key changed.
- Predictive search in the header: suggestions for products, collections, pages, articles and search terms while typing, with arrow-key navigation, Escape to close the list, and a "Search for ..." shortcut. It uses Shopify's Predictive Search API through the new `predictive-search` section; if the API is unavailable the search box behaves as before. New locale keys under `general.search`.
- App blocks (`@app`) can now be added to: Blog posts, Booking banner, Contact form, Featured product, Gift card promo, Image with text, Media with content, Newsletter, Rich text, Video, and the Page, Blog and Article main sections. They render below the section content through the new `app-blocks` snippet. The footer is not included (it has three link-list settings, which Shopify does not allow alongside blocks, and removing them would break saved footers).
- New **Custom section** (`sections/section.liquid`): an empty canvas that takes any theme block or app block, with colour scheme, width, alignment, minimum height, background image with overlay and spacing settings.
- New theme-block library in `/blocks`, usable in the Custom section and nestable: Group (row/column, nestable), Heading, Text, Button, Image, Divider, Spacer, Video (upload, YouTube or Vimeo), Accordion with rows, Custom Liquid, Email signup, Social links, Payment icons, Product and Product grid. All are opt-in; no existing section or template changes.
- Product page is block-driven: vendor, title, price, star rating, description, variant picker, quantity, buy buttons (optional dynamic checkout), trust badges, text, collapsible tab, divider, custom Liquid and app blocks (`@app`), in any order. Product pages with no blocks render exactly as before from the existing section settings.
- Product cards have a "Card extras" slot (static block `product-card-extras`) in the collection, featured collection, search and recommendations sections. In the theme editor, select it and use Add block to put app blocks, a star rating (reads the standard `reviews.rating` / `reviews.rating_count` metafields) or a line of text on every card. Nothing renders until blocks are added; existing templates are unchanged.
- Customer account pages rebuilt as sections (`main-login`, `main-register`, `main-account`, `main-order`, `main-addresses`, `main-reset-password`, `main-activate-account`) with proper labels, error summaries, order history table with pagination, order detail, address book (add/edit/delete), password reset and account activation. New templates `customers/register`, `order`, `addresses`, `reset_password`, `activate_account`. New `customer.*` locale group; existing keys untouched.
- Sign-in page now has an in-page "Forgot password?" panel and optional guest checkout.
- Blog, search results and account lists are paginated (`pagination` snippet). Search results now also list pages and articles; the blog and search sections gain a per-page setting.
- Article comments (when enabled on the blog), with moderation notice and success/error messages.
- Newsletter and contact forms announce errors and success to screen readers.
- Beauty and salon retail kit, all optional and additive. New sections: Services menu, Team, Before and after, Clinical results, Ingredient spotlight, Routine builder, Press and awards, Location and hours (plus a shared `section-heading` snippet).
- Product page: new blocks Product highlights (labels and values accept dynamic sources), Benefit badges and Subscribe and save (selling plans). The Variant picker block shows colour swatches for options that have swatch data, with a setting to keep buttons, and shows the selected option name.
- Product cards: a `badge:Name` product tag shows as a badge (sold out and sale still take priority), and shade or colour options show swatch dots and a shade count.
- Cart drawer: free shipping progress bar, controlled by the new Theme settings > Cart > Free shipping threshold (0 hides it).
- New `beauty.*` locale group; existing keys untouched.
- Apps: new Theme settings > Apps group (space around app blocks, use theme font in app blocks, app accent colour shared as `--app-accent`). App blocks can now be added to the cart page, collection page, search results, collection list and hero banner. App blocks on the product page are spaced consistently and empty ones leave no gap.
- Apps: the theme now notices when an app adds to or changes the bag with its own request (bundles, upsells, deposits) and refreshes the bag drawer, the bag count and the cart page. It also listens for the common `cart:refresh` and `cart:updated` events and fires `lumiere:cart:updated` on the document.
- Team, Ingredient spotlight and Routine builder grids now centre an incomplete last row, matching the product grids.
- Cart page: the empty-bag message and button now use the existing `cart.general.empty` and `cart.general.shop_link` locale keys (same default text).

### Fixed
- Product cards: shade dots no longer shrink to slivers when the shade count wraps.
- Contrast: with a light first colour scheme, small gold labels (eyebrows, vendor names, blog tags) and caption brown text now use deeper tones (`--gold-text`, `--bark`) so they reach the WCAG AA 4.5:1 ratio. With a dark first scheme nothing changes.
- Contrast: active and hover menu links, testimonial stars and credit lines, and the footer copyright line were below the WCAG AA ratio with the default colours. They are darker (or lighter on dark footers) now; the header hover colour setting still overrides the menu colour.
- Fixed three Liquid errors that were in the theme before: `truncate_words` in Featured product (now `strip_html | truncatewords`), the non-existent `iif` filter in Video, and the non-existent `qr_code` filter on the gift card page. The gift card page now outputs a `data-identifier` hook for a QR script instead of an error; no QR image is drawn until a QR script is added.
- Product page: adding a block that is not a core block (for example an app block, text, highlights or badges) no longer hides the default title, price, quantity and add to bag. The default layout stays and the new blocks appear below it. Adding any core block (title, price, buy buttons and so on) switches to the full block layout as before.
- The Custom section and its blocks now load their CSS from explicit asset files (`section-custom.css`, `block-*.css`) instead of inline stylesheet tags, which Shopify did not load on the pages tested.
- Collection filters, sorting and pagination no longer reload the page: the product area, filter chips, result count and filter panel are re-rendered in place (Section Rendering API), the panel keeps its open groups, scroll position and keyboard focus, the browser Back button steps through filter states, and any failure falls back to a normal page load.
- Product gallery: thumbnails mark the current image for assistive tech and move with the arrow keys, images can be swiped on touch screens, and the image opens in a full-screen view (zoom button or click) with previous/next and Escape. Labels come from the locale file.
- Cart drawer did not refresh after adding an item: it asked the Section Rendering API for a `cart-drawer` section that did not exist, so the drawer could show stale contents. Added `sections/cart-drawer.liquid`. The drawer now also shows a busy state, ignores double clicks, restores keyboard focus after each change, shows Shopify's own error (for example stock limits) and takes its wording from the locale file.
- Cart page quantity buttons were broken: the product-page quantity handler also fired on them, so minus did nothing and plus added two. The cart page now updates in place instead of reloading, combines quick repeated clicks, and accepts typed quantities.
- Slideshow: autoplay can be paused (pause/play button), stops on hover and keyboard focus, never starts for visitors who prefer reduced motion, supports swipe and arrow keys, hides inactive slides from keyboard and screen readers, and follows the block being edited in the theme editor. Replaces the per-section inline script.
- Carousel: each section's arrows only scroll that section (with two carousels on a page every arrow used to scroll twice), arrows disable at the ends, arrow keys scroll, and the labels come from the locale file.
- Product variant selection did nothing: the selector JS needed data attributes the markup never set, so the cart always received the first variant. Variant, price, button state, gallery image and `?variant=` now update, and quantity/variant controls can sit outside the form.
- Theme-wide colours: the first colour scheme now also sets the page background, surfaces, borders, body text and header background outside scheme sections, so changing it no longer leaves the header, product page, cart and collection pages on the old warm palette.
- Theme settings > Buttons (`button_primary_bg`, `button_primary_text`) were not used anywhere; primary buttons outside colour-scheme sections now use them (defaults match the previous look).
- Collection filters did nothing: the panel had no `<form>` so the checkboxes could not submit. Rebuilt as a working form with active-filter chips, clear all, colour swatches (from Search & Discovery swatches), size pills, styled price fields, show-more on long lists, and a drawer on mobile. New optional section settings: filter layout, panel background, text and accent colours.
- Product cards follow the colour scheme (card surface, title, price, vendor, add button) and product images fill the card media area (the image link was inline, leaving grey bars).
- Product grids centre an incomplete last row instead of left-aligning it (collection, featured collection, search, recommendations, blog). Column counts and breakpoints are unchanged.
- Colour schemes now recolour text: eyebrow labels (and their lines), hero heading and sub-text, outline buttons, section sub-text, rich text and links, stats, feature lists, booking banner and footer text follow the scheme's Text and Secondary button / link colours. Previously these used fixed brand browns, so editing a scheme's Text colour had no effect. No setting ids changed; sections with the default light scheme show slightly darker text (scheme Text default #2C2420 instead of #5C4A35).
- Contact form, gift card page and empty collection list showed "Translation missing": 15 locale keys added.
- Gift card page applied `money`/`date` filters to the wrong value (title, remaining balance, expiry).
- Overlay close handler re-entered itself (stack overflow) when closing the menu or cart.
- `lumiere.js` is now loaded with `defer` (was render-blocking).
- Added `sections/apps.liquid` so templates that use the `apps` section type (app blocks, e.g. an Instagram feed) resolve.

### Added (all optional, nothing changes until a merchant uses them)
- Header: three optional colour settings (`header_bg`, `header_text`, `header_accent`) for the header background, logo/menu/icon colour and menu hover colour.
- Hero banner: optional "Review card" block (stars, rating line, quote, card/text/star colours). Sections without the block keep rendering the card from the existing `show_float_card` / `rating_line` / `rating_quote` settings.

### Accessibility (WCAG 2.1 AA)
- `prefers-reduced-motion` support.
- Off-screen menu, search bar and cart drawer are `inert` while closed (no focus on hidden controls).
- About 35 hardcoded English labels moved to `locales/en.default.json` (`accessibility.*`, `navigation.*`,
  `cart.general.continue_shopping`) with unchanged default text, including the slideshow and video sections.
- `aria-controls` added to the search and cart toggles.

### Tooling
- `scripts/rollout.mjs`: backup, merge-safe package, safety gates, push, verify, rollback.
- `scripts/check.mjs`, `.shopifyignore`, `ROLLOUT.md`.

### Known, not changed
- `templates/gift_card.liquid` uses a non-existent `qr_code` filter; `sections/featured-product.liquid` and
  `sections/video.liquid` use unknown filters; `sections/main-blog.liquid` images lack width/height.
