<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Kasir · SAEVÉ</title>
    <link rel="stylesheet" href="{{ asset('saeve/css/staff.css') }}?v=31">
    <script>document.documentElement.dataset.theme = localStorage.getItem('saeve-theme') || 'light';</script>
</head>
<body data-page="kasir">
    <header class="sticky top-0 z-30 border-b backdrop-blur-md" style="background-color: var(--bg-elevated); border-color: var(--border-line);">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-widest uppercase badge-oat">Kasir POS</span>
        <span class="font-brand text-2xl sm:text-3xl font-semibold tracking-[0.2em] uppercase">SAEVÉ</span>
      </div>

      <div class="flex items-center gap-2 text-xs">
        <button type="button" data-a="sync" title="Sinkronisasi stok terkini" class="btn-outline px-3 py-2 rounded-xl flex items-center gap-1.5">
          <span>↻</span>
          <span class="hidden sm:inline">Sync Stok</span>
        </button>

        <button type="button" data-a="shift" class="btn-outline px-3 py-2 rounded-xl flex items-center gap-1.5">
          <span>Riwayat Shift</span>
          <span id="shift-count" class="px-1.5 py-0.2 rounded-full text-[10px] font-bold badge-oat">1</span>
        </button>

        <button type="button" id="theme" aria-label="Ubah Tema" title="Dark / Light Mode" class="p-2 rounded-xl border" style="border-color: var(--border-line); background-color: var(--bg-card);">
          <svg id="icon-moon" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>
          </svg>
        </button>
        <form method="POST" action="/keluar">
          @csrf
          <button class="btn-outline px-3 py-2 rounded-xl">Keluar</button>
        </form>
      </div>
    </div>
  </header>

    <main id="app" class="max-w-7xl w-full mx-auto px-4 py-5"></main>
    <div id="custom-item-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
    <div class="surface-card rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
      <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--border-line);">
        <div>
          <span class="text-[10px] uppercase tracking-widest" style="color: var(--text-secondary);">POS Studio Offline</span>
          <h3 class="font-brand text-2xl font-semibold">Tambah Item Custom / Jasa</h3>
        </div>
        <button data-a="close" data-v="custom-item-modal" class="p-1.5 rounded-full btn-outline text-xs">✕</button>
      </div>

      <div class="space-y-3 text-xs">
        <div>
          <label class="block uppercase tracking-wider font-medium mb-1" style="color: var(--text-secondary);">Nama Item / Jasa *</label>
          <input id="ci-name" type="text" placeholder="Contoh: Custom Ubah Ukuran Cincin / Extra Charm" class="input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block uppercase tracking-wider font-medium mb-1" style="color: var(--text-secondary);">Harga Satuan (Rp) *</label>
            <input id="ci-price" type="number" min="500" placeholder="15000" class="input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm" />
          </div>
          <div>
            <label class="block uppercase tracking-wider font-medium mb-1" style="color: var(--text-secondary);">Jumlah</label>
            <input id="ci-qty" type="number" min="1" value="1" class="input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm" />
          </div>
        </div>
        <div>
          <label class="block uppercase tracking-wider font-medium mb-1" style="color: var(--text-secondary);">Catatan Singkat (Opsional)</label>
          <input id="ci-note" type="text" placeholder="Mis. Ganti kawat rose gold" class="input-saeve w-full px-3.5 py-2 rounded-xl text-xs" />
        </div>
      </div>

      <div class="pt-3 border-t flex justify-end gap-2" style="border-color: var(--border-line);">
        <button data-a="close" data-v="custom-item-modal" class="btn-outline px-4 py-2 rounded-xl text-xs">Batal</button>
        <button data-a="custom" class="btn-primary px-5 py-2 rounded-xl text-xs uppercase tracking-wider">Masukkan ke Tagihan</button>
      </div>
    </div>
  </div>

  <!-- ========================================================================
       MODAL: RIWAYAT TRANSAKSI SHIFT KASIR
       ======================================================================== -->
  <div id="shift-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
    <div class="surface-card rounded-3xl max-w-xl w-full p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--border-line);">
        <div>
          <h3 class="font-brand text-2xl font-semibold">Riwayat Transaksi Shift Ini</h3>
          <p class="text-xs" style="color: var(--text-secondary);">Daftar transaksi kasir studio offline yang telah selesai</p>
        </div>
        <button data-a="close" data-v="shift-modal" class="p-1.5 rounded-full btn-outline text-xs">✕</button>
      </div>
      <div id="shift-list" class="space-y-2.5 text-xs"></div>
    </div>
  </div>

  <!-- HIDDEN PRINT THERMAL RECEIPT CONTAINER -->
    <div id="toast" class="toast"></div>

    <script src="{{ asset('saeve/js/common.js') }}?v=31"></script>
    <script src="{{ asset('saeve/js/staff.js') }}?v=31"></script>
</body>
</html>