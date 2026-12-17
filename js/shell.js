/* ============================================================
 * shell.js — Kerangka tampilan: navbar kantor (menu RBAC, "Lainnya"
 * bila > 7), navbar publik, header & navigasi bawah sopir, akun,
 * status jaringan, pemasangan PWA, dan proses boot aplikasi.
 * ============================================================ */
var MENU = {
  dashboard: { l: 'Dashboard', i: 'rumah' }, peta: { l: 'Peta Live', i: 'peta' }, order: { l: 'Order', i: 'order' },
  keuangan: { l: 'Keuangan', i: 'dompet' }, invoice: { l: 'Invoice', i: 'struk' }, kas: { l: 'Buku Kas', i: 'uang' },
  laporan: { l: 'Laporan', i: 'laporan' }, master: { l: 'Master Data', i: 'database' }, persetujuan: { l: 'Persetujuan', i: 'lencana' },
  pengaturan: { l: 'Pengaturan', i: 'pengaturan' }, audit: { l: 'Audit Log', i: 'riwayat' },
  tugas: { l: 'Tugas', i: 'order' }, 'peta-sopir': { l: 'Peta', i: 'peta' }, kamera: { l: 'Kamera', i: 'kamera' }, 'biaya-sopir': { l: 'Biaya', i: 'struk' }, profil: { l: 'Profil', i: 'profil' }
};
var BADGE_MENU = { persetujuan: 'persetujuan', keuangan: 'keuangan', invoice: 'invoice', order: 'order' };

