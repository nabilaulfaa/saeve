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


/* ===== Struk (dipakai Admin dan Kasir) ===== */
function renderReceipt(order) {
  const isPos = order.channel === 'pos';
  const isDelivery = order.delivery === 'kirim';

  const itemRows = order.items.map((item) => `
    <div class="sum">
      <span>${escapeHtml(item.productName)}<br><small>${variantLabel(item.color, item.size)} · ${item.qty} × ${formatRupiah(item.unitPrice)}</small></span>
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
 * ADMIN
 * ===================================================================== */

const today = new Date();
const thirtyDaysAgo = new Date(today);
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

const admin = {
  tab: 'orders',          // orders | products | promos | reports
  orders: [],
  products: [],
  selectedCode: null,     // kode pesanan yang sedang dibuka (kosong = pesanan pertama)
  receiptCode: null,      // kode pesanan yang struknya sedang ditampilkan
  shipEditCode: null,     // kode pesanan yang form ongkir manualnya sedang dibuka (pesanan ongkir otomatis)
  form: null,             // form produk yang sedang terbuka (tambah/edit); null = daftar produk
  photoQueue: [],         // foto yang dipilih tapi belum disimpan: { file, url }
  vouchers: [],           // daftar voucher (tab Promo)
  voucherForm: emptyVoucherForm(),   // isi form voucher; id null = voucher baru
  report: null,
  reportCode: null,       // kode transaksi yang rinciannya dibuka di tab Laporan (kosong = yang pertama)
  from: toDateInputValue(thirtyDaysAgo),
  to: toDateInputValue(today),
  channel: 'semua',
};

/* Ingat tab admin yang terakhir dibuka, supaya refresh tidak kembali ke Pesanan. */
const ADMIN_TABS = ['orders', 'products', 'promos', 'reports'];
const TAB_KEY = 'saeve_admin_tab';

function saveAdminTab(tab) {
  try { sessionStorage.setItem(TAB_KEY, tab); } catch (e) { /* abaikan */ }
}

function savedAdminTab() {
  try {
    const tab = sessionStorage.getItem(TAB_KEY);
    return ADMIN_TABS.includes(tab) ? tab : 'orders';
  } catch (e) {
    return 'orders';
  }
}

/* Muat data yang dibutuhkan tab aktif. */
async function loadAdminTabData() {
  if (admin.tab === 'products') admin.products = await staffApi('products');
  if (admin.tab === 'promos') {
    admin.vouchers = await staffApi('vouchers');
    admin.voucherForm = emptyVoucherForm();
  }
  if (admin.tab === 'orders') admin.orders = await staffApi('orders');
  if (admin.tab === 'reports') admin.report = await loadReport();
}


/* Pilihan pada dropdown status (urutan sesuai Figma). */
const ADMIN_STATUS_OPTIONS = [
  ['menunggu_bayar', 'Menunggu Pembayaran'],
  ['diproses', 'Diproses'],
  ['dikirim', 'Dikirim'],
  ['siap_ambil', 'Siap diambil'],
  ['selesai', 'Selesai'],
  ['dibatalkan', 'Dibatalkan'],
];

/* Perubahan status manual yang diizinkan server (sama dengan TRANSITIONS di StaffController). */
const STATUS_TRANSITIONS = {
  menunggu_ongkir: ['dibatalkan'],
  menunggu_bayar: ['dibatalkan'],
  tindak_lanjut: ['diproses', 'dibatalkan'],
  diproses: ['dikirim', 'siap_ambil', 'dibatalkan'],
  dikirim: ['selesai', 'dibatalkan'],
  siap_ambil: ['selesai', 'dibatalkan'],
};

/* Status tujuan yang boleh dipilih untuk pesanan ini ("Dikirim" hanya untuk kirim, "Siap diambil" hanya untuk ambil di toko). */
function allowedStatuses(order) {
  const isDelivery = order.delivery === 'kirim';
  return (STATUS_TRANSITIONS[order.status] || []).filter((status) =>
    !(status === 'dikirim' && !isDelivery) && !(status === 'siap_ambil' && isDelivery));
}

/* Status yang butuh tindakan admin (ditandai merah di daftar, dihitung di tab). */
const ACTION_STATUSES = ['menunggu_ongkir', 'tindak_lanjut'];

/* Jumlah pesanan yang butuh tindakan admin (ditampilkan di tab). */
function ordersNeedingAction() {
  return admin.orders.filter((order) => ACTION_STATUSES.includes(order.status)).length;
}

/* Pesanan yang sedang dibuka. Kalau belum ada yang dipilih, pakai pesanan pertama. */
/* Pesanan yang masih berjalan. Pesanan yang sudah selesai pindah ke tab Laporan. */
const activeOrders = () => admin.orders.filter((order) => order.status !== 'selesai');

const selectedOrder = () => {
  const list = activeOrders();
  return list.find((order) => order.code === admin.selectedCode) || list[0];
};

/* Transaksi yang rinciannya sedang dibuka di tab Laporan */
const selectedReportOrder = () => {
  const list = admin.report ? admin.report.orders : [];
  return list.find((order) => order.code === admin.reportCode) || list[0];
};

function loadReport() {
  return staffApi(`report?from=${admin.from}&to=${admin.to}&channel=${admin.channel}`);
}

function updateOrder(order) {
  admin.orders = admin.orders.map((existing) => (existing.code === order.code ? order : existing));
  drawAdmin();
}

let drawnOrderCode = null; // pesanan yang tampil di panel detail pada penggambaran terakhir

function drawAdmin() {
  const tabs = [
    ['orders', 'Pesanan'],
    ['products', 'Produk & stok'],
    ['promos', 'Promo'],
    ['reports', 'Laporan'],
  ];
  const needAction = ordersNeedingAction();

  const tabButtons = tabs.map(([key, label]) => `
    <button type="button" class="adm-tab ${admin.tab === key ? 'on' : ''}" data-a="tab" data-v="${key}">${label}${key === 'orders' && needAction ? ` (${needAction})` : ''}</button>
  `).join('');

  const content = admin.tab === 'orders'
    ? renderOrdersTab()
    : admin.tab === 'products'
      ? renderProductsTab()
      : admin.tab === 'promos'
        ? renderPromoTab()
        : renderReportTab();

  // Simpan posisi scroll daftar & detail pesanan supaya tidak melompat ke atas setiap kali digambar ulang
  const listPane = $('.lst');
  const detailPane = $('.split > div:last-child');
  const listScroll = listPane ? listPane.scrollTop : 0;
  const detailScroll = detailPane ? detailPane.scrollTop : 0;
  const previousCode = drawnOrderCode;

  // Tab ada di bar sendiri di bawah header (#tabs di admin.blade.php)
  const tabBar = $('#tabs');
  if (tabBar) {
    tabBar.innerHTML = tabButtons;
    app.innerHTML = content;
  } else {
    app.innerHTML = `<div class="tabs">${tabButtons}</div>` + content;
  }

  const shown = admin.tab === 'orders' ? selectedOrder() : admin.tab === 'reports' ? selectedReportOrder() : null;
  const currentCode = shown ? shown.code : null;

  // Daftar tetap di posisinya; detail hanya dipertahankan kalau pesanannya sama (pesanan lain mulai dari atas)
  const newList = $('.lst');
  const newDetail = $('.split > div:last-child');
  if (newList) newList.scrollTop = listScroll;
  if (newDetail && currentCode && currentCode === previousCode) newDetail.scrollTop = detailScroll;

  drawnOrderCode = currentCode;
}


/* ---- Tab: Pesanan ---- */

/* Alamat toko, tampil di pesanan "Ambil di toko" */
const STORE_ADDRESS = 'Perum Villa Asri Blok B4 Sukowidi No. 1, Lingkungan Sukowidi, Klatak, Kalipuro, Banyuwangi, Jawa Timur 68421';

/* Lencana pembeda cara penerimaan: "Diantar" atau "Ambil di toko" (bukan "Dikirim", supaya tidak tertukar dengan status pesanan) */
function modeTag(order) {
  if (order.channel === 'pos') return '<span class="od-tag">Kasir</span>';
  return order.delivery === 'kirim'
    ? '<span class="od-tag">Diantar</span>'
    : '<span class="od-tag">Ambil di toko</span>';
}

/* "Rahul - Online" (dikirim) atau "Titut - Toko" (ambil di toko) */
function orderLabel(order) {
  if (order.channel === 'pos') return `${order.name} - Kasir`;
  return `${order.name} - ${order.delivery === 'kirim' ? 'Online' : 'Toko'}`;
}

/* Satu baris di daftar (dipakai tab Pesanan dan tab Laporan) */
function orderRowHtml(order, { action, selectedCode, showDate = false }) {
  return `
    <button type="button" class="orow ${order.code === selectedCode ? 'on' : ''}" data-a="${action}" data-v="${escapeHtml(order.code)}">
      <span class="orow-line">
        <span class="orow-code">${escapeHtml(order.code)}${modeTag(order)}</span>
        <span class="orow-total">${formatRupiah(order.total)}</span>
      </span>
      <span class="orow-line">
        <span class="orow-name">${escapeHtml(orderLabel(order))}${order.channel === 'pos' && order.cashier ? ': ' + escapeHtml(order.cashier) : ''}</span>
        <span class="orow-st ${ACTION_STATUSES.includes(order.status) ? 'act' : ''}">${STATUS_LABELS[order.status] || order.status}</span>
      </span>
      ${showDate ? `<span class="orow-date">${formatDateTime(order.createdAt)}</span>` : ''}
    </button>`;
}

function renderOrdersTab() {
  const selected = selectedOrder();
  const empty = 'Tidak ada pesanan yang sedang berjalan. Pesanan yang sudah selesai ada di tab Laporan.';

  const orderRows = activeOrders()
    .map((order) => orderRowHtml(order, { action: 'select', selectedCode: selected && selected.code }))
    .join('') || `<p class="sub od-empty">${empty}</p>`;

  return `
    <div class="split">
      <div class="lst">${orderRows}</div>
      <div>${selected ? renderOrderDetail(selected) : `<div class="od"><p class="sub">${empty}</p></div>`}</div>
    </div>`;
}

/* readOnly = dipakai di tab Laporan: hanya rincian, tanpa tombol ongkir / verifikasi / ubah status. */
function renderOrderDetail(order, { readOnly = false } = {}) {
  const isPos = order.channel === 'pos';
  const isDelivery = order.delivery === 'kirim';
  const isPending = ['menunggu_ongkir', 'menunggu_bayar', 'tindak_lanjut'].includes(order.status);
  const canSetShipping = isDelivery && !order.verified && ['menunggu_ongkir', 'menunggu_bayar'].includes(order.status);
  const canVerify = order.status === 'menunggu_bayar';
  const receiptShown = admin.receiptCode === order.code;

  const channelLabel = `${isPos ? 'Kasir' : isDelivery ? 'Online' : 'Toko'} - ${order.payment === 'tunai' ? 'Tunai' : 'Transfer'}`;
  const address = isDelivery
    ? escapeHtml([order.address, order.city, order.postal].filter(Boolean).join(', '))
    : escapeHtml(STORE_ADDRESS);

  const itemRows = order.items.map((item) => `
    <div class="od-item">
      <div class="od-line"><span>${escapeHtml(item.productName)}</span><span>${formatRupiah(item.qty * item.unitPrice)}</span></div>
      <div class="od-var">${variantLabel(item.color, item.size)} x ${item.qty}${isPending && item.stock < item.qty ? ` <span class="od-warn">stok kurang (${item.stock})</span>` : ''}</div>
    </div>`).join('');

  const hasAutoShipping = isDelivery && Boolean(order.shippingCourier);
  const courierLabel = hasAutoShipping
    ? `${String(order.shippingCourier).toUpperCase()} ${order.shippingService}`
    : '';

  const shippingRow = isDelivery
    ? `<div class="od-line"><span>Ongkir${courierLabel ? ' (' + escapeHtml(courierLabel) + ')' : ''}</span><span>${order.status === 'menunggu_ongkir' ? 'Belum ditetapkan' : formatRupiah(order.shippingFee)}</span></div>`
    : '';

  // Ongkir otomatis (pilihan pembeli lewat RajaOngkir): form manual hanya muncul kalau admin memilih mengubahnya
  const editingShipping = admin.shipEditCode === order.code;
  const showShippingForm = canSetShipping && (!hasAutoShipping || editingShipping);

  const shippingInfo = hasAutoShipping
    ? `<p class="od-hint">Pilihan pembeli: ${escapeHtml(courierLabel)}${order.shippingEtd ? ' · ' + escapeHtml(order.shippingEtd) : ''}${Number.isFinite(order.shippingEstimate) ? ' · ' + formatRupiah(order.shippingEstimate) : ''}. Ongkir dihitung otomatis lewat RajaOngkir.</p>`
      + (canSetShipping && !editingShipping ? '<button type="button" class="od-link" data-a="ship-edit">Ubah ongkir manual</button>' : '')
    : '';

  const shippingForm = showShippingForm
    ? `<div class="od-lbl">Ongkir (Rp)</div>
       <div class="od-ctl">
         <input id="ship" class="od-in" type="number" min="0" step="500" inputmode="numeric" value="${order.status === 'menunggu_ongkir' ? '' : order.shippingFee}">
         <button type="button" class="od-btn pri" data-a="ship">${hasAutoShipping ? 'Simpan Ongkir' : 'Tetapkan Ongkir'}</button>
       </div>`
    : '';

  const paymentRow = `
    <div class="od-ctl od-pay">
      <span class="od-paytxt">Pembayaran : ${order.verified ? 'Terverifikasi' : 'Belum Terverifikasi'}</span>
      ${canVerify ? '<button type="button" class="od-btn" data-a="verify">Tandai Verifikasi</button>' : '<span></span>'}
    </div>
    ${canVerify ? `<p class="od-hint">Cek mutasi rekening untuk ${formatRupiah(order.total)} dari ${escapeHtml(order.name)} sebelum memverifikasi.</p>` : ''}`;

  const followUp = order.status === 'tindak_lanjut'
    ? '<div class="al">Pembayaran masuk tetapi stok kurang. Tambah stok di tab Produk & stok, lalu ubah status ke Diproses.</div>'
    : '';

  // Status saat ini selalu ada di daftar, walau tidak termasuk pilihan Figma (mis. Menunggu ongkir)
  // Semua opsi Figma tetap tampil, tapi yang ditolak server dinonaktifkan
  const allowed = allowedStatuses(order);
  const knownStatus = ADMIN_STATUS_OPTIONS.some(([value]) => value === order.status);
  const statusOptions = (knownStatus ? [] : [[order.status, STATUS_LABELS[order.status] || order.status]])
    .concat(ADMIN_STATUS_OPTIONS)
    .map(([value, label]) => {
      const isCurrent = value === order.status;
      const usable = isCurrent || allowed.includes(value);
      return `<option value="${value}" ${isCurrent ? 'selected' : ''} ${usable ? '' : 'disabled'}>${label}</option>`;
    })
    .join('');

  // Rincian data pesanan: sumber (website/kasir), waktu, petugas kasir, pembayaran
  const detailRows = [
    ['Kode pesanan', escapeHtml(order.code)],
    ['Sumber', isPos ? 'Kasir' : 'Website'],
    ['Dibuat', formatFullTime(order.createdAt)],
    isPos ? ['Petugas kasir', escapeHtml(order.cashier || '-')] : null,
    ['Dibayar', order.paidAt ? formatFullTime(order.paidAt) : 'Belum dibayar'],
    ['Metode bayar', order.payment === 'tunai' ? 'Tunai' : 'Transfer'],
    isPos && order.cash != null ? ['Uang diterima', formatRupiah(order.cash)] : null,
    isPos && order.cash != null ? ['Kembalian', formatRupiah(order.change ?? 0)] : null,
  ].filter(Boolean).map(([label, value]) => `<div class="od-row"><dt>${label}</dt><dd>${value}</dd></div>`).join('');

  // Tampilan tab Laporan: pembayaran & status hanya dibaca. Kasir menampilkan uang diterima & kembalian.
  const cashLine = isPos && order.cash != null
    ? `<p class="od-hint">Tunai ${formatRupiah(order.cash)} · Kembalian ${formatRupiah(order.change ?? 0)}</p>`
    : '';
  const readOnlyControls = `
      <div class="od-ctl od-pay">
        <span class="od-paytxt">Pembayaran : ${order.verified ? 'Terverifikasi' : 'Belum Terverifikasi'}</span><span></span>
      </div>
      <div class="od-ctl od-pay">
        <span class="od-paytxt">Status : ${STATUS_LABELS[order.status] || order.status}</span><span></span>
      </div>`;

  return `
    <div class="od">
      <div class="od-head">
        <h2 class="od-code">${escapeHtml(order.code)}</h2>
        <span class="od-ch">${channelLabel}</span>
      </div>

      <div class="od-blk">
        <div class="od-k">Pelanggan</div>
        <div class="od-v">${escapeHtml(orderLabel(order))}</div>
        <div class="od-m">${escapeHtml(order.phone)} · ${formatDateTime(order.createdAt)}</div>
      </div>
      <div class="od-blk">
        <div class="od-k">Penerimaan${modeTag(order)}</div>
        ${isPos
          ? `<div class="od-v">Dibeli langsung di toko</div>${order.cashier ? `<div class="od-m">Dilayani kasir ${escapeHtml(order.cashier)}</div>` : ''}`
          : `<div class="od-v">${address}</div>
        ${isDelivery ? '' : '<div class="od-m">Pelanggan mengambil sendiri. Hubungi lewat WhatsApp kalau pesanan sudah siap.</div>'}`}
      </div>

      <div class="od-blk">
        <div class="od-k">Rincian pesanan</div>
        <dl class="od-dl">${detailRows}</dl>
      </div>

      <div class="od-items">${itemRows}</div>

      <div class="od-sums">
        <div class="od-line"><span>Subtotal</span><span>${formatRupiah(order.subtotal)}</span></div>
        ${order.discount ? `<div class="od-line"><span>Diskon${order.voucher ? ' (' + escapeHtml(order.voucher) + ')' : ''}</span><span>−${formatRupiah(order.discount)}</span></div>` : ''}
        ${shippingRow}
        <div class="od-line t"><span>Total</span><span>${formatRupiah(order.total)}</span></div>
      </div>

      ${readOnly ? readOnlyControls : `${shippingInfo}
      ${shippingForm}
      ${paymentRow}
      ${followUp}

      <div class="od-lbl">Status</div>
      <div class="od-ctl">
        <select id="st" class="od-in od-sel" aria-label="Status pesanan" ${allowed.length ? '' : 'disabled'}>${statusOptions}</select>
        <button type="button" class="od-btn gray" id="st-go" data-a="status" disabled>Ubah Status</button>
      </div>`}

      <button type="button" class="od-link" data-a="receipt" data-v="${escapeHtml(order.code)}">${receiptShown ? 'Tutup struk' : 'Lihat struk'}</button>
    </div>
    ${receiptShown ? renderReceipt(order) + '<div class="acts"><button class="btn pri" data-a="print">Cetak struk</button></div>' : ''}`;
}


/* ---- Tab: Produk & stok ---- */
const PHOTO_LIMIT = 6;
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

/* Cek format, kecilkan, lalu pastikan hasilnya muat di batas server. Hasil: File siap unggah, atau null (sudah ditoast). */
async function preparePhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) {
    showToast('Format foto harus JPG, PNG, atau WEBP', 2600);
    return null;
  }
  if (file.size > PHOTO_INPUT_MAX_BYTES) {
    showToast('Foto terlalu besar (maksimal 40 MB)', 2600);
    return null;
  }
  try {
    const ready = await compressPhoto(file);
    if (ready.size > PHOTO_MAX_BYTES) {
      showToast('Foto masih terlalu besar setelah dikecilkan. Coba foto lain.', 2800);
      return null;
    }
    return ready;
  } catch (error) {
    showToast(error.message || 'Foto gagal diproses', 2800);
    return null;
  }
}

const UPLOAD_ICON = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 36V10M12 22L24 10l12 12M10 43h28"/></svg>';

/* Buang foto yang menunggu diunggah (sekaligus melepas memori pratinjaunya). */
function clearPhotoQueue() {
  admin.photoQueue.forEach((item) => URL.revokeObjectURL(item.url));
  admin.photoQueue = [];
  if (admin.form) admin.form.variants.forEach((variant) => {
    if (variant.preview) URL.revokeObjectURL(variant.preview);
    variant.file = null;
    variant.preview = null;
  });
}

/* Foto yang dipilih untuk satu baris varian (diunggah saat produk disimpan). */
async function setVariantPhoto(index, original) {
  const rowBefore = admin.form && admin.form.variants[index];
  if (!rowBefore || !original) return;

  const file = await preparePhoto(original);
  const row = admin.form && admin.form.variants[index];
  if (!file || !row) return;

  if (row.preview) URL.revokeObjectURL(row.preview);
  row.file = file;
  row.preview = URL.createObjectURL(file);
  drawAdmin();
}

/* Masukkan foto pilihan/seretan ke antrean setelah dicek format, ukuran, dan jumlahnya. */
async function queuePhotos(files) {
  if (!admin.form) return;
  const product = admin.form.id !== null ? admin.products.find((p) => p.id === admin.form.id) : null;

  let room = PHOTO_LIMIT - (product ? (product.photos || []).length : 0) - admin.photoQueue.length;
  for (const original of files) {
    if (room <= 0) {
      showToast('Maksimal ' + PHOTO_LIMIT + ' foto per produk', 2600);
      break;
    }
    const file = await preparePhoto(original);
    if (!file || !admin.form) continue;
    admin.photoQueue.push({ file, url: URL.createObjectURL(file) });
    room--;
  }
  drawAdmin();
}

function replaceProduct(updated) {
  admin.products = admin.products.map((product) => (product.id === updated.id ? updated : product));
}

/* Kategori yang dijual toko ini: Gelang, Cincin, Bag Charm. Kategori lain di PRODUCT_CATEGORIES (kalung, anting, dst.) tidak ditawarkan.
 * Kategori milik produk lama tetap ikut supaya produk itu bisa diedit tanpa kategorinya berubah sendiri. */
const STAFF_CATEGORY_PATTERN = /gelang|bracelet|cincin|ring|bag/i;

function staffCategories(keep) {
  const list = PRODUCT_CATEGORIES.filter((category) => STAFF_CATEGORY_PATTERN.test(category + ' ' + categoryLabel(category)));
  const result = list.length ? list : PRODUCT_CATEGORIES.slice();
  if (keep && !result.includes(keep)) result.push(keep);
  return result;
}

/* Hanya cincin yang punya kolom ukuran. Gelang & bag charm cukup tipe + stok (gelang bisa diatur ukurannya). */
function isRingCategory(category) {
  return /cincin|ring/i.test(String(category || '') + ' ' + categoryLabel(category));
}

/* ---- Foto per tipe (varian) ---- */
const normColor = (value) => String(value ?? '').trim().toLowerCase();

/* Foto khusus satu tipe: foto produk yang kolom color-nya sama dengan tipe (varian) ini. */
function variantPhotoOf(product, variant) {
  if (!variant) return null;
  if (variant.photo) return variant.photo;
  const key = normColor(variant.color);
  if (!key) return null;
  return (product.photos || []).find((photo) => normColor(photo.color) === key) || null;
}

/* Foto umum produk (color kosong): sampul & cadangan untuk tipe yang belum punya foto. */
function generalPhotos(product) {
  return (product.photos || []).filter((photo) => normColor(photo.color) === '');
}

/* ---- Form produk (dipakai untuk Tambah dan Edit) ---- */

/* Nilai awal form untuk produk baru. */
function newProductForm() {
  return {
    id: null,
    name: '',
    category: staffCategories()[0],
    price: '',
    weight: '',
    material: '',
    description: '',
    swatch: '#c9a8b8',
    variants: [{ color: '', size: '', stock: '', file: null, preview: null }],
    removed: [],   // id varian lama yang akan dihapus saat disimpan
  };
}

/* Isi form dari produk yang sudah ada (mode edit). */
function productToForm(product) {
  return {
    id: product.id,
    name: product.name || '',
    category: product.category,
    price: product.price ?? '',
    weight: product.weight ?? '',
    material: product.material ?? '',
    description: product.description ?? '',
    swatch: product.swatch || '#c9a8b8',
    variants: product.variants.map((variant) => ({
      id: variant.id,
      color: variant.color || '',
      size: variant.size || '',
      stock: variant.stock ?? 0,
      file: null,
      preview: null,
    })),
    removed: [],
  };
}

function openProductForm(form) {
  clearPhotoQueue();
  admin.form = form;
  drawAdmin();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeProductForm() {
  clearPhotoQueue();
  admin.form = null;
  drawAdmin();
}

function renderProductForm() {
  const form = admin.form;
  const editing = form.id !== null;
  const product = editing ? admin.products.find((p) => p.id === form.id) : null;

  const categoryOptions = staffCategories(form.category).map((category) => `
    <option value="${category}" ${category === form.category ? 'selected' : ''}>${categoryLabel(category)}</option>
  `).join('');

  const ring = isRingCategory(form.category);

  const variantRows = form.variants.map((variant, index) => {
    const savedVariant = variant.id && product ? product.variants.find((v) => v.id === variant.id) : null;
    const savedPhoto = savedVariant ? variantPhotoOf(product, savedVariant) : null;
    const src = variant.preview || (savedPhoto ? savedPhoto.url : '');

    const remove = variant.preview
      ? `<button type="button" class="vp-x" data-a="vphoto-unq" data-v="${index}" aria-label="Batalkan foto ini">×</button>`
      : savedPhoto
        ? `<button type="button" class="vp-x" data-a="photo-del" data-v="${savedPhoto.id}" aria-label="Hapus foto tipe ini">×</button>`
        : '';

    return `
    <div class="pf-vrow ${ring ? 'ring' : ''}">
      <div class="vp">
        <label class="vp-pick ${src ? 'has' : ''}" title="Foto untuk tipe ini">
          ${src ? `<img src="${escapeHtml(src)}" alt="">` : '<span aria-hidden="true">+</span>'}
          <input type="file" accept="image/jpeg,image/png,image/webp" data-vfile="${index}" hidden aria-label="Foto varian ${index + 1}">
        </label>
        ${remove}
      </div>
      <input class="pf-in" type="text" placeholder="Tipe" value="${escapeHtml(variant.color)}" data-vr="${index}" data-vf="color" aria-label="Tipe varian ${index + 1}" title="Tipe produk, mis. Amethyst, Ruby, atau Bloom">
      ${ring ? `<input class="pf-in" type="text" placeholder="Ukuran" value="${escapeHtml(variant.size)}" data-vr="${index}" data-vf="size" aria-label="Ukuran ${index + 1}" title="Ukuran cincin, mis. 12 atau 14">` : ''}
      <input class="pf-in" type="number" min="0" placeholder="Stok" value="${escapeHtml(variant.stock)}" data-vr="${index}" data-vf="stock" aria-label="Jumlah stok varian ${index + 1}">
      ${form.variants.length > 1
        ? `<button type="button" class="pf-x" data-a="variant-del" data-v="${index}" aria-label="Hapus varian ${index + 1}" title="Hapus varian">×</button>`
        : '<span></span>'}
    </div>`;
  }).join('');

  const saved = (product ? generalPhotos(product) : []).map((photo) => `
    <div class="ph-item">
      <img src="${escapeHtml(photo.url)}" alt="">
      <button type="button" class="ph-x" data-a="photo-del" data-v="${photo.id}" aria-label="Hapus foto">×</button>
    </div>`).join('');

  const queued = admin.photoQueue.map((item, index) => `
    <div class="ph-item new">
      <img src="${item.url}" alt="">
      <button type="button" class="ph-x" data-a="photo-unq" data-v="${index}" aria-label="Batalkan foto ini">×</button>
    </div>`).join('');

  return `
    <section class="pf">
      <h1 class="pf-title">${editing ? 'Edit Produk' : 'Tambah Produk'}</h1>

      <label class="pf-f"><span class="pf-lbl">Nama</span>
        <input class="pf-in" type="text" value="${escapeHtml(form.name)}" data-f="name"></label>

      <div class="pf-row">
        <label class="pf-f"><span class="pf-lbl">Kategori</span>
          <select class="pf-in pf-sel" data-f="category">${categoryOptions}</select></label>
        <label class="pf-f"><span class="pf-lbl">Harga (Rp)</span>
          <input class="pf-in" type="number" min="0" step="500" value="${escapeHtml(form.price)}" data-f="price"></label>
      </div>

      <div class="pf-row">
        <label class="pf-f"><span class="pf-lbl">Bahan</span>
          <input class="pf-in" type="text" value="${escapeHtml(form.material)}" data-f="material"></label>
        <label class="pf-f"><span class="pf-lbl">Berat (gram)</span>
          <input class="pf-in" type="number" min="1" step="1" placeholder="Contoh: 25" value="${escapeHtml(form.weight)}" data-f="weight">
          <span class="pf-note">Berat per barang, dipakai untuk menghitung ongkir.</span></label>
      </div>

      <label class="pf-f"><span class="pf-lbl">Deskripsi singkat</span>
        <textarea class="pf-in" rows="5" data-f="description">${escapeHtml(form.description)}</textarea></label>

      <div class="pf-f">
        <span class="pf-lbl">Varian &amp; foto tiap tipe</span>
        ${variantRows}
        <button type="button" class="pc-link on pf-add" data-a="variant-add">Tambah Varian</button>
        <p class="pf-hint">Klik kotak + di kiri tiap tipe untuk memilih fotonya. Foto tersimpan saat menekan Simpan. Produk bisa disimpan tanpa foto.</p>
      </div>

      ${saved ? `
      <div class="pf-f">
        <span class="pf-lbl">Foto lama (umum)</span>
        <div class="ph-list">${saved}</div>
        <p class="pf-hint">Foto ini dipakai kalau sebuah tipe belum punya foto sendiri. Hapus kalau sudah tidak perlu.</p>
      </div>` : ''}

      <div class="pf-acts">
        <button type="button" class="btn-dark" data-a="save-product">${editing ? 'Simpan Perubahan' : 'Simpan Produk'}</button>
        <button type="button" class="pc-link on" data-a="form-cancel">Batal</button>
      </div>
    </section>`;
}

function renderProductCard(product) {
  const cover = generalPhotos(product)[0] || (product.photos || [])[0];
  const weight = product.weight ? ` · ${product.weight} g` : '';

  const variantRows = product.variants.map((variant) => `
    <div class="pc-var">
      <span>${variantLabel(variant.color, variant.size)}</span>
      <label class="pc-stok">Stok
        <input type="number" min="0" value="${variant.stock}" data-a="stock" data-v="${variant.id}" aria-label="Stok ${variantLabel(variant.color, variant.size)}">
      </label>
    </div>`).join('');

  return `
    <section class="pc">
      <div class="pc-head">
        <div class="pc-thumb">${cover ? `<img src="${escapeHtml(cover.url)}" alt="">` : ''}</div>
        <div class="pc-info">
          <h2 class="pc-name">${escapeHtml(product.name)}</h2>
          <div class="pc-cat">${categoryLabel(product.category)}${weight}</div>
          <div class="pc-acts">
            <button type="button" class="pc-link" data-a="edit-product" data-v="${product.id}">Edit</button>
            <button type="button" class="pc-link del" data-a="delete-product" data-v="${product.id}">Hapus</button>
          </div>
        </div>
        <div class="pc-price">${formatRupiahCard(product.price)}</div>
      </div>
      <div class="pc-vars">${variantRows}</div>
    </section>`;
}

function renderProductsTab() {
  if (admin.form) return renderProductForm();

  const cards = admin.products.map(renderProductCard).join('') || '<p class="sub">Belum ada produk.</p>';

  return `
    <h1 class="pg-title">Produk &amp; Stok</h1>
    ${cards}
    <button type="button" class="btn-dark" data-a="add-product">Tambah Produk</button>`;
}


/* ---- Tab: Promo & voucher ---- */
const VOUCHER_STATE = {
  aktif: 'Aktif',
  nonaktif: 'Nonaktif',
  kedaluwarsa: 'Kedaluwarsa',
  belum_mulai: 'Belum mulai',
  habis: 'Habis',
};
const VOUCHER_CHANNEL = { semua: 'Semua', online: 'Online', offline: 'Offline' };

function emptyVoucherForm() {
  return {
    id: null,
    code: '',
    type: 'nominal',
    value: '',
    min_spend: '0',
    channel: 'semua',
    starts_at: '',
    ends_at: '',
    usage_limit: '',
    is_active: true,
    is_public: true,
  };
}

function voucherToForm(voucher) {
  return {
    id: voucher.id,
    code: voucher.code,
    type: voucher.type,
    value: voucher.value,
    min_spend: voucher.minSpend,
    channel: voucher.channel,
    starts_at: voucher.startsAt || '',
    ends_at: voucher.endsAt || '',
    usage_limit: voucher.usageLimit ?? '',
    is_active: voucher.active,
    is_public: voucher.public !== false,
  };
}

/* "2026-11-30" -> "30 Nov 2026" */
/* Tanggal + jam lengkap dengan detik, mis. "10 Des 2026, 10.40.31" */
function formatFullTime(value) {
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

function formatDay(value) {
  return new Date(value + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function voucherCut(voucher) {
  return voucher.type === 'persen' ? `${voucher.value}%` : formatRupiah(voucher.value);
}

function voucherPeriod(voucher) {
  if (voucher.startsAt && voucher.endsAt) return `${formatDay(voucher.startsAt)} – ${formatDay(voucher.endsAt)}`;
  if (voucher.endsAt) return `s/d ${formatDay(voucher.endsAt)}`;
  if (voucher.startsAt) return `mulai ${formatDay(voucher.startsAt)}`;
  return '';
}

function renderPromoTab() {
  const form = admin.voucherForm;
  const editing = form.id !== null;

  const rows = admin.vouchers.map((voucher) => {
    const period = voucherPeriod(voucher);
    return `
      <tr class="${editing && form.id === voucher.id ? 'on' : ''}">
        <td class="pm-code">${escapeHtml(voucher.code)}${voucher.public === false ? '<small>Khusus (lewat kode)</small>' : ''}</td>
        <td>${voucherCut(voucher)}${voucher.minSpend ? `<small>min. ${formatRupiah(voucher.minSpend)}</small>` : ''}</td>
        <td>${VOUCHER_CHANNEL[voucher.channel] || voucher.channel}</td>
        <td>${voucher.used}${voucher.usageLimit !== null ? ` / ${voucher.usageLimit}` : ''}</td>
        <td><span class="pm-st ${voucher.state}">${VOUCHER_STATE[voucher.state] || voucher.state}</span>${period ? `<small>${period}</small>` : ''}</td>
        <td class="pm-acts">
          <button type="button" class="pm-link" data-a="promo-edit" data-v="${voucher.id}">Ubah</button>
          <button type="button" class="pm-link" data-a="promo-toggle" data-v="${voucher.id}">${voucher.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
          ${voucher.used === 0 ? `<button type="button" class="pm-link del" data-a="promo-delete" data-v="${voucher.id}">Hapus</button>` : ''}
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="6">Belum ada voucher.</td></tr>';

  const option = (value, label, current) => `<option value="${value}" ${current === value ? 'selected' : ''}>${label}</option>`;
  const isPercent = form.type === 'persen';

  return `
    <h1 class="pg-title">Promo &amp; voucher</h1>
    <div class="pm">
      <div class="tw pm-list">
        <table class="pm-tbl">
          <tr><th>Kode</th><th>Potongan</th><th>Kanal</th><th>Pemakaian</th><th>Status</th><th></th></tr>
          ${rows}
        </table>
      </div>

      <div class="pm-frame">
        <i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
        <div class="pm-form">
          <h2 class="pm-title">${editing ? 'Ubah voucher' : 'Voucher baru'}</h2>

          <label class="pm-f"><span class="pf-lbl">Kode</span>
            <input class="pm-in pm-up" type="text" maxlength="30" autocomplete="off" value="${escapeHtml(form.code)}" data-pf="code"></label>

          <div class="pm-row">
            <label class="pm-f"><span class="pf-lbl">Jenis</span>
              <select class="pm-in pf-sel" data-pf="type">
                ${option('nominal', 'Nominal (Rp)', form.type)}
                ${option('persen', 'Persen (%)', form.type)}
              </select></label>
            <label class="pm-f"><span class="pf-lbl">Nilai</span>
              <input class="pm-in" type="number" min="1" ${isPercent ? 'max="100"' : ''} placeholder="${isPercent ? 'Contoh: 20' : 'Contoh: 25000'}" value="${escapeHtml(form.value)}" data-pf="value"></label>
          </div>

          <div class="pm-row">
            <label class="pm-f"><span class="pf-lbl">Minimum belanja</span>
              <input class="pm-in" type="number" min="0" value="${escapeHtml(form.min_spend)}" data-pf="min_spend"></label>
            <label class="pm-f"><span class="pf-lbl">Kanal</span>
              <select class="pm-in pf-sel" data-pf="channel">
                ${option('semua', 'Semua', form.channel)}
                ${option('online', 'Online', form.channel)}
                ${option('offline', 'Offline', form.channel)}
              </select></label>
          </div>

          <div class="pm-row">
            <label class="pm-f"><span class="pf-lbl">Berlaku dari</span>
              <input class="pm-in" type="date" value="${escapeHtml(form.starts_at)}" data-pf="starts_at"></label>
            <label class="pm-f"><span class="pf-lbl">Sampai</span>
              <input class="pm-in" type="date" value="${escapeHtml(form.ends_at)}" data-pf="ends_at"></label>
          </div>

          <label class="pm-f"><span class="pf-lbl">Batas pemakaian (kosongkan jika tanpa batas)</span>
            <input class="pm-in" type="number" min="1" value="${escapeHtml(form.usage_limit)}" data-pf="usage_limit"></label>

          <label class="pm-chk"><input type="checkbox" ${form.is_active ? 'checked' : ''} data-pf="is_active"> Aktif</label>
          <label class="pm-chk"><input type="checkbox" ${form.is_public ? 'checked' : ''} data-pf="is_public"> Tampil di daftar voucher pelanggan</label>
          <p class="pm-hint">Matikan untuk voucher khusus: tidak tampil di daftar, hanya bisa dipakai kalau pelanggan mengetik kodenya.</p>

          <div class="pm-btns">
            <button type="button" class="btn-dark" data-a="promo-save">${editing ? 'Simpan Perubahan' : 'Simpan Voucher'}</button>
            ${editing ? '<button type="button" class="pc-link on" data-a="promo-cancel">Batal</button>' : ''}
          </div>
        </div>
      </div>
    </div>`;
}


/* ---- Tab: Laporan ---- */
function renderReportTab() {
  const report = admin.report;

  const channelOptions = [
    ['semua', 'Semua'],
    ['online', 'Online'],
    ['offline', 'Offline'],
  ].map(([value, label]) => `
    <option value="${value}" ${admin.channel === value ? 'selected' : ''}>${label}</option>
  `).join('');

  /* Filter baru dipakai setelah tombol "Terapkan" ditekan. */
  const filterBar = `
    <h1 class="pg-title">Laporan penjualan</h1>
    <div class="rp-filter">
      <label class="rp-fl"><span class="pf-lbl">Dari</span>
        <input class="rp-in" type="date" id="rf" value="${admin.from}"></label>
      <label class="rp-fl"><span class="pf-lbl">Sampai</span>
        <input class="rp-in" type="date" id="rt" value="${admin.to}"></label>
      <label class="rp-fl"><span class="pf-lbl">Kanal</span>
        <select class="rp-in pf-sel" id="rch">${channelOptions}</select></label>
      <button type="button" class="btn-dark rp-apply" data-a="report">Terapkan</button>
    </div>`;

  if (!report) return filterBar + '<p class="sub">Memuat laporan…</p>';

  const card = (label, value, note = '') => `
    <div class="stat"><span class="stat-l">${label}</span><b>${value}</b>${note ? `<small>${note}</small>` : ''}</div>`;

  const topRows = report.top.map((row, index) => `
    <tr><td>${index + 1}</td><td>${escapeHtml(row.name)}</td><td>${row.qty}</td><td>${formatRupiah(row.revenue)}</td></tr>
  `).join('') || '<tr><td colspan="4">Belum ada data.</td></tr>';

  const selectedTx = selectedReportOrder();
  const noTx = 'Belum ada transaksi pada periode ini.';
  const txRows = report.orders
    .map((order) => orderRowHtml(order, { action: 'rp-open', selectedCode: selectedTx && selectedTx.code, showDate: true }))
    .join('') || `<p class="sub od-empty">${noTx}</p>`;

  return filterBar + `
    <div class="rp-stats">
      ${card('Omzet', formatRupiah(report.revenue))}
      ${card('Pesanan', report.count)}
      ${card('Online', formatRupiah(report.online.revenue), report.online.count + ' pesanan')}
      ${card('Offline', formatRupiah(report.offline.revenue), report.offline.count + ' pesanan')}
      ${card('Item terjual', report.items)}
    </div>

    <h2 class="l">Produk terlaris</h2>
    <div class="tw">
      <table>
        <tr><th>No.</th><th>Produk</th><th>Terjual</th><th>Pendapatan</th></tr>
        ${topRows}
      </table>
    </div>

    <h2 class="l">Transaksi</h2>
    <div class="split rp-split">
      <div class="lst">${txRows}</div>
      <div>${selectedTx ? renderOrderDetail(selectedTx, { readOnly: true }) : `<div class="od"><p class="sub">${noTx}</p></div>`}</div>
    </div>`;
}


/* ---- Aksi Admin (nilai data-a pada tombol) ---- */
const adminActions = {
  async tab(el) {
    admin.tab = el.dataset.v;
    saveAdminTab(admin.tab);
    clearPhotoQueue();
    admin.form = null;
    await loadAdminTabData();
    drawAdmin();
  },

  select(el) {
    admin.selectedCode = el.dataset.v;
    admin.receiptCode = null;
    drawAdmin();
  },

  receipt(el) {
    const code = el.dataset.v || selectedOrder().code;
    admin.receiptCode = admin.receiptCode === code ? null : code;
    drawAdmin();
  },

  'rp-open'(el) {
    admin.reportCode = el.dataset.v;
    admin.receiptCode = null;
    drawAdmin();
  },

  print() {
    printReceipt();
  },

  'ship-edit'() {
    admin.shipEditCode = selectedOrder().code;
    drawAdmin();
  },

  async ship() {
    const order = selectedOrder();
    const fee = $('#ship').value;
    if (fee === '') return showToast('Isi ongkir dulu', 2400);
    const updated = await staffApi(`orders/${order.id}/shipping`, 'POST', { fee: +fee });
    admin.shipEditCode = null;
    updateOrder(updated);
    showToast('Ongkir disimpan', 2400);
  },

  async verify() {
    const order = selectedOrder();
    updateOrder(await staffApi(`orders/${order.id}/verify`, 'POST'));
    showToast('Pembayaran diverifikasi', 2400);
  },

  /* Ubah status lewat dropdown. Tombolnya baru aktif kalau pilihan berbeda dari status sekarang. */
  async status() {
    const order = selectedOrder();
    const status = $('#st').value;
    if (status === order.status) return;

    if (status === 'dibatalkan' && !confirm('Batalkan pesanan ' + order.code + '? Stok akan dikembalikan bila sudah dikurangi.')) return;

    const updated = await staffApi(`orders/${order.id}/status`, 'POST', { status });
    updateOrder(updated);
    showToast(updated.status === 'selesai' ? 'Pesanan selesai dan dipindahkan ke tab Laporan' : 'Status diperbarui', 2800);
  },

  /* ---- Foto produk ---- */
  'photo-unq'(el) {
    const [removed] = admin.photoQueue.splice(+el.dataset.v, 1);
    if (removed) URL.revokeObjectURL(removed.url);
    drawAdmin();
  },

  async 'photo-del'(el) {
    if (!confirm('Hapus foto ini?')) return;
    replaceProduct(await staffApi(`photos/${el.dataset.v}`, 'DELETE'));
    drawAdmin();
    showToast('Foto dihapus', 2400);
  },

  /* ---- Form produk: tambah & edit ---- */
  'add-product'() {
    openProductForm(newProductForm());
  },

  'edit-product'(el) {
    const product = admin.products.find((p) => p.id === +el.dataset.v);
    if (product) openProductForm(productToForm(product));
  },

  /* ---- Promo & voucher ---- */
  'promo-edit'(el) {
    const voucher = admin.vouchers.find((v) => v.id === +el.dataset.v);
    if (!voucher) return;
    admin.voucherForm = voucherToForm(voucher);
    drawAdmin();
    const form = document.querySelector('.pm-frame');
    if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  'promo-cancel'() {
    admin.voucherForm = emptyVoucherForm();
    drawAdmin();
  },

  async 'promo-save'(el) {
    const f = admin.voucherForm;
    const code = f.code.trim().toUpperCase();
    const value = Number(f.value);

    if (!code) return showToast('Isi kode voucher', 2400);
    if (!(value > 0)) return showToast('Isi nilai potongan', 2400);
    if (f.type === 'persen' && value > 100) return showToast('Potongan persen maksimal 100', 2600);
    if (f.starts_at && f.ends_at && f.ends_at < f.starts_at) return showToast('Tanggal "Sampai" tidak boleh sebelum "Berlaku dari"', 2800);

    const payload = {
      code,
      type: f.type,
      value: Math.round(value),
      min_spend: Math.round(Number(f.min_spend) || 0),
      channel: f.channel,
      starts_at: f.starts_at || null,
      ends_at: f.ends_at || null,
      usage_limit: String(f.usage_limit).trim() === '' ? null : Math.round(Number(f.usage_limit)),
      is_active: !!f.is_active,
      is_public: !!f.is_public,
    };

    const editing = f.id !== null;
    el.disabled = true;
    try {
      if (editing) await staffApi(`vouchers/${f.id}`, 'PUT', payload);
      else await staffApi('vouchers', 'POST', payload);

      admin.vouchers = await staffApi('vouchers');
      admin.voucherForm = emptyVoucherForm();
      drawAdmin();
      showToast(editing ? 'Voucher diperbarui' : 'Voucher disimpan', 2400);
    } finally {
      el.disabled = false;
    }
  },

  async 'promo-toggle'(el) {
    const updated = await staffApi(`vouchers/${el.dataset.v}/toggle`, 'POST');
    admin.vouchers = await staffApi('vouchers');
    drawAdmin();
    showToast(updated.active ? 'Voucher diaktifkan' : 'Voucher dinonaktifkan', 2400);
  },

  async 'promo-delete'(el) {
    const voucher = admin.vouchers.find((v) => v.id === +el.dataset.v);
    if (!voucher) return;
    if (!confirm('Hapus voucher ' + voucher.code + ' secara permanen?')) return;

    await staffApi(`vouchers/${voucher.id}`, 'DELETE');
    if (admin.voucherForm.id === voucher.id) admin.voucherForm = emptyVoucherForm();
    admin.vouchers = await staffApi('vouchers');
    drawAdmin();
    showToast('Voucher dihapus', 2400);
  },

  async 'delete-product'(el) {
    const product = admin.products.find((p) => p.id === +el.dataset.v);
    if (!product) return;
    if (!confirm('Hapus produk "' + product.name + '" beserta semua varian dan fotonya secara permanen? Tindakan ini tidak bisa dibatalkan.')) return;

    await staffApi(`products/${product.id}`, 'DELETE');
    admin.products = await staffApi('products');
    drawAdmin();
    showToast('Produk dihapus', 2400);
  },

  'form-cancel'() {
    closeProductForm();
  },

  'vphoto-unq'(el) {
    const row = admin.form.variants[+el.dataset.v];
    if (row && row.preview) URL.revokeObjectURL(row.preview);
    if (row) { row.file = null; row.preview = null; }
    drawAdmin();
  },

  'variant-add'() {
    admin.form.variants.push({ color: '', size: '', stock: '', file: null, preview: null });
    drawAdmin();
  },

  'variant-del'(el) {
    const [removed] = admin.form.variants.splice(+el.dataset.v, 1);
    if (removed && removed.preview) URL.revokeObjectURL(removed.preview);
    // Varian yang sudah tersimpan baru benar-benar dihapus dari database saat form disimpan
    if (removed && removed.id) admin.form.removed.push(removed.id);
    drawAdmin();
  },

  async 'save-product'(el) {
    const form = admin.form;
    if (!form) return;

    const price = Number(form.price);
    const weight = Number(form.weight);
    if (!form.name.trim()) return showToast('Nama produk wajib diisi', 2400);
    if (!(price > 0)) return showToast('Isi harga produk', 2400);
    if (!(weight > 0)) return showToast('Isi berat produk (gram) untuk hitung ongkir', 2600);

    /* Baris varian baru yang kosong total dilewati; baris lain harus punya tipe dan jumlah. */
    const rows = form.variants.filter((v) => v.id || v.color.trim() || String(v.size).trim() || String(v.stock) !== '');
    if (!rows.length) return showToast('Tambahkan minimal satu varian', 2400);
    for (const row of rows) {
      if (!row.color.trim()) return showToast('Tipe varian wajib diisi', 2400);
      if (String(row.stock) === '' || Number(row.stock) < 0) return showToast('Isi jumlah stok tiap varian', 2400);
    }

    if (form.removed.length && !confirm('Hapus ' + form.removed.length + ' varian secara permanen dari database? Tindakan ini tidak bisa dibatalkan.')) return;

    const payload = {
      name: form.name.trim(),
      category: form.category,
      price,
      weight: Math.round(weight),
      material: form.material,
      description: form.description,
      swatch: form.swatch,
      variants: rows.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        color: v.color.trim(),
        size: isRingCategory(form.category) ? (String(v.size).trim() || null) : null,
        stock: Math.round(Number(v.stock)),
      })),
      deleted_variants: form.removed,
    };

    /* Kalau daftar produk dari server belum memuat bahan/deskripsi, jangan menimpanya dengan kosong. */
    const original = form.id !== null ? admin.products.find((p) => p.id === form.id) : null;
    if (original) {
      ['material', 'description', 'swatch'].forEach((key) => {
        if (!(key in original) && payload[key] === '') delete payload[key];
      });
    }

    el.disabled = true;
    try {
      const result = form.id !== null
        ? await staffApi(`products/${form.id}`, 'PUT', payload)
        : await staffApi('products', 'POST', payload);

      let productId = form.id ?? result?.id ?? result?.product?.id ?? result?.data?.id ?? null;

      if (admin.photoQueue.length) {
        if (productId === null) {
          /* Server tidak mengembalikan id: ambil produk terbaru dengan nama yang sama. */
          const list = await staffApi('products');
          const match = list.filter((p) => p.name === payload.name).sort((a, b) => b.id - a.id)[0];
          productId = match ? match.id : null;
        }

        if (productId !== null) {
          const formData = new FormData();
          admin.photoQueue.forEach((item) => formData.append('photos[]', item.file));
          try {
            await staffUpload(`products/${productId}/photos`, formData);
          } catch (error) {
            /* Produk sudah tersimpan; buka lagi mode edit supaya foto bisa dicoba ulang. */
            admin.products = await staffApi('products');
            const saved = admin.products.find((p) => p.id === productId);
            if (saved) admin.form = productToForm(saved);
            drawAdmin();
            throw new Error('Produk tersimpan, tetapi foto gagal diunggah. ' + error.message);
          }
        }
      }

      /* Foto per tipe: cocokkan baris varian dengan varian tersimpan, lalu unggah satu per satu. */
      const variantPhotos = form.variants.filter((row) => row.file);
      if (variantPhotos.length) {
        const list = await staffApi('products');
        const savedProduct = productId !== null
          ? list.find((p) => p.id === productId)
          : list.filter((p) => p.name === payload.name).sort((a, b) => b.id - a.id)[0];
        const norm = (value) => String(value ?? '').trim().toLowerCase();
        const failed = [];

        for (const row of variantPhotos) {
          const match = savedProduct && (row.id
            ? savedProduct.variants.find((v) => v.id === row.id)
            : savedProduct.variants.find((v) => norm(v.color) === norm(row.color) && norm(v.size) === norm(payload.variants.find((p) => norm(p.color) === norm(row.color))?.size)));
          if (!match) { failed.push(row.color); continue; }

          const formData = new FormData();
          formData.append('photo', row.file);
          try {
            await staffUpload(`variants/${match.id}/photo`, formData);
          } catch (error) {
            failed.push(row.color + ' (' + error.message + ')');
          }
        }

        if (failed.length) {
          admin.products = await staffApi('products');
          const reopened = admin.products.find((p) => savedProduct && p.id === savedProduct.id);
          if (reopened) admin.form = productToForm(reopened);
          drawAdmin();
          throw new Error('Produk tersimpan, tetapi foto gagal untuk tipe: ' + failed.join(', ') + '. Pilih ulang fotonya lalu simpan lagi.');
        }
      }

      const wasEditing = form.id !== null;
      clearPhotoQueue();
      admin.form = null;
      admin.products = await staffApi('products');
      drawAdmin();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(wasEditing ? 'Produk diperbarui' : 'Produk disimpan', 2400);
    } finally {
      el.disabled = false;
    }
  },

  async report() {
    const from = $('#rf').value;
    const to = $('#rt').value;
    if (!from || !to) return showToast('Isi tanggal "Dari" dan "Sampai" dulu', 2600);
    if (from > to) return showToast('Tanggal "Dari" tidak boleh setelah "Sampai"', 2600);

    admin.from = from;
    admin.to = to;
    admin.channel = $('#rch').value;
    admin.report = await loadReport();
    drawAdmin();
  },

};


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
  // Setelah bayar: tampilkan struk
  if (pos.receipt) {
    app.innerHTML = `
      <div class="receipt-wrap">
        <div class="hd">
          <div class="eb">Transaksi selesai</div>
          <h1>${escapeHtml(pos.receipt.code)}</h1>
          <div class="rule"></div>
        </div>
        ${renderReceipt(pos.receipt)}
        <div class="acts">
          <button class="btn" data-a="print">Cetak struk</button>
          <button class="btn pri" data-a="new">Transaksi baru</button>
        </div>
      </div>`;
    return;
  }

  app.innerHTML = `
    <h1 class="l">Kasir</h1>
    <div class="pos">
      <div>
        <input id="q" class="srch" placeholder="Cari produk atau kategori" value="${escapeHtml(pos.query)}">
        <div id="cats" class="cats"></div>
        <div id="res"></div>
      </div>
      <aside class="box" id="bill-panel">
        <div class="pos-head">
          <h2 class="l">Transaksi</h2>
          <button type="button" class="pos-more" data-a="to-products">+ Tambah barang</button>
        </div>
        <div id="bill"></div>
        <div id="vcbox"></div>
        <div class="fl">Pembayaran
          <select id="pay">
            <option value="tunai">Tunai</option>
            <option value="transfer">Transfer</option>
          </select>
        </div>
        <div class="fl" id="cashw">Uang diterima (Rp)<input id="cash" type="number" min="0"></div>
        <div class="sum"><span>Kembalian</span><b id="chg">-</b></div>
        <button class="btn pri block" id="go" data-a="pay">BAYAR</button>
      </aside>
    </div>

    <div class="pos-bar" id="pos-bar" hidden>
      <span id="pos-bar-info"></span>
      <button type="button" class="pos-bar-btn" data-a="to-bill">Lihat transaksi</button>
    </div>`;

  renderPosCats();
  renderPosResults();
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
    .map((category) => `<button type="button" class="cat ${pos.category === category ? 'on' : ''}" data-a="cat" data-v="${escapeHtml(category)}">${categoryLabel(category)}</button>`)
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
  return `<span class="pcard-ph" role="img" aria-label="Foto belum tersedia" style="flex-direction:column;gap:6px;background:#ece3d3;color:#9a8d78;font-size:.62rem;letter-spacing:.08em;text-transform:uppercase;text-align:center">
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 9"/></svg>
    <span>Foto belum tersedia</span>
  </span>`;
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

    product.variants.forEach((variant) => {
      const inCategory = query || product.category === pos.category;
      const variantText = variantLabel(variant.color, variant.size).toLowerCase();
      if (!inCategory || !(productMatch || variantText.includes(query))) return;

      const chosen = inBill.get(String(variant.id)) || 0;
      const left = variant.stock - chosen;
      const note = !variant.stock ? 'Stok habis' : left <= 0 ? 'Semua di transaksi' : `Sisa ${left}`;
      const tag = !variant.stock ? '<span class="pcard-tag">Habis</span>' : chosen ? `<span class="pcard-tag on">${chosen}</span>` : '';

      cards.push(`
        <button type="button" class="pcard" data-a="add" data-p="${product.id}" data-v="${variant.id}" ${left > 0 ? '' : `disabled title="${note}"`}>
          <span class="pcard-img">${posThumb(product, variant)}${tag}</span>
          <span class="pcard-name">${escapeHtml(product.name)}</span>
          <span class="pcard-var">${variantLabel(variant.color, variant.size)}</span>
          <span class="pcard-price">${formatRupiah(product.price)}</span>
          <span class="pcard-meta">${note}</span>
        </button>`);
    });
  });

  $('#res').innerHTML = cards.length
    ? `<div class="pgrid">${cards.join('')}</div>`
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

