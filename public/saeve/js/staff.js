/*
 * staff.js
 * Halaman staf: Admin (pesanan, produk & stok, laporan) dan Kasir (POS).
 * Halaman ditentukan oleh <body data-page="admin|kasir">.
 * Bergantung pada: common.js
 */

const PAGE = document.body.dataset.page;
const CSRF_TOKEN = $('meta[name=csrf-token]').content;


/* ===== Helper khusus staf ===== */
function formatDateTime(value) {
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* Tanggal lokal format YYYY-MM-DD (toISOString memakai UTC, bisa meleset sehari dini hari WIB). */
function toDateInputValue(date) {
  return date.toLocaleDateString('en-CA');
}

function statusBadge(status) {
  const kind = ['dibatalkan', 'tindak_lanjut'].includes(status)
    ? 'bad'
    : ['selesai', 'diproses'].includes(status)
      ? 'ok'
      : 'wait';
  return `<span class="bd ${kind}">${STATUS_LABELS[status] || status}</span>`;
}

/* Request ke /staff/... dengan CSRF. Kalau sesi habis, diarahkan ke halaman masuk. */
async function staffApi(url, method = 'GET', body) {
  const response = await fetch('/staff/' + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-CSRF-TOKEN': CSRF_TOKEN,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if ([401, 403, 419].includes(response.status)) location = '/masuk';
    throw new Error(data.message || 'Terjadi kesalahan');
  }
  return data;
}

/* Upload berkas (multipart). Content-Type diisi browser sendiri, jadi tidak ditulis di sini. */
async function staffUpload(url, formData) {
  const response = await fetch('/staff/' + url, {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': CSRF_TOKEN },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if ([401, 403, 419].includes(response.status)) location = '/masuk';
    throw new Error(data.message || 'Gagal mengunggah. Periksa ukuran dan format foto.');
  }
  return data;
}

/* Jalankan aksi; kalau gagal, tampilkan pesan errornya sebagai toast. */
async function safely(action) {
  try {
    await action();
  } catch (error) {
    showToast(error.message, 2400);
  }
}

/* Cetak hanya bagian struk (lihat @media print di staff.css). */
function printReceipt() {
  document.body.classList.add('printing-rc');
  print();
  setTimeout(() => document.body.classList.remove('printing-rc'), 600);
}

/* Satu baris form: label + input. */
function formField(id, label, type = 'text', attributes = '') {
  return `<div class="fl">${label}<input id="${id}" type="${type}" ${attributes}></div>`;
}


const STORE_ADDRESS = 'Perum Villa Asri Blok B4 Sukowidi No. 1, Lingkungan Sukowidi, Klatak, Kalipuro, Banyuwangi, Jawa Timur 68421';

function generalPhotos(product) {
  return (product.photos || []).filter((photo) => normColor(photo.color) === '');
}

function variantPhotoOf(product, variant) {
  if (!variant) return null;
  if (variant.photo) return variant.photo;
  const key = normColor(variant.color);
  if (!key) return null;
  return (product.photos || []).find((photo) => normColor(photo.color) === key) || null;
}

const normColor = (value) => String(value ?? '').trim().toLowerCase();
/* ===== Struk (dipakai Admin dan Kasir) ===== */
function renderReceipt(order) {
  const isPos = order.channel === 'pos';
  const isDelivery = order.delivery === 'kirim';

  const itemRows = order.items.map((item) => `
    <div class="sum">
      <span>${escapeHtml(item.productName)}<br><small>${item.color ? variantLabel(item.color, item.size) : 'Item custom'} · ${item.qty} × ${formatRupiah(item.unitPrice)}</small></span>
      <span>${formatRupiah(item.qty * item.unitPrice)}</span>
    </div>`).join('');

  const shippingRow = isDelivery
    ? `<div class="sum"><span>Ongkir${order.shippingService ? ' <small>(' + escapeHtml(String(order.shippingCourier).toUpperCase()) + ' ' + escapeHtml(order.shippingService) + ')</small>' : ''}</span><span>${formatRupiah(order.shippingFee)}</span></div>`
    : '';

  const paymentRows = isPos && order.payment === 'tunai'
    ? `<div class="sum"><span>Tunai</span><span>${formatRupiah(order.cash)}</span></div>
       <div class="sum"><span>Kembalian</span><span>${formatRupiah(order.change)}</span></div>`
    : `<div class="sum"><span>Pembayaran</span><span>${order.payment === 'tunai' ? 'Tunai' : 'Transfer'}</span></div>`;

  return `
    <div class="rc">
      <span class="logo">SAEVÉ</span>
      <p class="sub small">${BRAND_TAGLINE}</p>
      <hr>
      <div class="sum"><span>No.</span><b>${escapeHtml(order.code)}</b></div>
      <div class="sum"><span>Tanggal</span><span>${formatDateTime(order.createdAt)}</span></div>
      <div class="sum"><span>${isPos ? 'Kasir' : 'Pemesan'}</span><span>${escapeHtml(isPos ? order.cashier : order.name)}</span></div>
      ${isPos ? '' : `<div class="sum"><span>Penerimaan</span><b>${isDelivery ? 'Diantar' : 'Ambil di toko'}</b></div>
      <p class="rc-note">${escapeHtml(isDelivery ? 'Diantar ke: ' + [order.address, order.city].filter(Boolean).join(', ') : 'Ambil di: ' + STORE_ADDRESS)}</p>`}
      <hr>
      ${itemRows}
      <hr>
      <div class="sum"><span>Subtotal</span><span>${formatRupiah(order.subtotal)}</span></div>
      ${order.discount ? `<div class="sum"><span>Diskon${order.voucher ? ' (' + escapeHtml(order.voucher) + ')' : ''}</span><span>−${formatRupiah(order.discount)}</span></div>` : ''}
      ${shippingRow}
      <div class="sum t"><span>TOTAL</span><span>${formatRupiah(order.total)}</span></div>
      ${paymentRows}
      ${order.verified ? '<div class="stamp">LUNAS</div>' : ''}
      <hr>
      <p class="sub small">Terima kasih telah memilih SAEVÉ.<br>${CARE_NOTE}</p>
      <p class="rc-contact">WhatsApp ${WA_CONTACTS.map((contact) => contact.display).join(' · ')}</p>
    </div>`;
}


/* =====================================================================
 * KASIR (POS)
 * ===================================================================== */

const pos = {
  products: [],
  query: '',
  category: '',      // tab kategori yang aktif (otomatis kategori pertama)
  bill: [],       // item yang sedang dibayar: { variantId, name, color, size, price, qty, max }
  receipt: null,  // struk transaksi yang baru selesai
  voucher: null,  // voucher yang dipakai: { code, type, value, minSpend }
  busy: false,    // true selama pembayaran diproses (pembaruan stok otomatis ditunda)
  panelVisible: false, // panel transaksi sedang terlihat di layar (dipakai untuk menyembunyikan bar bawah)
};

const POS_REFRESH_MS = 45000; // stok diambil ulang dari server tiap 45 detik

function drawPos() {
  const panel = pos.receipt
    ? `<div class="rounded-2xl p-4 text-center text-white" style="background:var(--accent-sage)">
         <div class="text-xs uppercase tracking-widest">Pembayaran Berhasil</div>
         <div class="font-brand text-2xl font-semibold break-all">${escapeHtml(pos.receipt.code)}</div>
       </div>
       ${renderReceipt(pos.receipt)}
       <div class="grid grid-cols-2 gap-2">
         <button class="btn-outline py-3 rounded-2xl text-xs uppercase" data-a="print">Cetak Struk</button>
         <button class="btn-primary py-3 rounded-2xl text-xs uppercase" data-a="new">Transaksi Baru</button>
       </div>`
    : `<div class="flex items-center justify-between pb-3 border-b">
         <div><h2 class="font-brand text-2xl font-semibold">Tagihan Kasir</h2><p class="text-[11px] muted">Studio Offline POS</p>
         <button type="button" class="pos-more" data-a="to-products">+ Tambah barang</button></div>
         <span id="count" class="badge-oat px-3 py-1 rounded-full text-xs font-semibold"></span>
       </div>
       <input id="cust" value="${escapeHtml(pos.customer || '')}" placeholder="Nama pelanggan (opsional, default: Pengunjung Studio)" class="input-saeve w-full px-3.5 py-2 rounded-xl text-xs">
       <div id="bill" class="space-y-2 text-xs max-h-56 overflow-y-auto"></div>
       <div id="vcbox" class="border-t pt-3 text-xs"></div>
       <select id="pay" hidden><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select>
       <div class="grid grid-cols-2 gap-2 border-t pt-3 text-xs">
         <button type="button" class="pay-m on py-2 rounded-xl font-medium" data-a="method" data-v="tunai">💵 Tunai</button>
         <button type="button" class="pay-m py-2 rounded-xl font-medium" data-a="method" data-v="transfer">📱 Transfer / QRIS</button>
       </div>
       <div id="cashw" class="surface-elevated rounded-2xl p-3 space-y-2 text-xs">
         <div class="flex items-center justify-between gap-2"><span class="muted">Uang Diterima (Rp)</span>
           <input id="cash" type="number" min="0" placeholder="0" class="input-saeve w-32 px-3 py-1.5 rounded-xl text-right font-semibold"></div>
         <div id="quick" class="flex flex-wrap gap-1.5"></div>
         <div class="flex justify-between border-t pt-1"><span class="muted">Kembalian</span><b id="chg">-</b></div>
       </div>
       <div class="bill-foot"><div id="totals" class="border-t pt-2 space-y-1.5 text-xs"></div>
       <button class="btn-primary w-full py-3.5 rounded-2xl text-xs sm:text-sm uppercase tracking-wider" id="go" data-a="pay">Selesaikan Pembayaran</button></div>`;

  app.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section class="lg:col-span-7 space-y-4">
        <div class="pos-top"><div class="flex gap-2.5"><input id="q" class="input-saeve w-full px-4 py-3 rounded-2xl text-sm" placeholder="Cari produk atau kategori..." value="${escapeHtml(pos.query)}"><button type="button" class="btn-outline px-4 rounded-2xl text-xs whitespace-nowrap" data-a="open" data-v="custom-item-modal">+ Item Custom</button></div>
        <div id="cats" class="flex flex-wrap gap-2"></div></div>
        <div id="res"></div>
      </section>
      <aside id="bill-panel" class="lg:col-span-5 lg:sticky lg:top-20 surface-card rounded-3xl p-5 space-y-4">${panel}</aside>
    </div>
    <div class="pos-bar" id="pos-bar" hidden>
      <span id="pos-bar-info"></span>
      <button type="button" class="pos-bar-btn" data-a="to-bill">Lihat transaksi</button>
    </div>`;

  renderPosCats();
  renderPosResults();
  if (pos.receipt) return;
  renderVoucherBox();
  renderBill();
  watchPosPanel();
}

/* Kategori yang punya produk, urut sesuai PRODUCT_CATEGORIES (kategori lain di belakangnya). */
function posCategories() {
  const present = new Set(pos.products.map((product) => product.category));
  const known = (typeof PRODUCT_CATEGORIES !== 'undefined' ? PRODUCT_CATEGORIES : []).filter((category) => present.has(category));
  const extra = [...present].filter((category) => !known.includes(category));
  return [...known, ...extra];
}

/* Tab kategori di atas daftar produk. Tidak ada tab "Semua": langsung kategori pertama. */
function renderPosCats() {
  const box = $('#cats');
  if (!box) return;

  const categories = posCategories();
  if (!categories.includes(pos.category)) pos.category = categories[0] || '';

  box.innerHTML = categories
    .map((category) => `<button type="button" class="px-4 py-2 rounded-full text-xs font-medium ${pos.category === category ? 'btn-primary' : 'btn-outline'}" data-a="cat" data-v="${escapeHtml(category)}">${category === 'semua' ? 'Semua' : categoryLabel(category)}</button>`)
    .join('');
}

/* Jumlah tiap varian yang sudah ada di transaksi. */
function posBillQty() {
  return new Map(pos.bill.map((item) => [String(item.variantId), item.qty]));
}

/* Foto tipe ini; kalau belum ada, foto umum produk; kalau belum ada juga, tampilan "Foto belum tersedia" seperti di toko. */
function posThumb(product, variant) {
  const photo = variantPhotoOf(product, variant) || generalPhotos(product)[0];
  if (photo) return `<img src="${escapeHtml(photo.url)}" alt="" loading="lazy">`;
  return renderPosVariantArtwork({ ...variant, hex: variant.hex || product.color, category: product.category, denim: /denim/i.test(product.name + product.material) });
}

/* Satu kartu = satu tipe. Semua tipe di kategori yang dipilih langsung tampil, tinggal ketuk untuk menambah.
 * Kalau kotak pencarian diisi, pencarian berlaku di semua kategori.
 * Kartu abu-abu = stok tipe itu habis atau seluruhnya sudah masuk transaksi. */
function renderPosResults() {
  const query = pos.query.trim().toLowerCase();
  const inBill = posBillQty();
  const cards = [];

  pos.products.forEach((product) => {
    const productMatch = !query
      || product.name.toLowerCase().includes(query)
      || String(product.category).toLowerCase().includes(query)
      || String(categoryLabel(product.category)).toLowerCase().includes(query);

    const ring = /cincin/i.test(product.category);
    const groups = new Map();
    product.variants.forEach((variant) => {
      const inCategory = query || pos.category === 'semua' || product.category === pos.category;
      const variantText = variantLabel(variant.color, variant.size).toLowerCase();
      if (!inCategory || !(productMatch || variantText.includes(query))) return;
      const key = ring ? String(variant.color).toLowerCase() : variant.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(variant);
    });

    groups.forEach((list) => {
      const variant = list[0];
      const chosen = list.reduce((sum, v) => sum + (inBill.get(String(v.id)) || 0), 0);
      const left = list.reduce((sum, v) => sum + v.stock, 0) - chosen;
      const tag = left <= 0 && !chosen ? '<span class="pcard-tag">Habis</span>' : chosen ? `<span class="pcard-tag on">${chosen}</span>` : '';
      const color = escapeHtml(variant.color) + (!ring && variant.size ? ' · ' + escapeHtml(variant.size) : '');
      const head = `
          <span class="relative block aspect-square rounded-xl overflow-hidden mb-2 thumb">${posThumb(product, variant)}${tag}</span>
          <span class="pos-color">${color}</span>
          <span class="block text-xs truncate muted">${escapeHtml(product.name)}</span>
          <span class="block text-xs font-bold">${formatRupiah(product.price)}</span>`;

      if (!ring) {
        const note = !variant.stock ? 'Stok habis' : left <= 0 ? 'Semua di transaksi' : `Sisa ${left}`;
        cards.push(`
        <button type="button" class="surface-card tile rounded-2xl p-2 text-left" data-a="add" data-p="${product.id}" data-v="${variant.id}" ${left > 0 ? '' : 'disabled'}>${head}
          <span class="block text-[11px] muted">${note}</span>
        </button>`);
        return;
      }

      const sizes = [...list].sort((a, b) => String(a.size).localeCompare(String(b.size), undefined, { numeric: true })).map((v) => {
        const rest = v.stock - (inBill.get(String(v.id)) || 0);
        return `<button type="button" class="pos-size" data-a="add" data-p="${product.id}" data-v="${v.id}" ${rest > 0 ? '' : 'disabled'}>
            <b>${escapeHtml(v.size || '-')}</b><small>sisa ${rest}</small></button>`;
      }).join('');
      cards.push(`
        <div class="surface-card rounded-2xl p-2">${head}
          <span class="block text-[11px] muted" style="margin-top:4px">Ketuk ukuran:</span>
          <span class="pos-sizes">${sizes}</span>
        </div>`);
    });
  });

  $('#res').innerHTML = cards.length
    ? `<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">${cards.join('')}</div>`
    : '<p class="sub">Produk tidak ditemukan.</p>';
}

/* Daftar item transaksi, total, kembalian, dan status tombol BAYAR. */
/* ---- Voucher di kasir ---- */

/* Potongan untuk subtotal tertentu; 0 kalau belum ada voucher atau minimum belanja belum terpenuhi. */
function posDiscount(subtotal) {
  const voucher = pos.voucher;
  if (!voucher || subtotal < voucher.minSpend) return 0;
  const cut = voucher.type === 'persen' ? Math.floor((subtotal * voucher.value) / 100) : voucher.value;
  return Math.max(0, Math.min(cut, subtotal));
}

let posVoucherList = null;
function renderVoucherBox() {
  const box = $('#vcbox');
  if (!box) return;
  box.innerHTML = pos.voucher
    ? `<div class="flex justify-between"><b>Voucher ${escapeHtml(pos.voucher.code)}</b><button type="button" class="underline" data-a="vc-remove">Lepas</button></div>`
    : `<input id="vc" hidden><button hidden data-a="vc-apply"></button>
       <button type="button" onclick="openPosVouchers()" class="surface-elevated w-full rounded-xl px-3.5 py-3 text-xs flex items-center justify-between"><span class="font-medium">Gunakan Voucher / Kode Promo</span><span class="muted">Pilih ›</span></button>`;
  if (posVoucherList === null) {
    posVoucherList = [];
    staffApi('pos/vouchers').then((list) => { posVoucherList = list; if (!pos.voucher && $('#vcbox')) renderVoucherBox(); }).catch(() => {});
  }
}

function renderBill() {
  const subtotal = pos.bill.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = posDiscount(subtotal);
  const total = subtotal - discount;
  const isCash = $('#pay').value === 'tunai';
  const cash = +$('#cash').value || 0;

  $('#count').textContent = pos.bill.reduce((sum, item) => sum + item.qty, 0) + ' item';
  $('#bill').innerHTML = pos.bill.map((item, i) => `
    <div class="surface-elevated rounded-2xl p-3 flex items-center justify-between gap-2">
      <div class="min-w-0"><div class="font-semibold truncate">${escapeHtml(item.name)}</div>
        <div class="muted">${item.variantId ? variantLabel(item.color, item.size) : 'Item custom'} · ${formatRupiah(item.price)}</div></div>
      <div class="flex items-center gap-2">
        <button class="btn-outline w-7 h-7 rounded-lg" data-a="qty" data-x="${i}" data-d="-1">−</button><b>${item.qty}</b>
        <button class="btn-outline w-7 h-7 rounded-lg" data-a="qty" data-x="${i}" data-d="1">+</button>
        <button data-a="qty" data-x="${i}" data-d="${-item.qty}" aria-label="Hapus">✕</button>
      </div>
    </div>`).join('') || '<p class="muted text-center py-6">Belum ada item dipilih.<br>Ketuk kartu produk di sebelah kiri untuk mulai transaksi.</p>';

  const short = pos.voucher && subtotal && !discount;
  $('#totals').innerHTML = `
    <div class="flex justify-between"><span>Subtotal</span><span>${formatRupiah(subtotal)}</span></div>
    ${discount ? `<div class="flex justify-between"><span>Diskon</span><span>−${formatRupiah(discount)}</span></div>` : ''}
    ${short ? `<div class="muted">Voucher butuh minimal ${formatRupiah(pos.voucher.minSpend)}</div>` : ''}
    <div class="flex justify-between items-baseline border-t pt-2"><span class="font-semibold text-sm">Total Tagihan</span><span class="text-xl font-bold">${formatRupiah(total)}</span></div>`;

  $('#quick').innerHTML = [...new Set([total, 50000, 100000, 150000])].filter((v) => v > 0 && v >= total)
      .map((v) => `<button type="button" class="badge-oat px-2.5 py-1 rounded-lg text-[10px]" data-a="quick" data-v="${v}">${v === total ? 'Uang pas' : formatRupiah(v)}</button>`).join('');
  $('#cashw').style.display = isCash ? '' : 'none';
  $('#chg').textContent = formatRupiah(isCash && total && cash >= total ? cash - total : 0);
  $('#go').textContent = 'Selesaikan Pembayaran · ' + formatRupiah(total);
  $('#go').disabled = !(pos.bill.length && (!isCash || cash >= total));
  updatePosBar();
}

/* Tampilkan ulang daftar produk (sisa stok) dan transaksi sekaligus. */
function renderPosAll() {
  renderPosCats();
  renderPosResults();
  renderBill();
}


/* ---- Layar sempit: bar ringkasan di bawah layar ---- */

/* Bar berisi jumlah item + total. Tersembunyi kalau transaksi kosong atau panel transaksi sudah terlihat. */
function updatePosBar() {
  const bar = $('#pos-bar');
  if (!bar) return;

  const count = pos.bill.reduce((sum, item) => sum + item.qty, 0);
  const total = pos.bill.reduce((sum, item) => sum + item.price * item.qty, 0);
  $('#pos-bar-info').textContent = `${count} item · ${formatRupiah(total)}`;
  bar.hidden = !count || pos.panelVisible;
}

/* Pantau apakah panel transaksi sedang terlihat, supaya bar bawah tidak menutupi tombol BAYAR. */
let posPanelObserver = null;
function watchPosPanel() {
  if (posPanelObserver) posPanelObserver.disconnect();
  pos.panelVisible = false;
  if (!('IntersectionObserver' in window)) return;

  posPanelObserver = new IntersectionObserver((entries) => {
    pos.panelVisible = entries[0].isIntersecting;
    updatePosBar();
  }, { threshold: 0.25 });
  posPanelObserver.observe($('#bill-panel'));
}

function isNarrowScreen() {
  return Boolean(window.matchMedia && window.matchMedia('(max-width: 860px)').matches);
}

/* Notifikasi kecil saat barang ditambahkan. Timer lama dibatalkan supaya ketukan beruntun tidak saling memotong. */
let posToastTimer = null;
function posToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('on');
  clearTimeout(posToastTimer);
  posToastTimer = setTimeout(() => toast.classList.remove('on'), 1600);
}


/* ---- Stok otomatis mengikuti server ---- */

/* Samakan item di transaksi dengan stok terbaru. Kalau stoknya jadi kurang, jumlahnya dikurangi dan kasir diberi tahu. */
function syncBillWithStock() {
  const stockById = new Map();
  pos.products.forEach((product) => product.variants.forEach((variant) => stockById.set(String(variant.id), variant.stock)));

  const adjusted = [];
  pos.bill = pos.bill.filter((item) => {
    if (!item.variantId) return true;
    const stock = stockById.get(String(item.variantId)) ?? 0;
    item.max = stock;
    if (item.qty > stock) {
      adjusted.push(item.name);
      item.qty = stock;
    }
    return item.qty > 0;
  });

  if (adjusted.length) showToast('Stok berubah, jumlah disesuaikan: ' + adjusted.join(', '), 3500);
}

/* Ambil stok terbaru (berkala dan saat tab kasir dibuka lagi). Gagal/offline: diam saja, coba lagi nanti. */
async function refreshPosStock() {
  if (pos.receipt || pos.busy || !$('#res')) return;

  let fresh;
  try {
    fresh = await staffApi('products');
  } catch (error) {
    return;
  }
  if (pos.receipt || pos.busy || !$('#res')) return; // keadaan berubah selama menunggu

  pos.products = fresh;
  syncBillWithStock();
  renderPosAll();
}


/* Masukkan satu varian ke transaksi (dipakai kartu produk dan jendela pilih varian). */
function addToBill(product, variant) {
  const existing = pos.bill.find((item) => item.variantId == variant.id);

  if ((existing ? existing.qty : 0) + 1 > variant.stock) return showToast('Stok tidak cukup', 2400);

  if (existing) {
    existing.qty++;
  } else {
    pos.bill.push({
      variantId: variant.id,
      name: product.name,
      color: variant.color,
      size: variant.size,
      price: product.price,
      qty: 1,
      max: variant.stock,
    });
  }
  renderPosAll();

  // Di layar sempit panel transaksi ada di bawah, jadi beri tanda bahwa barangnya masuk
  if (isNarrowScreen()) posToast(`Ditambahkan: ${product.name} · ${variant.color}${variant.size ? ' · ' + variant.size : ''}`);
}


/* ---- Aksi Kasir (nilai data-a pada tombol) ---- */
const posActions = {
  print() {
    printReceipt();
  },

  new() {
    pos.receipt = null;
    drawPos();
  },

  cat(el) {
    pos.category = el.dataset.v;
    renderPosCats();
    renderPosResults();
  },

  quick(el) {
    $('#cash').value = el.dataset.v;
    renderBill();
  },

  add(el) {
    if (pos.receipt) {
      pos.receipt = null;
      drawPos();
    }
    const product = pos.products.find((p) => p.id == el.dataset.p);
    const variant = product.variants.find((v) => v.id == el.dataset.v);
    addToBill(product, variant);
  },

  qty(el) {
    const index = +el.dataset.x;
    const item = pos.bill[index];
    const newQty = item.qty + +el.dataset.d;

    if (newQty > item.max) return showToast('Stok tidak cukup', 2400);

    if (newQty < 1) pos.bill.splice(index, 1);
    else item.qty = newQty;
    renderPosAll();
  },

  /* Layar sempit: lompat ke panel transaksi / kembali ke daftar produk */
  'to-bill'() {
    $('#bill-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  'to-products'() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async 'vc-apply'() {
    const code = $('#vc').value.trim();
    if (!code) return showToast('Isi kode voucher', 2400);

    pos.voucher = await staffApi('pos/voucher', 'POST', { code });
    renderVoucherBox();
    renderBill();
    showToast('Voucher ' + pos.voucher.code + ' dipakai', 2200);
  },

  'vc-remove'() {
    pos.voucher = null;
    renderVoucherBox();
    renderBill();
  },

  async pay() {
    const payment = $('#pay').value;
    pos.busy = true;
    try {
      pos.receipt = await staffApi('pos', 'POST', {
        lines: pos.bill.map((item) => item.variantId
          ? { variantId: item.variantId, qty: item.qty }
          : { name: item.name, price: item.price, qty: item.qty }),
        pay: payment,
        cash: payment === 'tunai' ? +$('#cash').value : null,
        voucher: pos.voucher ? pos.voucher.code : null,
        customer: pos.customer || null,
      });
      pos.customer = '';
      loadShift();
      pos.bill = [];
      pos.voucher = null;
      pos.products = await staffApi('products');
      drawPos();
    } finally {
      pos.busy = false;
    }
  },
};


/* =====================================================================
 * EVENT (satu pintu untuk semua tombol bertanda data-a)
 * ===================================================================== */

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-a]');
  if (!el || el.tagName === 'INPUT') return;

  const actions = posActions;
  const handler = actions[el.dataset.a];
  if (handler) safely(() => handler(el));
});

