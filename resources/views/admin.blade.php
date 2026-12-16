<!doctype html>
<html lang="id" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>Admin · SAEVÉ</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="{{ asset('saeve/css/staff.css') }}?v={{ filemtime(public_path('saeve/css/staff.css')) }}">
</head>
<body data-page="admin" class="min-h-screen flex flex-row">
  <aside
    id="admin-sidebar"
    class="sticky top-0 left-0 z-30 h-screen w-20 md:w-64 shrink-0 border-r flex flex-col justify-between transition-all duration-200"
    style="background-color: var(--bg-elevated); border-color: var(--border-line);"
  >
    <div class="p-3 md:p-5 space-y-6 overflow-y-auto">
      <div class="flex items-center justify-center md:justify-between">
        <div class="text-center md:text-left">
          <div class="font-brand text-xl md:text-3xl font-semibold tracking-[0.16em] md:tracking-[0.22em] uppercase leading-none">SAEVÉ</div>
          <div class="hidden md:block text-[10px] tracking-[0.24em] uppercase mt-1.5" style="color: var(--text-secondary);">Studio Admin</div>
        </div>
      </div>
      <button
        id="new-order-pill"
        onclick="state.orderFilter='menunggu_pembayaran'; switchTab('orders');"
        class="hidden w-full px-2 md:px-3 py-2 rounded-2xl text-xs font-medium text-white flex items-center justify-center md:justify-between shadow-xs"
        style="background-color: var(--accent-terra);"
        title="Pesanan menunggu pembayaran"
      >
        <span id="pending-count-label" class="hidden md:inline">0 menunggu bayar</span>
        <span class="md:hidden font-bold">!</span>
        <span class="hidden md:inline">→</span>
      </button>
      <nav class="space-y-1.5 text-xs">
        <button id="tab-btn-dashboard" onclick="switchTab('dashboard');" title="Dashboard" class="w-full flex items-center justify-center md:justify-between px-2.5 md:px-3.5 py-3 rounded-2xl font-medium tracking-wider uppercase transition-all">
          <span class="flex items-center gap-3">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
            <span class="hidden md:inline">Dashboard</span>
          </span>
        </button>
        <button id="tab-btn-orders" onclick="switchTab('orders');" title="Pesanan" class="w-full flex items-center justify-center md:justify-between px-2.5 md:px-3.5 py-3 rounded-2xl font-medium tracking-wider uppercase transition-all">
          <span class="flex items-center gap-3">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
            <span class="hidden md:inline">Pesanan</span>
          </span>
          <span id="badge-orders-count" class="hidden md:inline-block px-2 py-0.5 rounded-full text-[10px] badge-oat">4</span>
        </button>
        <button id="tab-btn-products" onclick="switchTab('products');" title="Produk & Stok" class="w-full flex items-center justify-center md:justify-between px-2.5 md:px-3.5 py-3 rounded-2xl font-medium tracking-wider uppercase transition-all">
          <span class="flex items-center gap-3">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
            <span class="hidden md:inline">Produk &amp; Stok</span>
          </span>
          <span id="badge-low-stock" class="hidden md:inline-block px-2 py-0.5 rounded-full text-[10px] text-white" style="background-color: var(--accent-terra);">2</span>
        </button>
        <button id="tab-btn-promos" onclick="switchTab('promos');" title="Promo" class="w-full flex items-center justify-center md:justify-between px-2.5 md:px-3.5 py-3 rounded-2xl font-medium tracking-wider uppercase transition-all">
          <span class="flex items-center gap-3">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/></svg>
            <span class="hidden md:inline">Promo</span>
          </span>
        </button>
        <button id="tab-btn-reports" onclick="switchTab('reports');" title="Laporan" class="w-full flex items-center justify-center md:justify-between px-2.5 md:px-3.5 py-3 rounded-2xl font-medium tracking-wider uppercase transition-all">
          <span class="flex items-center gap-3">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
            <span class="hidden md:inline">Laporan</span>
          </span>
        </button>
      </nav>
    </div>
    <div class="p-3 md:p-4 border-t space-y-2.5 text-xs" style="border-color: var(--border-line);">
      
      <div class="flex flex-col md:flex-row items-center justify-between gap-2 pt-1">
        <button onclick="toggleTheme()" aria-label="Ubah Tema" title="Ubah Tema Dark/Light" class="w-full md:flex-1 py-2 px-2 md:px-3 rounded-xl border flex items-center justify-center gap-2" style="border-color: var(--border-line); background-color: var(--bg-card);">
          <svg id="icon-sun" class="w-4 h-4 hidden" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="4"></circle>
            <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>
          </svg>
          <svg id="icon-moon" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>
          </svg>
          <span class="hidden md:inline">Tema</span>
        </button>
        <form method="POST" action="/keluar">
          @csrf
          <button class="py-2 px-3.5 rounded-xl border text-[11px] uppercase tracking-wider">Keluar</button>
        </form>
      </div>
    </div>
  </aside>
  <div class="flex-1 flex flex-col min-w-0">
    <main id="admin-root" class="flex-1"></main>
  </div>
  <script src="{{ asset('saeve/js/common.js') }}"></script>
<script src="{{ asset('saeve/js/staff.js') }}?v={{ filemtime(public_path('saeve/js/staff.js')) }}"></script>
</body>
</html>