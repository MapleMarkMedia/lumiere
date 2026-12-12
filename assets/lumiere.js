/* ============================================================
   LUMIÈRE THEME — lumiere.js
   ============================================================ */

(function () {
  'use strict';

  /* ── HELPERS ── */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const on = (el, ev, fn, opts) => el && el.addEventListener(ev, fn, opts);
  const off = (el, ev, fn) => el && el.removeEventListener(ev, fn);
  /* Hide/show a panel for both assistive tech and keyboard users (aria-hidden + inert). */
  const setHidden = (el, hidden) => {
    if (!el) return;
    el.setAttribute('aria-hidden', hidden ? 'true' : 'false');
    if (hidden) el.setAttribute('inert', ''); else el.removeAttribute('inert');
  };

  /* ── TOAST ── */
  const Toast = {
    el: null,
    timer: null,
    init() { this.el = $('#LumiereToast'); },
    show(msg, duration = 3000) {
      if (!this.el) return;
      this.el.textContent = msg;
      this.el.classList.add('is-visible');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.el.classList.remove('is-visible'), duration);
    }
  };

  /* ── OVERLAY ── */
  const Overlay = {
    el: null,
    callbacks: [],
    init() {
      this.el = $('#LumiereOverlay');
      on(this.el, 'click', () => this.close());
    },
    open(onClose) {
      this.el.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      if (onClose) this.callbacks.push(onClose);
    },
    close() {
      this.el.classList.remove('is-open');
      document.body.style.overflow = '';
      const callbacks = this.callbacks;
      this.callbacks = [];
      callbacks.forEach(fn => fn());
    }
  };

  /* ── FOCUS TRAP ── */
  function trapFocus(el) {
    const focusable = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', el);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    function handler(e) {
      if (e.key !== 'Tab') return;
      if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
    on(el, 'keydown', handler);
    return () => off(el, 'keydown', handler);
  }

  /* ── ESCAPE KEY ── */
  on(document, 'keydown', e => {
    if (e.key !== 'Escape') return;
    MobileNav.close();
    CartDrawer.close();
    SearchBar.close();
  });

  /* ── HEADER ── */
  const Header = {
    el: null,
    init() {
      this.el = $('#SiteHeader');
      this.onScroll();
      on(window, 'scroll', () => this.onScroll(), { passive: true });
    },
    onScroll() {
      if (!this.el) return;
      this.el.classList.toggle('is-scrolled', window.scrollY > 10);
    }
  };

  /* ── MOBILE NAV ── */
  const MobileNav = {
    nav: null,
    toggle: null,
    close_btn: null,
    releaseFocus: null,
    init() {
      this.nav = $('#MobileNav');
      this.toggle = $('#MenuToggle');
      this.close_btn = $('#MobileNavClose');
      on(this.toggle, 'click', () => this.isOpen() ? this.close() : this.open());
      on(this.close_btn, 'click', () => this.close());
    },
    isOpen() { return this.nav && this.nav.classList.contains('is-open'); },
    open() {
      if (!this.nav) return;
      this.nav.classList.add('is-open');
      setHidden(this.nav, false);
      this.toggle.setAttribute('aria-expanded', 'true');
      this.toggle.classList.add('is-open');
      Overlay.open(() => this.close());
      this.releaseFocus = trapFocus(this.nav);
      this.nav.querySelector('a, button') && this.nav.querySelector('a, button').focus();
    },
    close() {
      if (!this.nav) return;
      this.nav.classList.remove('is-open');
      setHidden(this.nav, true);
      this.toggle.setAttribute('aria-expanded', 'false');
      this.toggle.classList.remove('is-open');
      Overlay.close();
      if (this.releaseFocus) { this.releaseFocus(); this.releaseFocus = null; }
      this.toggle && this.toggle.focus();
    }
  };

  /* ── SEARCH BAR ── */
  const SearchBar = {
    bar: null,
    toggle: null,
    close_btn: null,
    input: null,
    init() {
      this.bar = $('#SearchBar');
      this.toggle = $('#SearchToggle');
      this.close_btn = $('#SearchClose');
      this.input = $('#SearchInput');
      on(this.toggle, 'click', () => this.isOpen() ? this.close() : this.open());
      on(this.close_btn, 'click', () => this.close());
    },
    isOpen() { return this.bar && this.bar.classList.contains('is-open'); },
    open() {
      if (!this.bar) return;
      this.bar.classList.add('is-open');
      setHidden(this.bar, false);
      this.toggle.setAttribute('aria-expanded', 'true');
      setTimeout(() => this.input && this.input.focus(), 50);
    },
    close() {
      if (!this.bar) return;
      this.bar.classList.remove('is-open');
      setHidden(this.bar, true);
      this.toggle.setAttribute('aria-expanded', 'false');
      PredictiveSearch.clear();
    }
  };

  /* ── PREDICTIVE SEARCH ── */
  const PredictiveSearch = {
    input: null, box: null, ctrl: null, timer: null, active: -1, lastQuery: '',
    init() {
      this.input = $('#SearchInput');
      this.box = $('#PredictiveSearchResults');
      if (!this.input || !this.box || !this.box.dataset.url) return;
      on(this.input, 'input', () => this.onInput());
      on(this.input, 'keydown', e => this.onKey(e));
      on(this.input, 'focus', () => { if (this.box.innerHTML.trim() && this.input.value.trim().length > 1) this.show(); });
      // Click outside the bar closes the suggestions, not the bar
      on(document, 'click', e => { if (!e.target.closest('.search-bar')) this.hide(); });
    },
    onInput() {
      const q = this.input.value.trim();
      clearTimeout(this.timer);
      if (q.length < 2) { this.clear(); return; }
      if (q === this.lastQuery) { this.show(); return; }
      this.timer = setTimeout(() => this.fetch(q), 220);
    },
    async fetch(q) {
      if (this.ctrl) this.ctrl.abort();
      this.ctrl = new AbortController();
      const params = new URLSearchParams({ q, section_id: 'predictive-search', 'resources[limit]': '4', 'resources[limit_scope]': 'each' });
      params.append('resources[type]', 'product,collection,page,article,query');
      try {
        const res = await window.fetch(this.box.dataset.url + '?' + params.toString(), { signal: this.ctrl.signal });
        if (!res.ok) { this.clear(); return; }
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        const html = (doc.querySelector('.shopify-section') || doc.body).innerHTML.trim();
        this.lastQuery = q;
        this.box.innerHTML = html;
        this.active = -1;
        html ? this.show() : this.hide();
      } catch (err) {
        if (err.name !== 'AbortError') this.clear();
      }
    },
    options() { return $$('[role="option"]', this.box); },
    show() {
      this.box.hidden = false;
      this.input.setAttribute('aria-expanded', 'true');
    },
    hide() {
      if (!this.box) return;
      this.box.hidden = true;
      this.input && this.input.setAttribute('aria-expanded', 'false');
      this.input && this.input.removeAttribute('aria-activedescendant');
      this.setActive(-1);
    },
    clear() {
      if (!this.box) return;
      clearTimeout(this.timer);
      this.ctrl && this.ctrl.abort();
      this.lastQuery = '';
      this.box.innerHTML = '';
      this.hide();
    },
    setActive(i) {
      const opts = this.options();
      opts.forEach(o => o.classList.remove('is-active'));
      this.active = i;
      if (i < 0 || !opts[i]) { this.input && this.input.removeAttribute('aria-activedescendant'); return; }
      if (!opts[i].id) opts[i].id = 'psr-opt-' + i;
      opts[i].classList.add('is-active');
      opts[i].scrollIntoView({ block: 'nearest' });
      this.input.setAttribute('aria-activedescendant', opts[i].id);
    },
    onKey(e) {
      const open = !this.box.hidden;
      const opts = this.options();
      if (e.key === 'ArrowDown' && open && opts.length) { e.preventDefault(); this.setActive((this.active + 1) % opts.length); }
      else if (e.key === 'ArrowUp' && open && opts.length) { e.preventDefault(); this.setActive(this.active <= 0 ? opts.length - 1 : this.active - 1); }
      else if (e.key === 'Enter' && open && this.active > -1 && opts[this.active]) { e.preventDefault(); window.location.href = opts[this.active].href; }
      else if (e.key === 'Escape' && open) { e.stopPropagation(); this.hide(); }
    }
  };

  /* ── CART HELPERS ── */
  const Cart = {
    // Turn a failed Shopify response into something worth showing (e.g. "All 3 are in your bag")
    async errorFrom(res, fallback) {
      try {
        const data = await res.clone().json();
        return data.description || data.message || fallback;
      } catch (e) { return fallback; }
    },
    msg(key, fallback) {
      const d = document.getElementById('CartDrawer');
      return (d && d.dataset[key]) || fallback;
    }
  };

  /* ── CART DRAWER ── */
  const CartDrawer = {
    drawer: null,
    toggle: null,
    close_btn: null,
    continue_btn: null,
    badge: null,
    releaseFocus: null,
    busy: false,

    init() {
      this.drawer = $('#CartDrawer');
      this.toggle = $('#CartToggle');
      this.close_btn = $('#CartDrawerClose');
      this.continue_btn = $('#CartContinue');
      this.badge = $('#CartBadge');

      on(this.toggle, 'click', () => this.isOpen() ? this.close() : this.open());
      this.bindClose();

      // Qty & remove buttons (delegated, so they survive every drawer refresh)
      on(document, 'click', e => {
        const qtyBtn = e.target.closest('.qty-btn[data-key]');
        const removeBtn = e.target.closest('.cart-item__remove[data-key]');
        if (qtyBtn) { e.preventDefault(); this.updateItem(qtyBtn.dataset.key, parseInt(qtyBtn.dataset.qty, 10), qtyBtn.dataset.action); }
        if (removeBtn) { e.preventDefault(); this.updateItem(removeBtn.dataset.key, 0, 'remove'); }
      });

      // Quick add buttons
      on(document, 'click', e => {
        const addBtn = e.target.closest('.product-card__add[data-variant-id]');
        if (addBtn) { e.preventDefault(); this.addItem(addBtn.dataset.variantId, 1, addBtn); }
      });

      // Product form
      on(document, 'submit', e => {
        const form = e.target.closest('[data-type="add-to-cart-form"]');
        if (!form) return;
        e.preventDefault();
        // Quantity and variant controls can sit outside the <form> (linked through the form attribute)
        const variantId = form.elements['id'].value;
        const qty = parseInt(form.elements['quantity']?.value || 1, 10);
        const btn = form.querySelector('.product-form__submit');
        const planField = form.elements['selling_plan'];
        const planId = planField && planField.value;
        this.addItem(variantId, qty, btn, planId ? { selling_plan: planId } : null);
      });
    },

    bindClose() {
      this.close_btn = $('#CartDrawerClose');
      this.continue_btn = $('#CartContinue');
      on(this.close_btn, 'click', () => this.close());
      on(this.continue_btn, 'click', () => this.close());
    },

    isOpen() { return this.drawer && this.drawer.classList.contains('is-open'); },

    open() {
      if (!this.drawer || this.isOpen()) return;
      this.drawer.classList.add('is-open');
      setHidden(this.drawer, false);
      this.toggle && this.toggle.setAttribute('aria-expanded', 'true');
      Overlay.open(() => this.close());
      this.releaseFocus = trapFocus(this.drawer);
      this.close_btn && this.close_btn.focus();
    },

    close() {
      if (!this.drawer || !this.isOpen()) return;
      this.drawer.classList.remove('is-open');
      setHidden(this.drawer, true);
      this.toggle && this.toggle.setAttribute('aria-expanded', 'false');
      Overlay.close();
      if (this.releaseFocus) { this.releaseFocus(); this.releaseFocus = null; }
      this.toggle && this.toggle.focus();
    },

    setBusy(state) {
      this.busy = state;
      if (this.drawer) {
        this.drawer.classList.toggle('is-busy', state);
        this.drawer.setAttribute('aria-busy', state ? 'true' : 'false');
      }
    },

    async addItem(variantId, quantity, triggerEl, extra) {
      if (this.busy) return;
      this.setBusy(true);
      if (triggerEl) {
        triggerEl.disabled = true;
        triggerEl.classList.add('is-adding');
      }
      try {
        const res = await fetch('/cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-Lumiere-Cart': '1' },
          body: JSON.stringify(Object.assign({ id: variantId, quantity }, extra || {}))
        });
        if (!res.ok) throw new Error(await Cart.errorFrom(res, Cart.msg('msgAddError', 'Couldn\'t add to bag. Please try again.')));
        const item = await res.json();
        await this.refreshDrawer();
        this.setBusy(false);
        this.open();
        Toast.show(Cart.msg('msgAdded', '%TITLE% added to your bag').replace('%TITLE%', item.product_title));
        if (triggerEl) {
          triggerEl.classList.remove('is-adding');
          triggerEl.classList.add('is-added');
          setTimeout(() => {
            triggerEl.classList.remove('is-added');
            triggerEl.disabled = false;
          }, 1200);
        }
      } catch (err) {
        this.setBusy(false);
        Toast.show(err.message || Cart.msg('msgAddError', 'Couldn\'t add to bag. Please try again.'), 4500);
        if (triggerEl) { triggerEl.disabled = false; triggerEl.classList.remove('is-adding'); }
      }
    },

    async updateItem(key, quantity, action) {
      if (this.busy) return;
      this.setBusy(true);
      const row = $$('.cart-item', this.drawer).find(li => li.dataset.key === key);
      row && row.classList.add('is-updating');
      try {
        const res = await fetch('/cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-Lumiere-Cart': '1' },
          body: JSON.stringify({ id: key, quantity })
        });
        if (!res.ok) throw new Error(await Cart.errorFrom(res, Cart.msg('msgUpdateError', 'Couldn\'t update your bag. Please try again.')));
        await this.refreshDrawer();
        this.restoreFocus(key, action, quantity);
      } catch (err) {
        row && row.classList.remove('is-updating');
        Toast.show(err.message || Cart.msg('msgUpdateError', 'Couldn\'t update your bag. Please try again.'), 4500);
      }
      this.setBusy(false);
    },

    // The drawer markup is replaced on every change, so put keyboard focus back where the person was
    restoreFocus(key, action, quantity) {
      if (!this.isOpen()) return;
      let target = null;
      if (quantity > 0) {
        target = $$('.qty-btn[data-key]', this.drawer).find(b => b.dataset.key === key && b.dataset.action === action);
      }
      if (!target) {
        // Nothing left to adjust: move to the first control that is actually visible (the footer is hidden for an empty bag)
        const visible = el => el && el.offsetParent !== null;
        target = [$('.cart-item .qty-btn[data-key]', this.drawer), $('#CartContinue', this.drawer), $('#CartDrawerShopLink', this.drawer), this.close_btn].find(visible);
      }
      target && target.focus();
    },

    async refreshDrawer() {
      try {
        const res = await fetch('/?sections=cart-drawer', { headers: { 'X-Requested-With': 'XMLHttpRequest' }, cache: 'no-store' });
        const data = await res.json();
        if (data['cart-drawer']) {
          const tmp = document.createElement('div');
          tmp.innerHTML = data['cart-drawer'];
          const newDrawer = tmp.querySelector('#CartDrawer');
          if (newDrawer && this.drawer) {
            this.drawer.innerHTML = newDrawer.innerHTML;
            this.bindClose();
          }
        }
        await this.refreshCount();
      } catch (err) {
        console.error('Drawer refresh failed', err);
      }
    },

    async refreshCount() {
      try {
        const res = await fetch('/cart.js', { cache: 'no-store' });
        const cart = await res.json();
        const count = cart.item_count;
        $$('#CartBadge, #CartDrawerCount').forEach(el => {
          if (el.id === 'CartBadge') {
            el.textContent = count;
            el.classList.toggle('cart-badge--hidden', count === 0);
          } else {
            el.textContent = `(${count})`;
          }
        });
      } catch (e) {}
    }
  };

  /* ── SCROLL REVEAL ── */
  const ScrollReveal = {
    observer: null,
    init() {
      this.observer = new IntersectionObserver(
        entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); this.observer.unobserve(e.target); } }),
        { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
      );
      this.observe();
    },
    observe() {
      $$('.reveal').forEach(el => this.observer.observe(el));
    }
  };

  /* ── PRODUCT GALLERY ── */
  const ProductGallery = {
    lightbox: null,
    init() {
      $$('.product-gallery').forEach(gallery => { if (!gallery._gallery) gallery._gallery = this.create(gallery); });
    },
    create(gallery) {
      const thumbs = $$('.product-gallery__thumb', gallery);
      const items = $$('.product-gallery__item', gallery);
      const main = $('.product-gallery__main', gallery);
      let current = Math.max(0, items.findIndex(i => i.classList.contains('product-gallery__item--active')));

      const show = (n, focusThumb) => {
        if (!items.length) return;
        current = (n + items.length) % items.length;
        items.forEach((it, i) => it.classList.toggle('product-gallery__item--active', i === current));
        thumbs.forEach(t => {
          const on_ = t.dataset.target === items[current].dataset.mediaId;
          t.classList.toggle('product-gallery__thumb--active', on_);
          t.setAttribute('aria-current', on_ ? 'true' : 'false');
          if (on_ && focusThumb) t.focus();
        });
      };

      thumbs.forEach(thumb => on(thumb, 'click', () => {
        const i = items.findIndex(it => it.dataset.mediaId === thumb.dataset.target);
        if (i > -1) show(i);
      }));
      // Arrow keys move between thumbnails
      thumbs.forEach(thumb => on(thumb, 'keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); show(current + 1, true); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); show(current - 1, true); }
      }));

      if (main) {
        // Swipe through images on touch screens
        let x0 = null, y0 = null;
        on(main, 'touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
        on(main, 'touchend', e => {
          if (x0 === null || items.length < 2) { x0 = null; return; }
          const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
          x0 = y0 = null;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) show(current + (dx < 0 ? 1 : -1));
        }, { passive: true });
        // Click the image for a full-screen view
        on(main, 'click', e => {
          const item = e.target.closest('.product-gallery__item--active');
          if ((item && item.dataset.zoom) || e.target.closest('.product-gallery__zoom')) this.openLightbox(items, current, show);
        });
      }
    },

    openLightbox(items, start, show) {
      const sources = items.filter(i => i.dataset.zoom).map(i => ({ src: i.dataset.zoom, alt: ($('img', i) || {}).alt || '', idx: items.indexOf(i) }));
      if (!sources.length) return;
      let pos = Math.max(0, sources.findIndex(s => s.idx === start));
      const total = sources.length;
      const dlg = document.createElement('dialog');
      dlg.className = 'lm-lightbox';
      const label = (k, f) => (document.body.dataset[k] || f);
      dlg.setAttribute('aria-label', label('lbZoom', 'Image'));
      dlg.innerHTML =
        '<button type="button" class="lm-lightbox__close" aria-label="' + label('lbClose', 'Close') + '">&times;</button>' +
        (total > 1 ? '<button type="button" class="lm-lightbox__nav lm-lightbox__nav--prev" aria-label="' + label('lbPrev', 'Previous') + '">&#8249;</button>' +
                     '<button type="button" class="lm-lightbox__nav lm-lightbox__nav--next" aria-label="' + label('lbNext', 'Next') + '">&#8250;</button>' : '') +
        '<img class="lm-lightbox__img" alt="">';
      const img = $('.lm-lightbox__img', dlg);
      const render = () => { img.src = sources[pos].src; img.alt = sources[pos].alt; };
      const go = d => { pos = (pos + d + total) % total; render(); show(sources[pos].idx); };
      render();
      document.body.appendChild(dlg);
      dlg.showModal();
      on(dlg, 'click', e => {
        if (e.target.closest('.lm-lightbox__close') || e.target === dlg) dlg.close();
        else if (e.target.closest('.lm-lightbox__nav--prev')) go(-1);
        else if (e.target.closest('.lm-lightbox__nav--next')) go(1);
      });
      on(dlg, 'keydown', e => {
        if (e.key === 'ArrowLeft' && total > 1) { e.preventDefault(); go(-1); }
        if (e.key === 'ArrowRight' && total > 1) { e.preventDefault(); go(1); }
      });
      on(dlg, 'close', () => dlg.remove());
    }
  };

  /* ── VARIANT SELECTOR ── */
  const VariantSelector = {
    init() {
      on(document, 'change', e => {
        const radio = e.target.closest && e.target.closest('.variant-radio');
        if (radio) this.onChange(radio);
      });
    },
    onChange(radio) {
      const root = radio.closest('[data-product-section]');
      const dataEl = root && $('[data-product-json]', root);
      if (!dataEl) return;
      let variants;
      try { variants = JSON.parse(dataEl.textContent); } catch (err) { return; }

      const group = radio.closest('.variant-group');
      const shown = group && $('[data-selected-value]', group);
      if (shown) shown.textContent = radio.value;

      const selected = [];
      $$('.variant-radio:checked', root).forEach(r => { selected[parseInt(r.dataset.position, 10) - 1] = r.value; });
      const match = variants.find(v => v.options.every((opt, i) => opt === selected[i]));

      const form = $('[data-type="add-to-cart-form"]', root);
      const submit = form && $('.product-form__submit', form);
      if (!match) {
        if (submit) { submit.disabled = true; submit.textContent = submit.dataset.labelUnavailable || submit.textContent; }
        return;
      }

      if (form) form.elements['id'].value = match.id;

      const priceEl = $('.product-page__price', root);
      if (priceEl) {
        priceEl.replaceChildren();
        const main = document.createElement('span');
        main.className = match.compare ? 'price price--sale' : 'price';
        main.textContent = match.price;
        priceEl.appendChild(main);
        if (match.compare) {
          const was = document.createElement('span');
          was.className = 'price price--compare';
          was.textContent = match.compare;
          priceEl.appendChild(was);
        }
      }

      if (submit) {
        submit.disabled = !match.available;
        submit.textContent = match.available ? (submit.dataset.labelAdd || submit.textContent) : (submit.dataset.labelSold || submit.textContent);
      }

      if (match.media) {
        const thumb = $('.product-gallery__thumb[data-target="' + match.media + '"]', root);
        if (thumb) thumb.click();
      }

      const url = new URL(window.location.href);
      url.searchParams.set('variant', match.id);
      window.history.replaceState(null, '', url.toString());
    }
  };

  /* ── QTY SELECTOR (product page) ── */
  const QtySelector = {
    clamp(input, value) {
      const min = parseInt(input.min, 10);
      const max = parseInt(input.max, 10);
      let v = isNaN(value) ? (isNaN(min) ? 1 : min) : value;
      if (!isNaN(min)) v = Math.max(min, v);
      else v = Math.max(1, v);
      if (!isNaN(max)) v = Math.min(max, v);
      return v;
    },
    init() {
      on(document, 'click', e => {
        const btn = e.target.closest('.qty-btn');
        // Cart drawer (data-key) and cart page (data-line) buttons are handled by their own modules
        if (!btn || btn.dataset.key || btn.dataset.line) return;
        const wrap = btn.closest('.qty-selector');
        if (!wrap) return;
        const input = wrap.querySelector('.qty-input');
        if (!input) return;
        const current = parseInt(input.value, 10) || 1;
        const delta = btn.classList.contains('qty-btn--minus') ? -1 : 1;
        input.value = this.clamp(input, current + delta);
      });
      on(document, 'change', e => {
        const input = e.target.closest && e.target.closest('.qty-input');
        if (!input || input.classList.contains('cart-qty-input')) return;
        input.value = this.clamp(input, parseInt(input.value, 10));
      });
    }
  };

  /* ── COLLECTION FILTER ── */
  /* Filters, sorting and pagination re-render the product area in place (Section Rendering API):
     no page reload, no jump to the top, the filter panel keeps its state, and the URL stays shareable. */
  const CollectionFilter = {
    panel: null, toggle: null, ctrl: null, timer: null,

    init() {
      this.panel = $('#FilterPanel');
      this.toggle = $('#FilterToggle');
      if (!$('#CollectionProducts')) return;

      // Sort select (works with or without filters)
      on(document, 'change', e => {
        const sel = e.target.closest && e.target.closest('#SortSelect');
        if (!sel) return;
        const url = new URL(window.location.href);
        url.searchParams.set('sort_by', sel.value);
        url.searchParams.delete('page');
        this.load(url.pathname + url.search);
      });

      // Chips, "clear all" and pagination
      on(document, 'click', e => {
        const link = e.target.closest && e.target.closest('a.filter-chip, a.filter-active__clear, a.filter-panel__clear, .collection-products .pagination a');
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        const fromPanel = link.classList.contains('filter-panel__clear');
        const isPage = !!link.closest('.pagination');
        this.load(link.getAttribute('href'), { focusCount: !isPage && !fromPanel, scrollTop: isPage, closeDrawer: fromPanel });
      });

      on(window, 'popstate', () => {
        this.load(window.location.pathname + window.location.search, { push: false });
        const sel = $('#SortSelect');
        const sort = new URL(window.location.href).searchParams.get('sort_by');
        if (sel && sort) sel.value = sort;
      });

      if (!this.panel) return;
      on(this.toggle, 'click', () => (this.isOpen() ? this.shut() : this.open()));

      // The panel's inside is re-rendered after each change, so listen on the panel itself
      on(this.panel, 'click', e => {
        if (e.target.closest('#FilterClose')) { this.shut(); return; }
        const gt = e.target.closest('.filter-group__toggle');
        if (gt) {
          const expanded = gt.getAttribute('aria-expanded') === 'true';
          gt.setAttribute('aria-expanded', String(!expanded));
          const body = document.getElementById(gt.getAttribute('aria-controls'));
          if (body) body.hidden = expanded;
          return;
        }
        const more = e.target.closest('[data-filter-more]');
        if (more && more.previousElementSibling) {
          const list = more.previousElementSibling;
          const collapsed = list.hasAttribute('data-collapsed');
          if (collapsed) list.removeAttribute('data-collapsed'); else list.setAttribute('data-collapsed', '');
          more.setAttribute('aria-expanded', String(collapsed));
          more.textContent = collapsed ? more.dataset.less : more.dataset.more;
        }
      });
      // Sidebar: apply as soon as something changes. Drawer: wait for "Show results".
      on(this.panel, 'change', e => {
        if (!e.target.closest('#FilterForm') || this.isDrawer()) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.apply(), 300);
      });
      on(this.panel, 'submit', e => {
        e.preventDefault();
        clearTimeout(this.timer);
        this.apply({ closeDrawer: true });
      });
    },

    isDrawer() { return this.panel && window.getComputedStyle(this.panel).position === 'fixed'; },
    isOpen() { return this.panel && this.panel.classList.contains('is-open'); },
    open() {
      this.panel.classList.add('is-open');
      this.toggle && this.toggle.setAttribute('aria-expanded', 'true');
      if (this.isDrawer()) {
        Overlay.open(() => this.shut());
        const c = $('#FilterClose'); c && c.focus();
      }
    },
    shut() {
      if (!this.isOpen()) return;
      const wasDrawer = this.isDrawer();
      this.panel.classList.remove('is-open');
      if (this.toggle) { this.toggle.setAttribute('aria-expanded', 'false'); this.toggle.focus(); }
      if (wasDrawer) Overlay.close();
    },

    urlFromForm() {
      const form = $('#FilterForm');
      const params = new URLSearchParams();
      new FormData(form).forEach((v, k) => { if (v !== '' && v != null) params.append(k, v); });
      params.delete('page');
      const qs = params.toString();
      return form.getAttribute('action') + (qs ? '?' + qs : '');
    },

    apply(opts) { this.load(this.urlFromForm(), opts); },

    async load(url, opts = {}) {
      const products = $('#CollectionProducts');
      const holder = products && products.closest('.shopify-section');
      if (!holder) { window.location.href = url; return; }
      if (this.ctrl) this.ctrl.abort();
      this.ctrl = new AbortController();
      products.classList.add('is-loading');
      products.setAttribute('aria-busy', 'true');

      const req = new URL(url, window.location.origin);
      req.searchParams.set('section_id', holder.id.replace('shopify-section-', ''));
      try {
        const res = await window.fetch(req.pathname + req.search, { signal: this.ctrl.signal });
        if (!res.ok) throw new Error('filter request failed');
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        this.swap(doc);
        if (opts.push !== false) window.history.pushState({ lumiereFilter: true }, '', url);
        if (opts.scrollTop) {
          const fresh = $('#CollectionProducts');
          window.scrollTo({ top: fresh.getBoundingClientRect().top + window.scrollY - 140, behavior: reducedMotion() ? 'auto' : 'smooth' });
        }
        if (opts.focusCount) { const c = $('.collection-page__count'); c && c.focus({ preventScroll: true }); }
        if (opts.closeDrawer && this.isDrawer()) this.shut();
      } catch (err) {
        if (err.name === 'AbortError') return;
        window.location.href = url; // fall back to a normal page load
      }
    },

    swap(doc) {
      const replace = sel => {
        const cur = $(sel), next = $(sel, doc);
        if (cur && next) cur.replaceWith(next);
      };
      replace('.collection-page__count');
      replace('#FilterActive');
      replace('#CollectionProducts');

      // Filter panel: refresh counts and availability but keep what the person had open
      const curPanel = this.panel, nextPanel = $('#FilterPanel', doc);
      if (curPanel && nextPanel) {
        const expanded = {};
        $$('.filter-group__toggle', curPanel).forEach(b => { expanded[b.getAttribute('aria-controls')] = b.getAttribute('aria-expanded'); });
        const more = $$('[data-filter-more]', curPanel).map(b => b.getAttribute('aria-expanded'));
        const scroll = curPanel.scrollTop;
        const f = document.activeElement;
        const focusKey = f && curPanel.contains(f) && f.name ? { name: f.name, value: f.value, type: f.type } : null;

        curPanel.innerHTML = nextPanel.innerHTML;

        $$('.filter-group__toggle', curPanel).forEach(b => {
          const id = b.getAttribute('aria-controls');
          if (expanded[id] === 'false') { b.setAttribute('aria-expanded', 'false'); const body = document.getElementById(id); if (body) body.hidden = true; }
        });
        $$('[data-filter-more]', curPanel).forEach((b, i) => {
          if (more[i] === 'true') { const list = b.previousElementSibling; list && list.removeAttribute('data-collapsed'); b.setAttribute('aria-expanded', 'true'); b.textContent = b.dataset.less; }
        });
        curPanel.scrollTop = scroll;
        if (focusKey) {
          const el = $$('input', curPanel).find(i => i.name === focusKey.name && (focusKey.type === 'number' || i.value === focusKey.value));
          el && el.focus({ preventScroll: true });
        }
      }

      const cnt = $('.filter-toggle__count'), ncnt = $('.filter-toggle__count', doc);
      if (cnt && ncnt) { cnt.textContent = ncnt.textContent; cnt.hidden = ncnt.hidden; }

      ScrollReveal.observe && ScrollReveal.observe();
      Wishlist.syncButtons && Wishlist.syncButtons();
    }
  };

  /* ── WISHLIST (localStorage) ── */
  const Wishlist = {
    key: 'lumiere_wishlist',
    get() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch(e) { return []; } },
    set(items) { try { localStorage.setItem(this.key, JSON.stringify(items)); } catch(e) {} },
    toggle(id) {
      const items = this.get();
      const idx = items.indexOf(id);
      if (idx > -1) { items.splice(idx, 1); return false; }
      else { items.push(id); return true; }
    },
    has(id) { return this.get().includes(id); },
    init() {
      this.syncButtons();
      on(document, 'click', e => {
        const btn = e.target.closest('.product-card__wish[data-id]');
        if (!btn) return;
        e.preventDefault();
        const id = btn.dataset.id;
        const added = this.toggle(id);
        btn.classList.toggle('is-wished', added);
        btn.setAttribute('aria-label', added ? 'Remove from wishlist' : 'Add to wishlist');
        Toast.show(added ? 'Added to wishlist 🌸' : 'Removed from wishlist');
        this.set(this.get().concat(added ? [] : []).filter((v, i, a) => a.indexOf(v) === i));
      });
    },
    syncButtons() {
      const items = this.get();
      $$('.product-card__wish[data-id]').forEach(btn => {
        const wished = items.includes(btn.dataset.id);
        btn.classList.toggle('is-wished', wished);
      });
    }
  };

  /* ── GIFT CARD DENOM ── */
  const GiftCard = {
    init() {
      $$('.denom-btn').forEach(btn => {
        on(btn, 'click', e => {
          e.preventDefault();
          $$('.denom-btn').forEach(b => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          const val = btn.textContent.trim();
          const display = $('#GiftCardValue');
          if (display && val !== 'Custom') display.textContent = val.startsWith('$') ? val : '$' + val;
        });
      });
      // Set first active
      const first = $('.denom-btn');
      if (first) first.classList.add('is-active');
    }
  };

  /* ── STICKY HEADER offset ── */
  const StickyOffset = {
    init() {
      const header = $('#SiteHeader');
      if (!header) return;
      const update = () => {
        document.documentElement.style.setProperty('--nav-h', header.offsetHeight + 'px');
      };
      update();
      window.addEventListener('resize', update, { passive: true });
    }
  };

  /* ── ANNOUNCEMENT BAR dismiss ── */
  const AnnouncementBar = {
    init() {
      const bar = $('.announcement-bar');
      const closeBtn = bar && bar.querySelector('.announcement-bar__close');
      if (!closeBtn) return;
      on(closeBtn, 'click', () => {
        bar.style.maxHeight = bar.offsetHeight + 'px';
        bar.style.overflow = 'hidden';
        requestAnimationFrame(() => {
          bar.style.transition = 'max-height .4s, opacity .3s';
          bar.style.maxHeight = '0';
          bar.style.opacity = '0';
        });
        try { sessionStorage.setItem('lumiere_ann_dismissed', '1'); } catch(e) {}
      });
      try {
        if (sessionStorage.getItem('lumiere_ann_dismissed')) bar.style.display = 'none';
      } catch(e) {}
    }
  };

  /* ── CART PAGE QTY ── */
  /* ── APP BRIDGE ──
     Apps (bundles, upsells, booking deposits, subscriptions) usually add to the bag with their own
     requests, so the drawer and the bag count would stay stale. This watches for cart changes the
     theme did not make itself and refreshes the drawer, the count and the cart page. It also listens
     for the common "cart changed" events some apps dispatch, and fires `lumiere:cart:updated`
     on the document so an app or a merchant snippet can react in turn. */
  const AppBridge = {
    timer: null,
    pattern: /\/cart\/(add|change|update|clear)(\.js|\.json)?(\?|$)/,
    init() {
      if (window.__lumiereAppBridge) return;
      window.__lumiereAppBridge = true;
      const native = window.fetch;
      const self = this;
      window.fetch = function (input, init) {
        const promise = native.apply(this, arguments);
        try {
          const url = typeof input === 'string' ? input : (input && input.url) || '';
          const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
          if (method === 'POST' && self.pattern.test(url) && !self.isOurs(input, init)) {
            promise.then(res => { if (res && res.ok) self.changed(); }).catch(() => {});
          }
        } catch (e) {}
        return promise;
      };
      ['cart:refresh', 'cart:updated', 'cart:update'].forEach(name => on(document, name, () => this.changed()));
    },
    isOurs(input, init) {
      const read = h => {
        if (!h) return null;
        if (typeof h.get === 'function') return h.get('X-Lumiere-Cart');
        return h['X-Lumiere-Cart'] || h['x-lumiere-cart'] || null;
      };
      return !!(read(init && init.headers) || read(input && input.headers));
    },
    changed() {
      clearTimeout(this.timer);
      this.timer = setTimeout(async () => {
        await CartDrawer.refreshDrawer();
        if ($('.cart-page__layout')) CartPage.refresh(0, '', -1, true).catch(() => {});
        document.dispatchEvent(new CustomEvent('lumiere:cart:updated'));
      }, 200);
    }
  };

  const CartPage = {
    busy: false,
    timer: null,
    init() {
      on(document, 'click', e => {
        const btn = e.target.closest('.qty-btn[data-line]');
        const removeBtn = e.target.closest('.cart-page__remove[data-line]');
        if (btn) {
          const input = btn.closest('.qty-selector')?.querySelector('.cart-qty-input');
          if (input) {
            const current = parseInt(input.value, 10) || 0;
            const next = btn.dataset.action === 'decrease' ? Math.max(0, current - 1) : current + 1;
            input.value = next;
            this.queue(parseInt(btn.dataset.line, 10), next, btn.dataset.action);
          }
        }
        if (removeBtn) this.queue(parseInt(removeBtn.dataset.line, 10), 0, 'remove', 0);
      });
      // Typing a quantity
      on(document, 'change', e => {
        const input = e.target.closest && e.target.closest('.cart-qty-input');
        if (!input) return;
        const v = Math.max(0, parseInt(input.value, 10) || 0);
        input.value = v;
        this.queue(parseInt(input.dataset.line, 10), v, 'input', 0);
      });
    },
    // Quick repeated clicks on +/- are combined into one request
    queue(line, qty, action, delay = 350) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.updateLine(line, qty, action), delay);
    },
    async updateLine(line, qty, action) {
      if (this.busy) { this.queue(line, qty, action, 200); return; }
      const layout = $('.cart-page__layout');
      this.busy = true;
      layout && layout.classList.add('is-busy');
      try {
        const res = await fetch('/cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-Lumiere-Cart': '1' },
          body: JSON.stringify({ line, quantity: qty })
        });
        if (!res.ok) throw new Error(await Cart.errorFrom(res, Cart.msg('msgUpdateError', 'Couldn\'t update your bag. Please try again.')));
        await this.refresh(line, action, qty);
        CartDrawer.refreshDrawer();
      } catch (e) {
        layout && layout.classList.remove('is-busy');
        Toast.show(e.message || Cart.msg('msgUpdateError', 'Couldn\'t update your bag. Please try again.'), 4500);
        await this.refresh(line, action, -1).catch(() => {});
      }
      this.busy = false;
    },
    // Re-render the cart section in place (no page reload, no scroll jump)
    async refresh(line, action, qty, quiet) {
      const holder = $('.cart-page__layout')?.closest('.shopify-section') || $('.cart-page')?.closest('.shopify-section');
      if (!holder) { window.location.reload(); return; }
      const id = holder.id.replace('shopify-section-', '');
      const res = await fetch(window.location.pathname + '?section_id=' + encodeURIComponent(id), { cache: 'no-store' });
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const fresh = doc.querySelector('.shopify-section') || doc.body;
      holder.innerHTML = fresh.innerHTML;
      if (quiet) { CartDrawer.refreshCount(); return; }
      let target = null;
      if (qty !== 0) target = $$('.qty-btn[data-line]', holder).find(b => parseInt(b.dataset.line, 10) === line && b.dataset.action === action) || $$('.cart-qty-input', holder).find(i => parseInt(i.dataset.line, 10) === line);
      if (!target) target = $('.qty-btn[data-line]', holder);
      target && target.focus();
      CartDrawer.refreshCount();
      const msg = Cart.msg('msgUpdated', '');
      if (msg && qty !== -1) Toast.show(msg, 1800);
    }
  };

  /* ── SMOOTH SECTION SCROLL ── */
  const SmoothScroll = {
    init() {
      on(document, 'click', e => {
        const link = e.target.closest('a[href^="#"]');
        if (!link) return;
        const id = link.getAttribute('href').slice(1);
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  /* ── DROPDOWN NAV (keyboard) ── */
  const DropdownNav = {
    init() {
      $$('.site-nav__link--parent').forEach(btn => {
        on(btn, 'click', () => {
          const expanded = btn.getAttribute('aria-expanded') === 'true';
          // Close all others
          $$('.site-nav__link--parent').forEach(b => b.setAttribute('aria-expanded', 'false'));
          btn.setAttribute('aria-expanded', !expanded);
        });
      });
      on(document, 'click', e => {
        if (!e.target.closest('.site-nav__item--parent')) {
          $$('.site-nav__link--parent').forEach(b => b.setAttribute('aria-expanded', 'false'));
        }
      });
    }
  };

  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── SLIDESHOW ── */
  const Slideshow = {
    init(root) {
      $$('[data-slideshow]', root || document).forEach(el => { if (!el._slideshow) el._slideshow = this.create(el); });
    },
    create(el) {
      const slides = $$('.slideshow__slide', el);
      const dots = $$('.slideshow__dot', el);
      const prev = $('.slideshow__arrow--prev', el);
      const next = $('.slideshow__arrow--next', el);
      const pauseBtn = $('.slideshow__pause', el);
      const track = $('.slideshow__track', el);
      const speed = Math.max(2000, parseInt(el.dataset.speed, 10) || 5000);
      const wantsAutoplay = el.dataset.autoplay === 'true' && slides.length > 1;
      let current = Math.max(0, slides.findIndex(s => s.classList.contains('is-active')));
      let timer = null;
      let userPaused = reducedMotion();   // never start moving on its own for people who asked for less motion
      let hovering = false;
      let focusInside = false;
      let editorHold = false;

      const go = n => {
        if (slides.length < 2) return;
        slides[current].classList.remove('is-active');
        slides[current].setAttribute('aria-hidden', 'true');
        slides[current].inert = true;
        dots[current] && (dots[current].classList.remove('is-active'), dots[current].removeAttribute('aria-current'));
        current = (n + slides.length) % slides.length;
        slides[current].classList.add('is-active');
        slides[current].removeAttribute('aria-hidden');
        slides[current].inert = false;
        dots[current] && (dots[current].classList.add('is-active'), dots[current].setAttribute('aria-current', 'true'));
      };

      const running = () => wantsAutoplay && !userPaused && !hovering && !focusInside && !editorHold && !document.hidden;
      const sync = () => {
        clearInterval(timer);
        timer = null;
        // Screen readers hear slide changes only when the show is not moving by itself
        track && track.setAttribute('aria-live', running() ? 'off' : 'polite');
        if (running()) timer = setInterval(() => go(current + 1), speed);
        if (pauseBtn) {
          pauseBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
          pauseBtn.setAttribute('aria-label', userPaused ? pauseBtn.dataset.labelPlay : pauseBtn.dataset.labelPause);
        }
      };

      const step = dir => { go(current + dir); sync(); };
      prev && on(prev, 'click', () => step(-1));
      next && on(next, 'click', () => step(1));
      dots.forEach((d, i) => on(d, 'click', () => { go(i); sync(); }));
      pauseBtn && on(pauseBtn, 'click', () => { userPaused = !userPaused; sync(); });

      on(el, 'mouseenter', () => { hovering = true; sync(); });
      on(el, 'mouseleave', () => { hovering = false; sync(); });
      on(el, 'focusin', () => { focusInside = true; sync(); });
      on(el, 'focusout', e => { if (!el.contains(e.relatedTarget)) { focusInside = false; sync(); } });
      on(el, 'keydown', e => {
        if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
        if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
      });

      // Swipe on touch screens (the arrows are hidden on mobile)
      let x0 = null, y0 = null;
      on(el, 'touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      on(el, 'touchend', e => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        const dy = e.changedTouches[0].clientY - y0;
        x0 = y0 = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
      }, { passive: true });

      on(document, 'visibilitychange', sync);

      // Theme editor: show the slide being edited and hold the autoplay while editing
      on(el, 'shopify:block:select', e => {
        const i = slides.indexOf(e.target.closest('.slideshow__slide'));
        if (i > -1) go(i);
        editorHold = true; sync();
      });
      on(el, 'shopify:block:deselect', () => { editorHold = false; sync(); });

      slides.forEach((s, i) => { if (i !== current) { s.inert = true; } });
      sync();
      return { go, sync };
    }
  };

  /* ── CAROUSEL (scrolling product / image rows) ── */
  const Carousel = {
    init(root) {
      $$('[data-carousel]', root || document).forEach(el => { if (!el._carousel) el._carousel = this.create(el); });
    },
    create(el) {
      const track = $('.carousel-section__track', el);
      const prev = $('.carousel-section__arrow--prev', el);
      const next = $('.carousel-section__arrow--next', el);
      if (!track) return null;

      const stepSize = () => {
        const item = $('.carousel-section__item', track);
        const gap = parseFloat(getComputedStyle(track).columnGap) || 20;
        return item ? item.offsetWidth + gap : track.clientWidth * 0.8;
      };
      const update = () => {
        const max = track.scrollWidth - track.clientWidth - 2;
        const left = track.scrollLeft;
        const rtl = getComputedStyle(track).direction === 'rtl';
        const atStart = rtl ? left >= -2 : left <= 2;
        const atEnd = rtl ? Math.abs(left) >= max : left >= max;
        prev && (prev.disabled = atStart);
        next && (next.disabled = atEnd);
      };
      const scrollByStep = dir => track.scrollBy({ left: dir * stepSize(), behavior: reducedMotion() ? 'auto' : 'smooth' });

      prev && on(prev, 'click', () => scrollByStep(-1));
      next && on(next, 'click', () => scrollByStep(1));
      on(track, 'scroll', () => window.requestAnimationFrame(update), { passive: true });
      on(track, 'keydown', e => {
        if (e.key === 'ArrowLeft') { scrollByStep(-1); e.preventDefault(); }
        if (e.key === 'ArrowRight') { scrollByStep(1); e.preventDefault(); }
      });
      if (window.ResizeObserver) new ResizeObserver(update).observe(track);
      update();
      return { update };
    }
  };

  /* ── INIT ── */
  document.addEventListener('DOMContentLoaded', () => {
    Toast.init();
    Overlay.init();
    Header.init();
    MobileNav.init();
    SearchBar.init();
    CartDrawer.init();
    ScrollReveal.init();
    ProductGallery.init();
    VariantSelector.init();
    QtySelector.init();
    CollectionFilter.init();
    Wishlist.init();
    GiftCard.init();
    StickyOffset.init();
    AnnouncementBar.init();
    CartPage.init();
    AppBridge.init();
    SmoothScroll.init();
    DropdownNav.init();
    Slideshow.init();
    Carousel.init();
    PredictiveSearch.init();
  });

  /* ── RE-OBSERVE after Shopify section loads ── */
  document.addEventListener('shopify:section:load', e => {
    ScrollReveal.observe();
    Wishlist.syncButtons();
    GiftCard.init();
    Slideshow.init(e.target);
    Carousel.init(e.target);
  });

})();
