let VOUCHERS = [], DESTINATIONS = [], PRODUCTS = [];
    const state = {
      theme: 'light',
      view: 'home',
      heroSlide: 0,
      heroTouchStartX: 0,
      selectedCategory: 'Semua',
      searchQuery: '',
      homeScrollY: 0,
      cart: [],
      detail: {
        productId: 'glimpse-bloom',
        variantIdx: 0,
        optionIdx: 0,
        angleIdx: 0,
        qty: 1
      },
      checkout: {
        name: '',
        whatsapp: '',
        deliveryMethod: 'kirim',
        destinationSearch: '',
        selectedDestination: DESTINATIONS[0],
        selectedCourierId: 'anteraja-dok',
        addressDetail: '',
        orderNote: '',
        voucherCode: '',
        denimConfirmed: false
      },
      activeOrderCode: '',
      quickTrackInput: '',
      trackingSearchCode: '',
      trackingSearchWa: '6281234567890',
      orders: []
    };

    function formatRupiah(amount) {
      return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
    }

    function normalizeWhatsapp(raw) {
      let digits = (raw || '').replace(/\D/g, '');
      if (digits.startsWith('0')) {
        digits = '62' + digits.slice(1);
      } else if (digits.startsWith('8')) {
        digits = '62' + digits;
      }
      return digits;
    }

    function showToast(message) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      container.innerHTML = `<div class="toast-msg">${message}</div>`;
      clearTimeout(container._timer);
      container._timer = setTimeout(() => {
        container.innerHTML = '';
      }, 2600);
    }

    function toggleTheme() {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.theme);
      localStorage.setItem('saeve-theme', state.theme);
      const sunIcon = document.getElementById('icon-sun');
      const moonIcon = document.getElementById('icon-moon');
      if (sunIcon && moonIcon) {
        if (state.theme === 'dark') {
          sunIcon.classList.remove('hidden');
          moonIcon.classList.add('hidden');
        } else {
          sunIcon.classList.add('hidden');
          moonIcon.classList.remove('hidden');
        }
      }
      showToast(state.theme === 'dark' ? 'Mode Gelap aktif' : 'Mode Terang aktif');
    }

    function toggleTopSearch() {
      const bar = document.getElementById('top-search-bar');
      bar.classList.toggle('hidden');
      if (!bar.classList.contains('hidden')) {
        document.getElementById('global-search-input').focus();
      }
    }

    function handleSearchInput(val) {
      state.searchQuery = val;
      if (state.view !== 'home') {
        navigateTo('home');
      } else {
        renderApp();
      }
    }

    function clearSearch() {
      state.searchQuery = '';
      const input = document.getElementById('global-search-input');
      if (input) input.value = '';
      renderApp();
    }

    function navigateTo(view, productId = null) {
      if (state.view === 'home' && view !== 'home') {
        state.homeScrollY = window.scrollY;
      }

      state.view = view;
      if (productId) {
        state.detail.productId = productId;
        state.detail.variantIdx = 0;
        state.detail.optionIdx = 0;
        state.detail.angleIdx = 0;
        state.detail.qty = 1;
      }

      updateNavHighlight();
      renderApp();

      if (view === 'home') {
        window.scrollTo({ top: state.homeScrollY || 0, behavior: 'instant' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function scrollToCatalog() {
      if (state.view !== 'home') {
        navigateTo('home');
      }
      setTimeout(() => {
        const el = document.getElementById('catalog-section');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    }

    function focusCartOrCheckout() {
      if (state.view !== 'home') {
        navigateTo('home');
      }
      setTimeout(() => {
        const el = document.getElementById('home-cart-panel');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('ring-2');
          setTimeout(() => el.classList.remove('ring-2'), 1200);
        }
      }, 60);
    }

    function updateNavHighlight() {
      const views = ['home', 'story', 'tracking'];
      views.forEach(v => {
        const btn = document.getElementById(`nav-${v}`);
        const dot = document.getElementById(`dot-${v}`);
        if (!btn || !dot) return;
        const isActive = (state.view === v) || (v === 'home' && (state.view === 'detail' || state.view === 'checkout'));
        btn.style.color = isActive ? 'var(--text-primary)' : 'var(--text-secondary)';
        dot.style.opacity = isActive ? '1' : '0';
      });
    }

    function getCartDetails() {
      let subtotal = 0;
      let totalQty = 0;
      let hasUpcycledDenim = false;

      const detailedItems = state.cart.map((item, idx) => {
        const product = PRODUCTS.find(p => p.id === item.productId);
        const variant = product.variants.find(v => v.id === item.variantId) || product.variants[0];
        const option = variant.options.find(o => o.label === item.optionLabel) || variant.options[0];
        const lineTotal = product.price * item.qty;
        subtotal += lineTotal;
        totalQty += item.qty;
        if (product.upcycledDenim) hasUpcycledDenim = true;
        return { idx, product, variant, option, qty: item.qty, lineTotal };
      });

      const voucher = VOUCHERS.find(v => v.code === state.checkout.voucherCode);
      let discount = 0;
      if (voucher && subtotal >= voucher.minSpend) {
        discount = voucher.type === 'percent'
          ? Math.round((subtotal * voucher.value) / 100)
          : voucher.value;
      }

      let shippingCost = 0;
      let selectedCourier = null;
      if (state.checkout.deliveryMethod === 'kirim' && state.checkout.selectedDestination) {
        selectedCourier = state.checkout.selectedDestination.couriers.find(
          c => c.id === state.checkout.selectedCourierId
        ) || state.checkout.selectedDestination.couriers[0];
        shippingCost = selectedCourier ? selectedCourier.cost : 0;
      }

      const grandTotal = Math.max(0, subtotal - discount) + shippingCost;
      return { detailedItems, subtotal, totalQty, hasUpcycledDenim, discount, voucher, shippingCost, selectedCourier, grandTotal };
    }

    function addToCart(productId, variantId, optionLabel, qty = 1) {
      const product = PRODUCTS.find(p => p.id === productId);
      const variant = product.variants.find(v => v.id === variantId) || product.variants[0];
      const option = variant.options.find(o => o.label === optionLabel) || variant.options[0];
      if (!option || option.stock <= 0) {
        showToast('Maaf, varian ini sedang habis');
        return;
      }

      const existing = state.cart.find(
        c => c.productId === productId && c.variantId === variant.id && c.optionLabel === option.label
      );
      if (existing) {
        const nextQty = Math.min(option.stock, existing.qty + qty);
        existing.qty = nextQty;
      } else {
        state.cart.push({
          productId,
          variantId: variant.id,
          optionLabel: option.label,
          qty: Math.min(option.stock, qty)
        });
      }

      updateNavBadge();
      renderApp();
      showToast(`${product.name} ditambahkan ke pesanan`);
    }

    function updateCartQty(idx, delta) {
      const item = state.cart[idx];
      if (!item) return;
      const product = PRODUCTS.find(p => p.id === item.productId);
      const variant = product.variants.find(v => v.id === item.variantId) || product.variants[0];
      const option = variant.options.find(o => o.label === item.optionLabel) || variant.options[0];
      const next = item.qty + delta;
      if (next <= 0) {
        state.cart.splice(idx, 1);
      } else if (next <= option.stock) {
        item.qty = next;
      } else {
        showToast(`Maksimal stok tersedia (${option.stock} pcs)`);
      }
      updateNavBadge();
      renderApp();
    }

    function removeCartItem(idx) {
      state.cart.splice(idx, 1);
      updateNavBadge();
      renderApp();
    }

    function renderProductArtwork(product, variant, angleIdx = 0, compact = false) {
      const hex = variant ? variant.hex : '#B5A492';
      const angleLabels = ['Flat Lay', 'Detail Jahitan & Manik', 'Styling Komposisi', 'Tampilan Pemakaian'];
      const angleTag = angleLabels[angleIdx] || 'Flat Lay';

      if (product.upcycledDenim) {
        return `
          <div class="relative w-full h-full flex items-center justify-center overflow-hidden" style="background: linear-gradient(145deg, ${hex}, #243342);">
            <svg viewBox="0 0 240 240" class="w-4/5 h-4/5 drop-shadow-md transition-transform duration-300 group-hover:scale-105">
              <defs>
                <pattern id="sashiko-${product.id}-${angleIdx}" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M10 2 L10 18 M2 10 L18 10" stroke="#FAF7F2" stroke-width="1.3" stroke-dasharray="3 2" opacity="0.65"/>
                </pattern>
              </defs>
              <path d="M120 26 C120 12, 134 12, 134 26 L134 44 L120 44 Z" fill="none" stroke="#D8C3AE" stroke-width="3.5"/>
              ${product.id === 'fish-pocket' ? `
                <path d="M45 125 C65 78, 145 78, 175 125 C195 102, 205 102, 198 125 C205 148, 195 148, 175 125 C145 172, 65 172, 45 125 Z" fill="${hex}" stroke="#FAF7F2" stroke-width="2" stroke-dasharray="5 3"/>
                <path d="M75 125 C95 95, 135 95, 155 125 C135 155, 95 155, 75 125 Z" fill="url(#sashiko-${product.id}-${angleIdx})"/>
                <circle cx="72" cy="118" r="4.5" fill="#FAF7F2"/>
              ` : `
                <rect x="64" y="50" width="112" height="128" rx="26" fill="${hex}" stroke="#FAF7F2" stroke-width="2" stroke-dasharray="5 3"/>
                <rect x="74" y="60" width="92" height="108" rx="20" fill="url(#sashiko-${product.id}-${angleIdx})"/>
                <circle cx="164" cy="64" r="16" fill="#FAF7F2" opacity="0.92"/>
                <circle cx="164" cy="64" r="7" fill="#B4534A" opacity="0.8"/>
              `}
            </svg>
            ${!compact ? `
              <span class="absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-medium backdrop-blur-xs" style="background-color: rgba(250,247,242,0.88); color: #2C2825;">
                ${angleTag}
              </span>
            ` : ''}
          </div>
        `;
      }

      if (product.category === 'Cincin') {
        return `
          <div class="relative w-full h-full flex items-center justify-center overflow-hidden" style="background: linear-gradient(145deg, var(--bg-main), var(--bg-card));">
            <svg viewBox="0 0 240 240" class="w-4/5 h-4/5 transition-transform duration-300 group-hover:scale-105">
              <ellipse cx="120" cy="134" rx="54" ry="44" fill="none" stroke="#C89E8A" stroke-width="4"/>
              <ellipse cx="120" cy="128" rx="54" ry="44" fill="none" stroke="#E2B9A8" stroke-width="2.2" stroke-dasharray="14 4"/>
              <polygon points="120,66 136,84 120,102 104,84" fill="${hex}" stroke="#FFFFFF" stroke-width="1.5"/>
              <polygon points="120,72 131,84 120,96 109,84" fill="#FFFFFF" opacity="0.45"/>
              ${angleIdx >= 2 ? `<circle cx="96" cy="96" r="6" fill="${hex}" opacity="0.85"/><circle cx="144" cy="96" r="6" fill="${hex}" opacity="0.85"/>` : ''}
            </svg>
            ${!compact ? `
              <span class="absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-medium badge-oat">
                ${angleTag}
              </span>
            ` : ''}
          </div>
        `;
      }

      return `
        <div class="relative w-full h-full flex items-center justify-center overflow-hidden" style="background: linear-gradient(145deg, var(--bg-main), var(--bg-card));">
          <svg viewBox="0 0 240 240" class="w-4/5 h-4/5 transition-transform duration-300 group-hover:scale-105">
            <circle cx="120" cy="120" r="62" fill="none" stroke="#C89E8A" stroke-width="2.5" stroke-dasharray="4 3"/>
            ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const cx = 120 + 62 * Math.cos(rad);
              const cy = 120 + 62 * Math.sin(rad);
              const isSpacer = idx % 2 === 1;
              return isSpacer
                ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="#C89E8A"/>`
                : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8.5" fill="${hex}" stroke="#FFFFFF" stroke-width="1.2"/>`;
            }).join('')}
          </svg>
          ${!compact ? `
            <span class="absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-medium badge-oat">
              ${angleTag}
            </span>
          ` : ''}
        </div>
      `;
    }

    let heroAutoTimer = null;

    function startHeroAutoSlide() {
      clearInterval(heroAutoTimer);
      heroAutoTimer = setInterval(() => {
        if (state.view === 'home') {
          state.heroSlide = (state.heroSlide + 1) % Math.max(heroCount(), 1);
          renderApp();
        }
      }, 5200);
    }

    function setHeroSlide(index) {
      state.heroSlide = ((index % Math.max(heroCount(), 1)) + Math.max(heroCount(), 1)) % Math.max(heroCount(), 1);
      renderApp();
      startHeroAutoSlide();
    }

    function changeHeroSlide(delta) {
      setHeroSlide(state.heroSlide + delta);
    }

    function handleHeroTouchStart(e) {
      if (e.touches && e.touches.length > 0) {
        state.heroTouchStartX = e.touches[0].clientX;
      }
    }

    function handleHeroTouchEnd(e) {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const diff = e.changedTouches[0].clientX - state.heroTouchStartX;
      if (Math.abs(diff) > 36) {
        changeHeroSlide(diff < 0 ? 1 : -1);
      }
    }

    function renderHeroShowcaseSlide() {
      const bracelet = heroPick(0);
      const bloom = heroPick(1);
      const fish = heroPick(2);

      if (state.heroSlide === 0) {
        return `
          <div
            ontouchstart="handleHeroTouchStart(event)"
            ontouchend="handleHeroTouchEnd(event)"
            class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:h-[232px] select-none"
          >
            <div onclick="navigateTo('detail', '${bracelet.id}')" class="group card-hover cursor-pointer rounded-2xl p-3 border h-full flex flex-col justify-between" style="background-color: var(--bg-card); border-color: var(--border-line);">
              <div class="h-[146px] w-full rounded-xl overflow-hidden shrink-0">
                ${renderProductArtwork(bracelet, bracelet.variants[0], 0, true)}
              </div>
              <div class="pt-2">
                <div class="text-[10px] uppercase tracking-wider truncate" style="color: var(--text-secondary);">Beaded &amp; Pearl Series</div>
                <div class="font-brand text-lg font-semibold leading-snug truncate group-hover:underline">${bracelet.name}</div>
              </div>
            </div>

            <div onclick="navigateTo('detail', '${bloom.id}')" class="group card-hover cursor-pointer rounded-2xl p-3 border h-full flex flex-col justify-between" style="background-color: #2E3D4F; border-color: #2E3D4F; color: #FAF7F2;">
              <div class="h-[146px] w-full rounded-xl overflow-hidden shrink-0">
                ${renderProductArtwork(bloom, bloom.variants[0], 1, true)}
              </div>
              <div class="pt-2">
                <div class="text-[10px] uppercase tracking-wider opacity-80 truncate">Upcycled Sashiko Denim</div>
                <div class="font-brand text-lg font-semibold leading-snug truncate group-hover:underline">${bloom.name}</div>
              </div>
            </div>
          </div>
        `;
      }

      if (state.heroSlide === 1) {
        return `
          <div
            ontouchstart="handleHeroTouchStart(event)"
            ontouchend="handleHeroTouchEnd(event)"
            onclick="navigateTo('detail', '${fish.id}')"
            class="group card-hover cursor-pointer rounded-2xl p-4 border sm:h-[232px] grid grid-cols-12 gap-4 items-center select-none"
            style="background-color: var(--bg-card); border-color: var(--border-line);"
          >
            <div class="col-span-5 h-[170px] sm:h-[196px] rounded-xl overflow-hidden">
              ${renderProductArtwork(fish, fish.variants[0], 1, true)}
            </div>
            <div class="col-span-7 flex flex-col justify-between h-full py-0.5 space-y-2">
              <div class="space-y-1.5">
                <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-medium badge-oat">Sorotan</span>
                <h3 class="font-brand text-2xl font-semibold leading-tight line-clamp-1 group-hover:underline">${fish.name}</h3>
                <p class="text-xs leading-relaxed line-clamp-3" style="color: var(--text-secondary);">
                  ${shortText(fish)}
                </p>
              </div>
              <div class="pt-1 flex items-center justify-between text-xs font-semibold">
                <span>${formatRupiah(fish.price)}</span>
                <span style="color: var(--accent-hover);">Lihat Detail →</span>
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div
          ontouchstart="handleHeroTouchStart(event)"
          ontouchend="handleHeroTouchEnd(event)"
          class="card-hover rounded-2xl p-5 border sm:h-[232px] flex flex-col justify-between select-none"
          style="background-color: var(--bg-card); border-color: var(--border-line);"
        >
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-white" style="background-color: var(--accent-sage);">Voucher</span>
              <span class="text-[11px]" style="color: var(--text-secondary);"></span>
            </div>
            <h3 class="font-brand text-2xl sm:text-3xl font-semibold leading-tight line-clamp-1">${heroPromo.title()}</h3>
            <p class="text-xs leading-relaxed line-clamp-2" style="color: var(--text-secondary);">
              ${heroPromo.text()}
            </p>
          </div>

          <div class="pt-2 flex items-center justify-between gap-3">
            <div class="px-3.5 py-2 rounded-xl border border-dashed text-xs font-semibold tracking-wider" style="border-color: var(--accent-primary); background-color: var(--bg-elevated);">
              SAEVÉ
            </div>
            <button onclick="scrollToCatalog()" class="btn-primary px-4 py-2 rounded-full text-xs">
              Belanja
            </button>
          </div>
        </div>
      `;
    }

    function renderHomeView() {
      const categories = ['Semua', ...new Set(PRODUCTS.map(p => p.category))];
      const q = state.searchQuery.trim().toLowerCase();

      const filteredProducts = PRODUCTS.filter(p => {
        const matchCat = state.selectedCategory === 'Semua' || p.category === state.selectedCategory;
        const matchQ = !q ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        return matchCat && matchQ;
      });

      const { detailedItems, subtotal, totalQty } = getCartDetails();
      const slideCaptions = [
        '1/3 · Sorotan Koleksi & Upcycled Denim',
        '2/3 · Edisi Terbatas Sashiko Handcraft',
        '3/3 · Promo & Voucher Checkout'
      ];

      return `
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-10">

          <!-- Editorial Banner Hero with Slideable Interactive Showcase -->
          <section class="surface-card rounded-3xl p-6 sm:p-9 lg:p-11 overflow-hidden">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <!-- Left Editorial Copy -->
              <div class="lg:col-span-6 space-y-5">
                <div class="flex flex-wrap items-center gap-2 text-xs" style="color: var(--text-secondary);">
                  <span class="px-3 py-1 rounded-full font-medium badge-oat">Handmade Studio</span>
                  <span>•</span>
                  <span>Upcycled Sashiko Denim</span>
                </div>

                <h1 class="font-brand text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight" style="color: var(--text-primary);">
                  Kilau Halus yang Dirangkai Perlahan untuk Setiap Cerita.
                </h1>

                <p class="text-xs sm:text-sm leading-relaxed max-w-xl" style="color: var(--text-secondary);">
                  Setiap gelang kristal, cincin manik, dan bag charm upcycled denim dibuat satu per satu di studio kecil kami dengan perhatian penuh pada tekstur dan kenyamanan.
                </p>

                <div class="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    onclick="scrollToCatalog()"
                    class="btn-primary px-5 py-3 rounded-full text-xs sm:text-sm font-medium shadow-xs"
                  >
                    Jelajahi Koleksi
                  </button>
                  <button
                    onclick="navigateTo('story')"
                    class="px-5 py-3 rounded-full text-xs sm:text-sm font-medium badge-oat hover:opacity-85 transition-opacity"
                  >
                    Cerita Upcycled Denim
                  </button>
                  <button
                    onclick="openCatalogModal()"
                    title="Lihat & unduh SAEVÉ Catalog 2026 (PDF)"
                    class="btn-outline px-4 py-3 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M4 17v1a2 2 0 002 2h12a2 2 0 002-2v-1"></path>
                    </svg>
                    <span>Katalog PDF</span>
                  </button>
                </div>
              </div>

              <!-- Right Interactive Slideable Visual Showcase Frame -->
              <div class="lg:col-span-6" ${heroCount() ? '' : 'style="display:none"'}>
                <div class="rounded-3xl p-4 sm:p-5 border space-y-3.5" style="background-color: var(--bg-elevated); border-color: var(--border-line);">
                  ${renderHeroShowcaseSlide()}

                  <!-- Carousel Controls: Caption + Prev/Next Arrows & Dots -->
                  <div class="flex items-center justify-between gap-2 pt-1 px-1">
                    <span class="text-[11px] truncate" style="color: var(--text-secondary);">
                      ${(state.heroSlide % Math.max(heroCount(), 1)) + 1}/${heroCount()} · Sorotan Koleksi
                    </span>

                    <div class="flex items-center gap-2 shrink-0">
                      <div class="flex items-center gap-1.5 mr-1">
                        ${Array.from({ length: heroCount() }, (_, i) => i).map(idx => `
                          <button
                            onclick="setHeroSlide(${idx})"
                            aria-label="Slide ${idx + 1}"
                            class="h-1.5 rounded-full transition-all"
                            style="width: ${state.heroSlide === idx ? '18px' : '6px'}; background-color: ${state.heroSlide === idx ? 'var(--accent-primary)' : 'var(--border-line)'};"
                          ></button>
                        `).join('')}
                      </div>

                      <button
                        onclick="changeHeroSlide(-1)"
                        aria-label="Slide sebelumnya"
                        class="w-7 h-7 rounded-full border flex items-center justify-center text-xs hover:opacity-80 transition-opacity"
                        style="border-color: var(--border-line); background-color: var(--bg-card);"
                      >
                        ‹
                      </button>
                      <button
                        onclick="changeHeroSlide(1)"
                        aria-label="Slide berikutnya"
                        class="w-7 h-7 rounded-full border flex items-center justify-center text-xs hover:opacity-80 transition-opacity"
                        style="border-color: var(--border-line); background-color: var(--bg-card);"
                      >
                        ›
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Main Split Workspace: Left Product Catalog (~68%) + Right Sticky Cart & Quick Track (~32%) -->
          <section id="catalog-section" class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-20">

            <!-- LEFT: Clean Filter Bar + All Products Grid -->
            <div class="lg:col-span-8 space-y-5">
              <!-- Category Filter Pills -->
              <div class="flex flex-wrap items-center gap-2">
                ${categories.map(cat => {
                  const active = state.selectedCategory === cat;
                  return `
                    <button
                      onclick="setCategory('${cat}')"
                      class="px-4 py-2 rounded-full text-xs font-medium transition-all ${active ? 'text-white shadow-xs' : 'btn-outline'}"
                      style="${active ? 'background-color: var(--accent-primary);' : ''}"
                    >
                      ${cat}
                    </button>
                  `;
                }).join('')}
              </div>

              ${q ? `
                <div class="flex items-center justify-between px-4 py-2.5 rounded-xl surface-card text-xs">
                  <span>Menampilkan hasil untuk <strong>"${state.searchQuery}"</strong> (${filteredProducts.length} produk)</span>
                  <button onclick="clearSearch()" class="underline" style="color: var(--accent-terra);">Hapus filter</button>
                </div>
              ` : ''}

              <!-- Product Grid -->
              ${filteredProducts.length === 0 ? `
                <div class="surface-card rounded-2xl p-10 text-center space-y-3">
                  <p class="font-brand text-2xl">Produk tidak ditemukan</p>
                  <p class="text-xs" style="color: var(--text-secondary);">Coba kata kunci lain atau pilih kategori Semua.</p>
                  <button onclick="resetFilters()" class="btn-primary px-5 py-2 rounded-full text-xs">Tampilkan Semua Produk</button>
                </div>
              ` : `
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  ${filteredProducts.map(product => {
                    const totalStock = product.variants.reduce(
                      (sum, v) => sum + v.options.reduce((s, o) => s + o.stock, 0),
                      0
                    );
                    const isOutOfStock = totalStock <= 0;
                    const isLowStock = totalStock > 0 && totalStock <= 3;

                    return `
                      <article
                        onclick="navigateTo('detail', '${product.id}')"
                        class="group surface-card card-hover rounded-2xl overflow-hidden flex flex-col cursor-pointer"
                      >
                        <!-- Product Image Frame -->
                        <div class="relative aspect-square w-full overflow-hidden">
                          ${renderProductArtwork(product, product.variants[0], 0, true)}

                          <!-- Top Badges -->
                          <div class="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-start justify-between gap-1">
                            ${product.upcycledDenim ? `
                              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-medium badge-oat shadow-2xs">
                                Upcycled Denim
                              </span>
                            ` : '<span></span>'}

                            ${isOutOfStock ? `
                              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-black/70 text-white">
                                Stok Habis
                              </span>
                            ` : isLowStock ? `
                              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-medium text-white" style="background-color: var(--accent-terra);">
                                Sisa ${totalStock}
                              </span>
                            ` : ''}
                          </div>
                        </div>

                        <!-- Card Content -->
                        <div class="p-3.5 sm:p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div class="space-y-1">
                            <div class="text-[10px] uppercase tracking-wider" style="color: var(--text-secondary);">
                              ${product.category}
                            </div>
                            <h3 class="font-brand text-lg sm:text-xl font-semibold leading-snug group-hover:underline">
                              ${product.name}
                            </h3>
                            <p class="text-[11px] line-clamp-2 leading-relaxed" style="color: var(--text-secondary);">
                              ${shortText(product)}
                            </p>
                          </div>

                          <div class="pt-2 border-t flex items-center justify-between gap-2" style="border-color: var(--border-line);">
                            <span class="text-xs sm:text-sm font-semibold">${formatRupiah(product.price)}</span>
                            <button
                              onclick="event.stopPropagation(); addToCart('${product.id}', '${product.variants[0].id}', '${product.variants[0].options[0].label}', 1)"
                              ${isOutOfStock ? 'disabled' : ''}
                              class="px-3 py-1.5 rounded-full text-[11px] font-medium transition-all ${isOutOfStock ? 'opacity-40 cursor-not-allowed border' : 'btn-primary'}"
                            >
                              + Pesan
                            </button>
                          </div>
                        </div>
                      </article>
                    `;
                  }).join('')}
                </div>
              `}
            </div>

            <!-- RIGHT: Sticky Integrated Cart Panel + Quick Order Tracker Card -->
            <div class="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
              <!-- Card 1: Pesanan Anda -->
              <aside id="home-cart-panel" class="surface-card card-hover rounded-3xl p-5 space-y-4" style="box-shadow: var(--shadow-soft);">
                <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--border-line);">
                  <div>
                    <h2 class="font-brand text-2xl font-semibold">Pesanan Anda</h2>
                    <p class="text-[11px]" style="color: var(--text-secondary);">Ringkasan keranjang belanja</p>
                  </div>
                  <span class="px-2.5 py-1 rounded-full text-xs font-medium badge-oat">
                    ${totalQty} item
                  </span>
                </div>

                ${detailedItems.length === 0 ? `
                  <div class="py-6 text-center space-y-2">
                    <p class="text-xs" style="color: var(--text-secondary);">Keranjang masih kosong.</p>
                    <p class="text-[11px]" style="color: var(--text-secondary);">Pilih produk di samping untuk mulai memesan tanpa perlu login.</p>
                  </div>
                ` : `
                  <div class="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                    ${detailedItems.map(item => `
                      <div class="p-3 rounded-xl surface-elevated hover-lift flex gap-3 items-start">
                        <div class="w-14 h-14 rounded-lg overflow-hidden shrink-0">
                          ${renderVariantPhoto(item.product, item.variant, 0, true)}
                        </div>
                        <div class="flex-1 min-w-0">
                          <div class="flex items-start justify-between gap-2">
                            <h4 class="text-xs font-semibold truncate">${item.product.name}</h4>
                            <button onclick="removeCartItem(${item.idx})" title="Hapus" class="text-[11px] opacity-60 hover:opacity-100">✕</button>
                          </div>
                          <p class="text-[11px] truncate" style="color: var(--text-secondary);">
                            ${item.variant.colorName} · ${item.option.label}
                          </p>
                          ${item.product.upcycledDenim ? `
                            <span class="inline-block mt-1 px-1.5 py-0.2 rounded text-[9px] badge-oat">Upcycled Denim</span>
                          ` : ''}
                          <div class="mt-2 flex items-center justify-between">
                            <span class="text-xs font-semibold">${formatRupiah(item.lineTotal)}</span>
                            <div class="inline-flex items-center rounded-lg border" style="border-color: var(--border-line);">
                              <button onclick="updateCartQty(${item.idx}, -1)" class="px-2 py-0.5 text-xs hover:opacity-75">−</button>
                              <span class="px-2 text-xs font-medium">${item.qty}</span>
                              <button onclick="updateCartQty(${item.idx}, 1)" class="px-2 py-0.5 text-xs hover:opacity-75">+</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    `).join('')}
                  </div>

                  <div class="pt-3 border-t space-y-3.5" style="border-color: var(--border-line);">
                    <div class="flex items-center justify-between text-xs">
                      <span style="color: var(--text-secondary);">Subtotal Produk</span>
                      <span class="text-base font-semibold">${formatRupiah(subtotal)}</span>
                    </div>
                    <button onclick="navigateTo('checkout')" class="btn-primary w-full py-3.5 rounded-2xl text-xs sm:text-sm tracking-wide">
                      Lanjut ke Checkout →
                    </button>

                    <!-- 3-Step Horizontal Indicator Line below Checkout Button -->
                    <div class="flex items-center justify-center gap-1.5 pt-0.5" title="Langkah 1 dari 3: Pilih Produk & Keranjang">
                      <span class="h-1 w-6 rounded-full" style="background-color: var(--accent-primary);"></span>
                      <span class="h-1 w-1.5 rounded-full" style="background-color: var(--border-line);"></span>
                      <span class="h-1 w-2.5 rounded-full" style="background-color: var(--accent-terra);"></span>
                    </div>
                  </div>
                `}
              </aside>

              <!-- Card 2: Lacak Pesanan (SV-...) Notification-style Card -->
              <div class="surface-card card-hover rounded-3xl p-5 space-y-3" style="box-shadow: var(--shadow-soft);">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-sm font-semibold tracking-tight" style="color: var(--text-primary);">
                    Lacak Pesanan (SV-...)
                  </h3>
                  <span class="px-2.5 py-1 rounded-full text-[11px] font-medium badge-oat whitespace-nowrap">
                    Lacak Status
                  </span>
                </div>

                <p class="text-xs leading-relaxed" style="color: var(--text-secondary);">
                  Sudah checkout? Cek ongkir, status pembayaran &amp; resi pesanan Anda secara langsung.
                </p>

                <form onsubmit="submitQuickTrack(event)" class="flex items-center gap-2 pt-0.5">
                  <input
                    type="text"
                    value="${state.quickTrackInput}"
                    oninput="state.quickTrackInput = this.value"
                    placeholder="SV-261212-101"
                    class="input-saeve flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm uppercase"
                  />
                  <button
                    type="submit"
                    class="btn-primary px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-medium shrink-0"
                  >
                    Cek
                  </button>
                </form>
              </div>
            </div>
          </section>
        </div>
      `;
    }

    function submitQuickTrack(event) {
      if (event) event.preventDefault();
      const code = (state.quickTrackInput || '').trim().toUpperCase();
      if (!code) {
        showToast('Masukkan kode pesanan (contoh: SV-261212-101)');
        return;
      }
      state.trackingSearchCode = code;
      navigateTo('tracking');
    }

    function setCategory(cat) {
      state.selectedCategory = cat;
      renderApp();
    }

    function resetFilters() {
      state.selectedCategory = 'Semua';
      state.searchQuery = '';
      const input = document.getElementById('global-search-input');
      if (input) input.value = '';
      renderApp();
    }

    function renderStoryView() {
      const denimProducts = PRODUCTS.filter(p => p.upcycledDenim);

      return `
        <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 space-y-12">
          <!-- Top Navigation Header Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <button
              onclick="navigateTo('home')"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium border transition-all hover:opacity-85"
              style="background-color: var(--bg-card); border-color: var(--border-line); color: var(--text-primary);"
            >
              <span>← Kembali ke Beranda</span>
            </button>
            <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">
              Story &amp; Craft / Upcycled Denim &amp; Sashiko
            </div>
          </div>

          <!-- Editorial Header -->
          <section class="surface-card rounded-3xl p-7 sm:p-11 space-y-5">
            <span class="inline-block px-3.5 py-1 rounded-full text-xs font-medium badge-oat">
              Journal &amp; Craftsmanship
            </span>
            <h1 class="font-brand text-3xl sm:text-5xl font-semibold leading-tight">
              Memberi Kehidupan Kedua pada Setiap Helai Denim Lama.
            </h1>
            <p class="text-xs sm:text-base leading-relaxed max-w-3xl" style="color: var(--text-secondary);">
              Di studio SAEVÉ Banyuwangi, kami percaya perhiasan dan aksesori tidak harus lahir dari bahan baru semata. Setiap kain denim bekas pakai dipilih, dicuci bersih, dipotong pola secara manual, lalu disulam satu per satu menggunakan teknik jelujur tradisional Jepang, <strong>Sashiko</strong>.
            </p>
          </section>

          <!-- 3 Pillars of Craft -->
          <section class="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div class="surface-card card-hover rounded-3xl p-6 space-y-3">
              <div class="w-10 h-10 rounded-2xl flex items-center justify-center font-brand text-lg font-semibold badge-oat">01</div>
              <h2 class="font-brand text-2xl font-semibold">Upcycled Denim Pilihan</h2>
              <p class="text-xs sm:text-sm leading-relaxed" style="color: var(--text-secondary);">
                Kami mengurasi tekstil denim katun tebal dengan karakter pudar (<em>fading</em>) alami. Karena berasal dari kain olahan ulang, tidak ada dua produk yang memiliki gradasi warna indigo yang sama persis.
              </p>
            </div>

            <div class="surface-card card-hover rounded-3xl p-6 space-y-3">
              <div class="w-10 h-10 rounded-2xl flex items-center justify-center font-brand text-lg font-semibold badge-oat">02</div>
              <h2 class="font-brand text-2xl font-semibold">Sulaman Tangan Sashiko</h2>
              <p class="text-xs sm:text-sm leading-relaxed" style="color: var(--text-secondary);">
                Tusukan benang katun putih di atas indigo bukan sekadar hiasan geometris, melainkan teknik memperkuat serat kain yang membutuhkan ketelitian dan ritme pengerjaan perlahan.
              </p>
            </div>

            <div class="surface-card card-hover rounded-3xl p-6 space-y-3">
              <div class="w-10 h-10 rounded-2xl flex items-center justify-center font-brand text-lg font-semibold badge-oat">03</div>
              <h2 class="font-brand text-2xl font-semibold">Handmade Shrink Charm</h2>
              <p class="text-xs sm:text-sm leading-relaxed" style="color: var(--text-secondary);">
                Setiap seri <em>Glimpse</em> dan <em>Fish Pocket</em> dilengkapi charm mini yang digambar tangan, dipanggang hingga menyusut padat, lalu dilapisi pelindung agar ringan dan tahan gores.
              </p>
            </div>
          </section>

          <!-- Interactive Lookbook & Featured Upcycled Denim Pieces -->
          <section class="space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span class="text-xs uppercase tracking-widest" style="color: var(--text-secondary);">Lookbook &amp; Koleksi Terkait</span>
                <h2 class="font-brand text-3xl font-semibold">Karya Upcycled Denim Studio SAEVÉ</h2>
              </div>
              <p class="text-xs" style="color: var(--text-secondary);">Klik kartu untuk melihat detail jahitan &amp; stok</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
              ${denimProducts.map(prod => `
                <div
                  onclick="navigateTo('detail', '${prod.id}')"
                  class="group surface-card card-hover rounded-3xl overflow-hidden cursor-pointer flex flex-col"
                >
                  <div class="aspect-square overflow-hidden relative">
                    ${renderProductArtwork(prod, prod.variants[0], 1, true)}
                    <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-medium badge-oat">
                      Upcycled Denim
                    </span>
                  </div>
                  <div class="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div class="space-y-1">
                      <h3 class="font-brand text-2xl font-semibold group-hover:underline">${prod.name}</h3>
                      <p class="text-xs leading-relaxed" style="color: var(--text-secondary);">${shortText(prod)}</p>
                    </div>
                    <div class="pt-3 border-t flex items-center justify-between text-xs" style="border-color: var(--border-line);">
                      <span class="font-semibold">${formatRupiah(prod.price)}</span>
                      <span class="font-medium" style="color: var(--accent-hover);">Lihat Detail →</span>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </section>
        </div>
      `;
    }

    function renderDetailView() {
      const product = PRODUCTS.find(p => p.id === state.detail.productId) || PRODUCTS[0];
      const variant = product.variants[state.detail.variantIdx] || product.variants[0];
      const option = variant.options[state.detail.optionIdx] || variant.options[0];
      const maxStock = option ? option.stock : 0;
      const isRing = product.category === 'Cincin';
      const breadcrumbGroup = product.upcycledDenim ? 'Upcycled Denim' : product.category;

      return `
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-14 space-y-6">
          <!-- Top Bar Matching Screenshot Reference (image_2028be.png) -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <button
              onclick="navigateTo('home')"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium border transition-all hover:opacity-85"
              style="background-color: var(--bg-card); border-color: var(--border-line); color: var(--text-primary);"
            >
              <span>← Kembali ke Koleksi</span>
            </button>

            <nav aria-label="Breadcrumb" class="text-xs sm:text-sm" style="color: var(--text-secondary);">
              Collection / ${breadcrumbGroup} / <span style="color: var(--text-primary);">${product.name}</span>
            </nav>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <!-- Left: 4-Stage Product Photo Gallery -->
            <div class="lg:col-span-6 space-y-3">
              <div class="surface-card rounded-3xl aspect-square overflow-hidden relative">
                ${renderVariantPhoto(product, variant, state.detail.angleIdx, false)}
                ${product.upcycledDenim ? `
                  <span class="absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-medium badge-oat">
                    Upcycled Denim · Handmade Sashiko
                  </span>
                ` : ''}
              </div>

              <!-- 4 Ordered Angle Thumbnails: Flat Lay, Detail, Styling, On Hand / On Bag -->
              <div class="grid grid-cols-4 gap-2.5">
                ${product.angles.map((angleTitle, idx) => {
                  const active = state.detail.angleIdx === idx;
                  return `
                    <button
                      onclick="setDetailAngle(${idx})"
                      class="rounded-2xl overflow-hidden border-2 p-1 text-left transition-all surface-card"
                      style="border-color: ${active ? 'var(--accent-primary)' : 'var(--border-line)'};"
                    >
                      <div class="aspect-square rounded-xl overflow-hidden mb-1">
                        ${renderVariantPhoto(product, variant, idx, true)}
                      </div>
                      <div class="text-[10px] font-medium truncate px-1 pb-0.5">${angleTitle}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Right: Product Info, Variant & Size Selection -->
            <div class="lg:col-span-6 surface-card rounded-3xl p-6 sm:p-8 space-y-6">
              <div class="space-y-2 border-b pb-5" style="border-color: var(--border-line);">
                <div class="flex items-center justify-between">
                  <span class="text-xs uppercase tracking-widest" style="color: var(--text-secondary);">${product.category}</span>
                  ${/cincin/i.test(product.category) ? `<button onclick="openSizeGuide()" class="text-xs font-medium underline underline-offset-4" style="color: var(--accent-sage);">
                    Panduan Ukuran
                  </button>` : ''}
                </div>
                <h1 class="font-brand text-3xl sm:text-4xl font-semibold">${product.name}</h1>
                <div class="text-xl sm:text-2xl font-semibold">${formatRupiah(product.price)}</div>
              </div>

              <p class="text-xs sm:text-sm leading-relaxed" style="color: var(--text-secondary);">
                ${formatDescription(product)}
              </p>

              ${product.material && !/bag/i.test(product.category) ? `<div class="text-xs p-3.5 rounded-xl surface-elevated space-y-1">
                <div class="font-medium">Material:</div>
                <div style="color: var(--text-secondary);">${product.material}</div>
              </div>` : ''}

              <!-- Variant / Color Selector -->
              <div class="space-y-2.5">
                <div class="flex items-center justify-between text-xs">
                  <span class="uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Tipe / Warna</span>
                  <span class="font-medium">${variant.colorName}</span>
                </div>
                <div class="flex flex-wrap gap-2.5">
                  ${product.variants.map((v, idx) => {
                    const active = state.detail.variantIdx === idx;
                    return `
                      <button
                        onclick="setDetailVariant(${idx})"
                        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition-all"
                        style="background-color: ${active ? 'var(--bg-elevated)' : 'transparent'}; border-color: ${active ? 'var(--accent-primary)' : 'var(--border-line)'};"
                      >
                        <span>${v.colorName}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Size / Option Chips -->
              <div class="space-y-2.5">
                <div class="flex items-center justify-between text-xs">
                  <span class="uppercase tracking-wider font-medium" style="color: var(--text-secondary);">
                    ${/cincin/i.test(product.category) ? 'Ukuran Cincin' : variant.options.some((o) => o.label !== 'Standar') ? 'Varian' : ''}
                  </span>
                  <span class="font-medium" style="color: ${maxStock > 0 ? 'var(--accent-sage)' : 'var(--accent-terra)'};">
                    ${maxStock > 0 ? `Stok tersedia: ${maxStock} pcs` : 'Stok habis'}
                  </span>
                </div>
                <div class="flex flex-wrap gap-2" ${!/cincin/i.test(product.category) && variant.options.every((o) => o.label === 'Standar') ? 'style="display:none"' : ''}>
                  ${variant.options.map((opt, idx) => {
                    const active = state.detail.optionIdx === idx;
                    const oos = opt.stock <= 0;
                    return `
                      <button
                        onclick="setDetailOption(${idx})"
                        class="px-3.5 py-2 rounded-xl text-xs font-medium border transition-all ${oos ? 'opacity-45 line-through' : ''}"
                        style="background-color: ${active ? 'var(--accent-primary)' : 'var(--bg-elevated)'}; color: ${active ? '#FFFFFF' : 'var(--text-primary)'}; border-color: ${active ? 'var(--accent-primary)' : 'var(--border-line)'};"
                      >
                        ${opt.label}
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Quantity & Add to Order CTA -->
              <div class="pt-3 border-t flex flex-col sm:flex-row items-stretch sm:items-center gap-3" style="border-color: var(--border-line);">
                <div class="inline-flex items-center justify-between sm:justify-start rounded-xl border px-2 py-1 surface-elevated" style="border-color: var(--border-line);">
                  <button onclick="changeDetailQty(-1)" class="px-3 py-1.5 text-sm font-medium">−</button>
                  <span class="px-4 text-sm font-semibold">${state.detail.qty}</span>
                  <button onclick="changeDetailQty(1)" class="px-3 py-1.5 text-sm font-medium">+</button>
                </div>

                <button
                  onclick="submitDetailToCart()"
                  ${maxStock <= 0 ? 'disabled' : ''}
                  class="btn-primary flex-1 py-3.5 px-6 rounded-xl text-xs sm:text-sm uppercase tracking-wider"
                >
                  ${maxStock <= 0 ? 'Stok Habis' : 'Tambah ke Pesanan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function setDetailAngle(idx) {
      state.detail.angleIdx = idx;
      renderApp();
    }

    function setDetailVariant(idx) {
      state.detail.variantIdx = idx;
      state.detail.angleIdx = 0;
      state.detail.optionIdx = 0;
      state.detail.qty = 1;
      renderApp();
    }

    function setDetailOption(idx) {
      state.detail.optionIdx = idx;
      state.detail.qty = 1;
      renderApp();
    }

    function changeDetailQty(delta) {
      const product = PRODUCTS.find(p => p.id === state.detail.productId);
      const variant = product.variants[state.detail.variantIdx];
      const option = variant.options[state.detail.optionIdx];
      const maxStock = option ? option.stock : 1;
      const next = state.detail.qty + delta;
      if (next >= 1 && next <= Math.max(1, maxStock)) {
        state.detail.qty = next;
        renderApp();
      }
    }

    function submitDetailToCart() {
      const product = PRODUCTS.find(p => p.id === state.detail.productId);
      const variant = product.variants[state.detail.variantIdx];
      const option = variant.options[state.detail.optionIdx];
      addToCart(product.id, variant.id, option.label, state.detail.qty);
    }

    function renderCheckoutView() {
      const { detailedItems, subtotal, hasUpcycledDenim, discount, voucher, shippingCost, selectedCourier, grandTotal } = getCartDetails();

      if (detailedItems.length === 0) {
        return `
          <div class="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <h1 class="font-brand text-3xl font-semibold">Keranjang Pesanan Kosong</h1>
            <p class="text-xs sm:text-sm" style="color: var(--text-secondary);">Silakan pilih produk terlebih dahulu sebelum menuju checkout.</p>
            <button onclick="navigateTo('home')" class="btn-primary px-6 py-3 rounded-full text-xs uppercase tracking-wider">Kembali ke Home</button>
          </div>
        `;
      }

      const dest = state.checkout.selectedDestination;
      const filteredDestinations = DESTINATIONS.filter(d =>
        d.label.toLowerCase().includes(state.checkout.destinationSearch.toLowerCase()) ||
        d.postal.includes(state.checkout.destinationSearch)
      );

      return `
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 space-y-6">
          <!-- Top Bar Matching Screenshot Reference (image_2024c3.png) -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <button
              onclick="navigateTo('home')"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium border transition-all hover:opacity-85"
              style="background-color: var(--bg-card); border-color: var(--border-line); color: var(--text-primary);"
            >
              <span>← Kembali ke Katalog &amp; Keranjang</span>
            </button>

            <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">
              Langkah 2 dari 2 • Pengisian Data Pengiriman
            </div>
          </div>

          <!-- Two-Column Checkout: Left Form + Right Sticky Summary with Submit Button -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

            <!-- LEFT COLUMN: Customer & Shipping Form (Matching image_1fb7c6.png) -->
            <div class="lg:col-span-7 space-y-5">
              <div>
                <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Checkout</h1>
                <p class="text-xs italic mt-1" style="color: var(--text-secondary);">Tanpa akun. Cukup isi data berikut.</p>
              </div>

              <!-- Nama -->
              <div class="space-y-1.5">
                <label class="block text-[11px] font-medium uppercase tracking-wider" style="color: var(--text-secondary);">NAMA</label>
                <input
                  type="text"
                  value="${state.checkout.name}"
                  oninput="state.checkout.name = this.value"
                  placeholder="Nama lengkap penerima"
                  class="input-saeve w-full px-4 py-3 rounded-2xl text-sm"
                />
              </div>

              <!-- No. WhatsApp -->
              <div class="space-y-1.5">
                <label class="block text-[11px] font-medium uppercase tracking-wider" style="color: var(--text-secondary);">NO. WHATSAPP</label>
                <input
                  type="tel"
                  value="${state.checkout.whatsapp}"
                  oninput="state.checkout.whatsapp = this.value"
                  onblur="handleWaBlur(this)"
                  placeholder="Contoh: 081234567890"
                  class="input-saeve w-full px-4 py-3 rounded-2xl text-sm"
                />
                <p class="text-[11px]" style="color: var(--text-secondary);">Gunakan nomor WhatsApp aktif.</p>
              </div>

              <!-- Pengambilan Toggle -->
              <div class="space-y-2">
                <label class="block text-[11px] font-medium uppercase tracking-wider" style="color: var(--text-secondary);">PENGAMBILAN</label>
                <div class="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onclick="setDeliveryMethod('kirim')"
                    class="px-5 py-2.5 rounded-full text-xs font-medium uppercase tracking-wider border transition-all"
                    style="background-color: ${state.checkout.deliveryMethod === 'kirim' ? 'var(--badge-bg)' : 'transparent'}; border-color: ${state.checkout.deliveryMethod === 'kirim' ? 'var(--accent-primary)' : 'var(--border-line)'};"
                  >
                    DIKIRIM
                  </button>
                  <button
                    type="button"
                    onclick="setDeliveryMethod('pickup')"
                    class="px-5 py-2.5 rounded-full text-xs font-medium uppercase tracking-wider border transition-all"
                    style="background-color: ${state.checkout.deliveryMethod === 'pickup' ? 'var(--badge-bg)' : 'transparent'}; border-color: ${state.checkout.deliveryMethod === 'pickup' ? 'var(--accent-primary)' : 'var(--border-line)'};"
                  >
                    AMBIL DI TOKO
                  </button>
                </div>
              </div>

              ${state.checkout.deliveryMethod === 'kirim' ? `
                <!-- Kecamatan / Kelurahan Tujuan -->
                <div class="space-y-2">
                  <label class="block text-[11px] font-medium uppercase tracking-wider" style="color: var(--text-secondary);">KECAMATAN / KELURAHAN TUJUAN</label>

                  ${dest ? `
                    <div class="surface-elevated rounded-2xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <div class="text-sm font-semibold">${dest.label}</div>
                        <div class="text-xs mt-0.5" style="color: var(--text-secondary);">Kode pos ${dest.postal}</div>
                      </div>
                      <button type="button" onclick="clearDestination()" class="text-xs font-medium underline underline-offset-4" style="color: var(--accent-terra);">
                        Ubah
                      </button>
                    </div>
                  ` : `
                    <div class="space-y-2">
                      <input
                        type="text"
                        value="${state.checkout.destinationSearch}"
                        oninput="searchDest(this.value)"
                        placeholder="Ketik kecamatan / kota (mis. Giri, Banyuwangi, Malang, Jakarta)..."
                        class="input-saeve w-full px-4 py-3 rounded-2xl text-sm"
                      />
                      <div id="dest-list"></div>
                    </div>
                  `}
                </div>

                <!-- Detail Alamat -->
                <div class="space-y-1.5">
                  <label class="block text-[11px] font-medium uppercase tracking-wider" style="color: var(--text-secondary);">DETAIL ALAMAT</label>
                  <textarea
                    rows="2"
                    oninput="state.checkout.addressDetail = this.value"
                    placeholder="Nama jalan, nomor rumah, RT/RW, patokan..."
                    class="input-saeve w-full px-4 py-3 rounded-2xl text-sm"
                  >${state.checkout.addressDetail}</textarea>
                </div>

                <!-- Automatic Shipping Courier List (Matching image_1fb7c6.png) -->
                ${dest ? `
                  <div class="space-y-2.5 pt-1">
                    <label class="block text-[11px] font-medium uppercase tracking-wider" style="color: var(--text-secondary);">PILIH LAYANAN PENGIRIMAN</label>
                    <div class="space-y-2.5">
                      ${dest.couriers.map(c => {
                        const isSelected = selectedCourier && selectedCourier.id === c.id;
                        return `
                          <button
                            type="button"
                            onclick="selectCourier('${c.id}')"
                            class="w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-4"
                            style="background-color: ${isSelected ? 'var(--bg-card)' : 'var(--bg-elevated)'}; border-color: ${isSelected ? 'var(--accent-primary)' : 'var(--border-line)'}; border-width: ${isSelected ? '2px' : '1px'};"
                          >
                            <div>
                              <div class="text-xs sm:text-sm font-semibold tracking-wide">${c.name}</div>
                              <div class="text-xs mt-0.5" style="color: var(--text-secondary);">${c.desc}</div>
                            </div>
                            <div class="text-xs sm:text-sm font-semibold whitespace-nowrap">
                              ${formatRupiah(c.cost)}
                            </div>
                          </button>
                        `;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}
              ` : `
                <div class="surface-card rounded-2xl p-4 text-xs space-y-1">
                  <div class="font-semibold">Ambil Langsung di Studio SAEVÉ</div>
                  <p style="color: var(--text-secondary);">${STORE_ADDRESS} · Bebas ongkos kirim. Jadwal pengambilan dikonfirmasi melalui WhatsApp.</p>
                </div>
              `}

              <!-- Mandatory Upcycled Denim Confirmation Checkbox (#B4534A Soft Terracotta Red) -->
              ${hasUpcycledDenim ? `
                <label class="flex items-start gap-3 p-4 rounded-2xl border cursor-pointer" style="border-color: var(--accent-terra); background-color: rgba(180, 83, 74, 0.06);">
                  <input
                    type="checkbox"
                    ${state.checkout.denimConfirmed ? 'checked' : ''}
                    onchange="state.checkout.denimConfirmed = this.checked; renderApp();"
                    class="mt-1 w-4 h-4 rounded"
                    style="accent-color: var(--accent-terra);"
                  />
                  <span class="text-xs leading-relaxed">
                    <strong style="color: var(--accent-terra);">Konfirmasi Produk Upcycled Denim:</strong> Saya memahami bahwa seri <em>Upcycled Denim</em> menggunakan bahan denim daur ulang dan sulaman tangan Sashiko, sehingga gradasi warna kain serta detail jahitan tiap produk memiliki karakter unik dan tidak identik 100%.
                  </span>
                </label>
              ` : ''}
            </div>

            <!-- RIGHT COLUMN: STICKY RINGKASAN PESANAN + TOMBOL BUAT PESANAN (NO SCROLL NEEDED) -->
            <aside class="lg:col-span-5 lg:sticky lg:top-20 surface-card rounded-3xl p-6 space-y-5" style="box-shadow: var(--shadow-soft);">
              <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--border-line);">
                <h2 class="font-brand text-2xl font-semibold">Ringkasan Pesanan</h2>
                <span class="text-xs" style="color: var(--text-secondary);">${detailedItems.length} jenis</span>
              </div>

              <!-- Itemized Products -->
              <div class="space-y-2.5 max-h-52 overflow-y-auto pr-1 text-xs">
                ${detailedItems.map(item => `
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <div class="font-medium">${item.product.name} <span style="color: var(--text-secondary);">× ${item.qty}</span></div>
                      <div class="text-[11px]" style="color: var(--text-secondary);">${item.variant.colorName} · ${item.option.label}</div>
                    </div>
                    <span class="font-medium whitespace-nowrap">${formatRupiah(item.lineTotal)}</span>
                  </div>
                `).join('')}
              </div>

              <!-- Voucher Selector Row -->
              <div class="pt-3 border-t" style="border-color: var(--border-line);">
                <button
                  type="button"
                  onclick="openVoucherModal()"
                  class="w-full p-3 rounded-xl surface-elevated flex items-center justify-between text-xs hover:opacity-85"
                >
                  <span class="font-medium" style="color: ${voucher ? 'var(--accent-sage)' : 'var(--text-primary)'};">
                    ${voucher ? `Voucher aktif: ${voucher.code}` : 'Gunakan Voucher / Kode Promo'}
                  </span>
                  <span style="color: var(--text-secondary);">Pilih ›</span>
                </button>
              </div>

              <!-- Cost Breakdown -->
              <div class="space-y-2 pt-2 border-t text-xs" style="border-color: var(--border-line);">
                <div class="flex justify-between">
                  <span style="color: var(--text-secondary);">Subtotal</span>
                  <span>${formatRupiah(subtotal)}</span>
                </div>
                ${discount > 0 ? `
                  <div class="flex justify-between font-medium" style="color: var(--accent-sage);">
                    <span>Diskon Voucher (${voucher.code})</span>
                    <span>− ${formatRupiah(discount)}</span>
                  </div>
                ` : ''}
                <div class="flex justify-between">
                  <span style="color: var(--text-secondary);">
                    Ongkos Kirim ${selectedCourier ? `(${selectedCourier.name})` : (state.checkout.deliveryMethod === 'kirim' ? '(ditetapkan admin)' : '(Ambil di toko)')}
                  </span>
                  <span>${shippingCost > 0 ? formatRupiah(shippingCost) : 'Rp 0'}</span>
                </div>
                <div class="flex justify-between items-baseline pt-3 border-t" style="border-color: var(--border-line);">
                  <span class="font-semibold text-sm">Total Pembayaran</span>
                  <span class="text-xl font-bold">${formatRupiah(grandTotal)}</span>
                </div>
              </div>

              <!-- Primary Submit Button Right Inside Sticky Summary -->
              <div class="space-y-2 pt-1">
                <button
                  type="button"
                  onclick="submitOrder()"
                  class="btn-primary w-full py-3.5 px-6 rounded-2xl text-xs sm:text-sm uppercase tracking-wider shadow-sm"
                >
                  Buat Pesanan · ${formatRupiah(grandTotal)}
                </button>
                <p class="text-[11px] text-center leading-relaxed" style="color: var(--text-secondary);">
                  Nomor rekening transfer dikirim admin lewat WhatsApp.
                </p>
              </div>
            </aside>

          </div>
        </div>
      `;
    }


    function setDeliveryMethod(method) {
      state.checkout.deliveryMethod = method;
      renderApp();
    }

    function clearDestination() {
      state.checkout.selectedDestination = null;
      state.checkout.destinationSearch = '';
      renderApp();
    }

    function selectCourier(courierId) {
      state.checkout.selectedCourierId = courierId;
      renderApp();
    }

    function renderOrderCreatedView() {
      const order = state.orders.find(o => o.code === state.activeOrderCode) || state.orders[0];
      console.log('ORDER CREATED VIEW:', order);
      console.log(
        'KONDISI TOMBOL BAYAR:',
        order?.statusText === 'menunggu_bayar' && !order?.paymentVerified
      );
      return `
        <div class="max-w-2xl mx-auto px-4 pt-10 pb-16 space-y-6">
          <div class="surface-card rounded-3xl p-6 sm:p-8 text-center space-y-4">
            <div class="w-12 h-12 rounded-full mx-auto flex items-center justify-center text-white text-lg" style="background-color: var(--accent-sage);">
              ✓
            </div>
            <div class="space-y-1">
              <span class="text-xs uppercase tracking-widest" style="color: var(--text-secondary);">Pesanan Berhasil Dibuat</span>
              <h1 class="font-brand text-3xl sm:text-4xl font-semibold">${order.code}</h1>
            </div>
            <p class="text-xs sm:text-sm max-w-md mx-auto leading-relaxed" style="color: var(--text-secondary);">
              Terima kasih, <strong>${order.customerName}</strong>. Pesananmu sudah kami terima.</p>

            <p class="text-xs" style="color: var(--text-secondary);">
              ${order.statusText === 'menunggu_ongkir'
                ? 'Pesanan menunggu penetapan ongkos kirim oleh admin.'
                : 'Silakan lanjutkan pembayaran melalui metode pembayaran yang tersedia.'}
            </p>

            ${order.statusText === 'menunggu_bayar' && !order.paymentVerified ? `
              <button
                onclick="payOrder('${order.code}', '${order.whatsapp}')"
                class="btn-primary w-full py-3 rounded-xl text-xs uppercase tracking-wider">
                Bayar Sekarang
              </button>
            ` : ''}
            <div class="flex flex-col sm:flex-row gap-3 pt-2">
              <button onclick="navigateTo('tracking')" class="btn-primary flex-1 py-3 rounded-xl text-xs uppercase tracking-wider">
                Lihat Status Pesanan
              </button>
              <button onclick="navigateTo('home')" class="btn-outline flex-1 py-3 rounded-xl text-xs uppercase tracking-wider">
                Kembali ke Home
              </button>
            </div>
          </div>
        </div>
      `;
    }

    function renderTrackingView() {
      const matchedOrder = state.orders.find(
        o => o.code.toUpperCase() === state.trackingSearchCode.trim().toUpperCase()
      );

      const steps = [
        { key: 'menunggu_pembayaran', label: 'Menunggu Pembayaran' },
        { key: 'diproses', label: 'Dirangkai di Studio' },
        { key: 'dikirim', label: 'Dikirim Kurir' },
        { key: 'selesai', label: 'Selesai' }
      ];

      let orderHtml = '';
      if (matchedOrder) {
        const itemsSubtotal = matchedOrder.items.reduce((s, i) => s + i.price * i.qty, 0);
        const total = Math.max(0, itemsSubtotal - matchedOrder.discount) + matchedOrder.shippingCost;
        const currentStepIdx = steps.findIndex(s => s.key === matchedOrder.status);

        orderHtml = `
          <div class="surface-card card-hover rounded-3xl p-6 sm:p-8 space-y-6">
            <!-- Header Struk -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b" style="border-color: var(--border-line);">
              <div>
                <div class="font-brand text-2xl font-semibold tracking-[0.15em]">SAEVÉ</div>
                <div class="text-xs mt-0.5" style="color: var(--text-secondary);">Kode Pesanan: <strong style="color: var(--text-primary);">${matchedOrder.code}</strong></div>
              </div>
              <span class="self-start sm:self-auto px-3 py-1 rounded-full text-xs font-medium text-white" style="background-color: ${matchedOrder.status === 'menunggu_pembayaran' ? 'var(--accent-terra)' : 'var(--accent-sage)'};">
                ${steps[currentStepIdx]?.label || matchedOrder.statusText}
              </span>
            </div>

            <!-- Status Timeline -->
            <div class="grid grid-cols-2 gap-2 text-xs" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">
              ${steps.map((st, idx) => {
                const done = idx <= currentStepIdx;
                return `
                  <div class="p-3 rounded-2xl border" style="background-color: ${done ? 'var(--bg-elevated)' : 'transparent'}; border-color: ${done ? 'var(--accent-primary)' : 'var(--border-line)'}; opacity: ${done ? '1' : '0.55'};">
                    <div class="text-[10px] font-semibold mb-0.5" style="color: var(--accent-primary);">0${idx + 1}</div>
                    <div class="font-medium">${st.label}</div>
                  </div>
                `;
              }).join('')}
            </div>

            <!-- Rincian Produk -->
            <div class="space-y-2.5 text-xs">
              <div class="text-[11px] uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Item Pesanan</div>
              ${matchedOrder.items.map(item => `
                <div class="p-3 rounded-xl surface-elevated hover-lift flex items-center justify-between gap-3">
                  <div>
                    <div class="font-semibold">${item.name} × ${item.qty}</div>
                    <div style="color: var(--text-secondary);">${item.variant}</div>
                  </div>
                  <div class="font-semibold">${formatRupiah(item.price * item.qty)}</div>
                </div>
              `).join('')}
            </div>

            <!-- Rincian Pengiriman & List Ongkir (Requested Revision) -->
            <div class="space-y-2.5 text-xs">
              <div class="text-[11px] uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Rincian Pengiriman &amp; Ongkos Kirim</div>
              <div class="p-4 rounded-2xl surface-elevated space-y-2.5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2.5 border-b" style="border-color: var(--border-line);">
                  <div>
                    <div class="font-semibold">${matchedOrder.customerName} (${matchedOrder.whatsapp})</div>
                    <div style="color: var(--text-secondary);">${matchedOrder.destination}</div>
                    <div style="color: var(--text-secondary);">${matchedOrder.addressDetail}</div>
                  </div>
                  ${matchedOrder.resi ? `
                    <div class="mt-2 sm:mt-0 text-left sm:text-right">
                      <span class="text-[10px] uppercase tracking-wider block" style="color: var(--text-secondary);">No. Resi</span>
                      <button onclick="copyText('${matchedOrder.resi}')" class="font-semibold underline" style="color: var(--accent-sage);">${matchedOrder.resi}</button>
                    </div>
                  ` : ''}
                </div>

                <!-- Shipping Courier & Ongkir Card Row -->
                <div class="flex items-center justify-between pt-0.5">
                  <div>
                    <div class="font-semibold">${matchedOrder.courierName}</div>
                    <div style="color: var(--text-secondary);">${matchedOrder.courierDesc}</div>
                  </div>
                  <div class="text-sm font-semibold">${formatRupiah(matchedOrder.shippingCost)}</div>
                </div>
              </div>
            </div>

            <!-- Total Pembayaran -->
            <div class="pt-3 border-t space-y-1.5 text-xs" style="border-color: var(--border-line);">
              <div class="flex justify-between">
                <span style="color: var(--text-secondary);">Subtotal Produk</span>
                <span>${formatRupiah(itemsSubtotal)}</span>
              </div>
              ${matchedOrder.discount > 0 ? `
                <div class="flex justify-between" style="color: var(--accent-sage);">
                  <span>Diskon Voucher</span>
                  <span>− ${formatRupiah(matchedOrder.discount)}</span>
                </div>
              ` : ''}
              <div class="flex justify-between">
                <span style="color: var(--text-secondary);">Ongkos Kirim (${matchedOrder.courierName})</span>
                <span>${formatRupiah(matchedOrder.shippingCost)}</span>
              </div>
              <div class="flex justify-between items-baseline pt-2 border-t" style="border-color: var(--border-line);">
                <span class="font-semibold text-sm">Total</span>
                <span class="text-xl font-bold">${formatRupiah(total)}</span>
              </div>
            </div>

            <!-- Quick WhatsApp Confirmation -->
            <div class="pt-2 flex flex-col sm:flex-row gap-3">
              ${['dikirim', 'siap_ambil'].includes(matchedOrder.statusText) ? `<button type="button" onclick="confirmReceived()" class="btn-primary w-full py-3 rounded-xl text-xs uppercase tracking-wider">Pesanan Sudah Saya Terima</button>` : ''}
              <a
                href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Halo SAEVÉ, saya ingin konfirmasi pesanan ${matchedOrder.code}`)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-primary flex-1 py-3 rounded-xl text-xs text-center uppercase tracking-wider"
              >
                Konfirmasi via WhatsApp
              </a>
            </div>
          </div>
        `;
      }

      return `
        <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 space-y-8">
          <!-- Top Navigation Header Bar (Matching Story & Craft Layout) -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <button
              onclick="navigateTo('home')"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium border transition-all hover:opacity-85 hover:-translate-x-0.5"
              style="background-color: var(--bg-card); border-color: var(--border-line); color: var(--text-primary);"
            >
              <span>← Kembali ke Beranda</span>
            </button>
            <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">
              Cek Pesanan / Lacak Status &amp; Resi
            </div>
          </div>

          <div class="max-w-3xl mx-auto space-y-6">
            <div class="space-y-1">
              <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Cek Status Pesanan</h1>
              <p class="text-xs sm:text-sm" style="color: var(--text-secondary);">Masukkan kode pesanan (contoh: SV-261212-101) untuk melihat status, kurir, rincian ongkir, dan nomor resi.</p>
            </div>

            <!-- Lookup Form -->
            <div class="surface-card card-hover rounded-3xl p-5 space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  value="${state.trackingSearchCode}"
                  oninput="state.trackingSearchCode = this.value"
                  placeholder="Kode Pesanan (SV-...)"
                  class="input-saeve sm:col-span-5 px-4 py-2.5 rounded-xl text-sm uppercase"
                />
                <input
                  type="tel"
                  value="${state.trackingSearchWa}"
                  oninput="state.trackingSearchWa = this.value"
                  placeholder="No. WhatsApp"
                  class="input-saeve sm:col-span-4 px-4 py-2.5 rounded-xl text-sm"
                />
                <button onclick="lookup()" class="btn-primary sm:col-span-3 py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider">
                  Cek Pesanan
                </button>
              </div>

              
            </div>

            ${matchedOrder ? orderHtml : `
              <div class="surface-card card-hover rounded-2xl p-8 text-center text-xs" style="color: var(--text-secondary);">
                Pesanan dengan kode tersebut tidak ditemukan. Silakan periksa kembali kode pesananmu.
              </div>
            `}
          </div>
        </div>
      `;
    }

    function selectSampleOrder(code, wa) {
      state.trackingSearchCode = code;
      state.trackingSearchWa = wa;
      renderApp();
    }

    function openSizeGuide() {
      const m = document.getElementById('size-guide-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeSizeGuide() {
      const m = document.getElementById('size-guide-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function openCatalogModal() {
      const m = document.getElementById('catalog-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeCatalogModal() {
      const m = document.getElementById('catalog-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function closeVoucherModal() {
      const m = document.getElementById('voucher-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function copyText(text) {
      const temp = document.createElement('textarea');
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      showToast(`Tersalin: ${text}`);
    }

    function renderApp() {
      const root = document.getElementById('app-root');
      if (!root) return;

      if (state.view === 'home') {
        root.innerHTML = renderHomeView();
      } else if (state.view === 'story') {
        root.innerHTML = renderStoryView();
      } else if (state.view === 'detail') {
        root.innerHTML = renderDetailView();
      } else if (state.view === 'checkout') {
        root.innerHTML = renderCheckoutView();
      } else if (state.view === 'created') {
        root.innerHTML = renderOrderCreatedView();
      } else if (state.view === 'tracking') {
        root.innerHTML = renderTrackingView();
      }
      updateNavBadge();
    }

const WA_NUMBER = '6281234567890'; 
const STORE_ADDRESS = 'Perum Villa Asri Blok B4 Sukowidi No. 1, Klatak, Kalipuro, Banyuwangi';
const CART = 'saeve-cart-v3';
const clean = (s) => String(s || '').replace(/'/g, '’').replace(/[<>"\\`]/g, '');
const baseArt = renderProductArtwork;
let cartSig = '', seq = 0;

function mapProduct(p) {
  const colors = [...new Set(p.variants.map((v) => v.color))];
  const photos = p.photos || [];
  return {
    id: String(p.id), name: clean(p.name), category: clean(p.category), price: Number(p.price),
    weight: Number(p.weight) || 100, description: clean(p.description), material: clean(p.material),
    upcycledDenim: /bag/i.test(p.category), photos,
    variants: colors.map((c) => ({
      id: clean(c), colorName: clean([c, p.variants.find((v) => v.color === c).sku].filter(Boolean).join(' · Kode ')), raw: c,
      hex: p.variants.find((v) => v.color === c).hex || p.color || '#B5A492',
      code: clean(p.variants.find((v) => v.color === c).sku),
      options: p.variants.filter((v) => v.color === c).map((v) => ({ label: clean(v.size || 'Standar'), stock: v.stock, vid: String(v.id) })).sort((x, y) => x.label.localeCompare(y.label, undefined, { numeric: true })),
    })),
    get angles() { const list = photoList(this, this.variants[state.detail.variantIdx] || this.variants[0]).map((f) => photoLabel(this, f)); return list.length ? list : ['Tampilan']; },
  };
}

function photoList(product, variant) {
  const mine = product.photos.filter((f) => variant && f.color === variant.raw);
  const count = /cincin/i.test(product.category) ? 1 : /bag/i.test(product.category) ? 3 : 2;
  const picked = Array.from({ length: count }, (_, i) => mine.find((f) => f.position === i + 1));
  const rest = mine.filter((f) => !picked.includes(f) && f.position <= count);
  const own = picked.map((f, i) => { const photo = f || rest.shift(); return photo && { ...photo, position: i + 1 }; }).filter(Boolean);
  mine.filter((f) => f.position > count).sort((x, y) => x.position - y.position).forEach((f) => own.push(f));
  return own.length ? own : product.photos.filter((f) => !f.color).slice(0, 1);
}

function photoLabel(product, photo) {
  if (!photo.color) return 'Tampilan';
  const names = /cincin/i.test(product.category) ? ['Flat Lay'] : /bag/i.test(product.category) ? ['Flat Lay', 'Styling', 'On Bag'] : ['Flat Lay', 'Worn'];
  if (photo.label) return clean(photo.label);
  return 'Detail';
}

function photoTag(product, photo) {
  return `<img src="${escapeHtml(photo.url)}" alt="${product.name}" class="w-full h-full object-cover">`;
}

renderProductArtwork = function (product, variant, i = 0, compact = false) {
  const photo = product.photos.find((f) => !f.color) || photoList(product, variant)[0];
  return photo ? photoTag(product, photo) : baseArt(product, variant, i, compact);
};

function renderVariantPhoto(product, variant, i = 0, compact = false) {
  const list = photoList(product, variant);
  return list.length ? photoTag(product, list[i % list.length]) : baseArt(product, variant, i, compact);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function lines() {
  return getCartDetails().detailedItems.map((i) => ({ variantId: i.option.vid, qty: i.qty }));
}

function updateNavBadge() {
  const sig = JSON.stringify(state.cart);
  if (sig !== cartSig) {
    cartSig = sig;
    localStorage.setItem(CART, sig);
    state.checkout.voucherCode = '';
    VOUCHERS = [];
  }
  const total = state.cart.reduce((s, c) => s + c.qty, 0);
  const badge = document.getElementById('nav-cart-badge');
  badge.textContent = total;
  badge.style.display = total ? 'flex' : 'none';
};

function searchDest(q) {
  state.checkout.destinationSearch = q;
  const box = document.getElementById('dest-list');
  const mine = ++seq;
  box.innerHTML = '';
  if (q.trim().length < 3) return;
  setTimeout(async () => {
    if (mine !== seq) return;
    try {
      const list = await API.searchDestination(q.trim());
      if (mine !== seq) return;
      DESTINATIONS = list;
      box.innerHTML = list.map((d, i) => `<button type="button" onclick="selectDestination(${i})" class="surface-elevated w-full text-left px-4 py-3 text-xs">${escapeHtml(d.label)}</button>`).join('') || '<p class="text-xs">Lokasi tidak ditemukan.</p>';
    } catch (e) {
      box.innerHTML = `<p class="text-xs mb-2">Pencarian bermasalah. Isi manual, ongkir ditetapkan admin.</p>
        <input id="m-city" placeholder="Kota" class="input-saeve w-full px-4 py-2 rounded-xl text-sm mb-2">
        <input id="m-zip" placeholder="Kode pos" maxlength="5" class="input-saeve w-full px-4 py-2 rounded-xl text-sm mb-2">
        <button type="button" onclick="manualDest()" class="btn-primary px-4 py-2 rounded-full text-xs">Pakai</button>`;
    }
  }, 400);
}

function manualDest() {
  const city = clean(document.getElementById('m-city').value).trim();
  const postal = document.getElementById('m-zip').value.trim();
  if (city.length < 3 || !/^\d{5}$/.test(postal)) return showToast('Lengkapi kota dan kode pos 5 angka');
  state.checkout.selectedDestination = { manual: true, label: city, postal, couriers: [] };
  renderApp();
}

async function selectDestination(i) {
  const d = DESTINATIONS[i];
  const dest = { id: d.id, label: clean(d.label), postal: clean(d.zip_code), city: d.label, couriers: [] };
  state.checkout.selectedDestination = dest;
  state.checkout.selectedCourierId = '';
  renderApp();
  const weight = getCartDetails().detailedItems.reduce((s, x) => s + x.product.weight * x.qty, 0);
  try {
    const list = await API.shippingCost(d.id, weight, ['jne', 'jnt', 'anteraja']);
    dest.couriers = list.filter((s) => !/^JTR/i.test(s.service)).sort((a, b) => a.cost - b.cost).map((s) => ({
      id: clean(s.code + '-' + s.service), name: clean(s.code.toUpperCase() + ' ' + s.service),
      desc: clean(s.description + ' · ' + s.etd), cost: s.cost, courier: s.code, service: s.service,
    }));
    if (!dest.couriers.length) showToast('Belum ada layanan ke tujuan ini');
  } catch (e) {
    dest.manual = true;
    showToast('Ongkir akan ditetapkan admin');
  }
  if (state.view === 'checkout') renderApp();
};

async function openVoucherModal() {
  const list = document.getElementById('voucher-list');
  list.innerHTML = 'Memuat…';
  document.getElementById('voucher-modal').classList.replace('hidden', 'flex');
  try {
    const items = await apiRequest('/vouchers/available', { method: 'POST', body: JSON.stringify({ lines: lines() }) });
    list.innerHTML = items.map((v) => `<div class="surface-elevated rounded-xl p-3 flex justify-between gap-3 text-xs">
      <div><b>${escapeHtml(v.code)}</b><div>${v.eligible ? 'Hemat ' + formatRupiah(v.discount) : escapeHtml(v.reason)}</div></div>
      <button onclick="selectVoucher('${clean(v.code)}')" ${v.eligible ? '' : 'disabled'} class="btn-primary px-3 rounded-lg">Gunakan</button></div>`).join('') || 'Belum ada voucher.';
  } catch (e) { list.textContent = e.message; }
};

async function selectVoucher(code) {
  try {
    const v = await apiRequest('/vouchers/check', { method: 'POST', body: JSON.stringify({ code, lines: lines() }) });
    VOUCHERS = [{ code: clean(v.code), type: 'fixed', value: v.discount, minSpend: 0 }];
    state.checkout.voucherCode = VOUCHERS[0].code;
    closeVoucherModal();
    renderApp();
  } catch (e) { showToast(e.message); }
};

function applyManualVoucher() { selectVoucher(document.getElementById('manual-voucher-input').value.trim()); }

function handleWaBlur() {};



async function payOrder(code, phone) {
  try {
    if (!window.snap) {
      showToast('Halaman pembayaran belum berhasil dimuat. Silakan refresh.');
      navigateTo('tracking');
      return;
    }

    const payment = await API.createPayment(code, phone);

    if (!payment.token) {
      showToast('Token pembayaran tidak tersedia.');
      navigateTo('tracking');
      return;
    }

    window.snap.pay(payment.token, {
      onSuccess: async function () {
        showToast('Pembayaran berhasil. Memeriksa konfirmasi transaksi...');

        let confirmed = false;

        // Tunggu webhook Midtrans memperbarui database.
        for (let attempt = 0; attempt < 10; attempt++) {
          await new Promise(resolve => setTimeout(resolve, 2000));

          try {
            const order = await API.lookupOrder(code, phone);

            if (order) {
              showOrder(order);

                if (order.paymentVerified) {
                showToast('Pembayaran berhasil dikonfirmasi!');

                // Arahkan otomatis ke halaman Cek Status Pesanan.
                state.trackingSearchCode = code;
                state.trackingSearchWa = phone;
                navigateTo('tracking');

                return;
              }
            }
          } catch (error) {
            console.error('Gagal memeriksa status pembayaran:', error);
          }
        }

        navigateTo('tracking');

        if (confirmed) {
          showToast('Pembayaran berhasil dikonfirmasi!');
        } else {
          showToast('Pembayaran diterima. Status sedang diperbarui.');
        }
      },

      onPending: async function () {
        try {
          const order = await API.lookupOrder(code, phone);
          if (order) showOrder(order);
        } catch (error) {
          console.error(error);
        }

        navigateTo('tracking');
        showToast('Pembayaran belum selesai. Silakan cek status pesanan.');
      },

      onError: function () {
        navigateTo('tracking');
        showToast('Pembayaran gagal. Kamu masih bisa mencoba kembali.');
      },

      onClose: function () {
        navigateTo('tracking');
        showToast('Pembayaran ditutup. Pesanan tetap tersimpan dan bisa dibayar kembali.');
      }
    });

  } catch (error) {
    console.error('PAYMENT ERROR:', error);
    navigateTo('tracking');
    showToast(error.message || 'Gagal membuka pembayaran.');
  }
}





async function submitOrder() {
  const c = state.checkout, d = c.selectedDestination;
  const { selectedCourier, hasUpcycledDenim } = getCartDetails();
  const phone = c.whatsapp.replace(/\D/g, '').replace(/^62/, '0');
  const send = c.deliveryMethod === 'kirim';

  if (c.name.trim().length < 3) return showToast('Mohon isi nama penerima');
  if (!/^08\d{8,12}$/.test(phone)) return showToast('Nomor WhatsApp harus diawali 08');
  if (send && !d) return showToast('Pilih kecamatan / kelurahan tujuan');
  if (send && c.addressDetail.trim().length < 8) return showToast('Lengkapi detail alamat');
  if (send && !d.manual && !selectedCourier) return showToast('Pilih layanan pengiriman');
  if (send && !/^\d{5}$/.test(d.postal)) return showToast('Kode pos tujuan tidak tersedia, pilih wilayah lain');
  if (hasUpcycledDenim && !c.denimConfirmed) return showToast('Centang konfirmasi produk Upcycled Denim');

  const form = {
    name: c.name.trim(),
    phone,
    delivery: c.deliveryMethod,
    voucher: c.voucherCode,
    address: send ? c.addressDetail.trim() : '',
    city: send ? d.label.slice(0, 100) : '',
    postal: send ? d.postal : '',
  };

  if (send && selectedCourier) {
    Object.assign(form, {
      shipping_destination_id: d.id,
      shipping_courier: selectedCourier.courier,
      shipping_service: selectedCourier.service
    });
  }

  try {
    const order = await API.createOrder(form, lines());

    console.log('ORDER BERHASIL DIBUAT:', order);

    state.cart = [];
    updateNavBadge();
    PRODUCTS = API.getProducts().map(mapProduct);

    showOrder(order);
    state.activeOrderCode = order.code;

    // Simpan data pesanan untuk halaman Cek Status.
    sessionStorage.setItem('saeve-track', JSON.stringify({
      code: order.code,
      phone: order.phone || phone
    }));

    // Langsung buka pembayaran Midtrans.
    console.log('MEMBUKA MIDTRANS:', order.code);

    await payOrder(order.code, order.phone || phone);

  } catch (e) {
    console.error('ERROR SUBMIT ORDER:', e);
    showToast(e.message || 'Gagal membuat pesanan.');
  }
}



function showOrder(o) {
  const send = o.delivery === 'kirim';
  const map = { menunggu_ongkir: 'menunggu_pembayaran', menunggu_bayar: 'menunggu_pembayaran', siap_ambil: 'dikirim' };
  state.orders = [{
    code: clean(o.code), status: map[o.status] || o.status, statusText: clean(o.status),
    customerName: clean(o.name), whatsapp: clean(o.phone), note: '',
    destination: send ? clean(o.city) : 'Ambil di toko', addressDetail: send ? clean(o.address) : STORE_ADDRESS,
    courierName: send ? clean(o.shippingCourier ? o.shippingCourier.toUpperCase() + ' ' + o.shippingService : 'Ditetapkan admin') : 'AMBIL DI TOKO',
    courierDesc: '', resi: clean(o.trackingNumber || o.resi), shippingCost: Number(o.shippingFee) || 0, discount: Number(o.discount) || 0,
    items: o.items.map((i) => ({ name: clean(i.productName), variant: clean([i.color, i.size].filter(Boolean).join(' · ')), qty: i.qty, price: i.unitPrice })),
    total: Number(o.total) || 0,
    paymentStatus: clean(o.paymentStatus || ''),
    paymentVerified: Boolean(o.paymentVerified),
  }];
  state.trackingSearchCode = o.code;
  state.trackingSearchWa = o.phone;
}

async function lookup() {
  const order = await API.lookupOrder(state.trackingSearchCode.trim(), state.trackingSearchWa.trim());
  if (order) sessionStorage.setItem('saeve-track', JSON.stringify({ code: order.code, phone: order.phone }));
  if (order) showOrder(order);
  else { state.orders = []; showToast('Pesanan tidak ditemukan. Periksa kode dan nomor WhatsApp.'); }
  renderApp();
}

function downloadCatalogPdf() { location.href = '/saeve/SAEVE-Catalog-2026.pdf'; };

window.addEventListener('DOMContentLoaded', async () => {
  try {
    await API.load();
  } catch (e) {
    document.getElementById('app-root').innerHTML = '<p class="text-center py-16">Gagal memuat produk.</p>';
    return;
  }
  PRODUCTS = API.getProducts().map(mapProduct);
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(CART)) || []; } catch (e) {}
  state.cart = saved.filter((c) => PRODUCTS.some((p) => p.id === c.productId && p.variants.some((v) => v.id === c.variantId)));
  Object.assign(state, { orders: [], quickTrackInput: '', trackingSearchCode: '', trackingSearchWa: '', activeOrderCode: '' });
  state.checkout.selectedDestination = null;
  if (localStorage.getItem('saeve-theme') === 'dark') toggleTheme();
  if (!restoreView()) {
    updateNavHighlight();
    renderApp();
  }
  if (PRODUCTS.length) startHeroAutoSlide();
});

let modalPress = null;
document.addEventListener('pointerdown', (event) => { modalPress = event.target; });
document.addEventListener('click', (event) => {
  const el = event.target;
  if (el !== modalPress || !el.id?.endsWith('-modal')) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
});

const baseSizeGuide = openSizeGuide;
openSizeGuide = function () {
  baseSizeGuide();
  const row = (label, values) => `<tr><th class="badge-oat p-1 text-left">${label}</th>${values.map((v) => `<td class="surface-elevated p-1 text-center">${v}</td>`).join('')}</tr>`;
  document.querySelector('#size-guide-modal > div').innerHTML = `
    <div class="flex justify-between items-center"><h3 class="font-brand text-2xl font-semibold">Cara Mengukur Cincin</h3><button onclick="closeSizeGuide()">✕</button></div>
    <ol class="text-xs space-y-1" style="list-style:decimal;padding-left:18px">
      <li>Lilitkan benang atau potongan kertas di jari yang akan dipakai.</li>
      <li>Rapatkan hingga pas, jangan terlalu ketat.</li>
      <li>Tandai titik pertemuan ujungnya dengan pulpen.</li>
      <li>Luruskan, ukur dengan penggaris (mm), lalu cocokkan dengan baris Keliling.</li>
    </ol>
    <p class="text-[11px] text-right">*dalam milimeter (mm)</p>
    <div style="overflow-x:auto"><table class="text-[11px]" style="width:100%">
      ${row('Size', [4, 5, 6, 7, 8, 9, 10, 11, 12, 13])}
      ${row('Diameter', ['14,8', '15,7', '16,5', '17,4', '18,2', '18,9', '19,8', '20,7', '21,5', '22,3'])}
      ${row('Keliling', ['46,4', '49', '51,8', '54', '56,5', '59', '61,6', '64,1', '66,6', '69,1'])}
    </table></div>
    <p class="text-[11px]">*ukuran dapat sedikit berbeda karena handmade</p>`;
};

function formatDescription(product) {
  const titles = ['Metal Type', 'Bracelet Size', 'Extender Size', 'A Note on Upcycled Denim', 'Details', 'Size', 'What fits inside'];
  if (!/bag/i.test(product.category)) return `<span style="white-space:pre-line;display:block">${product.description}</span>`;
  const blocks = [['About', []]];
  product.description.split('\n').forEach((line) => {
    const title = titles.find((t) => line.startsWith(t + ':'));
    if (!title) return blocks[blocks.length - 1][1].push(line);
    blocks.push([title, [line.slice(title.length + 1).trim()].filter(Boolean)]);
  });
  return blocks.filter(([, lines]) => lines.join('').trim()).map(([title, lines]) =>
    `<span style="display:block;margin-bottom:14px"><strong style="display:block;margin-bottom:4px;color:var(--text-primary)">${title}</strong><span style="white-space:pre-line">${lines.join('\n')}</span></span>`).join('');
}

function shortText(product) {
  const first = String(product.description || '').split('\n')[0];
  return first.length > 90 ? first.slice(0, 90).trim() + '…' : first;
}

async function confirmReceived() {
  if (!confirm('Pesanan sudah kamu terima dengan baik?')) return;
  try {
    await apiRequest('/orders/complete', { method: 'POST', body: JSON.stringify({ code: state.trackingSearchCode.trim(), phone: state.trackingSearchWa.trim() }) });
    showToast('Terima kasih! Pesanan selesai.');
    await lookup();
  } catch (e) { showToast(e.message); }
}

const baseNavigate = navigateTo;
navigateTo = function (...args) {
  sessionStorage.setItem('saeve-view', JSON.stringify(args));
  baseNavigate(...args);
};
function restoreView() {
  try {
    const view = JSON.parse(sessionStorage.getItem('saeve-view'));
    if (!view || view[0] === 'created') return false;
    const track = view[0] === 'tracking' && JSON.parse(sessionStorage.getItem('saeve-track'));
    if (track) Object.assign(state, { trackingSearchCode: track.code, trackingSearchWa: track.phone });
    navigateTo(...view);
    if (track) lookup();
    return true;
  } catch (e) {
    return false;
  }
}

function voucherCard(v) {
  const cat = { gelang: 'Gelang', cincin: 'Cincin', bagcharm: 'Bag Charm' }[v.category];
  const terms = [
    `Potongan ${v.type === 'persen' ? v.value + '%' : formatRupiah(v.value)} untuk ${cat ? 'produk ' + cat : 'semua produk'}.`,
    v.minSpend ? `Minimal belanja ${formatRupiah(v.minSpend)}${cat ? ' (khusus ' + cat + ')' : ''}.` : 'Tanpa minimal belanja.',
    v.endsAt ? `Berlaku sampai ${new Date(v.endsAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}.` : 'Tanpa batas waktu.',
    v.remaining == null ? '' : `Sisa kuota ${v.remaining}.`,
    v.productIds && v.productIds.length ? 'Khusus series: ' + v.productIds.map((id) => (PRODUCTS.find((p) => p.id === String(id)) || {}).name).filter(Boolean).join(', ') + '.' : '',
    'Tidak memotong ongkos kirim. Satu voucher per pesanan.',
  ].filter(Boolean);
  const usable = v.eligible !== false && v.discount > 0;
  return `<div class="surface-elevated rounded-xl p-3 space-y-2 text-xs">
    <div class="flex justify-between gap-3"><div><b>${escapeHtml(v.code)}</b><div>${usable ? 'Hemat ' + formatRupiah(v.discount) : escapeHtml(v.reason || 'Belum berlaku untuk isi keranjang ini')}</div></div>
    <button onclick="selectVoucher('${clean(v.code)}')" ${usable ? '' : 'disabled'} class="btn-primary px-3 py-2 rounded-lg">Gunakan</button></div>
    <ul style="list-style:disc;padding-left:16px;color:var(--text-secondary)">${terms.map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
}
openVoucherModal = async function () {
  const list = document.getElementById('voucher-list');
  list.innerHTML = 'Memuat…';
  document.getElementById('voucher-modal').classList.replace('hidden', 'flex');
  try {
    const items = await apiRequest('/vouchers/available', { method: 'POST', body: JSON.stringify({ lines: lines() }) });
    list.innerHTML = items.map(voucherCard).join('') || 'Belum ada voucher.';
  } catch (e) { list.textContent = e.message; }
};
applyManualVoucher = async function () {
  const code = document.getElementById('manual-voucher-input').value.trim();
  if (!code) return;
  try {
    const v = await apiRequest('/vouchers/check', { method: 'POST', body: JSON.stringify({ code, lines: lines() }) });
    document.getElementById('voucher-list').innerHTML = voucherCard(v);
  } catch (e) { showToast(e.message); }
};

let HERO = { cards: [], promos: [] };
let HERO_ONE = null;
function heroPick() { return HERO_ONE || PRODUCTS[0]; }
function heroItems() {
  const cards = (HERO.cards || []).map((id) => PRODUCTS.find((p) => p.id === String(id))).filter(Boolean).map((product) => ({ type: 'card', product }));
  const series = [];
  (HERO.promos || []).filter((p) => p.productIds && p.productIds.length).forEach((p) => p.productIds.forEach((id) => {
    const product = PRODUCTS.find((x) => x.id === String(id));
    if (product && !series.some((s) => s.product === product)) series.push({ type: 'card', product, badge: `Diskon ${p.type === 'persen' ? p.value + '%' : formatRupiah(p.value)} · ${clean(p.code)}` });
  }));
  const plain = (HERO.promos || []).filter((p) => !(p.productIds && p.productIds.length));
  return [...cards, ...series, ...(plain.length ? [{ type: 'promo' }] : [])];
}
const heroCount = () => heroItems().length;
const baseHero = renderHeroShowcaseSlide;
renderHeroShowcaseSlide = function () {
  const items = heroItems();
  if (!items.length) return '';
  const item = items[state.heroSlide % items.length], saved = state.heroSlide;
  try {
    HERO_ONE = item.product || null;
    state.heroSlide = item.type === 'promo' ? 2 : 1;
    const html = baseHero();
    return item.badge ? html.replace('badge-oat">Sorotan</span>', `badge-oat">${item.badge}</span>`) : html;
  } finally {
    state.heroSlide = saved;
    HERO_ONE = null;
  }
};
const plainPromos = () => (HERO.promos || []).filter((p) => !(p.productIds && p.productIds.length));
const heroPromo = {
  title: () => plainPromos().length ? plainPromos().map((p) => (p.type === 'persen' ? p.value + '%' : formatRupiah(p.value))).join(' & ') + ' OFF' : 'Cek Voucher di Checkout',
  text: () => plainPromos().map((p) => `${clean(p.code)}: min. belanja ${formatRupiah(p.minSpend)}`).join(' · ') || 'Voucher yang sedang berlaku bisa dipilih saat checkout.',
};
window.addEventListener('load', async () => {
  try {
    HERO = await apiRequest('/hero');
    if (state.view === 'home' && PRODUCTS.length) renderApp();
  } catch (e) { /* hero memakai bawaan */ }
});

(() => {
  try {
    const view = JSON.parse(sessionStorage.getItem('saeve-view'));
    if (view && view[0] !== 'created') state.view = view[0];
  } catch (e) { /* mulai dari Home */ }
  updateNavHighlight();
  document.getElementById('nav-cart-badge').style.display = 'none';
  document.getElementById('app-root').innerHTML = '<p style="min-height:80vh;display:grid;place-items:center;font-size:13px;opacity:.6">Memuat…</p>';
})();

const baseToggleSearch = toggleTopSearch;
toggleTopSearch = function () {
  const bar = document.getElementById('top-search-bar');
  const wasOpen = bar && !bar.classList.contains('hidden');
  baseToggleSearch();
  if (wasOpen && typeof clearSearch === 'function') clearSearch();
};