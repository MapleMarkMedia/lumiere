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

    init() {
      this.drawer = $('#CartDrawer');
      this.toggle = $('#CartToggle');
      this.close_btn = $('#CartDrawerClose');
      this.continue_btn = $('#CartContinue');
      this.badge = $('#CartBadge');

      on(this.toggle, 'click', () => this.isOpen() ? this.close() : this.open());
      on(this.close_btn, 'click', () => this.close());
      on(this.continue_btn, 'click', () => this.close());

      // Qty & remove buttons (delegated)
      on(document, 'click', e => {
        const qtyBtn = e.target.closest('.qty-btn[data-key]');
        const removeBtn = e.target.closest('.cart-item__remove[data-key]');
        if (qtyBtn) { e.preventDefault(); this.updateItem(qtyBtn.dataset.key, parseInt(qtyBtn.dataset.qty)); }
        if (removeBtn) { e.preventDefault(); this.updateItem(removeBtn.dataset.key, 0); }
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
        const qty = parseInt(form.elements['quantity']?.value || 1);
        const btn = form.querySelector('.product-form__submit');
        this.addItem(variantId, qty, btn);
      });
    },

    isOpen() { return this.drawer && this.drawer.classList.contains('is-open'); },

    open() {
      if (!this.drawer) return;
      this.drawer.classList.add('is-open');
      setHidden(this.drawer, false);
      this.toggle.setAttribute('aria-expanded', 'true');
      Overlay.open(() => this.close());
      this.releaseFocus = trapFocus(this.drawer);
      this.close_btn && this.close_btn.focus();
    },

    close() {
      if (!this.drawer) return;
      this.drawer.classList.remove('is-open');
      setHidden(this.drawer, true);
      this.toggle.setAttribute('aria-expanded', 'false');
      Overlay.close();
      if (this.releaseFocus) { this.releaseFocus(); this.releaseFocus = null; }
      this.toggle && this.toggle.focus();
    },

    async addItem(variantId, quantity, triggerEl) {
      if (triggerEl) {
        triggerEl.disabled = true;
        triggerEl.dataset.originalText = triggerEl.textContent;
        triggerEl.classList.add('is-adding');
      }
      try {
        const res = await fetch('/cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: JSON.stringify({ id: variantId, quantity })
        });
        if (!res.ok) throw new Error('Add to cart failed');
        const item = await res.json();
        await this.refreshDrawer();
        this.open();
        Toast.show(`${item.product_title} added to your bag 🛍`);
        if (triggerEl) {
          triggerEl.classList.remove('is-adding');
          triggerEl.classList.add('is-added');
          setTimeout(() => {
            triggerEl.classList.remove('is-added');
            triggerEl.disabled = false;
          }, 1200);
        }
      } catch (err) {
        console.error(err);
        Toast.show('Couldn\'t add to bag. Please try again.');
        if (triggerEl) { triggerEl.disabled = false; triggerEl.classList.remove('is-adding'); }
      }
    },

    async updateItem(key, quantity) {
      try {
        const res = await fetch('/cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: JSON.stringify({ id: key, quantity })
        });
        if (!res.ok) throw new Error('Cart update failed');
        await this.refreshDrawer();
      } catch (err) {
        console.error(err);
        Toast.show('Couldn\'t update bag. Please try again.');
      }
    },

    async refreshDrawer() {
      try {
        const res = await fetch('/?sections=cart-drawer');
        const data = await res.json();
        if (data['cart-drawer']) {
          const tmp = document.createElement('div');
          tmp.innerHTML = data['cart-drawer'];
          const newDrawer = tmp.querySelector('#CartDrawer');
          if (newDrawer && this.drawer) {
            this.drawer.innerHTML = newDrawer.innerHTML;
            // Re-bind close buttons inside refreshed drawer
            this.close_btn = this.drawer.querySelector('#CartDrawerClose');
            this.continue_btn = this.drawer.querySelector('#CartContinue');
            on(this.close_btn, 'click', () => this.close());
            on(this.continue_btn, 'click', () => this.close());
          }
        }
        await this.refreshCount();
      } catch (err) {
        console.error('Drawer refresh failed', err);
      }
    },

    async refreshCount() {
      try {
        const res = await fetch('/cart.js');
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
    init() {
      $$('.product-gallery').forEach(gallery => {
        const thumbs = $$('.product-gallery__thumb', gallery);
        const items = $$('.product-gallery__item', gallery);
        thumbs.forEach(thumb => {
          on(thumb, 'click', () => {
            const targetId = thumb.dataset.target;
            thumbs.forEach(t => t.classList.remove('product-gallery__thumb--active'));
            items.forEach(i => i.classList.remove('product-gallery__item--active'));
            thumb.classList.add('product-gallery__thumb--active');
            const target = items.find(i => i.dataset.mediaId === targetId);
            if (target) target.classList.add('product-gallery__item--active');
          });
        });
      });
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
    init() {
      on(document, 'click', e => {
        const btn = e.target.closest('.qty-btn');
        if (!btn || btn.dataset.key) return; // cart drawer handled separately
        const wrap = btn.closest('.qty-selector');
        if (!wrap) return;
        const input = wrap.querySelector('.qty-input');
        if (!input) return;
        const current = parseInt(input.value) || 1;
        const delta = btn.classList.contains('qty-btn--minus') ? -1 : 1;
        input.value = Math.max(1, current + delta);
      });
    }
  };

  /* ── COLLECTION FILTER ── */
  const CollectionFilter = {
    init() {
      const panel = $('#FilterPanel');
      const toggle = $('#FilterToggle');
      const form = $('#FilterForm');
      const closeBtn = $('#FilterClose');

      if (panel && form) {
        // The panel is a drawer (position: fixed) on small screens or when chosen in the section settings
        const isDrawer = () => window.getComputedStyle(panel).position === 'fixed';
        const open = () => {
          panel.classList.add('is-open');
          if (toggle) toggle.setAttribute('aria-expanded', 'true');
          Overlay.open(shut);
          if (closeBtn) closeBtn.focus();
        };
        function shut() {
          if (!panel.classList.contains('is-open')) return;
          panel.classList.remove('is-open');
          if (toggle) {
            toggle.setAttribute('aria-expanded', 'false');
            toggle.focus();
          }
          Overlay.close();
        }
        on(toggle, 'click', () => (panel.classList.contains('is-open') ? shut() : open()));
        on(closeBtn, 'click', shut);

        // Collapsible groups
        $$('.filter-group__toggle', panel).forEach(btn => {
          on(btn, 'click', () => {
            const expanded = btn.getAttribute('aria-expanded') === 'true';
            btn.setAttribute('aria-expanded', String(!expanded));
            const body = document.getElementById(btn.getAttribute('aria-controls'));
            if (body) body.hidden = expanded;
          });
        });

        // "Show more" on long lists
        $$('[data-filter-more]', panel).forEach(btn => {
          on(btn, 'click', () => {
            const list = btn.previousElementSibling;
            if (!list) return;
            const collapsed = list.hasAttribute('data-collapsed');
            if (collapsed) list.removeAttribute('data-collapsed'); else list.setAttribute('data-collapsed', '');
            btn.setAttribute('aria-expanded', String(collapsed));
            btn.textContent = collapsed ? btn.dataset.less : btn.dataset.more;
          });
        });

        // Sidebar: apply as soon as something changes. Drawer: wait for "Show results".
        let timer;
        on(form, 'change', () => {
          if (isDrawer()) return;
          clearTimeout(timer);
          timer = setTimeout(() => form.requestSubmit(), 350);
        });
        // Keep the URL tidy: don't send empty price fields
        on(form, 'submit', () => {
          $$('input[type="number"]', form).forEach(input => { if (input.value === '') input.disabled = true; });
        });
      }

      // Sort select (works with or without filters)
      const sortSelect = $('#SortSelect');
      on(sortSelect, 'change', () => {
        const url = new URL(window.location.href);
        url.searchParams.set('sort_by', sortSelect.value);
        url.searchParams.delete('page');
        window.location.href = url.toString();
      });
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
  const CartPage = {
    init() {
      on(document, 'click', e => {
        const btn = e.target.closest('.qty-btn[data-line]');
        const removeBtn = e.target.closest('.cart-page__remove[data-line]');
        if (btn) {
          const input = btn.closest('.qty-selector')?.querySelector('.cart-qty-input');
          if (input) {
            const action = btn.dataset.action;
            const current = parseInt(input.value) || 1;
            input.value = action === 'decrease' ? Math.max(0, current - 1) : current + 1;
            this.updateLine(parseInt(btn.dataset.line), parseInt(input.value));
          }
        }
        if (removeBtn) this.updateLine(parseInt(removeBtn.dataset.line), 0);
      });
    },
    async updateLine(line, qty) {
      try {
        const res = await fetch('/cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ line, quantity: qty })
        });
        if (!res.ok) throw new Error();
        window.location.reload();
      } catch(e) {
        Toast.show('Couldn\'t update cart. Please try again.');
      }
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
    SmoothScroll.init();
    DropdownNav.init();
  });

  /* ── RE-OBSERVE after Shopify section loads ── */
  document.addEventListener('shopify:section:load', () => {
    ScrollReveal.observe();
    Wishlist.syncButtons();
    GiftCard.init();
  });

})();