var Shell = {
  jenis: null, aktif: null, pasangPWA: null,
  logo: function (gelap) { var n = (Sesi.boot && Sesi.boot.set && Sesi.boot.set.nama_perusahaan) || (window.PUB && PUB.set && PUB.set.nama_perusahaan) || ''; return '<a href="#/" class="logo"><span class="kotak' + (gelap ? ' gelap' : '') + '">' + ik('truk') + '</span><span class="merek"><b>PT. Mega Corindo Asia</b><small>Logistic and Transportation</small></span></a>'; },
  pasang: function (jenis, id) {
    var nav = $('#nav'), bawah = $('#navBawah');
    document.body.classList.toggle('punya-nav-bawah', jenis === 'kantor' || jenis === 'sopir');
    document.body.dataset.shell = jenis;
    if (jenis === 'polos') { nav.innerHTML = ''; bawah.innerHTML = ''; this.jenis = jenis; return; }
    if (this.jenis !== jenis || jenis === 'kantor' && this._menuHash !== this.hashMenu()) {
      this.jenis = jenis;
      nav.innerHTML = jenis === 'kantor' ? this.navKantor() : jenis === 'sopir' ? '' : this.navPublik();
      bawah.innerHTML = jenis === 'kantor' ? this.bawahKantor() : jenis === 'sopir' ? this.bawahSopir() : '';
      this._menuHash = this.hashMenu();
    }
    this.tandai(id);
  },
  hashMenu: function () { return Sesi.boot ? Sesi.boot.menu.join(',') + JSON.stringify(Sesi.boot.badge || {}) + Sesi.boot.me.nama : ''; },
  gambarUlang: function () { this.jenis = null; if (Router.rute) this.pasang(document.body.dataset.shell, Router.rute.id); },
  tandai: function (id) {
    var peta = { 'order-baru': 'order', 'order-detail': 'order', 'invoice-detail': 'invoice', 'tugas-detail': 'tugas', pod: 'kamera' };
    var m = peta[id] || id;
    $$('.menu a, .nav-bawah a, .dropdown a[data-m]').forEach(function (a) { a.classList.toggle('aktif', a.dataset.m === m); });
    var lain = $('.menu .lain'); if (lain) lain.classList.toggle('aktif', !!$('.dropdown a.aktif[data-m]'));
  },
  badge: function (m) { var b = Sesi.boot && Sesi.boot.badge, k = BADGE_MENU[m]; var n = b && k ? b[k] : 0; return n ? '<span class="lencana-mini">' + n + '</span>' : ''; },
  navKantor: function () {
    var menu = (Sesi.boot && Sesi.boot.menu) || [], utama = menu.length > 7 ? menu.slice(0, 6) : menu, lain = menu.length > 7 ? menu.slice(6) : [];
    var me = (Sesi.boot && Sesi.boot.me) || {}, adaBadge = Sesi.boot && Sesi.boot.badge && (Sesi.boot.badge.persetujuan || Sesi.boot.badge.keuangan);
    return '<div class="wadah">' + this.logo() +
      '<nav class="menu" aria-label="Menu utama">' + utama.map(function (m) { return '<a href="#/' + m + '" data-m="' + m + '">' + MENU[m].l + Shell.badge(m) + '</a>'; }).join('') +
      (lain.length ? '<div class="relatif"><button class="lain" data-aksi-shell="lainnya" aria-haspopup="true">Lainnya ' + ik('chevBawah', 'sm') + '</button><div class="dropdown" id="ddLain" hidden>' + lain.map(function (m) { return '<a href="#/' + m + '" data-m="' + m + '">' + ik(MENU[m].i) + MENU[m].l + Shell.badge(m) + '</a>'; }).join('') + '</div></div>' : '') + '</nav>' +
      '<div class="nav-kanan"><button class="ikon-btn sembunyi-hp" data-aksi-shell="cari" aria-label="Cari order">' + ik('cari') + '</button>' +
      '<a class="ikon-btn" href="#/' + (Sesi.punya('persetujuan') ? 'persetujuan' : Sesi.punya('keuangan') ? 'keuangan?tab=verifikasi' : 'order') + '" aria-label="Notifikasi">' + ik('lonceng') + (adaBadge ? '<span class="titik"></span>' : '') + '</a>' +
      '<div class="relatif"><button class="avatar" data-aksi-shell="akun" aria-label="Akun">' + esc(inisial(me.nama)) + '</button><div class="dropdown" id="ddAkun" hidden>' +
      '<div style="padding:10px 12px"><div class="tebal">' + esc(me.nama || '') + '</div><div class="mini mut">' + esc(me.peran || '') + (me.darurat ? ' · akses darurat' : '') + '</div></div><div class="pemisah"></div>' +
      '<button data-aksi-shell="sandi">' + ik('kunci') + 'Ubah kata sandi</button>' + (Shell.pasangPWA ? '<button data-aksi-shell="pasang">' + ik('hp') + 'Pasang aplikasi</button>' : '') +
      '<button data-aksi-shell="segarkan">' + ik('segarkan') + 'Segarkan data</button><button data-aksi-shell="keluarSemua">' + ik('perisai') + 'Keluar dari semua perangkat</button><div class="pemisah"></div><button data-aksi-shell="keluar">' + ik('keluar') + 'Keluar</button></div></div></div></div>';
  },
  bawahKantor: function () {
    var menu = (Sesi.boot && Sesi.boot.menu) || [], pilih = ['dashboard', 'peta', 'order', menu.indexOf('keuangan') >= 0 ? 'keuangan' : 'invoice'].filter(function (m) { return menu.indexOf(m) >= 0; });
    return pilih.map(function (m) { return '<a href="#/' + m + '" data-m="' + m + '">' + ik(MENU[m].i) + '<span>' + MENU[m].l.replace(' Live', '') + '</span>' + Shell.badge(m) + '</a>'; }).join('') +
      '<a href="#" data-aksi-shell="menuHp">' + ik('menu') + '<span>Menu</span></a>';
  },
  bawahSopir: function () {
    return ['tugas', 'peta-sopir', 'kamera', 'biaya-sopir', 'profil'].map(function (m) {
      if (m === 'kamera') return '<a href="#/kamera" data-m="kamera" class="tengah-btn" aria-label="Kamera & POD"><span class="bulat">' + ik('kamera') + '</span></a>';
      return '<a href="#/' + m + '" data-m="' + m + '">' + ik(MENU[m].i) + '<span>' + MENU[m].l + '</span></a>';
    }).join('');
  },
  navPublik: function () {
    var masuk = API.token ? '<a class="btn utama kecil" href="#/' + Router.bawaan() + '">Buka Aplikasi ' + ik('kanan', 'sm') + '</a>' : '<a class="btn garis kecil hanya-hp" href="#/masuk">Masuk</a><a class="btn garis sembunyi-hp" href="#/masuk">Masuk</a><a class="btn utama sembunyi-hp" href="#/?ke=penawaran">Minta Penawaran</a>';
    return '<div class="wadah">' + this.logo() + '<nav class="menu" aria-label="Menu publik"><a href="#/" data-m="beranda">Beranda</a><a href="#/?ke=layanan" data-m="layanan">Layanan</a><a href="#/?ke=armada" data-m="armada">Armada</a><a href="#/lacak" data-m="lacak">Lacak Kiriman</a><a href="#/?ke=tentang" data-m="tentang">Tentang</a></nav>' +
      '<div class="nav-kanan"><a class="ikon-btn" href="#/lacak" aria-label="Lacak kiriman">' + ik('cari') + '</a>' + masuk + '</div></div>';
  },
  statusJaringan: function (ok) { var el = $('#offline'); if (el) el.hidden = ok !== false && navigator.onLine !== false; }
};