/* Kasir: metode bayar, pencarian produk, dan uang diterima */
document.addEventListener('change', (event) => {
  if (event.target.id === 'pay') renderBill();
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'q') {
    pos.query = event.target.value;
    renderPosResults();
  }
  if (event.target.id === 'cash') renderBill();
});


/* Semua pop-up (admin dan kasir) tertutup kalau latar belakangnya diketuk */
let pressedOn = null;
document.addEventListener('pointerdown', (event) => { pressedOn = event.target; });
document.addEventListener('click', (event) => {
  const el = event.target;
  if (el !== pressedOn || !el.id?.endsWith('-modal')) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
});

/* ===== Mulai ===== */
safely(async () => {
  if (PAGE === 'kasir') {
    pos.products = await staffApi('products');
    drawPos();
  }
});

/* Kasir: stok diperbarui berkala supaya mengikuti perubahan dari admin dan pesanan online. */
if (PAGE === 'kasir') {
  setInterval(refreshPosStock, POS_REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshPosStock();
  });
}

/* Kasir: mode gelap/terang */
if (PAGE === 'kasir') {
  $('#theme').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('saeve-theme', next);
  };
}

    function renderPosVariantArtwork(v) {
      const hex = v.hex || '#B5A492';
      if (v.denim) {
        return `
          <div class="relative w-full h-full flex items-center justify-center overflow-hidden" style="background: linear-gradient(145deg, ${hex}, #243342);">
            <svg viewBox="0 0 140 140" class="w-4/5 h-4/5">
              <rect x="28" y="24" width="84" height="92" rx="18" fill="${hex}" stroke="#FAF7F2" stroke-width="1.6" stroke-dasharray="4 3"/>
              <g stroke="#FAF7F2" stroke-width="1.5" stroke-linecap="round" opacity="0.9">
                <line x1="44" y1="48" x2="54" y2="48"/><line x1="49" y1="43" x2="49" y2="53"/>
                <line x1="65" y1="48" x2="75" y2="48"/><line x1="70" y1="43" x2="70" y2="53"/>
                <line x1="86" y1="48" x2="96" y2="48"/><line x1="91" y1="43" x2="91" y2="53"/>
                <line x1="44" y1="70" x2="54" y2="70"/><line x1="49" y1="65" x2="49" y2="75"/>
                <line x1="65" y1="70" x2="75" y2="70"/><line x1="70" y1="65" x2="70" y2="75"/>
                <line x1="86" y1="70" x2="96" y2="70"/><line x1="91" y1="65" x2="91" y2="75"/>
                <line x1="55" y1="92" x2="65" y2="92"/><line x1="60" y1="87" x2="60" y2="97"/>
                <line x1="76" y1="92" x2="86" y2="92"/><line x1="81" y1="87" x2="81" y2="97"/>
              </g>
              <circle cx="104" cy="30" r="10" fill="#FAF7F2"/>
              <circle cx="104" cy="30" r="4.5" fill="#B4534A"/>
            </svg>
          </div>
        `;
      }

      if (v.category === 'Cincin') {
        return `
          <div class="relative w-full h-full flex items-center justify-center overflow-hidden" style="background: linear-gradient(145deg, var(--bg-main), var(--bg-card));">
            <svg viewBox="0 0 140 140" class="w-4/5 h-4/5">
              <ellipse cx="70" cy="78" rx="30" ry="24" fill="none" stroke="#C89E8A" stroke-width="2.6"/>
              <ellipse cx="70" cy="75" rx="30" ry="24" fill="none" stroke="#E2B9A8" stroke-width="1.4" stroke-dasharray="9 3"/>
              <polygon points="70,38 80,48 70,58 60,48" fill="${hex}" stroke="#FFFFFF" stroke-width="1.3"/>
              <polygon points="70,41 77,48 70,55 63,48" fill="#FFFFFF" opacity="0.45"/>
            </svg>
          </div>
        `;
      }

      return `
        <div class="relative w-full h-full flex items-center justify-center overflow-hidden" style="background: linear-gradient(145deg, var(--bg-main), var(--bg-card));">
          <svg viewBox="0 0 140 140" class="w-4/5 h-4/5">
            <circle cx="70" cy="70" r="34" fill="none" stroke="#C89E8A" stroke-width="1.6" stroke-dasharray="3 2.5"/>
            <g fill="${hex}" stroke="#FFFFFF" stroke-width="1.1">
              <circle cx="70" cy="36" r="5.5"/>
              <circle cx="94" cy="46" r="5"/>
              <circle cx="104" cy="70" r="5.5"/>
              <circle cx="94" cy="94" r="5"/>
              <circle cx="70" cy="104" r="5.5"/>
              <circle cx="46" cy="94" r="5"/>
              <circle cx="36" cy="70" r="5.5"/>
              <circle cx="46" cy="46" r="5"/>
            </g>
            <g fill="#C89E8A">
              <circle cx="83" cy="38" r="2"/>
              <circle cx="102" cy="57" r="2"/>
              <circle cx="102" cy="83" r="2"/>
              <circle cx="83" cy="102" r="2"/>
              <circle cx="57" cy="102" r="2"/>
              <circle cx="38" cy="83" r="2"/>
              <circle cx="38" cy="57" r="2"/>
              <circle cx="57" cy="38" r="2"/>
            </g>
          </svg>
        </div>
      `;
    }

/* ---- Riwayat shift (tersimpan di perangkat ini, per hari) ---- */
let shiftData = [];
async function loadShift() {
  try {
    shiftData = await staffApi('pos/history');
    $('#shift-count').textContent = shiftData.length;
  } catch (error) {
    showToast('Riwayat shift gagal dimuat', 2400);
  }
}
function toggleModal(id, show) {
  const m = document.getElementById(id);
  m.classList.toggle('hidden', !show);
  m.classList.toggle('flex', show);
}
Object.assign(posActions, {
  open(el) { toggleModal(el.dataset.v, true); },
  close(el) { toggleModal(el.dataset.v, false); },
  method(el) {
    $('#pay').value = el.dataset.v;
    document.querySelectorAll('.pay-m').forEach((b) => b.classList.toggle('on', b === el));
    renderBill();
  },
  custom() {
    const name = $('#ci-name').value.trim();
    const note = $('#ci-note').value.trim();
    const price = Math.floor(+$('#ci-price').value);
    const qty = Math.floor(+$('#ci-qty').value) || 1;
    if (!name || price < 500 || qty < 1 || qty > 99) return showToast('Isi nama, harga (min. Rp 500), dan jumlah 1–99', 3000);

    if (pos.receipt) {
      pos.receipt = null;
      drawPos();
    }
    pos.bill.push({ name: (note ? `${name} (${note})` : name).slice(0, 150), price, qty, max: 99 });
    ['ci-name', 'ci-price', 'ci-note'].forEach((id) => { $('#' + id).value = ''; });
    $('#ci-qty').value = 1;
    toggleModal('custom-item-modal', false);
    renderPosAll();
  },
  async sync() { await refreshPosStock(); showToast('Stok disinkronkan', 2000); },
  async shift() {
    await loadShift();
    $('#shift-list').innerHTML = shiftData.map((t, i) => `
      <div class="surface-elevated rounded-2xl p-3.5 flex items-center justify-between gap-3">
        <div><b class="break-all">${escapeHtml(t.code)}</b><div class="muted">${escapeHtml(t.name)} · ${formatDateTime(t.createdAt)}</div></div>
        <b>${formatRupiah(t.total)}</b>
        <button class="btn-outline px-2.5 py-1.5 rounded-xl" data-a="reprint" data-v="${i}">Cetak</button>
      </div>`).join('') || '<p class="muted">Belum ada transaksi hari ini.</p>';
    toggleModal('shift-modal', true);
  },
  reprint(el) {
    pos.receipt = shiftData[+el.dataset.v];
    toggleModal('shift-modal', false);
    drawPos();
    printReceipt();
  },
});
if (PAGE === 'kasir') {
  loadShift();
  document.addEventListener('input', (e) => { if (e.target.id === 'cust') pos.customer = e.target.value; });
}

/* Ganti kategori: daftar produk kembali ke atas */
document.addEventListener('click', (event) => {
  if (event.target.closest('#cats button')) document.querySelector('#app section').scrollTop = 0;
});


/* =====================================================================
 * ADMIN (tampilan mengikuti prototipe)
 * ===================================================================== */