function renderVoucherBox() {
  const box = $('#vcbox');
  if (!box) return;

  box.innerHTML = pos.voucher
    ? `<div class="pos-vc on">
         <span>Voucher <b>${escapeHtml(pos.voucher.code)}</b> · ${pos.voucher.type === 'persen' ? pos.voucher.value + '%' : formatRupiah(pos.voucher.value)}</span>
         <button type="button" class="pm-link del" data-a="vc-remove">Lepas</button>
       </div>`
    : `<div class="fl">Voucher
         <div class="pos-vc">
           <input id="vc" class="pf-up" type="text" maxlength="30" autocomplete="off" placeholder="Kode voucher">
           <button type="button" class="btn" data-a="vc-apply">Pakai</button>
         </div>
       </div>`;
}

function renderBill() {
  const subtotal = pos.bill.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = posDiscount(subtotal);
  const total = subtotal - discount;
  const payment = $('#pay').value;
  const cash = +$('#cash').value || 0;

  const rows = pos.bill.map((item, index) => `
    <div class="sum">
      <span>${escapeHtml(item.name)}<br><small>${variantLabel(item.color, item.size)} · ${formatRupiah(item.price)}</small></span>
      <span class="qty">
        <button data-a="qty" data-x="${index}" data-d="-1">−</button>${item.qty}<button data-a="qty" data-x="${index}" data-d="1">+</button>
      </span>
    </div>
  `).join('') || '<p class="sub">Belum ada item. Pilih produk di sebelah kiri.</p>';

  let voucherRows = '';
  if (pos.voucher && discount) {
    voucherRows = `<div class="sum"><span>Subtotal</span><span>${formatRupiah(subtotal)}</span></div>
      <div class="sum"><span>Diskon (${escapeHtml(pos.voucher.code)})</span><span>−${formatRupiah(discount)}</span></div>`;
  } else if (pos.voucher && subtotal) {
    voucherRows = `<p class="sub small">Voucher ${escapeHtml(pos.voucher.code)} butuh minimal belanja ${formatRupiah(pos.voucher.minSpend)}.</p>`;
  }

  $('#bill').innerHTML = rows + voucherRows + `<div class="sum t"><span>Total</span><span>${formatRupiah(total)}</span></div>`;

  const isCash = payment === 'tunai';
  $('#cashw').style.display = isCash ? '' : 'none';
  $('#chg').textContent = isCash && total && cash >= total ? formatRupiah(cash - total) : '-';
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

  add(el) {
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
        lines: pos.bill.map((item) => ({ variantId: item.variantId, qty: item.qty })),
        pay: payment,
        cash: payment === 'tunai' ? +$('#cash').value : null,
        voucher: pos.voucher ? pos.voucher.code : null,
      });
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

  const actions = PAGE === 'admin' ? adminActions : posActions;
  const handler = actions[el.dataset.a];
  if (handler) safely(() => handler(el));
});

