<!DOCTYPE html>
<html lang="id" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SAEVÉ</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="{{ asset('saeve/css/style.css') }}?v={{ filemtime(public_path('saeve/css/style.css')) }}">
</head>
<body class="min-h-screen flex flex-col">
  <header id="navbar" class="sticky top-0 z-40 backdrop-blur-md border-b" style="background-color: var(--nav-bg); border-color: var(--border-line);">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
      <!-- Brand Logo with Emblem -->
      <a href="#home" onclick="navigateTo('home'); return false;" class="flex items-center gap-2.5 select-none group">
        <span class="w-8 h-8 rounded-full flex items-center justify-center border transition-transform group-hover:rotate-12" style="background-color: var(--bg-card); border-color: var(--border-line);">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
            <circle cx="12" cy="12" r="4"></circle>
            <path stroke-linecap="round" d="M12 2v3m0 14v3M2 12h3m14 0h3M4.93 4.93l2.12 2.12m9.9 9.9l2.12 2.12M19.07 4.93l-2.12 2.12m-9.9 9.9l-2.12 2.12"></path>
          </svg>
        </span>
        <span class="font-brand text-2xl sm:text-3xl font-semibold tracking-[0.18em] uppercase" style="color: var(--text-primary);">
          SAEVÉ
        </span>
      </a>

      <!-- Center Navigation Links: Home, Story & Craft, Cek Pesanan -->
      <nav class="flex items-center gap-5 sm:gap-9 text-xs sm:text-sm font-medium">
        <button id="nav-home" onclick="navigateTo('home')" class="nav-link relative py-1.5 transition-colors flex flex-col items-center" style="color: var(--text-primary);">
          <span>Home</span>
          <span id="dot-home" class="w-1.5 h-1.5 rounded-full mt-0.5 transition-opacity" style="background-color: var(--text-primary);"></span>
        </button>
        <button id="nav-story" onclick="navigateTo('story')" class="nav-link relative py-1.5 transition-colors flex flex-col items-center" style="color: var(--text-secondary);">
          <span>Story &amp; Craft</span>
          <span id="dot-story" class="w-1.5 h-1.5 rounded-full mt-0.5 opacity-0 transition-opacity" style="background-color: var(--text-primary);"></span>
        </button>
        <button id="nav-tracking" onclick="navigateTo('tracking')" class="nav-link relative py-1.5 transition-colors flex flex-col items-center" style="color: var(--text-secondary);">
          <span>Cek Pesanan</span>
          <span id="dot-tracking" class="w-1.5 h-1.5 rounded-full mt-0.5 opacity-0 transition-opacity" style="background-color: var(--text-primary);"></span>
        </button>
      </nav>

      <!-- Right Utility Icons: Search Toggle, Cart Button, and Dark/Light Theme Toggle -->
      <div class="flex items-center gap-1.5 sm:gap-2.5">
        <!-- Quick Search Toggle -->
        <div id="top-search-bar" class="hidden items-center gap-2"><input id="global-search-input" type="text" oninput="handleSearchInput(this.value)" placeholder="Search" aria-label="Cari produk" />
          <button type="button" onclick="document.getElementById('global-search-input').focus()" aria-label="Cari">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.25" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path stroke-linecap="round" d="M20 20l-3.5-3.5"></path></svg>
          </button>
        </div>
        <button id="top-search-toggle" onclick="toggleTopSearch()" aria-label="Cari produk" title="Cari produk" class="p-2.5 rounded-full transition-colors hover:opacity-80" style="color: var(--text-primary);">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7"></circle>
            <path stroke-linecap="round" d="M20 20l-3.5-3.5"></path>
          </svg>
        </button>

        <!-- Cart Button -->
        <button onclick="focusCartOrCheckout()" aria-label="Keranjang Pesanan" title="Keranjang Pesanan" class="relative p-2.5 rounded-full transition-colors hover:opacity-80" style="color: var(--text-primary);">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 7h12l-1 13H7L6 7z"></path>
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 7V5a3 3 0 016 0v2"></path>
          </svg>
          <span id="nav-cart-badge" class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center text-white" style="background-color: var(--accent-primary);">
            2
          </span>
        </button>

        <!-- Dark / Light Theme Toggle -->
        <button id="theme-toggle-btn" onclick="toggleTheme()" aria-label="Ubah Tema Gelap/Terang" title="Ubah Tema Dark / Light" class="p-2.5 rounded-full border transition-all" style="border-color: var(--border-line); background-color: var(--bg-card); color: var(--text-primary);">
          <!-- Sun Icon (shown in dark mode) -->
          <svg id="icon-sun" class="w-4 h-4 hidden" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="4"></circle>
            <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>
          </svg>
          <!-- Moon Icon (shown in light mode) -->
          <svg id="icon-moon" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <!-- ========================================================================
       MAIN DYNAMIC VIEWPORT
       ======================================================================== -->

  <main id="app-root" class="flex-1"></main>
  <div id="size-guide-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
    <div class="surface-card rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
      <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--border-line);">
        <h3 class="font-brand text-2xl font-semibold">Panduan Ukuran SAEVÉ</h3>
        <button onclick="closeSizeGuide()" class="p-1.5 rounded-full btn-outline text-xs">✕</button>
      </div>
      <div class="mt-4 space-y-5 text-xs sm:text-sm" style="color: var(--text-secondary);">
        <div>
          <h4 class="font-semibold mb-2" style="color: var(--text-primary);">1. Cincin Twine & Crystal (Ukuran 4 – 13)</h4>
          <p class="mb-3">Lingkarkan kertas kecil di pangkal jari, tandai pertemuan ujungnya, lalu ukur panjangnya (mm):</p>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 4</div><div>46.8 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 5</div><div>49.3 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 6</div><div>51.9 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 7</div><div>54.4 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 8</div><div>57.0 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 9</div><div>59.5 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 10</div><div>62.1 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 11</div><div>64.6 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 12</div><div>67.2 mm</div></div>
            <div class="p-2 rounded-xl surface-elevated"><div class="font-semibold" style="color:var(--text-primary)">Size 13</div><div>69.7 mm</div></div>
          </div>
        </div>
        <div class="pt-3 border-t" style="border-color: var(--border-line);">
          <h4 class="font-semibold mb-1.5" style="color: var(--text-primary);">2. Gelang Kristal & Rose Gold</h4>
          <p>Panjang dasar <strong>15.5 cm</strong> dilengkapi rantai extender anti-karat <strong>+3.5 cm</strong> (total hingga 19 cm), nyaman untuk lingkar pergelangan 14 cm – 18 cm.</p>
        </div>
        <div class="pt-3 border-t" style="border-color: var(--border-line);">
          <h4 class="font-semibold mb-1.5" style="color: var(--text-primary);">3. Bag Charm & Upcycled Denim</h4>
          <p>Dilengkapi clasp pengait logam ringan (± 3.2 cm) dengan total panjang gantungan 11–14 cm.</p>
        </div>
      </div>
    </div>
  </div>

  <!-- ========================================================================
       MODAL: CATALOG PREVIEW & PDF DOWNLOAD (SAEVÉ Catalog - 2026)
       ======================================================================== -->
  <div id="catalog-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
    <div class="surface-card rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl max-h-[88vh] overflow-y-auto space-y-5">
      <div class="flex items-start justify-between gap-3 pb-3 border-b" style="border-color: var(--border-line);">
        <div>
          <span class="text-[11px] uppercase tracking-widest" style="color: var(--text-secondary);">SAEVÉ Catalog — 2026 Edition</span>
          <h3 class="font-brand text-2xl sm:text-3xl font-semibold">SAEVÉ Catalog &amp; Price List 2026</h3>
        </div>
        <button onclick="closeCatalogModal()" class="p-1.5 rounded-full btn-outline text-xs">✕</button>
      </div>

      <div class="space-y-4 text-sm">
        <div class="p-5 rounded-2xl surface-elevated space-y-2">
          <div class="text-[11px] uppercase tracking-widest" style="color: var(--text-secondary);">/sa:'vei/ · Since April 2025</div>
          <p class="font-brand text-xl italic" style="color: var(--text-primary);">“A symphony of grace, where every piece whispers elegance.”</p>
          <p class="text-xs leading-relaxed" style="color: var(--text-secondary);">
            Memuat seluruh koleksi resmi 2026 lengkap dengan kode item, dimensi ukuran, panduan ukur cincin (Size 4–13), catatan perawatan, serta seri <strong>Daisy, Breeze, Crystal Glint, Nami, Roselle, Twine Rings, Glimpse, Pocket Fish,</strong> dan <strong>Summer Series</strong>.
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div class="p-3.5 rounded-xl surface-elevated">
            <div class="font-semibold mb-1">Bracelet Series</div>
            <p style="color: var(--text-secondary);">Daisy, Breeze, Crystal Glint, Nami &amp; Roselle (16 cm + 4 cm extender).</p>
          </div>
          <div class="p-3.5 rounded-xl surface-elevated">
            <div class="font-semibold mb-1">Twine Rings</div>
            <p style="color: var(--text-secondary);">Clear, Amethyst, Aurora, Black &amp; Pink lengkap tabel diameter mm.</p>
          </div>
          <div class="p-3.5 rounded-xl surface-elevated">
            <div class="font-semibold mb-1">Upcycled Bag Charm</div>
            <p style="color: var(--text-secondary);">Glimpse Bloom &amp; Muse, Pocket Fish, serta Summer Shrink Charm.</p>
          </div>
        </div>

        <div class="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <button onclick="closeCatalogModal()" class="btn-outline px-4 py-2.5 rounded-full text-xs">Tutup</button>
          <button onclick="downloadCatalogPdf()" class="btn-primary px-6 py-2.5 rounded-full text-xs inline-flex items-center justify-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M4 17v1a2 2 0 002 2h12a2 2 0 002-2v-1"></path>
            </svg>
            <span>Unduh Katalog PDF (2026)</span>
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Toast Container -->
    <div id="voucher-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50">
    <div class="surface-card rounded-2xl max-w-md w-full p-5 space-y-3 max-h-[80vh] overflow-y-auto">
      <div class="flex justify-between"><h3 class="font-brand text-2xl font-semibold">Voucher</h3><button onclick="closeVoucherModal()">✕</button></div>
      <div class="flex gap-2"><input id="manual-voucher-input" placeholder="Kode voucher" class="input-saeve flex-1 px-3 py-2 rounded-xl text-sm"><button onclick="applyManualVoucher()" class="btn-primary px-4 rounded-xl text-xs">Terapkan</button></div>
      <div id="voucher-list" class="space-y-2 text-xs"></div>
    </div>
  </div>
  <div id="toast-container"></div>

  <!-- ========================================================================
       FOOTER: 3-COLUMN EDITORIAL LAYOUT (MATCHING REFERENCE SCREENSHOT)
       ======================================================================== -->

  <footer class="border-t mt-16" style="border-color: var(--border-line); background-color: var(--bg-card);">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
        <!-- Column 1: Brand Identity & Instagram Pill -->
        <div class="md:col-span-5 space-y-4">
          <div class="font-brand text-2xl sm:text-3xl font-semibold tracking-[0.18em] uppercase" style="color: var(--text-primary);">
            SAEVÉ
          </div>
          <p class="text-xs sm:text-sm leading-relaxed max-w-sm" style="color: var(--text-secondary);">
            Perhiasan manik buatan tangan &amp; kreasi upcycled denim berjahit Sashiko. Dirangkai perlahan dalam batch terbatas.
          </p>
          <div class="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href="https://instagram.com/saeve.co"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border transition-all hover:opacity-85"
              style="background-color: var(--bg-elevated); border-color: var(--border-line); color: var(--text-primary);"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                <rect x="2" y="2" width="20" height="20" rx="5"></rect>
                <circle cx="12" cy="12" r="4"></circle>
                <circle cx="17.5" cy="6.5" r="1"></circle>
              </svg>
              <span>Instagram @saeve.co</span>
            </a>
            <a
              href="https://wa.me/6281234567890?text=Halo%20SAEV%C3%89%2C%20saya%20ingin%20bertanya%20tentang%20produk"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border transition-all hover:opacity-85"
              style="background-color: transparent; border-color: var(--border-line); color: var(--text-secondary);"
            >
              <span>WhatsApp Studio</span>
            </a>
          </div>
        </div>

        <!-- Column 2: Menu Pelanggan -->
        <div class="md:col-span-3 space-y-3">
          <h4 class="text-xs font-semibold uppercase tracking-wider" style="color: var(--text-primary);">
            MENU PELANGGAN
          </h4>
          <ul class="space-y-2.5 text-xs sm:text-sm" style="color: var(--text-secondary);">
            <li>
              <button onclick="navigateTo('home')" class="hover:underline text-left">
                Beranda &amp; Katalog
              </button>
            </li>
            <li>
              <button onclick="navigateTo('story')" class="hover:underline text-left">
                Cerita Upcycled Denim
              </button>
            </li>
            <li>
              <button onclick="navigateTo('tracking')" class="hover:underline text-left">
                Cek Status Pesanan
              </button>
            </li>
          </ul>
        </div>

        <!-- Column 3: Ketentuan Pemesanan -->
        <div class="md:col-span-4 space-y-3">
          <h4 class="text-xs font-semibold uppercase tracking-wider" style="color: var(--text-primary);">
            KETENTUAN PEMESANAN
          </h4>
          <p class="text-xs sm:text-sm leading-relaxed" style="color: var(--text-secondary);">
            Pembayaran online tersedia melalui berbagai metode pembayaran. Ongkos kirim dihitung sesuai kurir dan alamat tujuan.
          </p>
        </div>
      </div>
    </div>

    <!-- Bottom Copyright Bar -->
    <div class="border-t py-4 px-4 text-center text-xs" style="border-color: var(--border-line); color: var(--text-secondary);">
      © 2026 SAEVÉ Studio. All rights reserved.
    </div>
  </footer>

  <!-- ========================================================================
       APPLICATION STATE & INTERACTIVE LOGIC
       ======================================================================== -->

  @if(config('services.midtrans.is_production'))
      <script
          src="https://app.midtrans.com/snap/snap.js"
          data-client-key="{{ config('services.midtrans.client_key') }}">
      </script>
  @else
      <script
          src="https://app.sandbox.midtrans.com/snap/snap.js"
          data-client-key="{{ config('services.midtrans.client_key') }}">
      </script>
  @endif

  <script src="{{ asset('saeve/js/api.js') }}?v={{ filemtime(public_path('saeve/js/api.js')) }}"></script>
  <script src="{{ asset('saeve/js/app.js') }}?v={{ filemtime(public_path('saeve/js/app.js')) }}"></script>
</body>
</html>