/* ---------- aksi shell */
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-aksi-shell]');
  $$('.dropdown').forEach(function (d) { if (!t || !d.parentNode.contains(t)) d.hidden = true; });
  if (!t) return;
  var a = t.dataset.aksiShell; e.preventDefault();
  if (a === 'akun') { var d = $('#ddAkun'); d.hidden = !d.hidden; }
  if (a === 'lainnya') { var d2 = $('#ddLain'); d2.hidden = !d2.hidden; }
  if (a === 'keluar') Sesi.keluar();
  if (a === 'keluarSemua') konfirmasi('Keluar dari semua perangkat?', 'Semua sesi aktif akun Anda akan diakhiri.').then(function (ya) { if (ya) T('auth.keluarSemua').then(function () { Sesi.keluar(); }); });
  if (a === 'segarkan') T('sys.segarkan').then(function () { Data.hapusSemua(); toast('Data dimuat ulang dari database.', 'ok'); Sesi.muatBoot().then(function () { Shell.gambarUlang(); Router.tampilkan(); }); }).catch(function (er) { toast(pesanGalat(er), 'galat'); });
  if (a === 'sandi') formUbahSandi();
  if (a === 'pasang') pasangAplikasi();
  if (a === 'cari') cariGlobal();
  if (a === 'menuHp') menuHp();
});
function menuHp() {
  var menu = (Sesi.boot && Sesi.boot.menu) || [], me = Sesi.boot.me;
  var m = modal({ judul: 'Menu', isi: '<div class="baris" style="margin-bottom:6px"><span class="avatar">' + esc(inisial(me.nama)) + '</span><div><div class="tebal">' + esc(me.nama) + '</div><div class="mini mut">' + esc(me.peran) + '</div></div></div><div class="g2 tetap2" style="grid-template-columns:1fr 1fr">' +
    menu.map(function (x) { return '<a class="ra" href="#/' + x + '" data-tutup>' + ik(MENU[x].i) + '<span class="isi">' + MENU[x].l + '</span>' + Shell.badge(x) + '</a>'; }).join('') + '</div>' +
    '<div class="baris"><button class="btn penuh" data-aksi-shell="sandi" data-tutup>' + ik('kunci') + 'Ubah sandi</button><button class="btn penuh garis-merah" data-aksi-shell="keluar" data-tutup>' + ik('keluar') + 'Keluar</button></div>', kaki: false });
  return m;
}
function formUbahSandi() {
  var m = modal({ judul: 'Ubah kata sandi', ukuran: 'sempit', isi: '<form class="formulir" id="fSandi">' + isian('Sandi lama', '<input class="input" type="password" name="lama" autocomplete="current-password" required>') + isian('Sandi baru (min. 8 karakter)', '<input class="input" type="password" name="baru" autocomplete="new-password" minlength="8" required>') + '</form>',
    kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bSandi">Simpan</button>' });
  $('#bSandi', m.el).onclick = function () { var f = $('#fSandi', m.el); sibuk(this, T('auth.ubahSandi', bacaForm(f)).then(function (r) { m.tutup(); toast('Kata sandi diubah.', 'ok'); if (r && r.keluar) Sesi.keluar(); }).catch(function (er) { tampilGalat(f, er); toast(pesanGalat(er), 'galat'); })); };
}
function cariGlobal() {
  var m = modal({ judul: 'Cari order', ukuran: 'sempit', isi: '<div class="cari">' + ik('cari') + '<input class="input" id="cariG" placeholder="No. order, pelanggan, nopol, sopir…"></div><div id="hasilG" class="daftar"></div>', kaki: false });
  var inpEl = $('#cariG', m.el), hasil = $('#hasilG', m.el);
  inpEl.oninput = debounce(function () {
    var q = inpEl.value.trim().toLowerCase(); if (q.length < 2) { hasil.innerHTML = ''; return; }
    Q('order.list', {}).then(function (rows) {
      var f = rows.filter(function (o) { return (o.no_order + ' ' + o.pelanggan + ' ' + o.nopol + ' ' + o.sopir + ' ' + o.kota_asal + ' ' + o.kota_tujuan).toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
      hasil.innerHTML = f.length ? f.map(function (o) { return '<a class="item" href="#/order-detail/' + esc(o.no_order) + '" data-tutup><div class="isi"><div class="judul">' + esc(o.no_order) + ' · ' + esc(o.pelanggan) + '</div><div class="sub">' + esc(o.kota_asal + ' → ' + o.kota_tujuan) + ' · ' + esc(o.nopol || '-') + '</div></div>' + chipStatus(o.status) + '</a>'; }).join('') : kosong('Tidak ada hasil');
    });
  }, 200);
}

/* ---------- PWA */
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); Shell.pasangPWA = e; if (Shell.jenis === 'kantor') Shell.gambarUlang(); });
function pasangAplikasi() {
  if (Shell.pasangPWA) { Shell.pasangPWA.prompt(); Shell.pasangPWA.userChoice.then(function () { Shell.pasangPWA = null; Shell.gambarUlang(); }); }
  else modal({ judul: 'Pasang di layar utama', ukuran: 'sempit', isi: '<p class="mut"><b>Android (Chrome):</b> menu ⋮ → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</p><p class="mut"><b>iPhone (Safari):</b> tombol Bagikan → <b>Tambahkan ke Layar Utama</b>.</p>' });
}

/* ============================================================
 * BOOT APLIKASI — F5 dengan sesi aktif: 0 menunggu (turbo2 §4.3)
 * ============================================================ */
function mulaiAplikasi() {
  window.addEventListener('online', function () { Shell.statusJaringan(true); if (window.Antrean) Antrean.kirim(); });
  window.addEventListener('offline', function () { Shell.statusJaringan(false); });
  Shell.statusJaringan(true);
  if (DEMO_MODE) { var b = $('#bannerDemo'); if (b) b.hidden = false; }
  API.hangatkan('buka');
  var punyaSesi = Sesi.muatToken(), bootLama = punyaSesi ? Sesi.bootTersimpan() : null;
  var lanjut = function () {
    if (punyaSesi && bootLama) {
      Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Router.tampilkan();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        Data.c[Data.kunci('auth.boot', {})] = { d: b, t: Date.now(), h: hashData(b) };
        if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); Shell.gambarUlang(); }
        pascaBoot();
      }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      pascaBoot();
    } else if (punyaSesi) {
      Sesi.muatBoot().then(function () { Router.tampilkan(); pascaBoot(); }).catch(function (er) { if (er.code === 'AUTH_REQUIRED' || er.code === 'JARINGAN' && !bootLama) { if (er.code === 'AUTH_REQUIRED') Sesi.hapus(); } Router.tampilkan(); });
    } else Router.tampilkan();
  };
  if (DEMO_MODE) window.DEMO.siap().then(lanjut, function (er) { console.error(er); $('#isi').innerHTML = '<div class="wadah halaman"><div class="kartu kosong">Mode demo gagal dimuat: ' + esc(er.message) + '</div></div>'; });
  else lanjut();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(function () { });
}
var _pasca = false;
function pascaBoot() {
  if (_pasca || !Sesi.boot) return; _pasca = true;
  if (Sesi.peran === 'Sopir') { if (window.GPS) GPS.mulai(); if (window.Antrean) Antrean.kirim(); return; }
  /* prefetch saat idle: data 4 menu teratas milik peran */
  var daftar = [];
  (Sesi.boot.menu || []).slice(0, 5).forEach(function (m) { var d = Halaman[m]; if (d && d.muat) daftar = daftar.concat(d.muat({}, [])); });
  Data.prefetch(daftar);
  /* polling adaptif: badge & data latar (hanya saat tab terlihat) */
  var terakhirAktif = Date.now();
  ['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { terakhirAktif = Date.now(); }, { passive: true }); });
  (function cek() {
    var jedaMs = Date.now() - terakhirAktif > 120000 ? 180000 : 60000;
    setTimeout(function () { if (document.visibilityState === 'visible' && API.token && Sesi.kantor()) { Q('auth.boot', {}, { ttl: 50000 }).then(function (b) { if (b && hashData(b.badge) !== hashData(Sesi.boot.badge)) { Sesi.terapkanBoot(b); Shell.gambarUlang(); } }).catch(function () { }); } cek(); }, jedaMs);
  })();
}
document.addEventListener('DOMContentLoaded', mulaiAplikasi);