document.addEventListener('change', (event) => {
  const el = event.target;

  // Admin: simpan stok begitu angka diubah
  if (el.dataset.a === 'stock') {
    safely(async () => {
      await staffApi(`variants/${el.dataset.v}/stock`, 'POST', { stock: +el.value });
      showToast('Stok disimpan', 2400);
    });
  }

  // Admin: tombol "Ubah Status" aktif hanya kalau pilihan beda dari status sekarang
  if (el.id === 'st') {
    const order = selectedOrder();
    const button = $('#st-go');
    if (order && button) button.disabled = el.value === order.status;
  }

  // Admin: ganti kategori produk -> label kolom varian (Varian / Ukuran) ikut berubah
  if (el.dataset.f === 'category' && admin.form) {
    admin.form.category = el.value;
    drawAdmin();
  }

  // Admin: ganti jenis voucher (nominal/persen) -> gambar ulang supaya label & batas nilai ikut berubah
  if (el.dataset.pf === 'type' && admin.voucherForm) {
    admin.voucherForm.type = el.value;
    drawAdmin();
  }

  // Admin: foto dipilih lewat dialog berkas
  if (el.id === 'pfile') queuePhotos(Array.from(el.files));
  if (el.dataset.vfile !== undefined && admin.form) {
    setVariantPhoto(+el.dataset.vfile, el.files[0]);
    el.value = '';
  }

  // Kasir: ganti metode bayar
  if (el.id === 'pay') renderBill();
});