if (PAGE === 'admin') (() => {
    const state = {
      theme: 'light',
      activeTab: 'dashboard', // 'dashboard' | 'orders' | 'products' | 'promos' | 'reports'
      orderFilter: 'semua',
      orderSearch: '',
      selectedOrderId: 'WEB-101226-001',
      productSearch: '',
      productCatFilter: 'Semua',
      editingProductId: null,
      modalPhotos: { cover: '', angles: ['', '', '', ''] },
      logSearch: '',
      logTypeFilter: 'semua',
      reportFrom: '2026-12-01',
      reportTo: '2026-12-12',
      reportChannel: 'semua',
      reportChartGranularity: 'harian', // 'harian' | 'bulanan' | 'tahunan'
      hoveredChartIdx: null,

      // Dynamic Hero Hover Showcase Config (Admin can add/remove cards & select multiple promos)
      heroConfig: {
        autoSlide: true,
        cards: [
          { id: 'hc-1', title: 'Beaded & Pearl Series', productId: 'aurelia-bracelet', theme: 'ivory' },
          { id: 'hc-2', title: 'Upcycled Sashiko Denim', productId: 'glimpse-bloom', theme: 'indigo' }
        ],
        featuredPromoCodes: ['SAEVE10', 'BRACELET12']
      },
// ... existing code ... -->
      products: [
        {
          id: 'glimpse-bloom',
          sku: 'SV-BC-001',
          name: 'Glimpse - Bloom',
          category: 'Bag Charm',
          upcycledDenim: true,
          heroFeatured: true,
          price: 78000,
          hpp: 32000,
          description: 'Gantungan tas dari potongan kain upcycled denim bersulam tangan Sashiko motif bunga mekar, dilengkapi handmade shrink charm.',
          material: 'Upcycled Cotton Denim, Sashiko Thread, Hand-drawn Shrink Charm',
          coverPhoto: '',
          angles: [
            { label: '1. Flat Lay', photo: '' },
            { label: '2. Detail', photo: '' },
            { label: '3. Styling', photo: '' },
            { label: '4. On Bag', photo: '' }
          ],
          variants: [
            { id: 'v-gb-1', color: 'Deep Indigo Wash', hex: '#38495B', size: 'Standard Clasp', stock: 3 },
            { id: 'v-gb-2', color: 'Soft Sky Wash', hex: '#768EA6', size: 'Standard Clasp', stock: 2 }
          ]
        },
        {
          id: 'fish-pocket',
          sku: 'SV-BC-002',
          name: 'Fish Pocket',
          category: 'Bag Charm',
          upcycledDenim: true,
          heroFeatured: true,
          price: 85000,
          hpp: 35000,
          description: 'Pouch mini berbentuk ikan dari sisa potongan denim pilihan dengan detail sirip sulam Sashiko untuk menyimpan koin atau cincin.',
          material: 'Upcycled Denim, Sashiko Thread, Brass Snap Button',
          coverPhoto: '',
          angles: [
            { label: '1. Flat Lay', photo: '' },
            { label: '2. Detail', photo: '' },
            { label: '3. Styling', photo: '' },
            { label: '4. On Bag', photo: '' }
          ],
          variants: [
            { id: 'v-fp-1', color: 'Raw Indigo', hex: '#2B3A4A', size: 'Mini Pouch', stock: 3 },
            { id: 'v-fp-2', color: 'Stone Wash Blue', hex: '#637B94', size: 'Mini Pouch', stock: 1 }
          ]
        },
        {
          id: 'glimpse-muse',
          sku: 'SV-BC-003',
          name: 'Glimpse Muse',
          category: 'Bag Charm',
          upcycledDenim: true,
          heroFeatured: false,
          price: 82000,
          hpp: 33000,
          description: 'Kreasi saku mini upcycled denim dengan jahitan jelujur geometris Sashiko dan manik kristal mutiara air tawar.',
          material: 'Upcycled Denim, Sashiko Cotton, Freshwater Pearl & Crystal',
          coverPhoto: '',
          angles: [
            { label: '1. Flat Lay', photo: '' },
            { label: '2. Detail', photo: '' },
            { label: '3. Styling', photo: '' },
            { label: '4. On Bag', photo: '' }
          ],
          variants: [
            { id: 'v-gm-1', color: 'Vintage Indigo', hex: '#2F3E4E', size: 'Standard Clasp', stock: 4 }
          ]
        },
        {
          id: 'aurelia-bracelet',
          sku: 'SV-BR-001',
          name: 'Aurelia Rose Crystal Bracelet',
          category: 'Gelang',
          upcycledDenim: false,
          heroFeatured: true,
          price: 68000,
          hpp: 26000,
          description: 'Gelang manik kristal faceted bernuansa hangat dengan aksen spacer berlapis rose gold dan rantai extender anti-karat.',
          material: 'Faceted Glass Crystal, Rose Gold Plated Brass, Stainless Extender',
          coverPhoto: '',
          angles: [
            { label: '1. Flat Lay', photo: '' },
            { label: '2. Detail', photo: '' },
            { label: '3. Styling', photo: '' },
            { label: '4. On Hand', photo: '' }
          ],
          variants: [
            { id: 'v-ab-1', color: 'Warm Champagne', hex: '#D8C3AE', size: '15.5 + 3.5 cm', stock: 6 },
            { id: 'v-ab-2', color: 'Misty Sage', hex: '#8FA392', size: '15.5 + 3.5 cm', stock: 4 }
          ]
        },
        {
          id: 'solenne-ring',
          sku: 'SV-RG-001',
          name: 'Solenne Twine Crystal Ring',
          category: 'Cincin',
          upcycledDenim: false,
          heroFeatured: false,
          price: 58000,
          hpp: 22000,
          description: 'Cincin lilit kawat rose gold halus dengan batu kristal tunggal yang memantulkan cahaya lembut.',
          material: 'Tarnish-Resistant Rose Gold Wire, Faceted Crystal',
          coverPhoto: '',
          angles: [
            { label: '1. Flat Lay', photo: '' },
            { label: '2. Detail', photo: '' },
            { label: '3. Styling', photo: '' },
            { label: '4. On Hand', photo: '' }
          ],
          variants: [
            { id: 'v-sr-1', color: 'Rose Quartz Tone', hex: '#DFB6B2', size: 'Ukuran 5', stock: 2 },
            { id: 'v-sr-2', color: 'Rose Quartz Tone', hex: '#DFB6B2', size: 'Ukuran 6', stock: 4 },
            { id: 'v-sr-3', color: 'Rose Quartz Tone', hex: '#DFB6B2', size: 'Ukuran 7', stock: 5 }
          ]
        },
        {
          id: 'daisy-bracelet',
          sku: 'SV-BR-002',
          name: 'Daisy Bracelet',
          category: 'Gelang',
          upcycledDenim: false,
          heroFeatured: false,
          price: 28000,
          hpp: 12000,
          description: 'Gelang rangkaian bunga daisy kristal pastel dengan kaitan ringan yang manis untuk pemakaian sehari-hari.',
          material: 'Czech Seed Beads, Amethyst Crystal, Stainless Clasp',
          coverPhoto: '',
          angles: [
            { label: '1. Flat Lay', photo: '' },
            { label: '2. Detail', photo: '' },
            { label: '3. Styling', photo: '' },
            { label: '4. On Hand', photo: '' }
          ],
          variants: [
            { id: 'v-db-1', color: 'Amethyst', hex: '#9B82B0', size: 'All Size', stock: 5 }
          ]
        }
      ],

      orders: [
        {
          id: 'WEB-101226-001',
          channel: 'Online',
          paymentMethod: 'TRANSFER',
          status: 'dikirim',
          deliveryType: 'DIANTAR',
          customerName: 'coba',
          whatsapp: '6281234567890',
          createdAt: '10 Des 2026, 20.05',
          paidAt: '10 Des 2026, 20.07',
          expiresInMinutes: 0,
          address: 'Jl Giri RT/RW 002/002, Giri, Banyuwangi, Jawa Timur, 68423',
          courier: 'ANTERAJA DOK',
          shippingCost: 400,
          resi: '1000948271645',
          discount: 0,
          items: [
            { name: 'Daisy Bracelet', variant: 'Amethyst · All Size', qty: 1, price: 28000, hpp: 12000 }
          ]
        },
        {
          id: 'WEB-261210-195608-659850',
          channel: 'Online',
          paymentMethod: 'TRANSFER',
          status: 'menunggu_pembayaran',
          deliveryType: 'DIANTAR',
          customerName: 'Nadia Larasati',
          whatsapp: '6281299887766',
          createdAt: '12 Des 2026, 08.12',
          paidAt: null,
          expiresInMinutes: 46,
          address: 'Perum Taman Baru Blok C-4, Banyuwangi, 68416',
          courier: 'JNT EZ',
          shippingCost: 6000,
          resi: '',
          discount: 7800,
          items: [
            { name: 'Glimpse - Bloom', variant: 'Deep Indigo Wash · Standard Clasp', qty: 1, price: 78000, hpp: 32000 }
          ]
        },
        {
          id: 'SV-1009',
          channel: 'Online',
          paymentMethod: 'TRANSFER',
          status: 'diproses',
          deliveryType: 'DIANTAR',
          customerName: 'Alya Putri',
          whatsapp: '6285711223344',
          createdAt: '11 Des 2026, 15.20',
          paidAt: '11 Des 2026, 15.32',
          expiresInMinutes: 0,
          address: 'Jl. Soekarno Hatta No. 18, Lowokwaru, Kota Malang, 65141',
          courier: 'JNE REG',
          shippingCost: 12000,
          resi: '',
          discount: 0,
          items: [
            { name: 'Aurelia Rose Crystal Bracelet', variant: 'Warm Champagne · 15.5 + 3.5 cm', qty: 1, price: 68000, hpp: 26000 },
            { name: 'Solenne Twine Crystal Ring', variant: 'Rose Quartz Tone · Ukuran 6', qty: 1, price: 58000, hpp: 22000 }
          ]
        },
        {
          id: 'POS-261211-014',
          channel: 'Offline',
          paymentMethod: 'TUNAI',
          status: 'selesai',
          deliveryType: 'AMBIL DI TOKO',
          customerName: 'Pengunjung Studio',
          whatsapp: '-',
          createdAt: '11 Des 2026, 17.45',
          paidAt: '11 Des 2026, 17.45',
          expiresInMinutes: 0,
          address: 'Transaksi Langsung Kasir Studio SAEVÉ',
          courier: 'Ambil di Studio',
          shippingCost: 0,
          resi: '',
          discount: 0,
          items: [
            { name: 'Fish Pocket', variant: 'Raw Indigo · Mini Pouch', qty: 1, price: 85000, hpp: 35000 }
          ]
        }
      ],

      promos: [
        {
          id: 'pr-1',
          code: 'SAEVE10',
          title: 'Diskon 10% Semua Koleksi',
          type: 'persen',
          value: 10,
          maxDiscount: 20000,
          minSpend: 50000,
          categoryScope: 'Semua Kategori',
          visibility: 'public',
          channel: 'Semua',
          validUntil: '31 Des 2026',
          quota: 50,
          used: 14,
          active: true
        },
        {
          id: 'pr-2',
          code: 'BRACELET12',
          title: 'Spesial Gelang Kristal 12%',
          type: 'persen',
          value: 12,
          maxDiscount: 15000,
          minSpend: 45000,
          categoryScope: 'Gelang',
          visibility: 'public',
          channel: 'Semua',
          validUntil: '31 Des 2026',
          quota: 30,
          used: 8,
          active: true
        },
        {
          id: 'pr-3',
          code: 'DENIMVIP15',
          title: 'Voucher Khusus Kolektor Denim',
          type: 'nominal',
          value: 15000,
          maxDiscount: 15000,
          minSpend: 75000,
          categoryScope: 'Bag Charm',
          visibility: 'code_only',
          channel: 'Online',
          validUntil: '25 Des 2026',
          quota: 20,
          used: 5,
          active: true
        }
      ],

      stockLogs: [
        {
          id: 'LOG-003',
          time: '11 Des 2026, 17.45',
          type: 'keluar',
          product: 'Fish Pocket',
          variant: 'Raw Indigo · Mini Pouch',
          before: 4,
          delta: -1,
          after: 3,
          refCode: 'POS-261211-014',
          actor: 'Kasir Studio',
          note: 'Terjual melalui transaksi POS Offline'
        },
        {
          id: 'LOG-002',
          time: '11 Des 2026, 15.32',
          type: 'keluar',
          product: 'Solenne Twine Crystal Ring',
          variant: 'Rose Quartz Tone · Ukuran 5',
          before: 3,
          delta: -1,
          after: 2,
          refCode: 'SV-1009',
          actor: 'Sistem Website',
          note: 'Pesanan online diverifikasi'
        },
        {
          id: 'LOG-001',
          time: '10 Des 2026, 10.00',
          type: 'masuk',
          product: 'Glimpse - Bloom',
          variant: 'Deep Indigo Wash · Standard Clasp',
          before: 0,
          delta: +3,
          after: 3,
          refCode: 'BATCH-DEC-01',
          actor: 'Admin Studio',
          note: 'Batch produksi handmade Sashiko selesai'
        }
      ]
    };

    function formatRupiah(amount) {
      return 'Rp ' + Math.round(amount || 0).toLocaleString('id-ID');
    }

    function showToast(msg) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      container.innerHTML = `<div class="toast-msg">${msg}</div>`;
      clearTimeout(container._timer);
      container._timer = setTimeout(() => { container.innerHTML = ''; }, 2400);
    }

    function toggleTheme() {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.theme);
      const sun = document.getElementById('icon-sun');
      const moon = document.getElementById('icon-moon');
      if (sun && moon) {
        sun.classList.toggle('hidden', state.theme !== 'dark');
        moon.classList.toggle('hidden', state.theme === 'dark');
      }
      showToast(state.theme === 'dark' ? 'Mode Gelap aktif' : 'Mode Terang aktif');
    }

    function updateHeaderCounters() {
      const pending = state.orders.filter(o => o.status === 'menunggu_pembayaran').length;
      const activeOrdersCount = state.orders.filter(o => !['selesai', 'dibatalkan'].includes(o.status)).length;
      const pill = document.getElementById('new-order-pill');
      const label = document.getElementById('pending-count-label');
      const ordersBadge = document.getElementById('badge-orders-count');
      const lowBadge = document.getElementById('badge-low-stock');

      if (pill && label) {
        if (pending > 0) {
          pill.classList.remove('hidden');
          label.textContent = `${pending} menunggu bayar`;
        } else {
          pill.classList.add('hidden');
        }
      }
      if (ordersBadge) ordersBadge.textContent = activeOrdersCount;

      let lowCount = 0;
      state.products.forEach(p => p.variants.forEach(v => { if (v.stock <= 2) lowCount++; }));
      if (lowBadge) lowBadge.textContent = lowCount;
    }

    function simulateIncomingOrder() {
      const code = `SV-${Math.floor(1100 + Math.random() * 899)}`;
      state.orders.unshift({
        id: code,
        channel: 'Online',
        paymentMethod: 'TRANSFER',
        status: 'menunggu_pembayaran',
        deliveryType: 'DIANTAR',
        customerName: 'Rania Wijaya',
        whatsapp: '6281344556677',
        createdAt: 'Baru saja',
        paidAt: null,
        expiresInMinutes: 60,
        address: 'Jl. Melati No. 12, Genteng, Banyuwangi, 68465',
        courier: 'JNT EZ',
        shippingCost: 6000,
        resi: '',
        discount: 0,
        items: [{ name: 'Fish Pocket', variant: 'Raw Indigo · Mini Pouch', qty: 1, price: 85000, hpp: 35000 }]
      });
      state.selectedOrderId = code;
      updateHeaderCounters();
      renderAdmin();
      showToast(`Pesanan baru masuk: ${code}`);
    }

    function getOrderTotal(order) {
      const sub = order.items.reduce((s, i) => s + i.price * i.qty, 0);
      return Math.max(0, sub - (order.discount || 0)) + (order.shippingCost || 0);
    }

    function getStatusMeta(status) {
      const map = {
        menunggu_pembayaran: { label: 'Menunggu pembayaran', color: 'var(--accent-terra)' },
        diproses: { label: 'Diproses / Dirangkai', color: 'var(--accent-amber)' },
        dikirim: { label: 'Dikirim', color: 'var(--accent-sage)' },
        selesai: { label: 'Selesai', color: 'var(--text-secondary)' }
      };
      return map[status] || { label: status, color: 'var(--text-secondary)' };
    }

    function toggleMobileSidebar(open) {
      const sb = document.getElementById('admin-sidebar');
      const backdrop = document.getElementById('sidebar-backdrop');
      if (!sb || !backdrop) return;
      const isOpen = typeof open === 'boolean' ? open : sb.classList.contains('-translate-x-full');
      if (isOpen) {
        sb.classList.remove('-translate-x-full');
        backdrop.classList.remove('hidden');
      } else {
        sb.classList.add('-translate-x-full');
        backdrop.classList.add('hidden');
      }
    }

    function switchTab(tab) {
      state.activeTab = tab;
      renderAdmin();
    }

    function updateSidebarActiveStates() {
      const tabs = ['dashboard', 'orders', 'products', 'promos', 'reports'];
      tabs.forEach(t => {
        const btn = document.getElementById(`tab-btn-${t}`);
        if (!btn) return;
        const active = state.activeTab === t;
        btn.style.backgroundColor = active ? 'var(--accent-primary)' : 'transparent';
        btn.style.color = active ? '#FFFFFF' : 'var(--text-primary)';
      });
    }

    function adjustStock(productId, variantId, delta, refNote = 'Penyesuaian cepat Admin') {
      const prod = state.products.find(p => p.id === productId);
      if (!prod) return;
      const variant = prod.variants.find(v => v.id === variantId);
      if (!variant) return;
      const before = variant.stock;
      const next = Math.max(0, before + delta);
      const actualDelta = next - before;
      if (actualDelta === 0) {
        showToast('Stok sudah di batas minimal (0)');
        return;
      }
      variant.stock = next;
      state.stockLogs.unshift({
        id: `LOG-${Math.floor(100 + Math.random() * 899)}`,
        time: 'Baru saja',
        type: actualDelta > 0 ? 'masuk' : 'keluar',
        product: prod.name,
        variant: `${variant.color} · ${variant.size}`,
        before,
        delta: actualDelta,
        after: next,
        refCode: `ADJ-${prod.sku}`,
        actor: 'Admin Studio',
        note: refNote
      });
      updateHeaderCounters();
      renderAdmin();
      showToast(`Stok ${prod.name} diperbarui (${next} pcs)`);
    }

    function renderDashboardTab() {
      const pendingPayOrders = state.orders.filter(o => o.status === 'menunggu_pembayaran');
      const processingOrders = state.orders.filter(o => o.status === 'diproses');
      const activePromosCount = state.promos.filter(pr => pr.active).length;
      const activeQueue = state.orders.filter(o => o.status !== 'selesai');

      const lowStockItems = [];
      state.products.forEach(p => {
        p.variants.forEach(v => {
          if (v.stock <= 2) {
            lowStockItems.push({ product: p, variant: v });
          }
        });
      });

      const heroCards = state.heroConfig.cards.map(c => {
        const linked = state.products.find(p => p.id === c.productId) || state.products[0];
        return { ...c, linked };
      });

      return `
        <div class="p-5 sm:p-7 space-y-6">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span class="text-[11px] uppercase tracking-widest" style="color: var(--text-secondary);">Pusat Kendali Harian</span>
              <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Dashboard Studio SAEVÉ</h1>
            </div>
            <p class="text-xs" style="color: var(--text-secondary);">Fokus tindakan cepat &amp; prioritas operasional hari ini</p>
          </div>

          <!-- Operational Action KPI Cards (Distinct from Financial Report Tab) -->
          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <button onclick="state.orderFilter='menunggu_pembayaran'; switchTab('orders');" class="surface-card interactive-card rounded-3xl p-5 text-left space-y-2">
              <div class="flex items-center justify-between text-xs" style="color: var(--text-secondary);">
                <span class="uppercase tracking-wider">Perlu Verifikasi Bayar</span>
                <span>Cek Bukti →</span>
              </div>
              <div class="text-2xl font-bold" style="color: ${pendingPayOrders.length > 0 ? 'var(--accent-terra)' : 'var(--text-primary)'};">${pendingPayOrders.length} Pesanan</div>
              <div class="text-[11px]" style="color: var(--text-secondary);">Batas waktu bayar 1 jam sebelum rilis stok</div>
            </button>

            <button onclick="state.orderFilter='diproses'; switchTab('orders');" class="surface-card interactive-card rounded-3xl p-5 text-left space-y-2">
              <div class="flex items-center justify-between text-xs" style="color: var(--text-secondary);">
                <span class="uppercase tracking-wider">Siap Dirangkai &amp; Kirim</span>
                <span>Input Resi →</span>
              </div>
              <div class="text-2xl font-bold" style="color: var(--accent-amber);">${processingOrders.length} Paket</div>
              <div class="text-[11px]" style="color: var(--text-secondary);">Sudah lunas &amp; menunggu pengemasan</div>
            </button>

            <button onclick="state.lowOnly = true; state.productCatFilter = 'Semua'; switchTab('products')" class="surface-card interactive-card rounded-3xl p-5 text-left space-y-2">
              <div class="flex items-center justify-between text-xs" style="color: var(--text-secondary);">
                <span class="uppercase tracking-wider">Stok Kritis (&le;2 Pcs)</span>
                <span>Restock →</span>
              </div>
              <div class="text-2xl font-bold" style="color: ${lowStockItems.length > 0 ? 'var(--accent-terra)' : 'var(--accent-sage)'};">${lowStockItems.length} Varian</div>
              <div class="text-[11px]" style="color: var(--text-secondary);">Segera jadwalkan batch produksi</div>
            </button>

            <button onclick="switchTab('promos')" class="surface-card interactive-card rounded-3xl p-5 text-left space-y-2">
              <div class="flex items-center justify-between text-xs" style="color: var(--text-secondary);">
                <span class="uppercase tracking-wider">Promo &amp; Etalase Hero</span>
                <span>Atur →</span>
              </div>
              <div class="text-2xl font-bold" style="color: var(--accent-sage);">${activePromosCount} Voucher Aktif</div>
              <div class="text-[11px]" style="color: var(--text-secondary);">${state.heroConfig.cards.length} kartu hover tampil di beranda</div>
            </button>
          </div>

          <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <!-- Clickable Active Order Queue -->
            <div class="xl:col-span-7 surface-card rounded-3xl p-5 space-y-3">
              <div class="flex items-center justify-between pb-2.5 border-b" style="border-color: var(--border-line);">
                <h2 class="font-brand text-2xl font-semibold">Antrean Pesanan Aktif</h2>
                <button onclick="switchTab('orders')" class="text-xs underline" style="color: var(--text-secondary);">Semua pesanan →</button>
              </div>
              <div class="divide-y" style="border-color: var(--border-line);">
                ${activeQueue.map(o => {
                  const meta = getStatusMeta(o.status);
                  return `
                    <div
                      onclick="state.selectedOrderId='${o.id}'; switchTab('orders');"
                      class="interactive-row py-3 px-2 rounded-xl cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div class="min-w-0">
                        <div class="flex items-center gap-2">
                          <span class="text-xs font-bold truncate">${o.id}</span>
                          <span class="text-[10px] px-2 py-0.5 rounded-full badge-oat">${o.channel}</span>
                        </div>
                        <div class="text-xs mt-0.5 truncate" style="color: var(--text-secondary);">
                          ${o.customerName} · ${o.items.map(i => `${i.name} (${i.qty})`).join(', ')}
                        </div>
                      </div>
                      <div class="text-right shrink-0">
                        <div class="text-xs font-semibold">${formatRupiah(getOrderTotal(o))}</div>
                        <div class="text-[11px] font-medium" style="color: ${meta.color};">${meta.label}</div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Clickable Low Stock Cards & Hero Preview -->
            <div class="xl:col-span-5 space-y-5">
              <div class="surface-card rounded-3xl p-5 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="font-brand text-xl font-semibold">Kartu Hover Hero Aktif</h3>
                  <button onclick="switchTab('products')" class="text-xs underline" style="color: var(--text-secondary);">Atur →</button>
                </div>
                <div class="grid grid-cols-2 gap-2.5">
                  ${heroCards.map(hc => `
                    <div onclick="switchTab('products')" class="p-3 rounded-2xl surface-elevated interactive-card cursor-pointer space-y-1">
                      <div class="text-xs font-semibold truncate">${hc.title}</div>
                      <div class="text-[11px] truncate" style="color: var(--text-secondary);">${hc.linked ? hc.linked.name : '-'}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderOrderDetailPane(order) {
      if (!order) {
        return `<div class="surface-card rounded-3xl p-8 text-center text-xs" style="color: var(--text-secondary);">Pilih pesanan di sebelah kiri untuk melihat rincian.</div>`;
      }
      const meta = getStatusMeta(order.status);
      const subtotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
      const total = getOrderTotal(order);
      const waDraft = encodeURIComponent(
        `Halo ${order.customerName}, update pesanan SAEVÉ *${order.code}*:\nStatus: *${meta.label}*${order.resi ? `\nResi (${order.courier}): *${order.resi}*` : ''}\nTotal: ${formatRupiah(total)}`
      );

      return `
        <div class="surface-elevated rounded-3xl p-5 sm:p-6 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b" style="border-color: var(--border-line);">
            <div>
              <div class="text-[11px] uppercase tracking-widest" style="color: var(--text-secondary);">${order.channel} · ${order.paymentMethod}</div>
              <h2 class="font-brand text-2xl sm:text-3xl font-semibold break-all">${order.id}</h2>
              <div class="text-xs mt-0.5" style="color: var(--text-secondary);">Dibuat: ${order.createdAt}${order.paidAt ? ` · Dibayar: ${order.paidAt}` : ''}</div>
            </div>
            <span class="px-3 py-1 rounded-full text-xs font-medium text-white" style="background-color: ${meta.color};">${meta.label}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div class="p-3.5 rounded-2xl surface-card space-y-1">
              <div class="text-[10px] uppercase tracking-wider font-semibold" style="color: var(--text-secondary);">Pelanggan</div>
              <div class="font-semibold text-sm">${order.customerName}</div>
              <div style="color: var(--text-secondary);">${order.whatsapp}</div>
            </div>
            <div class="p-3.5 rounded-2xl surface-card space-y-1">
              <div class="text-[10px] uppercase tracking-wider font-semibold" style="color: var(--text-secondary);">Penerimaan (${order.deliveryType})</div>
              <div class="font-medium">${order.address}</div>
              <div style="color: var(--text-secondary);">Kurir: ${order.courier} (${formatRupiah(order.shippingCost)})</div>
            </div>
          </div>

          <div class="space-y-2 text-xs">
            <div class="text-[10px] uppercase tracking-wider font-semibold" style="color: var(--text-secondary);">Rincian Item</div>
            ${order.items.map(it => `
              <div class="p-3 rounded-xl surface-card flex items-center justify-between gap-3">
                <div>
                  <div class="font-semibold">${it.name} × ${it.qty}</div>
                  <div style="color: var(--text-secondary);">${it.variant}</div>
                </div>
                <div class="font-semibold">${formatRupiah(it.price * it.qty)}</div>
              </div>
            `).join('')}
          </div>

          <!-- Action Controls: Status, Resi, Verifikasi & WhatsApp -->
          <div class="p-4 rounded-2xl surface-card space-y-3 text-xs">
            <div class="grid grid-cols-1 gap-3">
              <div>
                <label class="block text-[10px] uppercase tracking-wider mb-1" style="color: var(--text-secondary);">Ubah Status Pesanan</label>
                <select onchange="updateOrderStatus('${order.id}', this.value)" class="input-saeve w-full px-3 py-2 rounded-xl text-xs">
                  <option value="menunggu_pembayaran" ${order.status === 'menunggu_pembayaran' ? 'selected' : ''}>Menunggu pembayaran</option>
                  <option value="diproses" ${order.status === 'diproses' ? 'selected' : ''}>Diproses / Dirangkai</option>
                  <option value="dikirim" ${order.status === 'dikirim' ? 'selected' : ''}>Dikirim</option>
                  
                  ${order.raw === 'siap_ambil' ? '<option value="selesai">Selesai (sudah diambil)</option>' : ''}
                  <option value="siap_ambil" ${order.status === 'siap_ambil' ? 'selected' : ''}>Siap diambil</option>
                  <option value="dibatalkan" ${order.status === 'dibatalkan' ? 'selected' : ''}>Dibatalkan</option>
                </select>
              </div>
              
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-1">
              ${order.status === 'menunggu_pembayaran' ? `
                <button onclick="verifyOrderPayment('${order.id}')" class="px-3.5 py-2 rounded-xl text-xs font-medium text-white" style="background-color: var(--accent-sage);">
                  ✓ Verifikasi Pembayaran
                </button>
              ` : ''}
              ${order.whatsapp && order.whatsapp !== '-' ? `
                <a href="https://wa.me/${order.whatsapp}?text=${waDraft}" target="_blank" rel="noopener noreferrer" class="btn-outline px-3.5 py-2 rounded-xl text-xs font-medium">
                  Kirim Update WhatsApp ↗
                </a>
              ` : ''}
            </div>
          </div>

          <div class="pt-3 border-t space-y-1 text-xs" style="border-color: var(--border-line);">
            <div class="flex justify-between"><span style="color: var(--text-secondary);">Subtotal</span><span>${formatRupiah(subtotal)}</span></div>
            ${order.discount > 0 ? `<div class="flex justify-between" style="color: var(--accent-sage);"><span>Diskon</span><span>− ${formatRupiah(order.discount)}</span></div>` : ''}
            <div class="flex justify-between"><span style="color: var(--text-secondary);">Ongkos Kirim</span><span>${formatRupiah(order.shippingCost)}</span></div>
            <div class="flex justify-between items-baseline pt-2 border-t" style="border-color: var(--border-line);">
              <span class="font-semibold text-sm">Total</span>
              <span class="text-lg font-bold">${formatRupiah(total)}</span>
            </div>
          </div>
        </div>
      `;
    }

    function saveOrderResi(orderId) {
      const order = state.orders.find(o => o.id === orderId);
      const input = document.getElementById(`resi-input-${orderId}`);
      if (!order || !input) return;
      order.resi = input.value.trim();
      if (order.resi && order.status === 'diproses') order.status = 'dikirim';
      renderAdmin();
      showToast(`Resi ${orderId} disimpan`);
    }

    function updateOrderStatus(orderId, nextStatus) {
      const order = state.orders.find(o => o.id === orderId);
      if (!order) return;
      order.status = nextStatus;
      if (nextStatus !== 'menunggu_pembayaran' && !order.paidAt) {
        order.paidAt = 'Baru saja';
      }
      updateHeaderCounters();
      renderAdmin();
      showToast(`Status ${orderId} diubah ke ${getStatusMeta(nextStatus).label}`);
    }

    function verifyOrderPayment(orderId) {
      const order = state.orders.find(o => o.id === orderId);
      if (!order) return;
      order.paidAt = 'Baru saja';
      order.status = 'diproses';
      updateHeaderCounters();
      renderAdmin();
      showToast(`Pembayaran ${orderId} terverifikasi`);
    }

    function renderOrdersTab() {
      const q = state.orderSearch.trim().toLowerCase();
      const filtered = state.orders.filter(o => !['selesai', 'dibatalkan'].includes(o.status)).filter(o => {
        const matchStatus = state.orderFilter === 'semua' || o.status === state.orderFilter;
        const matchQ = !q || o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q);
        return matchStatus && matchQ;
      });
      const selected = filtered.find(o => o.id === state.selectedOrderId) || filtered[0] || null;

      return `
        <div class="p-5 sm:p-7 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Kelola Pesanan</h1>
              <p class="text-xs" style="color: var(--text-secondary);">Tata letak split-pane sejajar agar rincian mudah dibaca tanpa scroll panjang</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <input type="text" id="order-search" value="${state.orderSearch}" oninput="state.orderSearch=this.value; renderAdmin();" placeholder="Cari kode / nama..." class="input-saeve px-3.5 py-2 rounded-xl" />
              <select onchange="state.orderFilter=this.value; renderAdmin();" class="input-saeve px-3 py-2 rounded-xl">
                <option value="semua" ${state.orderFilter === 'semua' ? 'selected' : ''}>Semua Status</option>
                <option value="menunggu_pembayaran" ${state.orderFilter === 'menunggu_pembayaran' ? 'selected' : ''}>Menunggu pembayaran</option>
                <option value="diproses" ${state.orderFilter === 'diproses' ? 'selected' : ''}>Diproses</option>
                <option value="dikirim" ${state.orderFilter === 'dikirim' ? 'selected' : ''}>Dikirim</option>
              </select>
            </div>
          </div>

          <!-- Split-Pane Independent Scroll Container -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start lg:h-[calc(100vh-8rem)]">
            <div class="lg:col-span-5 surface-card rounded-3xl p-3 space-y-2 lg:h-full lg:overflow-y-auto">
              ${filtered.length === 0 ? `<div class="p-6 text-center text-xs" style="color: var(--text-secondary);">Tidak ada pesanan sesuai filter.</div>` : filtered.map(o => {
                const isSel = selected && selected.id === o.id;
                const meta = getStatusMeta(o.status);
                return `
                  <button
                    onclick="state.selectedOrderId='${o.id}'; renderAdmin();"
                    class="w-full text-left p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3"
                    style="background-color: ${isSel ? 'var(--bg-elevated)' : 'transparent'}; border-color: ${isSel ? 'var(--accent-primary)' : 'var(--border-line)'};"
                  >
                    <div class="min-w-0">
                      <div class="text-xs font-bold truncate">${o.id}</div>
                      <div class="text-xs mt-0.5 truncate" style="color: var(--text-secondary);">${o.customerName} · ${o.channel}</div>
                      <span class="inline-block mt-1.5 text-[10px] font-medium" style="color: ${meta.color};">${meta.label}</span>
                    </div>
                    <div class="text-xs font-semibold shrink-0">${formatRupiah(getOrderTotal(o))}</div>
                  </button>
                `;
              }).join('')}
            </div>

            <div class="lg:col-span-7 lg:h-full lg:overflow-y-auto">
              ${renderOrderDetailPane(selected)}
            </div>
          </div>
        </div>
      `;
    }

    function addHeroCardSlot() {
      const idx = state.heroConfig.cards.length + 1;
      state.heroConfig.cards.push({
        id: `hc-${Date.now()}`,
        title: `Sorotan Kartu #${idx}`,
        productId: state.products[idx % state.products.length].id,
        theme: idx % 2 === 0 ? 'indigo' : 'ivory'
      });
      renderAdmin();
      showToast('Kartu hover hero ditambahkan');
    }

    function removeHeroCardSlot(cardId) {
      if (state.heroConfig.cards.length <= 1) {
        showToast('Minimal 1 kartu hover pada Hero');
        return;
      }
      state.heroConfig.cards = state.heroConfig.cards.filter(c => c.id !== cardId);
      renderAdmin();
    }

    function toggleHeroPromoCode(code) {
      const list = state.heroConfig.featuredPromoCodes;
      if (list.includes(code)) {
        state.heroConfig.featuredPromoCodes = list.filter(c => c !== code);
      } else {
        list.push(code);
      }
      renderAdmin();
    }

    function renderProductsTab() {
      const cats = ['Semua', ...new Set(state.products.map(p => p.category))];
      const q = state.productSearch.trim().toLowerCase();
      const list = state.products.filter(p => {
        const matchCat = state.productCatFilter === 'Semua' || p.category === state.productCatFilter;
        const matchQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
        return matchCat && matchQ && (!state.lowOnly || p.variants.some(v => v.stock <= 2));
      });

      return `
        <div class="p-5 sm:p-7 space-y-7">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Produk, Stok &amp; Hero Hover</h1>
              <p class="text-xs" style="color: var(--text-secondary);">Kelola SKU, foto cover koleksi, 4 foto sudut, HPP, log mutasi stok, &amp; kartu hover beranda</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
            </div>
          </div>

          <!-- Dynamic Hero Hover Cards & Multi-Promo Selector -->
          <section class="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="text-[10px] uppercase tracking-widest" style="color: var(--text-secondary);">Pengaturan Tampilan Awal Customer</span>
                <h2 class="font-brand text-2xl font-semibold">Kartu Hover &amp; Sorotan Promo Hero</h2>
              </div>
              <div class="flex gap-2"><button onclick="addHeroCardSlot()" class="btn-outline px-3.5 py-2 rounded-xl text-xs font-medium">
                + Tambah Kartu Hover
              </button>
              <button onclick="saveHero()" class="btn-primary px-3.5 py-2 rounded-xl text-xs">Simpan Hero</button></div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              ${state.heroConfig.cards.map((card, i) => `
                <div class="p-4 rounded-2xl surface-elevated space-y-2.5 text-xs">
                  <div class="flex items-center justify-between">
                    <span class="font-semibold">Kartu #${i + 1}</span>
                    <button onclick="removeHeroCardSlot('${card.id}')" class="text-[11px]" style="color: var(--accent-terra);">Hapus</button>
                  </div>
                  <input
                    type="text"
                    value="${card.title}"
                    hidden
                    placeholder="Judul kartu hover"
                    class="input-saeve w-full px-3 py-1.5 rounded-xl text-xs"
                  />
                  <select onchange="state.heroConfig.cards.find(c => c.id === '${card.id}').productId = this.value" class="input-saeve w-full px-3 py-1.5 rounded-xl text-xs">
                    ${state.products.map(p => `<option value="${p.id}" ${card.productId === p.id ? 'selected' : ''}>${p.name} (${p.sku})</option>`).join('')}
                  </select>
                </div>
              `).join('')}
            </div>

            <div class="pt-2 border-t flex flex-wrap items-center gap-2 text-xs" style="border-color: var(--border-line);">
              <span class="font-medium mr-1" style="color: var(--text-secondary);">Sorotan Promo di Hero (bisa lebih dari 1):</span>
              ${state.promos.map(pr => {
                const active = state.heroConfig.featuredPromoCodes.includes(pr.code);
                return `
                  <button
                    onclick="toggleHeroPromoCode('${pr.code}')"
                    class="px-3 py-1.5 rounded-full text-xs font-medium border transition-all"
                    style="background-color: ${active ? 'var(--accent-sage)' : 'var(--bg-elevated)'}; color: ${active ? '#FFFFFF' : 'var(--text-primary)'}; border-color: ${active ? 'var(--accent-sage)' : 'var(--border-line)'};"
                  >
                    ${active ? '✓ ' : ''}${pr.code}
                  </button>
                `;
              }).join('')}
            </div>
          </section>

          <!-- Filter & Search -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-2">
              <button onclick="state.lowOnly = !state.lowOnly; renderAdmin();" class="px-4 py-2 rounded-full text-xs font-medium ${state.lowOnly ? 'btn-primary' : 'btn-outline'}">Stok menipis (${state.products.reduce((n, p) => n + p.variants.filter(v => v.stock <= 2).length, 0)})</button>
              ${cats.map(c => `
                <button
                  onclick="state.productCatFilter='${c}'; renderAdmin();"
                  class="px-4 py-2 rounded-full text-xs font-medium ${state.productCatFilter === c ? 'btn-primary' : 'btn-outline'}"
                >${c}</button>
              `).join('')}
            </div>
            <div class="flex flex-wrap items-center gap-2"><input
              type="text"
              id="product-search" value="${state.productSearch}"
              oninput="state.productSearch=this.value; renderAdmin();"
              placeholder="Cari nama atau SKU (SV-...)"
              class="input-saeve px-4 py-2 rounded-xl text-xs"
            /><button onclick="openAddProductModal()" class="btn-primary px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider">
                + Tambah Produk
              </button></div>
          </div>

          <!-- Product Cards -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            ${list.map(p => {
              const margin = p.price - (p.hpp || 0);
              const filledAngles = p.angles.filter(a => a.photo).length;
              return `
                <article class="surface-card rounded-3xl p-5 space-y-4">
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span class="px-2.5 py-0.5 rounded-full font-semibold badge-oat">${p.sku}</span>
                        <span style="color: var(--text-secondary);">${p.category}</span>
                        ${p.upcycledDenim ? `<span class="px-2 py-0.5 rounded-full text-[10px] text-white" style="background-color: var(--accent-terra);">Upcycled Denim</span>` : ''}
                      </div>
                      <h3 class="font-brand text-2xl font-semibold mt-1">${p.name}</h3>
                    </div>
                    <button onclick="openEditProductModal('${p.id}')" class="btn-outline px-3.5 py-1.5 rounded-xl text-xs font-medium shrink-0">
                      ✎ Edit Produk
                    </button>
                  </div>

                  <p class="text-xs leading-relaxed" style="color: var(--text-secondary);">${p.description}</p>

                  <div class="p-3 rounded-2xl surface-elevated text-xs space-y-1">
                    ${p.material && p.category !== 'Bag Charm' ? `<div class="font-medium">Material:</div>
                    <div style="color: var(--text-secondary);">${p.material}</div>` : ''}
                    <div class="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span>Harga: <strong>${formatRupiah(p.price)}</strong></span>
                      
                    </div>
                  </div>

                  <!-- Cover + 4 Angle Slot Status -->
                  <div class="space-y-1.5 text-[11px]">
                    <div class="flex items-center justify-between" style="color: var(--text-secondary);">
                      <span>Foto Cover Koleksi: <strong>${p.coverPhoto ? 'Terpasang' : 'Default Studio'}</strong></span>
                      <span>Sudut Foto: <strong>${filledAngles}/4 terunggah</strong></span>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      ${p.angles.map(ang => `
                        <div class="px-2 py-1.5 rounded-xl border text-center truncate" style="background-color: ${ang.photo ? 'var(--bg-elevated)' : 'transparent'}; border-color: var(--border-line);">
                          ${ang.photo ? '✓ ' : ''}${ang.label}
                        </div>
                      `).join('')}
                    </div>
                  </div>

                  <!-- Variant Stock Quick Controls -->
                  <div class="space-y-2 pt-2 border-t text-xs" style="border-color: var(--border-line);max-height:240px;overflow-y:auto">
                    ${p.variants.filter(v => !state.lowOnly || v.stock <= 2).map(v => `
                      <div class="p-2.5 rounded-xl surface-elevated flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="truncate">${v.code ? v.code + ' · ' : ''}${v.color} · ${v.size}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button onclick="adjustStock('${p.id}', '${v.id}', -1)" class="w-6 h-6 rounded-lg btn-outline text-xs">−</button>
                          <span class="px-2 font-bold" style="color: ${v.stock <= 2 ? 'var(--accent-terra)' : 'var(--text-primary)'};">${v.stock}</span>
                          <button onclick="adjustStock('${p.id}', '${v.id}', 1)" class="w-6 h-6 rounded-lg btn-outline text-xs">+</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    function openAddProductModal() {
      state.editingProductId = null;
      state.modalPhotos = { cover: '', angles: ['', '', '', ''] };
      document.getElementById('product-modal-title').textContent = 'Tambah Produk Baru';
      document.getElementById('pm-sku').value = `SV-NEW-${Math.floor(100 + Math.random() * 899)}`;
      document.getElementById('pm-name').value = '';
      document.getElementById('pm-category').value = 'Bag Charm';
      document.getElementById('pm-desc').value = '';
      document.getElementById('pm-material').value = '';
      document.getElementById('pm-denim').checked = false;
      document.getElementById('pm-hero').checked = true;
      document.getElementById('pm-price').value = '';
      document.getElementById('pm-hpp').value = '';
      document.getElementById('pm-variant').value = '';
      document.getElementById('pm-hex').value = '#38495B';
      document.getElementById('pm-size').value = 'All Size';
      document.getElementById('pm-stock').value = '4';
      renderModalPhotoSlots();
      const m = document.getElementById('product-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function openEditProductModal(productId) {
      const prod = state.products.find(p => p.id === productId);
      if (!prod) return;
      state.editingProductId = prod.id;
      state.modalPhotos = {
        cover: prod.coverPhoto || '',
        angles: prod.angles.map(a => a.photo || '')
      };
      const v0 = prod.variants[0] || { color: '', hex: '#38495B', size: '', stock: 0 };
      document.getElementById('product-modal-title').textContent = `Edit Produk · ${prod.name}`;
      document.getElementById('pm-sku').value = prod.sku;
      document.getElementById('pm-name').value = prod.name;
      document.getElementById('pm-category').value = prod.category;
      document.getElementById('pm-desc').value = prod.description;
      document.getElementById('pm-material').value = prod.material;
      document.getElementById('pm-denim').checked = !!prod.upcycledDenim;
      document.getElementById('pm-hero').checked = !!prod.heroFeatured;
      document.getElementById('pm-price').value = prod.price;
      document.getElementById('pm-hpp').value = prod.hpp;
      document.getElementById('pm-variant').value = v0.color;
      document.getElementById('pm-hex').value = v0.hex;
      document.getElementById('pm-size').value = v0.size;
      document.getElementById('pm-stock').value = v0.stock;
      renderModalPhotoSlots();
      const m = document.getElementById('product-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeProductModal() {
      const m = document.getElementById('product-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function renderModalPhotoSlots() {
      const container = document.getElementById('pm-photo-slots');
      if (!container) return;
      const slots = [
        { key: 'cover', label: 'Cover Koleksi', src: state.modalPhotos.cover },
        { key: 'a0', label: '1. Flat Lay', src: state.modalPhotos.angles[0] },
        { key: 'a1', label: '2. Detail', src: state.modalPhotos.angles[1] },
        { key: 'a2', label: '3. Styling', src: state.modalPhotos.angles[2] },
        { key: 'a3', label: '4. On Hand / Bag', src: state.modalPhotos.angles[3] }
      ];
      container.innerHTML = slots.map(s => `
        <label class="surface-elevated rounded-2xl p-2 border cursor-pointer flex flex-col items-center justify-between aspect-square text-center hover:opacity-90" style="border-color: var(--border-line);">
          <input type="file" accept="image/*" class="hidden" onchange="handleModalPhotoUpload(event, '${s.key}')" />
          ${s.src
            ? `<img src="${s.src}" alt="${s.label}" class="w-full h-3/4 object-cover rounded-xl" />`
            : `<div class="w-full h-3/4 rounded-xl flex items-center justify-center text-lg badge-oat">+</div>`
          }
          <span class="text-[10px] font-medium mt-1 truncate w-full">${s.label}</span>
        </label>
      `).join('');
    }

    function handleModalPhotoUpload(event, slotKey) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (slotKey === 'cover') {
          state.modalPhotos.cover = reader.result;
        } else {
          const idx = Number(slotKey.replace('a', ''));
          state.modalPhotos.angles[idx] = reader.result;
        }
        renderModalPhotoSlots();
        showToast('Foto slot diperbarui');
      };
      reader.readAsDataURL(file);
    }

    function saveProductForm() {
      const sku = document.getElementById('pm-sku').value.trim().toUpperCase();
      const name = document.getElementById('pm-name').value.trim();
      const category = document.getElementById('pm-category').value;
      const description = document.getElementById('pm-desc').value.trim();
      const material = document.getElementById('pm-material').value.trim();
      const upcycledDenim = document.getElementById('pm-denim').checked;
      const heroFeatured = document.getElementById('pm-hero').checked;
      const price = Number(document.getElementById('pm-price').value);
      const hpp = Number(document.getElementById('pm-hpp').value);
      const vColor = document.getElementById('pm-variant').value.trim() || 'Standard';
      const vHex = document.getElementById('pm-hex').value;
      const vSize = document.getElementById('pm-size').value.trim() || 'All Size';
      const vStock = Math.max(0, Number(document.getElementById('pm-stock').value) || 0);

      if (!sku || !name || !price || price <= 0) {
        showToast('Lengkapi Kode Barang (SKU), Nama Produk, dan Harga Jual');
        return;
      }
      if (!hpp || hpp <= 0) {
        showToast('HPP wajib diisi (> 0) agar perhitungan laba akurat');
        return;
      }

      const angleDefs = [
        { label: '1. Flat Lay', photo: state.modalPhotos.angles[0] || '' },
        { label: '2. Detail', photo: state.modalPhotos.angles[1] || '' },
        { label: '3. Styling', photo: state.modalPhotos.angles[2] || '' },
        { label: '4. On Hand / Bag', photo: state.modalPhotos.angles[3] || '' }
      ];

      if (state.editingProductId) {
        const prod = state.products.find(p => p.id === state.editingProductId);
        if (prod) {
          prod.sku = sku;
          prod.name = name;
          prod.category = category;
          prod.description = description || prod.description;
          prod.material = material || prod.material;
          prod.upcycledDenim = upcycledDenim;
          prod.heroFeatured = heroFeatured;
          prod.price = price;
          prod.hpp = hpp;
          prod.coverPhoto = state.modalPhotos.cover;
          prod.angles = angleDefs;
          if (prod.variants[0]) {
            prod.variants[0].color = vColor;
            prod.variants[0].hex = vHex;
            prod.variants[0].size = vSize;
            prod.variants[0].stock = vStock;
          }
        }
        showToast(`Produk ${name} diperbarui`);
      } else {
        state.products.unshift({
          id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
          sku,
          name,
          category,
          upcycledDenim,
          heroFeatured,
          price,
          hpp,
          description: description || 'Kreasi handmade studio SAEVÉ.',
          material: material || 'Handcrafted Studio Materials',
          coverPhoto: state.modalPhotos.cover,
          angles: angleDefs,
          variants: [{ id: `v-${Date.now()}`, color: vColor, hex: vHex, size: vSize, stock: vStock }]
        });
        showToast(`Produk baru ${name} ditambahkan`);
      }

      closeProductModal();
      updateHeaderCounters();
      renderAdmin();
    }

    function openStockLogModal() {
      const m = document.getElementById('stock-log-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
      renderStockLogModalContent();
    }

    function closeStockLogModal() {
      const m = document.getElementById('stock-log-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function renderStockLogModalContent() {
      const listEl = document.getElementById('stock-log-list');
      if (!listEl) return;
      const q = (state.logSearch || '').trim().toLowerCase();
      const rows = state.stockLogs.filter(l => {
        const matchType = state.logTypeFilter === 'semua' || l.type === state.logTypeFilter;
        const matchQ = !q ||
          l.product.toLowerCase().includes(q) ||
          l.refCode.toLowerCase().includes(q) ||
          l.note.toLowerCase().includes(q);
        return matchType && matchQ;
      });

      listEl.innerHTML = rows.length === 0
        ? `<div class="p-6 text-center surface-elevated rounded-2xl" style="color: var(--text-secondary);">Belum ada log mutasi stok yang cocok.</div>`
        : rows.map(l => `
          <div class="p-3.5 rounded-2xl surface-elevated flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white" style="background-color: ${l.delta >= 0 ? 'var(--accent-sage)' : 'var(--accent-terra)'};">
                  ${l.delta >= 0 ? `+${l.delta}` : l.delta} pcs
                </span>
                <span class="font-semibold">${l.product}</span>
                <span class="text-[11px] badge-oat px-2 py-0.5 rounded-full">${l.refCode}</span>
              </div>
              <div class="text-[11px]" style="color: var(--text-secondary);">
                ${l.variant} · ${l.note} · oleh ${l.actor} (${l.time})
              </div>
            </div>
            <div class="text-right font-mono text-xs">
              ${l.before} → <strong>${l.after}</strong>
            </div>
          </div>
        `).join('');
    }

    function exportStockLogsCsv() {
      const header = ['ID Log', 'Waktu', 'Jenis', 'Produk', 'Varian', 'Stok Awal', 'Perubahan', 'Stok Akhir', 'Referensi', 'Operator', 'Catatan'];
      const lines = [header.join(',')];
      state.stockLogs.forEach(l => {
        lines.push([
          l.id, `"${l.time}"`, l.type, `"${l.product}"`, `"${l.variant}"`,
          l.before, l.delta, l.after, l.refCode, `"${l.actor}"`, `"${l.note}"`
        ].join(','));
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'saeve-log-stok.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Log mutasi stok diunduh (CSV)');
    }

    function addPromoRule() {
      const code = (document.getElementById('pr-code').value || '').trim().toUpperCase();
      const title = (document.getElementById('pr-title').value || '').trim();
      const type = document.getElementById('pr-type').value;
      const value = Number(document.getElementById('pr-value').value);
      const minSpend = Number(document.getElementById('pr-min').value) || 0;
      const categoryScope = document.getElementById('pr-cat').value;
      const visibility = document.getElementById('pr-vis').value;
      const quota = Number(document.getElementById('pr-quota').value) || 25;

      if (!code || !title || !value || value <= 0) {
        showToast('Lengkapi kode, judul, dan nilai diskon voucher');
        return;
      }

      state.promos.unshift({
        id: `pr-${Date.now()}`,
        code,
        title,
        type,
        value,
        maxDiscount: type === 'persen' ? 25000 : value,
        minSpend,
        categoryScope,
        visibility,
        channel: 'Semua',
        validUntil: '31 Des 2026',
        quota,
        used: 0,
        active: true
      });
      renderAdmin();
      showToast(`Voucher ${code} ditambahkan`);
    }

    function renderPromosTab() {
      return `
        <div class="p-5 sm:p-7 space-y-6">
          <div>
            <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Promo &amp; Voucher</h1>
            <p class="text-xs" style="color: var(--text-secondary);">Atur batasan kategori (Gelang, Cincin, Bag Charm) &amp; visibilitas publik vs khusus input kode</p>
          </div>

          <button onclick="openPromo()" class="btn-primary px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider">+ Buat Voucher</button>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${state.promos.map(pr => `
              <div onclick="openPromo('${pr.id}')" class="surface-card interactive-card rounded-3xl p-5 space-y-3 text-xs" style="cursor:pointer">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <span class="px-2.5 py-0.5 rounded-full font-bold badge-oat">${pr.code}</span>
                    <h3 class="font-semibold text-sm mt-1.5">${pr.title}</h3>
                  </div>
                  <span class="px-2.5 py-1 rounded-full text-[10px] font-medium text-white" style="background-color: ${pr.active ? 'var(--accent-sage)' : 'var(--text-secondary)'};">${pr.active ? 'Aktif' : 'Nonaktif'}</span>
                </div>
                <div class="space-y-1 pt-2 border-t" style="border-color: var(--border-line); color: var(--text-secondary);">
                  <div>Potongan: <strong style="color: var(--text-primary);">${pr.type === 'persen' ? `${pr.value}%` : formatRupiah(pr.value)}</strong></div>
                  <div>Kategori: <strong style="color: var(--text-primary);">${pr.categoryScope}${(pr.raw.productIds || []).length ? ' · ' + pr.raw.productIds.length + ' series' : ''}</strong> · Min. ${formatRupiah(pr.minSpend)}</div>
                  <div>Kanal: <strong style="color: var(--text-primary);">${{ semua: 'Online & Offline', online: 'Online saja', offline: 'Offline saja' }[pr.raw.channel]}</strong></div>
                  <div>Visibilitas: <strong style="color: var(--text-primary);">${pr.visibility === 'code_only' ? 'Khusus Input Kode' : 'Tampil Publik'}</strong></div>
                  <div>Terpakai: <strong>${pr.used} / ${pr.quota}</strong> · Berlaku s/d ${pr.validUntil}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    function openTransactionDetail(orderId) {
      const order = reportOrders.find(o => o.id === orderId);
      const modal = document.getElementById('tx-detail-modal');
      const box = document.getElementById('tx-detail-content');
      if (!order || !modal || !box) return;

      const sub = order.items.reduce((s, i) => s + i.price * i.qty, 0);
      const hppSum = order.items.reduce((s, i) => s + (i.hpp || 0) * i.qty, 0);
      const netProfit = Math.max(0, sub - (order.discount || 0)) - hppSum;

      box.innerHTML = `
        <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--border-line);">
          <div>
            <span class="text-[10px] uppercase tracking-widest" style="color: var(--text-secondary);">Rincian Transaksi · ${order.channel}</span>
            <h3 class="font-brand text-2xl font-semibold">${order.id}</h3>
          </div>
          <button onclick="closeTransactionDetail()" class="p-1.5 rounded-full btn-outline text-xs">✕</button>
        </div>
        <div class="space-y-2 text-xs">
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Pelanggan</span><span class="font-semibold">${order.customerName}</span></div>
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Waktu</span><span>${order.createdAt}</span></div>
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Metode</span><span>${order.paymentMethod} · ${order.courier}</span></div>
        </div>
        <div class="space-y-2 text-xs pt-2 border-t" style="border-color: var(--border-line);">
          ${order.items.map(i => `
            <div class="p-2.5 rounded-xl surface-elevated flex justify-between">
              <div>
                <div class="font-semibold">${i.name} × ${i.qty}</div>
                <div style="color: var(--text-secondary);">${i.variant}</div>
              </div>
              <div class="font-semibold">${formatRupiah(i.price * i.qty)}</div>
            </div>
          `).join('')}
        </div>
        <div class="pt-3 border-t space-y-1 text-xs" style="border-color: var(--border-line);">
          <div class="flex justify-between"><span>Total Tagihan</span><span class="font-bold">${formatRupiah(getOrderTotal(order))}</span></div>
          
        </div>
      `;
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeTransactionDetail() {
      const modal = document.getElementById('tx-detail-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function exportReportsCsv() {
      const header = ['Kode Transaksi', 'Kanal', 'Pelanggan', 'Waktu', 'Status', 'Total', 'Estimasi Laba'];
      const rows = [header.join(',')];
      reportOrders.forEach(o => {
        const sub = o.items.reduce((s, i) => s + i.price * i.qty, 0);
        const hppSum = o.items.reduce((s, i) => s + (i.hpp || 0) * i.qty, 0);
        const profit = Math.max(0, sub - (o.discount || 0)) - hppSum;
        rows.push([o.id, o.channel, `"${o.customerName}"`, `"${o.createdAt}"`, o.status, getOrderTotal(o), profit].join(','));
      });
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'saeve-laporan-penjualan.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Laporan diunduh (CSV)');
    }

    function exportReportsPdf() {
      const sheet = document.getElementById('pdf-print-sheet');
      if (!sheet) return;
      const filteredOrders = reportOrders.filter(o => state.reportChannel === 'semua' || o.channel === state.reportChannel);
      const totalRev = filteredOrders.reduce((s, o) => s + getOrderTotal(o), 0);
      const totalItems = filteredOrders.reduce((s, o) => s + o.items.reduce((a, b) => a + b.qty, 0), 0);
      const totalProfit = filteredOrders.reduce((s, o) => {
        const sub = o.items.reduce((x, y) => x + y.price * y.qty, 0);
        const hpp = o.items.reduce((x, y) => x + (y.hpp || 0) * y.qty, 0);
        return s + (Math.max(0, sub - (o.discount || 0)) - hpp);
      }, 0);

      sheet.innerHTML = `
        <div style="font-family: 'Poppins', sans-serif; color: #2C2825;">
          <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #2C2825; padding-bottom:12px; margin-bottom:18px;">
            <div>
              <div style="font-family:'Cormorant Garamond',serif; font-size:28px; font-weight:700; letter-spacing:0.2em;">SAEVÉ STUDIO</div>
              <div style="font-size:12px; color:#756E66;">Laporan Penjualan &amp; Laba (${state.reportChannel.toUpperCase()} · Grafik ${state.reportChartGranularity.toUpperCase()})</div>
            </div>
            <div style="text-align:right; font-size:11px; color:#756E66;">
              Dicetak: ${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:20px; font-size:12px;">
            <div style="border:1px solid #E3DDD3; border-radius:12px; padding:10px;">
              <div style="color:#756E66; font-size:10px;">TOTAL TRANSAKSI</div>
              <div style="font-size:16px; font-weight:700;">${filteredOrders.length} Trx</div>
            </div>
            <div style="border:1px solid #E3DDD3; border-radius:12px; padding:10px;">
              <div style="color:#756E66; font-size:10px;">ITEM TERJUAL</div>
              <div style="font-size:16px; font-weight:700;">${totalItems} Pcs</div>
            </div>
            <div style="border:1px solid #E3DDD3; border-radius:12px; padding:10px;">
              <div style="color:#756E66; font-size:10px;">OMZET TERCATAT</div>
              <div style="font-size:16px; font-weight:700;">${formatRupiah(totalRev)}</div>
            </div>
            <div style="border:1px solid #E3DDD3; border-radius:12px; padding:10px;">
              <div style="color:#756E66; font-size:10px;">ESTIMASI LABA</div>
              <div style="font-size:16px; font-weight:700; color:#5E7A65;">${formatRupiah(totalProfit)}</div>
            </div>
          </div>

          <table style="width:100%; border-collapse:collapse; font-size:11px;">
            <thead>
              <tr style="background:#F2ECE1; text-align:left;">
                <th style="padding:8px; border:1px solid #E3DDD3;">Kode</th>
                <th style="padding:8px; border:1px solid #E3DDD3;">Kanal</th>
                <th style="padding:8px; border:1px solid #E3DDD3;">Pelanggan</th>
                <th style="padding:8px; border:1px solid #E3DDD3;">Waktu</th>
                <th style="padding:8px; border:1px solid #E3DDD3;">Item</th>
                <th style="padding:8px; border:1px solid #E3DDD3; text-align:right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${filteredOrders.map(o => `
                <tr>
                  <td style="padding:7px 8px; border:1px solid #E3DDD3; font-weight:600;">${o.id}</td>
                  <td style="padding:7px 8px; border:1px solid #E3DDD3;">${o.channel}</td>
                  <td style="padding:7px 8px; border:1px solid #E3DDD3;">${o.customerName}</td>
                  <td style="padding:7px 8px; border:1px solid #E3DDD3;">${o.createdAt}</td>
                  <td style="padding:7px 8px; border:1px solid #E3DDD3;">${o.items.map(i => `${i.name} (${i.qty})`).join(', ')}</td>
                  <td style="padding:7px 8px; border:1px solid #E3DDD3; text-align:right; font-weight:600;">${formatRupiah(getOrderTotal(o))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      sheet.classList.remove('hidden');
      showToast('Menyiapkan dokumen PDF laporan...');
      setTimeout(() => {
        window.print();
        sheet.classList.add('hidden');
      }, 150);
    }

    function renderReportsTab() {
      const filteredOrders = reportOrders.filter(o => state.reportChannel === 'semua' || o.channel === state.reportChannel);
      const onlineList = reportOrders.filter(o => o.channel === 'Online');
      const offlineList = reportOrders.filter(o => o.channel === 'Offline');

      const onlineItems = onlineList.reduce((s, o) => s + o.items.reduce((a, b) => a + b.qty, 0), 0);
      const offlineItems = offlineList.reduce((s, o) => s + o.items.reduce((a, b) => a + b.qty, 0), 0);
      const totalRev = filteredOrders.reduce((s, o) => s + getOrderTotal(o), 0);
      const totalItems = filteredOrders.reduce((s, o) => s + o.items.reduce((a, b) => a + b.qty, 0), 0);
      const totalProfit = filteredOrders.reduce((s, o) => {
        const sub = o.items.reduce((x, y) => x + y.price * y.qty, 0);
        const hpp = o.items.reduce((x, y) => x + (y.hpp || 0) * y.qty, 0);
        return s + (Math.max(0, sub - (o.discount || 0)) - hpp);
      }, 0);

      const chartDatasets = buildChart();
      const chartSeries = chartDatasets[state.reportChartGranularity] || chartDatasets.harian;
      const maxVal = Math.max(...chartSeries.map(d => Math.max(d.online, d.offline)), 100000);
      const hovered = state.hoveredChartIdx !== null ? chartSeries[state.hoveredChartIdx] : null;
      const periodTitles = { harian: 'Harian', bulanan: 'Bulanan', tahunan: 'Tahunan' };

      return `
        <div class="p-5 sm:p-7 space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 class="font-brand text-3xl sm:text-4xl font-semibold">Laporan &amp; Analitik 2 Kanal</h1>
              <p class="text-xs" style="color: var(--text-secondary);">Perbandingan transaksi &amp; item terjual Online vs Offline, grafik periode, &amp; ekspor PDF / CSV</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <select onchange="state.reportChannel=this.value; renderAdmin();" class="input-saeve px-3.5 py-2 rounded-xl">
                <option value="semua" ${state.reportChannel === 'semua' ? 'selected' : ''}>Semua Kanal</option>
                <option value="Online" ${state.reportChannel === 'Online' ? 'selected' : ''}>Online (Website)</option>
                <option value="Offline" ${state.reportChannel === 'Offline' ? 'selected' : ''}>Offline (POS Studio)</option>
              </select>
              <button onclick="exportReportsCsv()" class="btn-outline px-3.5 py-2 rounded-xl uppercase tracking-wider">
                ↓ CSV
              </button>
              <button onclick="exportReportsPdf()" class="btn-primary px-4 py-2 rounded-xl uppercase tracking-wider">
                ↓ Export PDF
              </button>
            </div>
          </div>

          <!-- Animated Summary Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div class="surface-card interactive-card rounded-3xl p-5 space-y-1">
              <div class="text-[11px] uppercase tracking-wider" style="color: var(--text-secondary);">Total Transaksi</div>
              <div class="text-2xl font-bold">${filteredOrders.length} Trx</div>
              <div class="text-[11px]" style="color: var(--text-secondary);">Online: ${onlineList.length} · Offline: ${offlineList.length}</div>
            </div>
            <div class="surface-card interactive-card rounded-3xl p-5 space-y-1">
              <div class="text-[11px] uppercase tracking-wider" style="color: var(--text-secondary);">Item Terjual (2 Kanal)</div>
              <div class="text-2xl font-bold">${totalItems} Pcs</div>
              <div class="text-[11px]" style="color: var(--text-secondary);">Online: ${onlineItems} pcs · Offline: ${offlineItems} pcs</div>
            </div>
            <div class="surface-card interactive-card rounded-3xl p-5 space-y-1">
              <div class="text-[11px] uppercase tracking-wider" style="color: var(--text-secondary);">Omzet Tercatat</div>
              <div class="text-2xl font-bold">${formatRupiah(totalRev)}</div>
              <div class="text-[11px]" style="color: var(--accent-sage);">Termasuk ongkir &amp; diskon</div>
            </div>
            
          </div>

          <!-- Stylish Interactive Dual-Channel Chart with Period Filter (Harian / Bulanan / Tahunan) -->
          <section class="surface-card rounded-3xl p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-brand text-2xl font-semibold">Grafik Penjualan ${periodTitles[state.reportChartGranularity]} (Online vs Offline)</h2>
                <p class="text-xs" style="color: var(--text-secondary);">Pilih rentang periode dan arahkan kursor ke batang grafik untuk rincian</p>
              </div>
              <div class="flex flex-wrap items-center gap-3">
                <!-- Granularity Segmented Pills -->
                <div class="inline-flex p-1 rounded-2xl surface-elevated text-xs">
                  ${['harian', 'bulanan', 'tahunan'].map(g => {
                    const active = state.reportChartGranularity === g;
                    return `
                      <button
                        onclick="state.reportChartGranularity='${g}'; state.hoveredChartIdx=null; renderAdmin();"
                        class="px-3 py-1.5 rounded-xl font-medium capitalize transition-all ${active ? 'btn-primary' : ''}"
                      >
                        ${g}
                      </button>
                    `;
                  }).join('')}
                </div>

                <div class="flex items-center gap-3 text-xs">
                  <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full" style="background-color: var(--accent-primary);"></span>Online</span>
                  <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full" style="background-color: var(--accent-sage);"></span>Offline</span>
                </div>
              </div>
            </div>

            <div class="h-10 px-4 rounded-2xl surface-elevated flex items-center justify-between text-xs">
              ${hovered ? `
                <span class="font-semibold">${hovered.label}</span>
                <div class="flex items-center gap-4">
                  <span>Online: <strong>${formatRupiah(hovered.online)}</strong></span>
                  <span style="color: var(--accent-sage);">Offline: <strong>${formatRupiah(hovered.offline)}</strong></span>
                </div>
              ` : `<span style="color: var(--text-secondary);">Arahkan kursor ke salah satu periode pada grafik di bawah...</span>`}
            </div>

            <div class="grid grid-cols-5 gap-3 sm:gap-6 pt-4 items-end h-56 px-2">
              ${chartSeries.map((pt, idx) => {
                const hOnline = Math.max(12, Math.round((pt.online / maxVal) * 100));
                const hOffline = Math.max(12, Math.round((pt.offline / maxVal) * 100));
                const isHover = state.hoveredChartIdx === idx;
                return `
                  <div
                    onmouseenter="state.hoveredChartIdx=${idx}; renderAdmin();"
                    onmouseleave="state.hoveredChartIdx=null; renderAdmin();"
                    class="h-full flex flex-col justify-end items-center gap-2 cursor-pointer group"
                  >
                    <div class="w-full h-40 flex items-end justify-center gap-1.5 sm:gap-2">
                      <div
                        class="w-4 sm:w-6 rounded-t-xl transition-all duration-300 ${isHover ? 'scale-y-105 brightness-110' : ''}"
                        style="height: ${hOnline}%; background: linear-gradient(180deg, var(--accent-hover), var(--accent-primary));"
                        title="Online: ${formatRupiah(pt.online)}"
                      ></div>
                      <div
                        class="w-4 sm:w-6 rounded-t-xl transition-all duration-300 ${isHover ? 'scale-y-105 brightness-110' : ''}"
                        style="height: ${hOffline}%; background: linear-gradient(180deg, #75997E, var(--accent-sage));"
                        title="Offline: ${formatRupiah(pt.offline)}"
                      ></div>
                    </div>
                    <span class="text-xs font-medium ${isHover ? 'font-bold' : ''}">${pt.label}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </section>

          <!-- Clickable Transaction History Table -->
          <section class="surface-card rounded-3xl p-6 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="font-brand text-2xl font-semibold">Riwayat Transaksi</h2>
              <span class="text-xs" style="color: var(--text-secondary);">Klik baris transaksi untuk melihat rincian</span>
            </div>
            <div class="divide-y text-xs" style="border-color: var(--border-line);">
              ${filteredOrders.map(o => `
                <div
                  onclick="openTransactionDetail('${o.id}')"
                  class="interactive-row py-3.5 px-2 rounded-xl cursor-pointer flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div class="font-bold">${o.id} <span class="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium badge-oat">${o.channel}</span></div>
                    <div style="color: var(--text-secondary);">${o.customerName} · ${o.createdAt} · ${o.items.reduce((s, i) => s + i.qty, 0)} item</div>
                  </div>
                  <div class="text-right">
                    <div class="font-bold text-sm">${formatRupiah(getOrderTotal(o))}</div>
                    <div class="text-[11px] underline" style="color: var(--accent-hover);">Lihat rincian →</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </section>
        </div>
      `;
    }

    function renderAdmin() {
      const root = document.getElementById('admin-root');
      if (!root) return;
      updateSidebarActiveStates();

      if (state.activeTab === 'dashboard') {
        root.innerHTML = renderDashboardTab();
      } else if (state.activeTab === 'orders') {
        root.innerHTML = renderOrdersTab();
      } else if (state.activeTab === 'products') {
        root.innerHTML = renderProductsTab();
      } else if (state.activeTab === 'promos') {
        root.innerHTML = renderPromosTab();
      } else if (state.activeTab === 'reports') {
        root.innerHTML = renderReportsTab();
      }
    }


/* ===== Sambungan ke backend (menimpa fungsi contoh prototipe) ===== */
const CSRF = document.querySelector('meta[name="csrf-token"]').content;
const CATS = { gelang: 'Gelang', kalung: 'Kalung', cincin: 'Cincin', anting: 'Anting', bagcharm: 'Bag Charm' };
let rawProducts = [], reportOrders = [], modalFiles = {};

async function api(url, method = 'GET', body) {
  const form = body instanceof FormData;
  const res = await fetch('/staff/' + url, {
    method, headers: { Accept: 'application/json', 'X-CSRF-TOKEN': CSRF, ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? body : body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if ([401, 403, 419].includes(res.status)) location = '/masuk';
    showToast(data.message || 'Terjadi kesalahan');
    throw new Error(data.message);
  }
  return data;
}
const clean = (s) => String(s ?? '').replace(/'/g, '’').replace(/[<>"\\`]/g, '');
const when = (d) => d ? new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : null;

function mapOrder(o) {
  const pos = o.channel === 'pos';
  return {
    id: clean(o.code), code: clean(o.code), dbId: o.id, raw: o.status, date: new Date(o.createdAt),
    channel: pos ? 'Offline' : 'Online', paymentMethod: String(o.payment || '').toUpperCase(),
    status: ['menunggu_ongkir', 'menunggu_bayar'].includes(o.status) ? 'menunggu_pembayaran' : o.status,
    deliveryType: o.delivery === 'kirim' ? 'DIANTAR' : 'AMBIL DI TOKO',
    customerName: clean(o.name), whatsapp: String(o.phone || '').replace(/\D/g, '').replace(/^0/, '62') || '-',
    createdAt: when(o.createdAt), paidAt: when(o.paidAt),
    address: clean([o.address, o.city, o.postal].filter(Boolean).join(', ')) || 'Studio SAEVÉ',
    courier: clean(o.shippingCourier ? o.shippingCourier.toUpperCase() + ' ' + o.shippingService : '-'),
    shippingCost: Number(o.shippingFee) || 0, discount: Number(o.discount) || 0, resi: clean(o.trackingNumber), source: o,
    items: o.items.map((i) => ({ name: clean(i.productName), variant: clean([i.color, i.size].filter(Boolean).join(' · ')), qty: i.qty, price: i.unitPrice })),
  };
}
function mapProduct(p) {
  const photos = [...(p.photos || [])].sort((a, b) => !!a.color - !!b.color);
  return {
    id: String(p.id), sku: ((c) => (c.length > 2 ? c[0] + '–' + c[c.length - 1] : c.join(', ')) || 'Tanpa kode')([...new Set(p.variants.map((v) => clean(v.sku)).filter(Boolean))].sort()), name: clean(p.name), category: CATS[p.category] || p.category,
    price: p.price, description: clean(p.description), material: clean(p.material), coverPhoto: photos[0]?.url || '',
    angles: ['1. Flat Lay', '2. Detail', '3. Styling', '4. Dipakai'].map((label, i) => ({ label, photo: photos[i + 1]?.url || '' })),
    variants: p.variants.map((v) => ({ id: String(v.id), code: clean(v.sku), color: clean(v.color), size: clean(v.size || 'All Size'), hex: p.swatch || '#B5A492', stock: v.stock })),
  };
}

async function reload() {
  const today = new Date().toLocaleDateString('sv');
  const [orders, products, vouchers, report] = await Promise.all([
    api('orders'), api('products'), api('vouchers'), api(`report?from=2026-01-01&to=${today}&channel=semua`),
  ]);
  const hero = await fetch('/api/hero', { headers: { Accept: 'application/json' } }).then((r) => r.json()).catch(() => ({}));
  state.heroConfig = {
    autoSlide: true, featuredPromoCodes: hero.codes || [],
    cards: (hero.cards || []).map((id, i) => ({ id: 'hc-' + i, productId: String(id), title: '' })),
  };
  state.orders = orders.map(mapOrder);
  reportOrders = report.orders.map(mapOrder);
  const byCode = (a, b) => String(a.sku || '').localeCompare(String(b.sku || ''), undefined, { numeric: true }) || String(a.size || '').localeCompare(String(b.size || ''), undefined, { numeric: true });
  const order = { gelang: 0, cincin: 1, bagcharm: 2 };
  products.forEach((p) => p.variants.sort(byCode));
  products.sort((a, b) => (order[a.category] ?? 9) - (order[b.category] ?? 9) || byCode(a.variants[0] || {}, b.variants[0] || {}) || a.id - b.id);
  rawProducts = products;
  state.products = products.map(mapProduct);
  state.promos = vouchers.map((v) => ({
    id: v.id, code: clean(v.code), title: v.type === 'persen' ? `Diskon ${v.value}%` : `Potongan ${formatRupiah(v.value)}`,
    type: v.type, value: v.value, minSpend: v.min_spend ?? v.minSpend ?? 0, categoryScope: CATS[v.category] || 'Semua Kategori', raw: v,
    visibility: v.public ? 'public' : 'code_only', validUntil: String(v.ends_at ?? v.endsAt ?? 'tanpa batas').slice(0, 10),
    quota: v.usageLimit ?? '∞', used: v.used, active: v.active,
  }));
  updateHeaderCounters();
  renderAdmin();
}

getStatusMeta = function (status) {
  const [label, color] = {
    menunggu_pembayaran: ['Menunggu pembayaran', 'terra'], diproses: ['Diproses / Dirangkai', 'amber'], dikirim: ['Dikirim', 'sage'],
    siap_ambil: ['Siap diambil', 'sage'], tindak_lanjut: ['Perlu tindak lanjut', 'terra'], dibatalkan: ['Dibatalkan', 'terra'], selesai: ['Selesai'],
  }[status] || [status];
  return { label, color: color ? `var(--accent-${color})` : 'var(--text-secondary)' };
};

/* ----- Pesanan ----- */
const findOrder = (code) => state.orders.find((o) => o.id === code);
async function orderAction(code, path, body, message) {
  await api(`orders/${findOrder(code).dbId}/${path}`, 'POST', body);
  await reload();
  showToast(message);
}
function verifyOrderPayment(code) {
  if (findOrder(code).raw === 'menunggu_ongkir') return showToast('Tetapkan ongkir dulu');
  orderAction(code, 'verify', undefined, 'Pembayaran terverifikasi').catch(() => {});
}
function updateOrderStatus(code, status) {
  orderAction(code, 'status', { status }, 'Status diperbarui').catch(renderAdmin);
}
function saveShipping(code) {
  const fee = document.getElementById('ship-fee').value;
  if (fee === '') return showToast('Isi ongkir dulu');
  orderAction(code, 'shipping', { fee: Number(fee) }, 'Ongkir disimpan').catch(() => {});
}
const baseDetail = renderOrderDetailPane;
renderOrderDetailPane = function (order) {
  return baseDetail(order) + (order ? `<button onclick="printOrder('${order.id}')" class="btn-outline w-full py-2.5 mt-3 rounded-xl text-xs">Cetak Struk</button>` : '');
};
function saveOrderResi() { showToast('Nomor resi belum bisa disimpan: perlu tambahan backend'); }

/* ----- Produk ----- */
async function adjustStock(pid, vid, delta) {
  const v = state.products.find((p) => p.id === pid).variants.find((x) => x.id === vid);
  if (v.stock + delta < 0) return;
  await api(`variants/${vid}/stock`, 'POST', { stock: v.stock + delta });
  await reload();
}
const baseAdd = openAddProductModal, baseEdit = openEditProductModal;
function extraFields(raw) {
  modalFiles = {};
  document.getElementById('pm-weight').value = raw ? raw.weight : '';
  if (raw) document.getElementById('pm-category').value = raw.category;
  document.getElementById('pm-newvar').checked = false;
  document.getElementById('pm-delete').hidden = !raw;
}
openAddProductModal = function () { baseAdd(); extraFields(); };
openEditProductModal = function (id) { baseEdit(id); extraFields(rawProducts.find((p) => String(p.id) === id)); };
function handleModalPhotoUpload(event, key) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return showToast('Ukuran foto maksimal 5 MB');
  modalFiles[key] = file;
  const url = URL.createObjectURL(file);
  if (key === 'cover') state.modalPhotos.cover = url;
  else state.modalPhotos.angles[Number(key.slice(1))] = url;
  renderModalPhotoSlots();
}
async function saveProductForm() {
  const val = (id) => document.getElementById(id).value.trim();
  const raw = rawProducts.find((p) => String(p.id) === state.editingProductId);
  const variant = { color: val('pm-variant') || 'Standard', size: val('pm-size') || null, stock: Number(val('pm-stock')) || 0 };
  const variants = raw ? raw.variants.map((v) => ({ id: v.id, color: v.color, size: v.size, stock: v.stock })) : [variant];
  if (raw && document.getElementById('pm-newvar').checked) variants.push(variant);
  else if (raw) variants[0] = { ...variant, id: variants[0].id };
  const body = {
    name: val('pm-name'), category: val('pm-category'), price: Number(val('pm-price')), weight: Number(val('pm-weight')),
    material: val('pm-material'), description: val('pm-desc'), swatch: val('pm-hex'), variants,
  };
  if (!body.name || !body.price || !body.weight) return showToast('Lengkapi nama, harga, dan berat');
  const saved = await api(raw ? `products/${raw.id}` : 'products', raw ? 'PUT' : 'POST', body);
  const files = ['cover', 'a0', 'a1', 'a2', 'a3'].map((k) => modalFiles[k]).filter(Boolean);
  if (files.length) {
    const data = new FormData();
    files.forEach((f) => data.append('photos[]', f));
    await api(`products/${saved.id}/photos`, 'POST', data).catch(() => {});
  }
  closeProductModal();
  await reload();
  showToast('Produk disimpan');
}
async function deleteProduct() {
  if (!confirm('Hapus produk ini?')) return;
  await api(`products/${state.editingProductId}`, 'DELETE');
  closeProductModal();
  await reload();
}

/* ----- Promo ----- */
let editingPromo = null;
async function addPromoRule() {
  const val = (id) => document.getElementById(id).value.trim();
  const old = state.promos.find((p) => String(p.id) === editingPromo)?.raw;
  if (!val('pr-code') || !val('pr-value')) return showToast('Isi kode dan nilai voucher');
  await api(old ? `vouchers/${old.id}` : 'vouchers', old ? 'PUT' : 'POST', {
    code: val('pr-code'), type: val('pr-type'), value: Number(val('pr-value')), min_spend: Number(val('pr-min')) || 0,
    category: val('pr-cat') || null, product_ids: [...document.querySelectorAll('#pr-products [data-pid]:checked')].map((el) => Number(el.dataset.pid)),
    channel: val('pr-channel') || 'semua', starts_at: old?.startsAt || null, ends_at: old?.endsAt || null,
    usage_limit: Number(val('pr-quota')) || null, is_active: old ? old.active : true, is_public: val('pr-vis') === 'public',
  });
  editingPromo = null;
  closePromo();
  await reload();
  showToast('Voucher disimpan');
}
function editPromoOld(id) {
  const v = state.promos.find((p) => String(p.id) === id).raw;
  editingPromo = id;
  const set = (field, value) => { document.getElementById(field).value = value ?? ''; };
  set('pr-code', v.code); set('pr-type', v.type); set('pr-value', v.value); set('pr-min', v.minSpend);
  set('pr-cat', v.category); set('pr-channel', v.channel); set('pr-vis', v.public ? 'public' : 'code_only'); set('pr-quota', v.usageLimit);
  document.getElementById('pr-code').scrollIntoView({ behavior: 'smooth', block: 'center' });
  showToast('Ubah isian di atas, lalu Simpan Voucher');
}
async function saveHero() {
  await api('hero', 'POST', { cards: state.heroConfig.cards.map((c) => Number(c.productId)), codes: state.heroConfig.featuredPromoCodes });
  showToast('Hero beranda disimpan');
}
async function togglePromo(id) { await api(`vouchers/${id}/toggle`, 'POST'); await reload(); }

/* ----- Laporan: grafik dari transaksi asli ----- */
function buildChart() {
  const group = (opts) => {
    const map = new Map();
    [...reportOrders].sort((a, b) => a.date - b.date).forEach((o) => {
      const label = o.date.toLocaleDateString('id-ID', opts);
      const row = map.get(label) || { label, online: 0, offline: 0 };
      row[o.channel === 'Online' ? 'online' : 'offline'] += getOrderTotal(o);
      map.set(label, row);
    });
    return [...map.values()].slice(-5);
  };
  return { harian: group({ day: '2-digit', month: 'short' }), bulanan: group({ month: 'short', year: 'numeric' }), tahunan: group({ year: 'numeric' }) };
}

const baseTheme = toggleTheme;
toggleTheme = function () { baseTheme(); localStorage.setItem('saeve-theme', state.theme); };

/* ----- Form produk: kode barang dan banyak varian ----- */
function addVariantRow(v = {}) {
  const row = document.createElement('div');
  row.className = 'grid gap-2';
  row.style.gridTemplateColumns = 'minmax(0,5fr) minmax(0,4fr) minmax(0,2fr) 44px';
  row.dataset.id = v.id || '';
  row.innerHTML = `
    <input data-k="color" placeholder="Tipe / warna" class="input-saeve px-3 py-2 rounded-xl">
    <input data-k="size" placeholder="Ukuran (opsional)" class="input-saeve px-3 py-2 rounded-xl">
    <input data-k="stock" type="number" min="0" placeholder="Stok" class="input-saeve px-3 py-2 rounded-xl">
    <button type="button" class="btn-outline rounded-xl" aria-label="Hapus varian">✕</button>`;
  row.querySelectorAll('input').forEach((el) => { el.value = v[el.dataset.k] ?? ''; });
  row.querySelector('button').onclick = () => {
    if (document.getElementById('pm-variants').children.length === 1) return showToast('Minimal 1 varian');
    row.remove();
  };
  document.getElementById('pm-variants').appendChild(row);
}
function extraFields(raw) {
  modalFiles = {};
  document.getElementById('pm-sku').value = raw?.sku || '';
  document.getElementById('pm-category').value = raw ? raw.category : 'gelang';
  document.getElementById('pm-hex').value = raw?.swatch?.slice(0, 7) || '#B5A492';
  document.getElementById('pm-weight').value = raw ? raw.weight : '';
  document.getElementById('pm-delete').hidden = !raw;
  document.getElementById('pm-variants').innerHTML = '';
  groupVariants(raw).forEach(addVariantRow);
  showPhotos(raw);
  showFields(raw);
}
async function saveProductForm() {
  composeFields();
  const val = (id) => document.getElementById(id).value.trim();
  const raw = rawProducts.find((p) => String(p.id) === state.editingProductId);
  const ring = val('pm-category') === 'cincin';
  let emptyRing = false;
  const variants = [...document.getElementById('pm-variants').children].flatMap((row) => {
    const get = (k) => row.querySelector(`[data-k="${k}"]`).value.trim();
    const base = { sku: get('sku').toUpperCase() || null, color: get('color') };
    if (!ring) return [{ ...(row.dataset.id ? { id: Number(row.dataset.id) } : {}), ...base, size: get('size') || null, stock: Number(get('stock')) || 0 }];
    const sizes = [...row.querySelectorAll('[data-size]')].filter((el) => el.value !== '').map((el) => {
      const old = row.sizes_?.[el.dataset.size];
      return { ...(old ? { id: old.id } : {}), ...base, size: el.dataset.size, stock: Number(el.value) };
    });
    if (!sizes.length) emptyRing = true;
    return sizes;
  });
  const body = {
    name: val('pm-name'), category: val('pm-category'), price: Number(val('pm-price')),
    weight: Number(val('pm-weight')), material: val('pm-material'), description: val('pm-desc'), swatch: val('pm-hex'), variants,
    deleted_variants: raw ? raw.variants.filter((v) => !variants.some((x) => x.id === v.id)).map((v) => v.id) : [],
  };
  if (!body.name || !body.price || !body.weight) return showToast('Lengkapi nama, harga, dan berat');
  if (variants.some((v) => !v.color)) return showToast('Isi tipe / warna di setiap varian');
  if (emptyRing) return showToast('Isi stok minimal satu ukuran di setiap warna cincin');
  if (saving) return;
  saving = true;
  const button = document.querySelector('#product-modal [onclick="saveProductForm()"]');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Menyimpan…';
  try {
    const saved = await api(raw ? `products/${raw.id}` : 'products', raw ? 'PUT' : 'POST', body);
    const jobs = [...document.getElementById('pm-cover').children].map((el) => ({ el, color: '', name: 'Cover' }));
    [...document.getElementById('pm-variants').children].forEach((row) => {
      const color = row.querySelector('[data-k="color"]').value.trim();
      row.querySelectorAll('[data-slot]').forEach((el) => jobs.push({ el, color, name: color }));
    });
    const pending = jobs.filter((job) => job.el.file_ || job.el.labelChanged_?.());
    const failed = [];
    for (const [i, job] of pending.entries()) {
      button.textContent = `Mengunggah foto ${i + 1}/${pending.length}…`;
      try {
        await uploadSlot(saved.id, job.el, job.color);
        job.el.file_ = null;
      } catch (error) {
        failed.push(job.name);
      }
    }
    await reload();
    closeProductModal();
    if (failed.length) {
      openEditProductModal(String(saved.id));
      showToast(`${failed.length} foto gagal (${failed.join(', ')}). Pilih ulang foto itu lalu simpan.`, 6000);
    } else {
      showToast('Produk disimpan');
    }
  } finally {
    saving = false;
    button.disabled = false;
    button.textContent = label;
  }
}


/* ----- Pop-up voucher ----- */
const PROMO_MODAL = `<div id="promo-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50">
  <div class="surface-card rounded-3xl w-full p-6 space-y-3 text-xs" style="max-width:42rem;max-height:92vh;overflow-y:auto">
    <div class="flex items-center justify-between"><h3 id="promo-title" class="font-brand text-2xl font-semibold">Voucher</h3><button onclick="closePromo()" class="btn-outline p-1.5 rounded-full">✕</button></div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <input id="pr-code" placeholder="KODE (MIS. RING10)" class="input-saeve px-3 py-2 rounded-xl uppercase">
      <select id="pr-type" class="input-saeve px-3 py-2 rounded-xl"><option value="persen">Persen (%)</option><option value="nominal">Nominal (Rp)</option></select>
      <input id="pr-value" type="number" placeholder="Nilai" class="input-saeve px-3 py-2 rounded-xl">
      <input id="pr-min" type="number" placeholder="Min. belanja" class="input-saeve px-3 py-2 rounded-xl">
      <select id="pr-cat" onchange="drawPromoProducts()" class="input-saeve px-3 py-2 rounded-xl"><option value="">Semua Kategori</option><option value="gelang">Khusus Gelang</option><option value="cincin">Khusus Cincin</option><option value="bagcharm">Khusus Bag Charm</option></select>
      <select id="pr-channel" class="input-saeve px-3 py-2 rounded-xl"><option value="semua">Online &amp; Offline</option><option value="online">Online saja</option><option value="offline">Offline (kasir) saja</option></select>
      <select id="pr-vis" class="input-saeve px-3 py-2 rounded-xl"><option value="public">Tampil di Daftar Promo</option><option value="code_only">Khusus Input Kode (Secret)</option></select>
      <input id="pr-quota" type="number" placeholder="Kuota (kosong = tanpa batas)" class="input-saeve px-3 py-2 rounded-xl">
    </div>
    <div id="pr-products" class="space-y-1"></div>
    <div class="flex items-center gap-2 pt-2 border-t" style="border-color:var(--border-line)">
      <button id="pr-toggle" onclick="togglePromoModal()" class="btn-outline px-4 py-2 rounded-xl mr-auto">Nonaktifkan</button>
      <button onclick="closePromo()" class="btn-outline px-4 py-2 rounded-xl">Batal</button>
      <button onclick="addPromoRule()" class="btn-primary px-5 py-2 rounded-xl uppercase tracking-wider">Simpan Voucher</button>
    </div>
  </div></div>`;
function drawPromoProducts() {
  const category = document.getElementById('pr-cat').value;
  const old = new Set([...document.querySelectorAll('#pr-products [data-pid]:checked')].map((el) => el.dataset.pid));
  const box = document.getElementById('pr-products');
  if (!category) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="font-medium uppercase tracking-wider" style="color:var(--text-secondary)">Series yang kena promo (kosongkan = semua)</div>'
    + rawProducts.filter((p) => p.category === category).map((p) => `<label class="flex items-center gap-2 surface-elevated rounded-xl px-3 py-2"><input type="checkbox" data-pid="${p.id}" ${old.has(String(p.id)) ? 'checked' : ''}> ${clean(p.name)}</label>`).join('');
}
function openPromo(id) {
  const v = id ? state.promos.find((p) => String(p.id) === String(id)).raw : null;
  editingPromo = id ? String(id) : null;
  const set = (field, value) => { document.getElementById(field).value = value ?? ''; };
  document.getElementById('promo-title').textContent = v ? 'Edit Voucher ' + v.code : 'Buat Voucher Baru';
  set('pr-code', v?.code); set('pr-type', v?.type || 'persen'); set('pr-value', v?.value); set('pr-min', v?.minSpend);
  set('pr-cat', v?.category); set('pr-channel', v?.channel || 'semua'); set('pr-vis', v ? (v.public ? 'public' : 'code_only') : 'public'); set('pr-quota', v?.usageLimit ?? (v ? '' : 30));
  drawPromoProducts();
  (v?.productIds || []).forEach((pid) => { const box = document.querySelector(`#pr-products [data-pid="${pid}"]`); if (box) box.checked = true; });
  const toggle = document.getElementById('pr-toggle');
  toggle.hidden = !v;
  if (v) toggle.textContent = v.active ? 'Nonaktifkan' : 'Aktifkan';
  toggleModal('promo-modal', true);
}
function closePromo() { toggleModal('promo-modal', false); }
async function togglePromoModal() { await api(`vouchers/${editingPromo}/toggle`, 'POST'); closePromo(); await reload(); }
function editPromo(id) { openPromo(id); }

/* ----- Resi, struk, dan foto produk ----- */
async function saveOrderResi(code) {
  const order = findOrder(code);
  await api(`orders/${order.dbId}/resi`, 'POST', { resi: document.getElementById('resi-input-' + code).value.trim() || null });
  await reload();
  showToast('Nomor resi disimpan');
}
function printOrder(code) {
  document.getElementById('admin-receipt')?.remove();
  const box = document.createElement('div');
  box.id = 'admin-receipt';
  box.innerHTML = renderReceipt((findOrder(code) || reportOrders.find((o) => o.id === code)).source);
  window.addEventListener('afterprint', () => box.remove(), { once: true });
  document.body.appendChild(box);
  printReceipt();
}
function showPhotos(raw) {
  const box = document.getElementById('pm-existing');
  box.innerHTML = (raw?.photos || []).map((p) => `
    <span class="relative"><img src="${p.url}" alt="" class="w-16 h-16 object-cover rounded-xl">
      <button type="button" data-photo="${p.id}" class="btn-outline rounded-full text-xs" aria-label="Hapus foto">✕ Hapus</button></span>`).join('');
  box.querySelectorAll('[data-photo]').forEach((button) => {
    button.onclick = async () => {
      if (!confirm('Hapus foto ini?')) return;
      await api(`photos/${button.dataset.photo}`, 'DELETE');
      await reload();
      openEditProductModal(state.editingProductId);
    };
  });
}

/* ----- Foto: satu cover per produk, lalu foto tiap varian sesuai kategori ----- */
const SLOTS = { gelang: ['Flat Lay', 'Worn'], kalung: ['Flat Lay', 'Worn'], anting: ['Flat Lay', 'Worn'], cincin: ['Flat Lay'], bagcharm: ['Flat Lay', 'Styling', 'On Bag'] };
let editingRaw = null;
let saving = false;
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

function photoSlot(label, photo, slot, editable = true) {
  const el = document.createElement('div');
  el.style.cssText = 'position:relative;width:96px;text-align:center';
  el.dataset.slot = slot;
  el.innerHTML = `
    <label class="surface-elevated rounded-xl cursor-pointer" style="display:grid;place-items:center;width:96px;height:96px;overflow:hidden">
      <input type="file" accept="image/*" hidden><span></span></label>
    ${editable ? '<input data-label maxlength="40" placeholder="Detail" class="input-saeve px-2 py-1 rounded-lg" style="width:96px;font-size:11px;margin-top:4px;text-align:center">' : `<div style="font-size:11px;margin-top:4px">${label}</div>`}
    <button type="button" style="font-size:11px;color:var(--accent-terra);text-decoration:underline">Hapus foto</button>`;
  const view = el.querySelector('span'), remove = el.querySelector('button'), input = el.querySelector('[data-label]');
  const show = (url) => {
    view.innerHTML = url ? `<img src="${url}" alt="" style="width:96px;height:96px;object-fit:cover">` : '+';
    remove.style.visibility = url || el.extra_ ? 'visible' : 'hidden';
  };
  if (input) input.value = label;
  el.slot_ = slot;
  el.photo_ = () => photo;
  el.labelValue = () => (input ? input.value.trim() : '');
  el.labelChanged_ = () => !!(photo && input && input.value.trim() !== (photo.label || ''));
  el.setFile = (file) => { el.file_ = file; show(URL.createObjectURL(file)); };
  el.setLabel = (text) => { if (input) input.value = text; };
  show(photo?.url);
  el.querySelector('input[type=file]').onchange = (event) => {
    const file = event.target.files[0];
    if (file) el.setFile(file);
  };
  remove.onclick = async () => {
    if (!el.file_ && photo) {
      if (!confirm('Hapus foto ini?')) return;
      await api(`photos/${photo.id}`, 'DELETE');
      editingRaw.photos = editingRaw.photos.filter((p) => p.id !== photo.id);
      photo = null;
      if (el.extra_) return el.remove();
    } else if (!photo && el.extra_) {
      return el.remove();
    }
    el.file_ = null;
    show(photo?.url);
  };
  if (slot !== 0) {
    const drop = document.createElement('button');
    drop.type = 'button';
    drop.textContent = '✕';
    drop.title = 'Hapus slot';
    drop.setAttribute('aria-label', 'Hapus slot foto');
    drop.style.cssText = 'position:absolute;top:4px;right:4px;z-index:2;width:22px;height:22px;display:grid;place-items:center;border-radius:999px;border:1px solid var(--border-line);background:var(--bg-card);color:var(--accent-terra);font-size:10px;line-height:1;cursor:pointer';
    drop.onclick = async () => {
      if ((photo || el.file_) && !confirm('Hapus slot ini beserta fotonya?')) return;
      if (photo) {
        drop.disabled = true;
        try {
          await api(`photos/${photo.id}`, 'DELETE');
        } catch (error) {
          drop.disabled = false;
          return showToast(error.message || 'Gagal menghapus foto');
        }
        editingRaw.photos = editingRaw.photos.filter((p) => p.id !== photo.id);
        photo = null;
      }
      const box = el.parentElement;
      (box.removed_ ||= new Set()).add(el.slot_);
      el.remove();
    };
    el.appendChild(drop);
  }
  return el;
}
/* Foto varian per nomor slot; foto lama tanpa nomor yang cocok mengisi slot kosong. */
function drawSlots(row) {
  const ring = document.getElementById('pm-category').value === 'cincin';
  const size = row.querySelector('[data-k="size"]');
  const stock = row.querySelector('[data-k="stock"]');
  size.closest('[data-size-wrap]').hidden = !ring;
  stock.closest('[data-stock-wrap]').hidden = ring;
  drawSizes(row, ring);
  const cols = row.querySelector('[data-cols]');
  cols.style.gridTemplateColumns = ring ? 'minmax(0,1fr) 44px' : 'minmax(0,9fr) minmax(0,2fr) 44px';
  const color = row.querySelector('[data-k="color"]').value;
  const names = SLOTS[document.getElementById('pm-category').value] || ['Flat Lay'];
  const own = color ? (editingRaw?.photos || []).filter((p) => sameName(p.color, color)) : [];
  const box = row.querySelector('[data-slots]');
  const prev = new Map([...box.querySelectorAll('[data-slot]')].map((el) => [el.slot_, { file: el.file_, label: el.labelValue() }]));
  const picked = names.map((_, i) => own.find((p) => p.position === i + 1));
  const rest = own.filter((p) => !picked.includes(p) && p.position <= names.length);
  box.innerHTML = '';
  const add = (label, photo, slot, extra) => {
    const el = photoSlot(label, photo, slot, true);
    el.extra_ = extra;
    const old = prev.get(slot);
    if (old?.label) el.setLabel(old.label);
    if (old?.file) el.setFile(old.file);
    box.appendChild(el);
  };
  /* Slot bawaan yang kosong tidak digambar kalau sudah dihapus, atau kalau varian ini sudah punya foto tersimpan. */
  names.forEach((name, i) => {
    const photo = picked[i] || rest.shift();
    if (!photo && (box.removed_?.has(i + 1) || (own.length && !prev.has(i + 1)))) return;
    add(photo?.label || '', photo, i + 1, false);
  });
  own.filter((p) => p.position > names.length).sort((a, b) => a.position - b.position).forEach((p) => add(p.label || '', p, p.position, true));
  prev.forEach((old, slot) => { if (slot > names.length && !own.some((p) => p.position === slot)) add(old.label || '', null, slot, true); });
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'btn-outline rounded-xl';
  more.style.cssText = 'width:96px;height:96px;font-size:12px';
  more.textContent = '+ Tambah foto';
  more.onclick = () => {
    const next = Math.max(names.length, ...[...box.querySelectorAll('[data-slot]')].map((el) => el.slot_)) + 1;
    const el = photoSlot('', null, next, true);
    el.extra_ = true;
    box.insertBefore(el, more);
    el.querySelector('span').parentElement.click();
  };
  box.appendChild(more);
}
/* Cincin: varian dengan warna sama digabung jadi satu baris */
function groupVariants(raw) {
  if (!raw) return [{}];
  if (raw.category !== 'cincin') return raw.variants;
  const rows = new Map();
  raw.variants.forEach((v) => {
    const key = String(v.color).trim().toLowerCase();
    if (!rows.has(key)) rows.set(key, { color: v.color, sku: v.sku, sizes: {} });
    rows.get(key).sizes[v.size || '-'] = { id: v.id, stock: v.stock };
  });
  return [...rows.values()];
}
function drawSizes(row, ring) {
  let box = row.querySelector('[data-sizes]');
  if (!box) {
    box = document.createElement('div');
    box.dataset.sizes = '';
    const labels = [...new Set(['4', '5', '6', '7', '8', '9', '10', '11', '12', '13', ...Object.keys(row.sizes_ || {})])];
    box.innerHTML = '<div style="font-size:12px;margin-bottom:4px">Stok per ukuran (kosongkan ukuran yang tidak dijual)</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px"></div>';
    labels.forEach((label) => {
      const field = document.createElement('label');
      field.style.cssText = 'text-align:center;font-weight:700';
      field.innerHTML = `${label}<input type="number" min="0" data-size="${label}" class="input-saeve px-2 py-2 rounded-xl" style="width:100%;text-align:center">`;
      field.querySelector('input').value = row.sizes_?.[label]?.stock ?? '';
      box.lastElementChild.appendChild(field);
    });
    row.querySelector('[data-slots]').before(box);
  }
  box.hidden = !ring;
}
function addVariantRow(v = {}) {
  const row = document.createElement('div');
  row.className = 'surface-elevated rounded-2xl p-3 space-y-2';
  row.dataset.id = v.id || '';
  row.sizes_ = v.sizes;
  row.innerHTML = `
    <label class="block" style="max-width:260px"><span class="uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Kode Barang</span><input data-k="sku" class="input-saeve w-full px-3 py-2 rounded-xl uppercase" style="margin-top:4px"></label>
    <div data-cols class="grid gap-2" style="align-items:end">
      <label class="block"><span class="uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Tipe / Warna</span><input data-k="color" class="input-saeve w-full px-3 py-2 rounded-xl" style="margin-top:4px"></label>
      <label class="block" data-size-wrap hidden><span class="uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Ukuran</span><input data-k="size" class="input-saeve w-full px-3 py-2 rounded-xl" style="margin-top:4px"></label>
      <label class="block" data-stock-wrap><span class="uppercase tracking-wider font-medium" style="color: var(--text-secondary);">Stok</span><input data-k="stock" type="number" min="0" class="input-saeve w-full px-3 py-2 rounded-xl" style="margin-top:4px"></label>
      <button type="button" data-del class="btn-outline rounded-xl" style="height:38px" aria-label="Hapus varian">✕</button>
    </div>
    <div data-slots class="flex flex-wrap gap-3"></div>`;
  row.querySelectorAll('[data-k]').forEach((el) => { el.value = v[el.dataset.k] ?? ''; });
  row.querySelector('[data-del]').onclick = () => {
    if (document.getElementById('pm-variants').children.length === 1) return showToast('Minimal 1 varian');
    row.remove();
  };
  document.getElementById('pm-variants').appendChild(row);
  drawSlots(row);
}
function showPhotos(raw) {
  editingRaw = raw ? { ...raw, photos: [...raw.photos] } : null;
  const general = editingRaw?.photos.filter((p) => !p.color) || [];
  const cover = document.getElementById('pm-cover');
  cover.innerHTML = '';
  cover.appendChild(photoSlot('Cover', general[0], 0));
  const extra = general.slice(1);
  if (extra.length) {
    const clean_ = document.createElement('button');
    clean_.type = 'button';
    clean_.className = 'btn-outline px-3 py-2 rounded-xl';
    clean_.textContent = `Hapus ${extra.length} foto cover ganda`;
    clean_.onclick = async () => {
      if (!confirm(clean_.textContent + '?')) return;
      clean_.disabled = true;
      for (const p of extra) await api(`photos/${p.id}`, 'DELETE');
      await reload();
      openEditProductModal(state.editingProductId);
    };
    cover.appendChild(clean_);
  }
  document.getElementById('pm-category').onchange = () => document.querySelectorAll('#pm-variants > div').forEach(drawSlots);
}
async function uploadSlot(productId, el, color) {
  const label = el.labelValue ? el.labelValue() : '';
  if (!el.file_) {
    if (el.labelChanged_?.()) await api(`photos/${el.photo_().id}`, 'PATCH', { label });
    return;
  }
  const data = new FormData();
  data.append('photo', await compressPhoto(el.file_));
  data.append('color', color);
  data.append('slot', el.slot_);
  if (label) data.append('label', label);
  await api(`products/${productId}/slot-photo`, 'POST', data);
}
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;          // batas server, berlaku untuk foto SESUDAH dikecilkan
const PHOTO_INPUT_MAX_BYTES = 40 * 1024 * 1024;  // foto asli yang masih mau diproses browser
const PHOTO_TARGET_BYTES = 1.2 * 1024 * 1024;    // sasaran ukuran hasil kompres
const PHOTO_MAX_EDGE = 1600;                     // sisi terpanjang (px)
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/* Muat foto jadi gambar yang siap digambar ke canvas (orientasi EXIF HP ikut dibetulkan). */
async function decodePhoto(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (error) { /* lanjut ke cara biasa */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('decode'));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/* Kecilkan foto otomatis supaya di bawah batas upload, tanpa perlu dikompres manual.
 * Foto yang sudah kecil tidak diubah. Hasil: File baru (WEBP, atau JPEG kalau browser tidak bisa WEBP). */
async function compressPhoto(file) {
  if (file.size <= 800 * 1024) return file;

  let source;
  try {
    source = await decodePhoto(file);
  } catch (error) {
    if (file.size <= PHOTO_MAX_BYTES) return file;
    throw new Error('Foto tidak bisa dibaca. Coba foto lain.');
  }

  const width = source.width || source.naturalWidth;
  const height = source.height || source.naturalHeight;
  let scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(width, height));
  let best = null;

  for (let attempt = 0; attempt < 4; attempt++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    let type = 'image/webp';
    let blob = await canvasToBlob(canvas, type, 0.85);
    if (!blob || blob.type !== 'image/webp') {
      // Browser tidak bisa menyimpan WEBP: pakai JPEG dengan latar putih
      type = 'image/jpeg';
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      blob = await canvasToBlob(canvas, type, 0.85);
    }

    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      if (!blob) break;
      if (blob.size <= PHOTO_TARGET_BYTES) break;
      blob = await canvasToBlob(canvas, type, quality);
    }

    if (blob && (!best || blob.size < best.size)) best = blob;
    if (best && best.size <= PHOTO_TARGET_BYTES) break;
    scale *= 0.8; // masih terlalu besar: perkecil ukuran pikselnya
  }

  if (source.close) source.close();
  if (!best) throw new Error('Foto gagal dikecilkan. Coba foto lain.');
  if (best.size >= file.size && file.size <= PHOTO_TARGET_BYTES) return file; // hasil tidak lebih kecil: pakai aslinya

  const base = file.name.replace(/\.[^.]+$/, '') || 'foto';
  return new File([best], base + (best.type === 'image/webp' ? '.webp' : '.jpg'), { type: best.type });
}

/* ----- Deskripsi per kategori (disimpan di kolom material & deskripsi) ----- */
const BRACELET = [['material', 'Material', 'Japanese Seed Beads and Czech Crystals'], ['metal', 'Metal Type', 'Stainless Steel 304 - Gold Plated'], ['bsize', 'Bracelet Size', '16 cm'], ['ext', 'Extender Size', '4 cm'], ['free', 'Deskripsi tambahan', '', 3]];
const FIELDS = {
  gelang: BRACELET, kalung: BRACELET, anting: BRACELET,
  cincin: [['material', 'Material', 'Czech Beads'], ['metal', 'Metal Type', 'Copper Wire'], ['free', 'Deskripsi tambahan', '', 3]],
  bagcharm: [['free', 'About', '', 3], ['note', 'A Note on Upcycled Denim', '', 3], ['details', 'Details (satu per baris)', 'upcycled denim fabric', 4], ['dims', 'Size', 'total length : ± 16 cm', 3], ['fits', 'What fits inside', 'lip balm, cash, earbuds', 2]],
};
const LABELS = { metal: 'Metal Type', bsize: 'Bracelet Size', ext: 'Extender Size', note: 'A Note on Upcycled Denim', details: 'Details', dims: 'Size', fits: 'What fits inside' };
let fieldValues = {};

function parseFields(raw) {
  const out = { material: raw?.material || '', free: [] };
  let key = 'free';
  String(raw?.description || '').split('\n').forEach((line) => {
    const found = Object.entries(LABELS).find(([, label]) => line.startsWith(label + ':'));
    if (found) {
      key = found[0];
      line = line.slice(found[1].length + 1).trim();
      out[key] = [];
      if (!line) return;
    }
    (out[key] ||= []).push(line);
  });
  Object.keys(out).forEach((k) => { if (Array.isArray(out[k])) out[k] = out[k].join('\n').trim(); });
  return out;
}
function drawFields() {
  const box = document.getElementById('pm-fields');
  const category = document.getElementById('pm-category').value;
  box.innerHTML = (category === 'bagcharm' ? '<p>Semua kolom di bawah opsional, isi yang sesuai saja.</p>' : '')
    + (category === 'cincin' ? '<p>Tabel ukuran dan cara mengukur cincin otomatis tampil di toko. Isi ukuran 4–13 di tiap varian.</p>' : '')
    + FIELDS[category].map(([key, label, hint, rows]) => `
      <label class="block"><span class="uppercase tracking-wider font-medium">${label}</span>
        ${rows ? `<textarea data-f="${key}" rows="${rows}" class="input-saeve w-full px-3 py-2 rounded-xl"></textarea>`
    : `<input data-f="${key}" class="input-saeve w-full px-3 py-2 rounded-xl">`}</label>`).join('');
  box.querySelectorAll('[data-f]').forEach((el) => {
    el.value = fieldValues[el.dataset.f] || '';
    el.oninput = () => { fieldValues[el.dataset.f] = el.value; };
  });
}
function composeFields() {
  const keys = FIELDS[document.getElementById('pm-category').value].map((f) => f[0]);
  const get = (k) => (keys.includes(k) ? (fieldValues[k] || '').trim() : '');
  document.getElementById('pm-material').value = get('material').slice(0, 200);
  document.getElementById('pm-desc').value = [get('free'), ...keys.filter((k) => LABELS[k] && get(k))
    .map((k) => `${LABELS[k]}:${get(k).includes('\n') || k === 'details' ? '\n' : ' '}${get(k)}`)].filter(Boolean).join('\n');
}
function showFields(raw) {
  ['pm-desc', 'pm-material', 'pm-sku'].forEach((id) => { document.getElementById(id).parentElement.hidden = true; });
  if (!document.getElementById('pm-fields')) {
    document.getElementById('pm-desc').parentElement.insertAdjacentHTML('beforebegin', '<div id="pm-fields" class="space-y-3"></div>');
  }
  fieldValues = parseFields(raw);
  drawFields();
  document.getElementById('pm-category').oninput = drawFields;
}

const baseRender = renderAdmin;
renderAdmin = function () {
  const el = document.activeElement;
  const id = el && el.id, at = el && el.selectionStart;
  baseRender();
  const back = id && document.getElementById(id);
  if (back && /search/.test(id)) { back.focus(); try { back.setSelectionRange(at, at); } catch (e) { /* bukan kolom teks */ } }
};
const baseSwitch = switchTab;
switchTab = function (tab) {
  sessionStorage.setItem('saeve-admin-tab', tab);
  baseSwitch(tab);
};
document.body.insertAdjacentHTML('beforeend', PROMO_MODAL);
Object.assign(window, { openPromo, closePromo, drawPromoProducts, togglePromoModal, addVariantRow2: null, editPromo, saveHero, printOrder, addVariantRow, state, addHeroCardSlot, addPromoRule, adjustStock, closeProductModal, closeStockLogModal, closeTransactionDetail, deleteProduct, exportReportsCsv, exportReportsPdf, exportStockLogsCsv, handleModalPhotoUpload, openAddProductModal, openEditProductModal, openStockLogModal, openTransactionDetail, removeHeroCardSlot, renderAdmin, renderStockLogModalContent, saveOrderResi, saveProductForm, saveShipping, switchTab, toggleHeroPromoCode, togglePromo, toggleTheme, updateOrderStatus, verifyOrderPayment });
document.body.insertAdjacentHTML('beforeend', "<div id=\"product-modal\" class=\"fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs\">\n    <div class=\"surface-card rounded-3xl max-w-4xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5\">\n      <div class=\"flex items-center justify-between pb-3 border-b\" style=\"border-color: var(--border-line);\">\n        <div>\n          <span class=\"text-[10px] uppercase tracking-widest\" style=\"color: var(--text-secondary);\">Sinkron ke Halaman Produk Customer</span>\n          <h3 id=\"product-modal-title\" class=\"font-brand text-2xl font-semibold\">Tambah Produk Baru</h3>\n        </div>\n        <button onclick=\"closeProductModal()\" class=\"p-1.5 rounded-full btn-outline text-xs\">✕</button>\n      </div>\n\n      <div class=\"space-y-4 text-xs\">\n        <div class=\"grid grid-cols-1 sm:grid-cols-12 gap-3\">\n          <div class=\"sm:col-span-4\">\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Kode Barang (SKU) *</label>\n            <input id=\"pm-sku\" type=\"text\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm uppercase\" />\n          </div>\n          <div class=\"sm:col-span-5\">\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Nama Produk *</label>\n            <input id=\"pm-name\" type=\"text\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm\" />\n          </div>\n          <div class=\"sm:col-span-3\">\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Kategori *</label>\n            <select id=\"pm-category\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm\">\n              <option value=\"gelang\">Gelang</option><option value=\"cincin\">Cincin</option><option value=\"bagcharm\">Bag Charm</option></select>\n          </div>\n        </div>\n\n        <div>\n          <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Deskripsi Produk (Tampil di Halaman Customer) *</label>\n          <textarea id=\"pm-desc\" rows=\"2\" class=\"input-saeve w-full px-3.5 py-2 rounded-xl text-xs\"></textarea>\n        </div>\n\n        <div>\n          <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Material &amp; Pengerjaan (Box Info Customer) *</label>\n          <input id=\"pm-material\" type=\"text\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-xs\" />\n        </div>\n\n        <div hidden>\n          <label class=\"inline-flex items-center gap-2 cursor-pointer\">\n            <input id=\"pm-denim\" hidden type=\"checkbox\" class=\"w-4 h-4 rounded\" style=\"accent-color: var(--accent-primary);\" />\n            <span class=\"font-medium\">Badge Seri Upcycled Denim (Wajib Konfirmasi Checkout)</span>\n          </label>\n          <label class=\"inline-flex items-center gap-2 cursor-pointer\">\n            <input id=\"pm-hero\" hidden type=\"checkbox\" class=\"w-4 h-4 rounded\" style=\"accent-color: var(--accent-sage);\" />\n            <span class=\"font-medium\">Tampilkan di Kartu Hover Hero Beranda</span>\n          </label>\n        </div>\n\n        <div class=\"grid grid-cols-2 gap-3\">\n          <div>\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Harga Jual (Rp) *</label>\n            <input id=\"pm-price\" type=\"number\" min=\"1000\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm\" />\n          </div>\n          <div>\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\"></label>\n            <input id=\"pm-hpp\" hidden type=\"number\" min=\"1\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm\" />\n          </div>\n        </div>\n\n        <div class=\"space-y-2\">\n          <div class=\"flex items-center justify-between\"><span class=\"uppercase tracking-wider font-medium\">Varian (tipe / warna dan stok; cincin: satu baris per ukuran)</span>\n            <button type=\"button\" onclick=\"addVariantRow()\" class=\"btn-outline px-3 py-1.5 rounded-xl\">+ Tambah Varian</button></div>\n          <div id=\"pm-cover\" class=\"flex gap-3 items-end\"></div>\n          <div id=\"pm-variants\" class=\"space-y-3\"></div>\n          <input id=\"pm-hex\" type=\"hidden\" value=\"#B5A492\">\n        </div>\n        <div hidden id=\"pm-variant-row\" class=\"grid grid-cols-12 gap-2.5\">\n          <div class=\"col-span-5\">\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Tipe / Warna</label>\n            <input id=\"pm-variant\" type=\"text\" class=\"input-saeve w-full px-3 py-2 rounded-xl text-xs\" />\n          </div>\n          \n          <div class=\"col-span-3\">\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Ukuran / Varian</label>\n            <input id=\"pm-size\" type=\"text\" class=\"input-saeve w-full px-3 py-2 rounded-xl text-xs\" />\n          </div>\n          <div class=\"col-span-2\">\n            <label class=\"block uppercase tracking-wider font-medium mb-1\" style=\"color: var(--text-secondary);\">Stok</label>\n            <input id=\"pm-stock\" type=\"number\" min=\"0\" value=\"4\" class=\"input-saeve w-full px-3 py-2 rounded-xl text-xs\" />\n          </div>\n        </div>\n\n        <div class=\"grid grid-cols-2 gap-3\"><label class=\"block\" style=\"max-width:320px\"><span class=\"uppercase tracking-wider font-medium\" style=\"display:block;color: var(--text-secondary);\">Berat (gram) *</span><input id=\"pm-weight\" type=\"number\" min=\"1\" class=\"input-saeve px-3.5 py-2.5 rounded-xl\" class=\"input-saeve w-full px-3.5 py-2.5 rounded-xl text-sm\" style=\"margin-top:4px\"></label><input id=\"pm-newvar\" type=\"checkbox\" hidden></div>\n        <!-- Cover Photo + 4 Ordered Angle Photo Upload Slots -->\n        <div class=\"space-y-2.5 pt-1\" hidden>\n          <label class=\"block uppercase tracking-wider font-medium\" style=\"color: var(--text-secondary);\">\n            Foto Cover Koleksi Customer + 4 Sudut Foto Detail (Klik Slot untuk Unggah Foto)\n          </label>\n          \n          <div id=\"pm-photo-slots\" class=\"grid grid-cols-2 sm:grid-cols-5 gap-2.5\"></div>\n        </div>\n      </div>\n\n      <div class=\"pt-3 border-t flex justify-end gap-2\" style=\"border-color: var(--border-line);\">\n        <button id=\"pm-delete\" onclick=\"deleteProduct()\" class=\"btn-outline px-4 py-2 rounded-xl text-xs mr-auto\">Hapus Produk</button>\n        <button onclick=\"closeProductModal()\" class=\"btn-outline px-4 py-2 rounded-xl text-xs\">Batal</button>\n        <button onclick=\"saveProductForm()\" class=\"btn-primary px-5 py-2 rounded-xl text-xs uppercase tracking-wider\">Simpan &amp; Sinkronkan</button>\n      </div>\n    </div>\n  </div>\n\n  <!-- ========================================================================\n       MODAL: DETAIL TRANSAKSI LAPORAN (CLICKABLE TRANSACTION ROW)\n       ======================================================================== -->\n  <div id=\"tx-detail-modal\" class=\"fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs\">\n    <div id=\"tx-detail-content\" class=\"surface-card rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4\"></div>\n  </div>\n\n  <!-- HIDDEN PRINT SHEET FOR CLEAN PDF EXPORT -->\n  <div id=\"pdf-print-sheet\" class=\"hidden\"></div>\n\n  <!-- ========================================================================\n       MODAL: LOG KELUAR-MASUK STOK TERPERINCI + TRACKING + EXPORT CSV\n       ======================================================================== -->\n  <div id=\"stock-log-modal\" class=\"fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50 backdrop-blur-xs\">\n    <div class=\"surface-card rounded-3xl max-w-3xl w-full p-6 shadow-2xl max-h-[88vh] overflow-y-auto space-y-4\">\n      <div class=\"flex flex-wrap items-center justify-between gap-3 pb-3 border-b\" style=\"border-color: var(--border-line);\">\n        <div>\n          <h3 class=\"font-brand text-2xl font-semibold\">Tracking &amp; Log Mutasi Stok</h3>\n          <p class=\"text-xs\" style=\"color: var(--text-secondary);\">Riwayat keluar-masuk stok lengkap dengan referensi transaksi, operator, &amp; ekspor CSV</p>\n        </div>\n        <div class=\"flex items-center gap-2\">\n          <button onclick=\"exportStockLogsCsv()\" class=\"btn-primary px-3.5 py-2 rounded-xl text-xs uppercase tracking-wider\">\n            ↓ Export Log CSV\n          </button>\n          <button onclick=\"closeStockLogModal()\" class=\"p-1.5 rounded-full btn-outline text-xs\">✕</button>\n        </div>\n      </div>\n\n      <!-- Filter & Search inside Stock Log Modal -->\n      <div class=\"flex flex-wrap items-center gap-2 text-xs\">\n        <input\n          id=\"log-search-input\"\n          type=\"text\"\n          \n          oninput=\"state.logSearch = this.value; renderStockLogModalContent();\"\n          class=\"input-saeve flex-1 min-w-[200px] px-3.5 py-2 rounded-xl\"\n        />\n        <select\n          onchange=\"state.logTypeFilter = this.value; renderStockLogModalContent();\"\n          class=\"input-saeve px-3 py-2 rounded-xl\"\n        >\n          <option value=\"semua\">Semua Mutasi</option>\n          <option value=\"masuk\">Stok Masuk (+)</option>\n          <option value=\"keluar\">Stok Keluar (−)</option>\n        </select>\n      </div>\n\n      <div id=\"stock-log-list\" class=\"space-y-2 text-xs\"></div>\n    </div>\n  </div>\n\n  <!-- Toast Container -->\n  <div id=\"toast-container\"></div>\n\n  <!-- ========================================================================\n       JAVASCRIPT: STATE, SAMPLE DATA & INTERACTIVE CONTROLLERS\n       ======================================================================== -->");
(() => {
  state.activeTab = sessionStorage.getItem('saeve-admin-tab') || state.activeTab;
  Object.assign(state, { orders: [], products: [], promos: [], stockLogs: [], selectedOrderId: null });
  state.heroConfig = { autoSlide: true, cards: [], featuredPromoCodes: [] };
  window.editingPromo = null;
  if (localStorage.getItem('saeve-theme') === 'dark') toggleTheme();
  reload().catch(() => {});
})();
})();

function posVoucherCard(v) {
  const subtotal = pos.bill.reduce((sum, item) => sum + item.price * item.qty, 0);
  const min = v.minSpend ?? v.min_spend ?? 0;
  const ok = subtotal >= min;
  const terms = [
    `Potongan ${v.type === 'persen' ? v.value + '%' : formatRupiah(v.value)} dari total belanja.`,
    min ? `Minimal belanja ${formatRupiah(min)}.` : 'Tanpa minimal belanja.',
    v.endsAt ? `Berlaku sampai ${new Date(v.endsAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}.` : 'Tanpa batas waktu.',
    v.remaining == null ? '' : `Sisa kuota ${v.remaining}.`,
    'Satu voucher per transaksi.',
  ].filter(Boolean);
  return `<div class="surface-elevated rounded-xl p-3 space-y-2 text-xs">
    <div class="flex justify-between gap-3"><div><b>${escapeHtml(v.code)}</b><div>${ok ? 'Bisa dipakai' : 'Belanja ' + formatRupiah(min - subtotal) + ' lagi'}</div></div>
    <button type="button" class="btn-primary px-3 py-2 rounded-lg" ${ok ? '' : 'disabled'} onclick="usePosVoucher('${v.code}')">Gunakan</button></div>
    <ul style="list-style:disc;padding-left:16px" class="muted">${terms.map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
}

function openPosVouchers() {
  let modal = document.getElementById('pos-voucher-modal');
  if (!modal) {
    document.body.insertAdjacentHTML('beforeend', `<div id="pos-voucher-modal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-black/50"><div class="surface-card rounded-3xl max-w-md w-full p-5 space-y-3 max-h-[85vh] overflow-y-auto">
      <div class="flex items-center justify-between"><h3 class="font-brand text-2xl font-semibold">Voucher</h3><button type="button" class="p-1" onclick="closePosVouchers()" aria-label="Tutup">✕</button></div>
      <div class="flex gap-2"><input id="pos-vc-input" placeholder="Kode voucher" class="input-saeve flex-1 px-3 py-2 rounded-xl text-sm"><button type="button" class="btn-primary px-4 rounded-xl text-xs" onclick="previewPosVoucher()">Terapkan</button></div>
      <div id="pos-vc-list" class="space-y-2"></div></div></div>`);
    modal = document.getElementById('pos-voucher-modal');
  }
  document.getElementById('pos-vc-input').value = '';
  document.getElementById('pos-vc-list').innerHTML = (posVoucherList || []).map(posVoucherCard).join('') || '<p class="muted text-xs">Belum ada voucher offline yang aktif.</p>';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closePosVouchers() {
  const modal = document.getElementById('pos-voucher-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

async function previewPosVoucher() {
  const code = document.getElementById('pos-vc-input').value.trim();
  if (!code) return;
  try {
    const v = await staffApi('pos/voucher', 'POST', { code });
    document.getElementById('pos-vc-list').innerHTML = posVoucherCard(v);
  } catch (error) {
    showToast(error.message || 'Voucher tidak ditemukan', 2600);
  }
}

function usePosVoucher(code) {
  closePosVouchers();
  document.getElementById('vc').value = code;
  document.querySelector('[data-a=vc-apply]').click();
}