document.addEventListener('input', (event) => {
  // Admin: isi form voucher disimpan ke state supaya tidak hilang saat tampilan digambar ulang
  if (admin.voucherForm && event.target.dataset && event.target.dataset.pf) {
    const input = event.target;
    admin.voucherForm[input.dataset.pf] = input.type === 'checkbox' ? input.checked : input.value;
  }

  // Admin: simpan isi form produk ke state supaya tidak hilang saat tampilan digambar ulang
  const field = event.target;
  if (admin.form && field.dataset) {
    if (field.dataset.f) admin.form[field.dataset.f] = field.value;
    if (field.dataset.vr !== undefined) admin.form.variants[+field.dataset.vr][field.dataset.vf] = field.value;
  }

  // Kasir: pencarian produk dan input uang diterima
  if (event.target.id === 'q') {
    pos.query = event.target.value;
    renderPosResults();
  }
  if (event.target.id === 'cash') renderBill();
});


/* Admin: seret foto ke kotak unggah */
document.addEventListener('dragover', (event) => {
  const zone = event.target.closest && event.target.closest('.dz');
  if (!zone) return;
  event.preventDefault();
  zone.classList.add('over');
});

document.addEventListener('dragleave', (event) => {
  const zone = event.target.closest && event.target.closest('.dz');
  if (zone) zone.classList.remove('over');
});

document.addEventListener('drop', (event) => {
  const zone = event.target.closest && event.target.closest('.dz');
  if (!zone) return;
  event.preventDefault();
  zone.classList.remove('over');
  queuePhotos(Array.from(event.dataTransfer.files));
});


/* ===== Mulai ===== */
safely(async () => {
  if (PAGE === 'admin') {
    // Pesanan selalu dimuat dulu karena jumlahnya tampil sebagai badge di tab
    admin.orders = await staffApi('orders');
    admin.tab = savedAdminTab();
    if (admin.tab !== 'orders') await loadAdminTabData();
    drawAdmin();
  } else {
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