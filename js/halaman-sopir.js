/* ============================================================
 * halaman-sopir.js — Aplikasi sopir (PWA ponsel): tugas, tombol status
 *   besar + geofence, GPS tiap 30 menit + saat ubah status, antrean
 *   offline IndexedDB (aman dikirim ulang, idempoten), kamera & POD
 *   dengan tanda tangan, catat biaya, peta, profil.
 * ============================================================ */
var SP = ['Sopir'];
var TOMBOL_STATUS = {
  'Terkonfirmasi': { ke: 'Menuju Lokasi Muat', l: 'Mulai ke Lokasi Muat', i: 'navigasi' },
  'Menuju Lokasi Muat': { ke: 'Proses Muat', l: 'Tiba di Lokasi Muat', i: 'lokasi' },
  'Proses Muat': { ke: 'Dalam Perjalanan', l: 'Selesai Muat, Berangkat', i: 'truk' },
  'Dalam Perjalanan': { ke: 'Tiba/Bongkar', l: 'Tiba di Lokasi Bongkar', i: 'lokasi' },
  'Tiba/Bongkar': { ke: 'Selesai (POD)', l: 'Serah Terima (POD)', i: 'ttd', pod: true }
};
var AKTIF_GPS = ['Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar'];

/* ---------- antrean offline (IndexedDB, cadangan localStorage) */
var Antrean = {
  db: null, n: 0, jalan: false,
  buka: function () {
    if (this.db) return Promise.resolve(this.db);
    var self = this;
    return new Promise(function (ok) {
      try { var r = indexedDB.open('megacorindo', 1); r.onupgradeneeded = function () { r.result.createObjectStore('antre', { keyPath: 'id' }); }; r.onsuccess = function () { self.db = r.result; ok(self.db); }; r.onerror = function () { ok(null); }; } catch (e) { ok(null); }
    });
  },
  semua: function () { return this.buka().then(function (db) { if (!db) { try { return JSON.parse(localStorage.getItem('ak_antre') || '[]'); } catch (e) { return []; } } return new Promise(function (ok) { var t = db.transaction('antre').objectStore('antre').getAll(); t.onsuccess = function () { ok((t.result || []).sort(function (a, b) { return a.t - b.t; })); }; t.onerror = function () { ok([]); }; }); }); },
  tambah: function (item) { item.id = item.id || idUnik(); item.t = item.t || Date.now(); var self = this; return this.buka().then(function (db) { if (!db) { return self.semua().then(function (a) { a.push(item); localStorage.setItem('ak_antre', JSON.stringify(a)); }); } return new Promise(function (ok) { var tx = db.transaction('antre', 'readwrite'); tx.objectStore('antre').put(item); tx.oncomplete = ok; tx.onerror = ok; }); }).then(function () { return self.hitung(); }); },
  hapus: function (id) { var self = this; return this.buka().then(function (db) { if (!db) return self.semua().then(function (a) { localStorage.setItem('ak_antre', JSON.stringify(a.filter(function (x) { return x.id !== id; }))); }); return new Promise(function (ok) { var tx = db.transaction('antre', 'readwrite'); tx.objectStore('antre').delete(id); tx.oncomplete = ok; tx.onerror = ok; }); }); },
  hitung: function () { var self = this; return this.semua().then(function (a) { self.n = a.length; SopirUI.indikator(); return a.length; }); },
  /* kirim berurutan: titik GPS digabung jadi satu permintaan */
  kirim: function () {
    var self = this; if (this.jalan || !API.token) return Promise.resolve(); this.jalan = true;
    return this.semua().then(function (a) {
      var gps = a.filter(function (x) { return x.action === 'gps.kirim'; }), lain = a.filter(function (x) { return x.action !== 'gps.kirim'; });
      var rantai = Promise.resolve();
      lain.forEach(function (it) {
        rantai = rantai.then(function () {
          return API.panggil(it.action, it.payload, { diam: true }).then(function () { return self.hapus(it.id); }, function (er) {
            if (er.code === 'JARINGAN' || er.code === 'SERVER_BUSY') throw er;          // berhenti, coba lagi nanti
            if (er.code === 'GEOFENCE' && it.action === 'sopir.status') { it.payload.alasan = 'Dikirim offline (di luar radius)'; return API.panggil(it.action, it.payload, { diam: true }).catch(function () { }).then(function () { return self.hapus(it.id); }); }
            toast('Data tertunda ditolak server: ' + er.message, 'peringatan', 7000); return self.hapus(it.id);
          });
        });
      });
      if (gps.length) rantai = rantai.then(function () {
        var titik = gps.reduce(function (s, x) { return s.concat(x.payload.titik); }, []);
        return API.panggil('gps.kirim', { titik: titik, _idem: 'g' + gps[0].id }, { diam: true }).then(function (r) { GPS.terakhirKirim = Date.now(); GPS.aktif = r.aktif; localStorage.setItem('ak_gps_terkirim', String(GPS.terakhirKirim)); return Promise.all(gps.map(function (x) { return self.hapus(x.id); })); });
      });
      return rantai;
    }).catch(function () { }).then(function () { self.jalan = false; return self.hitung(); }).then(function (n) { if (!n) Data.prefetch([['sopir.tugas', {}]], true); });
  }
};

/* ---------- GPS (F-GPS-01..03, 09) */
var GPS = {
  cekIzin: function () { var self = this; try { if (navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(function (r) { self.izin = r.state; r.onchange = function () { self.izin = r.state; }; }).catch(function () { }); } catch (e) { } },
  timer: null, aktif: false, izin: null, terakhir: null, terakhirKirim: Number(localStorage.getItem('ak_gps_terkirim') || 0), galat: '',
  intervalMs: function () { return Math.max(1, Number((Sesi.boot && Sesi.boot.set && Sesi.boot.set.interval_gps_menit) || 30)) * 60000; },
  adaAktif: function () { var t = SopirUI.tugasCache(); return !!(t && t.tugas && t.tugas.some(function (x) { return AKTIF_GPS.indexOf(x.status) >= 0; })); },
  ambil: function (batasMs) {
    var self = this;
    return new Promise(function (ok) {
      if (!navigator.geolocation) { self.galat = 'Perangkat tidak mendukung GPS'; return ok(null); }
      navigator.geolocation.getCurrentPosition(function (p) {
        self.galat = ''; self.izin = 'granted';
        self.terakhir = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy), spd: p.coords.speed ? Math.round(p.coords.speed * 3.6) : 0, t: new Date(p.timestamp || Date.now()).toISOString() };
        ok(self.terakhir);
      }, function (er) { self.galat = er.code === 1 ? 'Izin lokasi ditolak' : er.code === 2 ? 'GPS mati / sinyal lemah' : 'GPS tidak merespons'; if (er.code === 1) self.izin = 'denied'; SopirUI.indikator(); ok(null); }, { enableHighAccuracy: true, timeout: batasMs || 15000, maximumAge: 60000 });
    });
  },
  baterai: function () { return navigator.getBattery ? navigator.getBattery().then(function (b) { return Math.round(b.level * 100); }).catch(function () { return null; }) : Promise.resolve(null); },
  kirimTitik: function (sumber) {
    var self = this;
    return Promise.all([this.ambil(), this.baterai()]).then(function (h) {
      var p = h[0]; if (!p) return null;
      p.src = sumber || 'Interval'; if (h[1] !== null) p.bat = h[1];
      return Antrean.tambah({ action: 'gps.kirim', payload: { titik: [p] } }).then(function () { if (navigator.onLine !== false) return Antrean.kirim(); }).then(function () { SopirUI.indikator(); return p; });
    });
  },
  mulai: function () {
    var self = this; clearInterval(this.timer);
    if (!this.adaAktif()) { this.aktif = false; SopirUI.indikator(); return; }   // F-GPS-03: berhenti bila tidak ada order aktif
    this.aktif = true;
    var cek = function () { if (!self.adaAktif()) { self.berhenti(); return; } if (Date.now() - self.terakhirKirim >= self.intervalMs() - 30000) self.kirimTitik('Interval'); };
    this.timer = setInterval(cek, 60000); cek(); SopirUI.indikator();
  },
  berhenti: function () { clearInterval(this.timer); this.timer = null; this.aktif = false; SopirUI.indikator(); }
};
GPS.cekIzin();
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Sesi.peran === 'Sopir') { Antrean.kirim(); if (GPS.aktif && Date.now() - GPS.terakhirKirim >= GPS.intervalMs()) GPS.kirimTitik('Interval'); } });

/* ---------- UI bersama sopir */
var SopirUI = {
  tugasCache: function () { try { return JSON.parse(localStorage.getItem('ak_tugas') || 'null'); } catch (e) { return null; } },
  muatTugas: function () {
    var lama = this.tugasCache();
    var p = Q('sopir.tugas', {}).then(function (d) { try { localStorage.setItem('ak_tugas', JSON.stringify(d)); } catch (e) { } if (!GPS.aktif && GPS.adaAktif()) GPS.mulai(); return d; });
    return lama && navigator.onLine === false ? Promise.resolve(lama) : p.catch(function (er) { if (lama) return lama; throw er; });
  },
  ubahLokal: function (no, status) { var d = this.tugasCache(); if (!d) return; d.tugas.forEach(function (t) { if (t.no_order === no) { t.status = status; t.berikut = URUT_STATUS[URUT_STATUS.indexOf(status) + 1] || ''; t.jejak = (t.jejak || []).concat([{ s: status, t: new Date().toISOString() }]); } }); localStorage.setItem('ak_tugas', JSON.stringify(d)); },
  kepala: function (judul, sub, kanan) {
    return '<div class="sopir-atas"><div class="wadah"><div class="baris antara nowrap"><div class="baris nowrap"><span class="kotak-ikon bulat" style="width:52px;height:52px">' + ik('truk', 'lg') + '</span><div><h2 style="font-size:24px;font-weight:800">' + judul + '</h2><div class="mut kecil">' + (sub || 'PT. Mega Corindo Asia · Sopir') + '</div></div></div>' + (kanan || '<a class="ikon-btn" href="#/profil" style="border:1px solid var(--border-hi)" aria-label="Profil">' + ik('lonceng') + '</a>') + '</div>' +
      '<div class="baris rapat" style="margin-top:14px" id="indGps"></div></div></div>';
  },
  indikator: function () {
    var el = $('#indGps'); if (!el) return;
    var gps = GPS.galat ? '<span class="status-gps mati"><span class="bulat"></span>' + esc(GPS.galat) + '</span>' : GPS.aktif ? '<span class="status-gps"><span class="bulat"></span>GPS aktif · ' + (GPS.terakhirKirim ? 'terkirim ' + jam(new Date(GPS.terakhirKirim)) : 'menunggu') + '</span>' : '<span class="status-gps" style="opacity:.7"><span class="bulat"></span>GPS siaga (tidak ada trip aktif)</span>';
    el.innerHTML = gps + (Antrean.n ? '<button class="status-gps tunggu" onclick="Antrean.kirim()" style="cursor:pointer">' + ik('segarkan', 'sm') + Antrean.n + ' data menunggu</button>' : '');
  }
};
function minta(jenis, pesan) { return new Promise(function (ok) { var v = null; var m = modal({ judul: jenis, ukuran: 'sempit', isi: '<p class="mut">' + esc(pesan) + '</p><textarea class="input" id="iAlasan" rows="3" placeholder="Tulis alasan…"></textarea>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bAlasan">Kirim</button>', saatTutup: function () { ok(v); } }); $('#bAlasan', m.el).onclick = function () { var a = $('#iAlasan', m.el).value.trim(); if (!a) return; v = a; m.tutup(); }; }); }

/* Ubah status: GPS dulu, optimistic, antre bila offline, minta alasan bila di luar geofence */
function ubahStatusSopir(t, btn) {
  var cfg = TOMBOL_STATUS[t.status]; if (!cfg) return;
  if (cfg.pod) { Router.ke('#/pod/' + t.no_order); return; }
  var idem = 's-' + t.no_order + '-' + cfg.ke.replace(/\W/g, '');
  var kirim = function (pos, alasan) {
    var p = { no: t.no_order, status: cfg.ke, waktu: new Date().toISOString(), _idem: idem + (alasan ? '-a' : '') };
    if (pos) { p.lat = pos.lat; p.lng = pos.lng; p.akurasi = pos.acc; }
    if (alasan) p.alasan = alasan;
    return T('sopir.status', p, { sesudah: [['sopir.tugas', {}]] }).then(function (r) {
      SopirUI.ubahLokal(t.no_order, cfg.ke); GPS.terakhirKirim = Date.now(); localStorage.setItem('ak_gps_terkirim', String(GPS.terakhirKirim));
      toast(cfg.ke + ' tercatat' + (r.geofence && !r.geofence.di_dalam ? ' (di luar radius, admin diberi tahu)' : '') + '.', 'ok'); GPS.mulai(); Router.segarkanDiam();
    }).catch(function (er) {
      if (er.code === 'GEOFENCE') return minta('Di luar titik lokasi', er.message).then(function (a) { if (a) return kirim(pos, a); });
      if (er.code === 'JARINGAN') { SopirUI.ubahLokal(t.no_order, cfg.ke); return Antrean.tambah({ action: 'sopir.status', payload: p }).then(function () { toast('Tidak ada sinyal — status disimpan dan dikirim otomatis.', 'peringatan', 5000); GPS.mulai(); Router.segarkanDiam(); }); }
      toast(pesanGalat(er), 'galat');
    });
  };
  btn.dataset.teksSibuk = 'Mengambil lokasi…';
  return sibuk(btn, GPS.ambil(10000).then(function (pos) { if (!pos && GPS.izin === 'denied') toast('Izin lokasi ditolak. Status tetap dikirim tanpa koordinat.', 'peringatan'); return kirim(pos); }));
}
function kartuTugasAktif(t) {
  var cfg = TOMBOL_STATUS[t.status], tujuan = AKTIF_GPS.indexOf(t.status) >= 2 || t.status === 'Proses Muat' ? 'bongkar' : 'muat';
  var la = t['lat_' + tujuan], ln = t['lng_' + tujuan], alamat = t['alamat_' + tujuan] || (tujuan === 'muat' ? t.kota_asal : t.kota_tujuan);
  var nav = la ? 'https://www.google.com/maps/dir/?api=1&destination=' + la + ',' + ln : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(alamat || '');
  return '<div class="kartu tugas-aktif tumpuk lega"><div class="baris antara"><span class="mut tebal">' + esc(t.no_order) + '</span><span class="chip biru"><span class="bulat"></span>' + esc(t.status) + '</span></div>' +
    '<div class="rute-besar">' + esc(t.kota_asal) + ik('kanan') + esc(t.kota_tujuan) + '</div>' +
    '<div class="baris"><span class="chip" style="padding:8px 14px;font-size:14px">' + ik('truk', 'sm oranye') + esc(t.nopol || '-') + '</span><span class="baris rapat mut">' + ik('jam', 'sm') + (t.eta ? 'ETA ' + jam(t.eta) : 'Muat ' + tglJam(t.jadwal_muat)) + '</span></div>' +
    '<div class="kecil mut baris rapat nowrap" style="align-items:flex-start">' + ik('lokasi', 'sm oranye') + '<span>' + (tujuan === 'muat' ? 'Muat: ' : 'Bongkar: ') + esc(alamat || '-') + '</span></div>' +
    (cfg ? '<button class="btn utama besar penuh glow" data-aksi="status" data-no="' + esc(t.no_order) + '">' + esc(cfg.l) + ' ' + ik('kanan') + '</button>' : '') +
    '<div class="g2 tetap2" style="grid-template-columns:1fr 1fr"><a class="btn besar" href="' + nav + '" target="_blank" rel="noopener">' + ik('navigasi', 'oranye') + 'Navigasi</a><a class="btn besar" href="#/tugas-detail/' + esc(t.no_order) + '">' + ik('order', 'oranye') + 'Detail</a></div></div>';
}

/* ============================================================
 * TUGAS
 * ============================================================ */
Router.daftar('tugas', {
  peran: SP, judul: 'Tugas', shell: 'sopir', kerangka: 'sopir',
  muat: function () { return [['sopir.tugas', {}]]; },
  render: function (ctx) {
    return SopirUI.muatTugas().then(function (d) {
      if (ctx.basi()) return;
      var aktif = d.tugas.filter(function (t) { return AKTIF_GPS.indexOf(t.status) >= 0; }), berikut = d.tugas.filter(function (t) { return t.status === 'Terkonfirmasi'; }), selesai = d.tugas.filter(function (t) { return t.status === 'Selesai (POD)'; });
      var utama = aktif[0] || berikut[0];
      var nama = (Sesi.boot && Sesi.boot.me.nama || '').split(' ')[0];
      ctx.el.innerHTML = SopirUI.kepala('Halo, ' + esc(nama)) + '<div class="wadah konten-sopir" style="padding-top:20px"><div class="tumpuk lega">' +
        (GPS.izin !== 'granted' && GPS.izin !== null && utama || GPS.izin === 'denied' ? '<div class="catatan-info peringatan">' + ik('gps') + '<div><b>Izinkan lokasi</b> agar kantor & pelanggan bisa memantau posisi kiriman. Lokasi hanya dikirim selama trip aktif, tiap ' + Math.round(GPS.intervalMs() / 60000) + ' menit dan saat Anda menekan tombol status. Biarkan aplikasi tetap terbuka (layar boleh redup).<div style="margin-top:10px"><button class="btn kecil garis-oranye" data-aksi="izin">Izinkan lokasi</button></div></div></div>' : '') +
        (utama ? kartuTugasAktif(utama) : '<div class="kartu kosong">' + ik('truk', 'xl') + '<h3>Belum ada tugas aktif</h3><p>Tugas baru akan muncul di sini dan dikirim juga lewat WhatsApp.</p><button class="btn" data-aksi="segarkan">' + ik('segarkan') + 'Muat ulang</button></div>') +
        '<div class="baris antara" style="margin-top:8px"><h2 style="font-size:26px;font-weight:800">Tugas Berikutnya</h2><span class="chip">' + (berikut.length - (utama && utama.status === 'Terkonfirmasi' ? 1 : 0)) + ' Jadwal</span></div>' +
        berikut.filter(function (t) { return t !== utama; }).concat(aktif.slice(1)).map(function (t) { return '<a class="kartu rapat baris antara nowrap" href="#/tugas-detail/' + esc(t.no_order) + '"><div style="min-width:0"><div class="baris antara"><span class="mut tebal">' + esc(t.no_order) + '</span>' + (t.status === 'Terkonfirmasi' ? '<span class="chip ' + (String(t.jadwal_muat).slice(0, 10) === hariIni() ? 'oranye' : 'abu') + '">' + (String(t.jadwal_muat).slice(0, 10) === hariIni() ? 'Menunggu' : 'Terjadwal') + '</span>' : chipStatus(t.status)) + '</div><div class="tebal" style="font-size:18px;margin:6px 0 2px">' + esc(t.kota_asal) + ' → ' + esc(t.kota_tujuan) + '</div><div class="mut kecil">Muat ' + (String(t.jadwal_muat).slice(0, 10) === hariIni() ? 'pukul ' + jam(t.jadwal_muat) : tglJam(t.jadwal_muat)) + ' ' + namaZona() + (t.berat_ton ? ' · ' + t.berat_ton + ' Ton' : '') + '</div></div>' + ik('chevKanan', 'lg mut') + '</a>'; }).join('') +
        (selesai.length ? '<h3 class="mut" style="margin-top:8px">Selesai hari ini</h3>' + selesai.map(function (t) { return '<a class="kartu rapat baris antara" href="#/tugas-detail/' + esc(t.no_order) + '"><div><b>' + esc(t.no_order) + '</b><div class="mut kecil">' + esc(t.kota_asal) + ' → ' + esc(t.kota_tujuan) + '</div></div>' + chipStatus(t.status) + '</a>'; }).join('') : '') + '</div></div>';
      SopirUI.indikator();
      ctx.aksi('status', function (b) { ubahStatusSopir(d.tugas.filter(function (t) { return t.no_order === b.dataset.no; })[0], b); });
      ctx.aksi('izin', function (b) { sibuk(b, GPS.ambil().then(function (p) { if (p) { toast('Lokasi aktif.', 'ok'); GPS.mulai(); Router.segarkanDiam(); } else toast(GPS.galat + '. Buka pengaturan browser → Izin situs → Lokasi.', 'galat', 7000); })); });
      ctx.aksi('segarkan', function (b) { sibuk(b, Q('sopir.tugas', {}, { paksa: true }).then(function () { Router.segarkanDiam(); })); });
    });
  }
});

Router.daftar('tugas-detail', {
  peran: SP, judul: 'Detail Tugas', shell: 'sopir', kerangka: 'sopir',
  render: function (ctx) {
    var no = ctx.params[0];
    return SopirUI.muatTugas().then(function (d) {
      if (ctx.basi()) return;
      var t = d.tugas.filter(function (x) { return x.no_order === no; })[0];
      if (!t) { ctx.el.innerHTML = '<div class="wadah halaman">' + kosong('Tugas tidak ditemukan.') + '</div>'; return; }
      var cfg = TOMBOL_STATUS[t.status], u = t.uang_jalan;
      ctx.el.innerHTML = '<div class="sopir-atas"><div class="wadah baris nowrap"><a class="ikon-btn" href="#/tugas" style="border:1px solid var(--border-hi)">' + ik('kiri') + '</a><div><h2>' + esc(no) + '</h2><div class="kecil mut">' + esc(t.pelanggan) + '</div></div></div></div><div class="wadah konten-sopir" style="padding-top:18px"><div class="tumpuk lega">' +
        '<div class="kartu tumpuk"><div class="baris antara">' + chipStatus(t.status) + '<span class="plat">' + esc(t.nopol) + '</span></div><div class="rute-besar" style="font-size:26px">' + esc(t.kota_asal) + ik('kanan') + esc(t.kota_tujuan) + '</div>' +
        (cfg ? '<button class="btn utama besar penuh glow" data-aksi="status">' + esc(cfg.l) + ' ' + ik('kanan') + '</button>' : '') + '</div>' +
        ['muat', 'bongkar'].map(function (x) { var la = t['lat_' + x]; return '<div class="kartu rapat tumpuk"><div class="baris antara"><b class="baris rapat">' + ik('lokasi', x === 'muat' ? 'oranye' : 'hijau') + (x === 'muat' ? 'Lokasi Muat' : 'Lokasi Bongkar') + '</b>' + (x === 'muat' ? '<span class="mut kecil">' + tglJam(t.jadwal_muat) + '</span>' : '') + '</div><p>' + esc(t['alamat_' + x] || (x === 'muat' ? t.kota_asal : t.kota_tujuan)) + '</p><a class="btn" target="_blank" rel="noopener" href="' + (la ? 'https://www.google.com/maps/dir/?api=1&destination=' + la + ',' + t['lng_' + x] : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t['alamat_' + x] || (x === 'muat' ? t.kota_asal : t.kota_tujuan))) + '">' + ik('navigasi', 'oranye') + 'Buka di Google Maps</a></div>'; }).join('') +
        '<div class="kartu rapat"><dl class="kv"><dt>Muatan</dt><dd>' + esc(t.jenis_muatan || '-') + (t.berat_ton ? ' · ' + t.berat_ton + ' ton' : '') + (t.koli ? ' · ' + t.koli + ' koli' : '') + '</dd><dt>Kontak</dt><dd>' + esc(t.kontak || '-') + (t.kontak_wa ? ' · <a class="oranye" href="tel:+' + esc(wa62(t.kontak_wa)) + '">Telepon</a>' : '') + '</dd>' + (t.catatan ? '<dt>Catatan</dt><dd>' + esc(t.catatan) + '</dd>' : '') + '</dl></div>' +
        '<div class="kartu rapat"><h3 style="margin-bottom:12px">Uang Jalan</h3><div class="g3 tetap2" style="grid-template-columns:repeat(3,1fr)"><div><div class="mini mut">Diterima</div><div class="tebal">' + rpSingkat(u.diterima) + '</div></div><div><div class="mini mut">Terpakai</div><div class="tebal">' + rpSingkat(u.terpakai) + '</div></div><div><div class="mini mut">Sisa</div><div class="tebal ' + (u.sisa < 0 ? 'merah' : 'hijau') + '">' + rpSingkat(u.sisa) + '</div></div></div><a class="btn penuh" style="margin-top:14px" href="#/biaya-sopir?no=' + esc(no) + '">' + ik('struk', 'oranye') + 'Catat Biaya</a></div>' +
        '<div class="kartu rapat"><div class="baris antara" style="margin-bottom:10px"><h3>Dokumen</h3><a class="oranye kecil tebal" href="#/pod/' + esc(no) + '">Buka Kamera & POD →</a></div>' + t.cek_dokumen.map(function (c) { return '<div class="item">' + ik(c.ada ? 'centangBulat' : 'bulat', c.ada ? 'biru' : 'oranye') + '<span class="isi">' + esc(c.jenis) + '</span><span class="chip ' + (c.ada ? 'biru' : 'oranye') + '">' + (c.ada ? 'Selesai' : 'Menunggu') + '</span></div>'; }).join('') + '</div>' +
        '<div class="kartu rapat"><h3 style="margin-bottom:8px">Riwayat</h3><div class="linimasa">' + (t.jejak || []).slice().reverse().map(function (j) { return '<div class="lm ' + kelasStatus(j.s) + '"><span class="jam">' + jam(j.t) + '</span><span class="tt" style="background:var(--st)"></span><div class="t1">' + esc(j.s) + '</div></div>'; }).join('') + '</div></div></div></div>';
      ctx.aksi('status', function (b) { ubahStatusSopir(t, b); });
    });
  }
});

/* ============================================================
 * KAMERA & POD (F-DRV-04/05, F-DOC-02)
 * ============================================================ */
Router.daftar('kamera', {
  peran: SP, judul: 'Kamera', shell: 'sopir',
  render: function (ctx) {
    return SopirUI.muatTugas().then(function (d) {
      var t = d.tugas.filter(function (x) { return AKTIF_GPS.indexOf(x.status) >= 0; })[0] || d.tugas[0];
      if (t) { Router.ke('#/pod/' + t.no_order, true); return; }
      ctx.el.innerHTML = SopirUI.kepala('Kamera & POD') + '<div class="wadah konten-sopir" style="padding-top:20px">' + kosong('Tidak ada tugas untuk didokumentasikan.', 'kamera') + '</div>';
    });
  }
});
Router.daftar('pod', {
  peran: SP, judul: 'Bukti Serah Terima', shell: 'sopir',
  render: function (ctx) {
    var no = ctx.params[0];
    HST.pod = HST.pod || {}; var st = HST.pod[no] = HST.pod[no] || { foto: {} };
    return SopirUI.muatTugas().then(function (d) {
      if (ctx.basi()) return;
      var t = d.tugas.filter(function (x) { return x.no_order === no; })[0];
      if (!t) { ctx.el.innerHTML = '<div class="wadah halaman">' + kosong('Tugas tidak ditemukan.') + '</div>'; return; }
      var ada = {}; t.cek_dokumen.forEach(function (c) { ada[c.jenis] = c.ada; });
      var nLengkap = t.cek_dokumen.filter(function (c) { return c.ada; }).length;
      var bolehSelesai = t.status === 'Tiba/Bongkar';
      var slotFoto = function (jenis, label) {
        var f = st.foto[jenis];
        return '<div class="kartu tanpa"><div class="foto-pratinjau">' + (f ? '<img src="' + f + '" alt="' + esc(label) + '">' : '<div class="peta-tanpa" style="min-height:100%">' + ik('kamera', 'xl') + '<div>' + esc(label) + '</div></div>') +
          '<span class="lbl chip" style="padding:8px 14px;background:rgba(10,15,28,.8)">' + ik('kamera', 'sm') + esc(label) + '</span>' + (ada[jenis] ? '<span class="ulang chip biru" style="padding:8px 12px">' + ik('centang', 'sm') + 'Terkirim</span>' : '') +
          (f ? '<div class="stempel">' : '<div class="stempel" style="display:none">') + ik('lokasi', 'sm oranye') + (GPS.terakhir ? tglJam(GPS.terakhir.t) + ' ' + namaZona() + ' · ' + GPS.terakhir.lat.toFixed(4) + ', ' + GPS.terakhir.lng.toFixed(4) : 'Stempel waktu & koordinat ditambahkan otomatis') + '</div></div>' +
          '<div class="kartu-isi baris"><button class="btn utama penuh" data-aksi="foto" data-j="' + esc(jenis) + '">' + ik('kamera') + (ada[jenis] || f ? 'Ambil Ulang' : 'Ambil Foto') + '</button></div></div>';
      };
      ctx.el.innerHTML = '<div class="sopir-atas"><div class="wadah baris antara nowrap"><div class="baris nowrap"><a class="ikon-btn" href="#/tugas-detail/' + esc(no) + '" style="border:1px solid var(--border-hi)">' + ik('kiri') + '</a><div><h2 style="font-size:22px;font-weight:800">Bukti Serah Terima (POD)</h2><div class="kecil oranye baris rapat"><span class="bulat-oranye" style="width:7px;height:7px"></span>' + esc(no) + '</div></div></div><span class="chip oranye">' + esc(t.status) + '</span></div></div>' +
        '<div class="wadah konten-sopir" style="padding-top:18px"><div class="tumpuk lega">' +
        '<div class="kartu"><div class="baris antara"><h3 class="baris rapat">' + ik('dok', 'oranye') + 'Kelengkapan Dokumen</h3><span class="oranye tebal">' + nLengkap + '/3 lengkap</span></div><div class="progres" style="margin:14px 0"><i style="width:' + (nLengkap / 3 * 100) + '%"></i></div><div class="daftar ceklis">' +
        t.cek_dokumen.map(function (c) { return '<div class="item">' + ik(c.ada ? 'centangBulat' : 'bulat', c.ada ? 'ok' : 'oranye') + '<span class="isi">' + esc(c.jenis === 'Surat Jalan' ? 'Surat Jalan Bertanda Tangan' : c.jenis === 'TTD Penerima' ? 'Tanda Tangan Penerima' : c.jenis) + '</span><span class="chip ' + (c.ada ? 'biru' : 'oranye') + '">' + (c.ada ? 'Selesai' : 'Menunggu') + '</span></div>'; }).join('') + '</div></div>' +
        slotFoto('Foto Bongkar', 'Foto Bongkar') + slotFoto('Surat Jalan', 'Surat Jalan Bertanda Tangan') +
        '<div class="kartu"><div class="baris antara" style="margin-bottom:14px"><h3 class="baris rapat">' + ik('ttd', 'oranye') + 'Tanda Tangan Penerima</h3><span class="mut kecil">Gunakan jari di area kotak</span></div>' +
        '<div class="ttd-wadah"><canvas id="kanvasTtd"></canvas><div class="garis-ttd"></div><span class="ket">Area Tanda Tangan</span></div>' +
        '<div class="isian" style="margin-top:16px"><label>Nama Penerima</label><input class="input" id="namaPenerima" value="' + esc(st.penerima || '') + '" placeholder="Nama lengkap penerima"></div>' +
        '<div class="baris nowrap" style="margin-top:16px"><button class="btn besar" data-aksi="ulangTtd" style="padding:14px 16px">Ulangi</button><button class="btn utama besar glow" style="flex:1;min-width:0;white-space:normal" data-aksi="selesai">' + (bolehSelesai ? 'Simpan & Selesaikan' : 'Simpan Tanda Tangan') + ' ' + ik('kanan') + '</button></div>' +
        (!bolehSelesai ? '<p class="mini mut" style="margin-top:10px">Order bisa diselesaikan setelah status "Tiba/Bongkar".</p>' : '') + '</div>' +
        '<button class="btn penuh" data-aksi="fotoLain">' + ik('kamera', 'oranye') + 'Foto lain (muat, DO, kondisi barang)</button></div></div>';
      /* kanvas tanda tangan */
      var kanvas, g, ada_garis = false;
      ctx.nanti(function () {
        kanvas = $('#kanvasTtd'); var r = kanvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        kanvas.width = r.width * dpr; kanvas.height = r.height * dpr; g = kanvas.getContext('2d'); g.scale(dpr, dpr); g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#F8FAFC';
        var gambar = false, titik = function (e) { var b = kanvas.getBoundingClientRect(), p = e.touches ? e.touches[0] : e; return [p.clientX - b.left, p.clientY - b.top]; };
        var mulai = function (e) { e.preventDefault(); gambar = true; var p = titik(e); g.beginPath(); g.moveTo(p[0], p[1]); };
        var gerak = function (e) { if (!gambar) return; e.preventDefault(); var p = titik(e); g.lineTo(p[0], p[1]); g.stroke(); ada_garis = true; };
        var akhir = function () { gambar = false; };
        kanvas.addEventListener('pointerdown', mulai); kanvas.addEventListener('pointermove', gerak); window.addEventListener('pointerup', akhir);
        setelahTutup(ctx, function () { window.removeEventListener('pointerup', akhir); });
        GPS.ambil(8000).then(function () { if (!ctx.basi()) $$('.stempel', ctx.el).forEach(function (s) { if (GPS.terakhir) s.innerHTML = ik('lokasi', 'sm oranye') + tglJam(GPS.terakhir.t) + ' ' + namaZona() + ' · ' + GPS.terakhir.lat.toFixed(4) + ', ' + GPS.terakhir.lng.toFixed(4); }); });
      });
      ctx.on('input', '#namaPenerima', function (e) { st.penerima = e.target.value; });
      var unggah = function (jenis, data, extra) {
        var p = Object.assign({ no: no, jenis: jenis, data: data, waktu: new Date().toISOString(), _idem: 'd-' + idUnik() }, extra || {});
        if (GPS.terakhir) { p.lat = GPS.terakhir.lat; p.lng = GPS.terakhir.lng; }
        return T('dok.unggah', p).then(function (r) { return r; }, function (er) {
          if (er.code === 'JARINGAN') return Antrean.tambah({ action: 'dok.unggah', payload: p }).then(function () { toast('Tidak ada sinyal — dokumen disimpan di HP dan dikirim otomatis.', 'peringatan', 5000); return { offline: true }; });
          throw er;
        });
      };
      var ambilFoto = function (jenis, b) {
        return pilihBerkas('image/*', true).then(function (f) {
          if (!f) return;
          var stempel = tglJam(new Date()) + ' ' + namaZona() + (GPS.terakhir ? ' · ' + GPS.terakhir.lat.toFixed(5) + ', ' + GPS.terakhir.lng.toFixed(5) : '') + ' · ' + no;
          b.dataset.teksSibuk = 'Mengunggah…';
          return sibuk(b, kompresFoto(f, { stempel: stempel }).then(function (url) { st.foto[jenis] = url; return unggah(jenis, url); }).then(function (r) { if (!r.offline) { SopirUI.ubahLokalDok(no, jenis); toast(jenis + ' terkirim.', 'ok'); } Router.segarkanDiam(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); }));
        });
      };
      SopirUI.ubahLokalDok = function (n, jenis) { var dd = SopirUI.tugasCache(); if (!dd) return; dd.tugas.forEach(function (x) { if (x.no_order === n) x.cek_dokumen.forEach(function (c) { if (c.jenis === jenis) c.ada = true; }); }); localStorage.setItem('ak_tugas', JSON.stringify(dd)); };
      ctx.aksi('foto', function (b) { ambilFoto(b.dataset.j, b); });
      ctx.aksi('fotoLain', function (b) { var m = modal({ judul: 'Jenis foto', ukuran: 'sempit', isi: '<div class="tumpuk">' + ['Foto Muat', 'DO', 'Lainnya'].map(function (j) { return '<button class="btn penuh" data-j="' + j + '">' + j + '</button>'; }).join('') + '</div>', kaki: false }); $$('[data-j]', m.el).forEach(function (x) { x.onclick = function () { m.tutup(); ambilFoto(x.dataset.j, b); }; }); });
      ctx.aksi('ulangTtd', function () { g.clearRect(0, 0, kanvas.width, kanvas.height); ada_garis = false; });
      ctx.aksi('selesai', function (b) {
        var nama = $('#namaPenerima').value.trim();
        if (!ada[ 'TTD Penerima'] || ada_garis) {
          if (!ada_garis) return toast('Minta penerima menandatangani di kotak.', 'peringatan');
          if (!nama) { $('#namaPenerima').classList.add('salah'); return toast('Isi nama penerima.', 'peringatan'); }
        }
        var langkah = Promise.resolve();
        if (ada_garis) { var c2 = document.createElement('canvas'); c2.width = kanvas.width; c2.height = kanvas.height; var g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, c2.width, c2.height); g2.filter = 'invert(1)'; g2.drawImage(kanvas, 0, 0); var url = c2.toDataURL('image/png'); langkah = unggah('TTD Penerima', url, { nama_penerima: nama }).then(function (r) { if (!r.offline) SopirUI.ubahLokalDok(no, 'TTD Penerima'); return r; }); }
        b.dataset.teksSibuk = 'Menyimpan…';
        sibuk(b, langkah.then(function (r) {
          if (!bolehSelesai) { toast('Tanda tangan tersimpan.', 'ok'); Router.segarkanDiam(); return; }
          if (r && r.offline) { return Antrean.tambah({ action: 'sopir.status', payload: { no: no, status: 'Selesai (POD)', penerima: nama, waktu: new Date().toISOString(), lat: GPS.terakhir && GPS.terakhir.lat, lng: GPS.terakhir && GPS.terakhir.lng, _idem: 's-' + no + '-POD' } }).then(function () { SopirUI.ubahLokal(no, 'Selesai (POD)'); Router.ke('#/tugas'); }); }
          return T('sopir.status', { no: no, status: 'Selesai (POD)', penerima: nama, lat: GPS.terakhir && GPS.terakhir.lat, lng: GPS.terakhir && GPS.terakhir.lng, _idem: 's-' + no + '-POD' }, { sesudah: [['sopir.tugas', {}]] }).then(function () {
            SopirUI.ubahLokal(no, 'Selesai (POD)'); delete HST.pod[no]; GPS.mulai();
            modal({ judul: 'Serah terima selesai 🎉', ukuran: 'sempit', isi: '<p class="mut">Order <b>' + esc(no) + '</b> selesai. Pelanggan & kantor menerima bukti serah terima otomatis.</p>', kaki: '<a class="btn utama penuh" href="#/biaya-sopir?no=' + esc(no) + '" data-tutup>Catat biaya trip</a><a class="btn penuh" href="#/tugas" data-tutup>Ke daftar tugas</a>' });
            Router.ke('#/tugas');
          });
        }).catch(function (er) { toast(pesanGalat(er), er.code === 'DOK_KURANG' ? 'peringatan' : 'galat', 7000); Router.segarkanDiam(); }));
      });
    });
  }
});

/* ============================================================
 * BIAYA (F-DRV-06/07)
 * ============================================================ */
Router.daftar('biaya-sopir', {
  peran: SP, judul: 'Biaya', shell: 'sopir', kerangka: 'sopir',
  muat: function () { return [['sopir.tugas', {}], ['sopir.biaya', {}]]; },
  render: function (ctx) {
    HST.biaya = HST.biaya || { kategori: 'BBM' };
    var st = HST.biaya;
    return Promise.all([SopirUI.muatTugas(), Q('sopir.biaya', {}).catch(function () { return []; })]).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], riwayat = h[1], pilihan = d.tugas.filter(function (t) { return AKTIF_GPS.concat(['Selesai (POD)', 'Terkonfirmasi']).indexOf(t.status) >= 0; });
      var no = ctx.q.no || st.no || (pilihan.filter(function (t) { return AKTIF_GPS.indexOf(t.status) >= 0; })[0] || pilihan[0] || {}).no_order; st.no = no;
      var t = pilihan.filter(function (x) { return x.no_order === no; })[0], u = t ? t.uang_jalan : { diterima: 0, terpakai: 0, sisa: 0 };
      var kat = (Sesi.boot && Sesi.boot.kategori) || ['BBM', 'Tol', 'Parkir', 'Bongkar-Muat', 'Makan', 'Retribusi', 'Perbaikan', 'Lainnya'];
      ctx.el.innerHTML = SopirUI.kepala('Catat Biaya', 'Uang jalan & struk perjalanan') + '<div class="wadah konten-sopir" style="padding-top:18px"><div class="tumpuk lega">' +
        (pilihan.length > 1 ? isian('Order', sel('no', pilihan.map(function (x) { return { v: x.no_order, l: x.no_order + ' · ' + x.kota_asal + ' → ' + x.kota_tujuan }; }), no, { attr: 'id="pilNo"' })) : '') +
        '<div class="kartu"><div class="mini mut">Sisa Uang Jalan · ' + esc(no || '-') + '</div><div class="angka-besar ' + (u.sisa < 0 ? 'merah' : '') + '" style="margin:6px 0 14px">' + rp(u.sisa) + '</div><div class="g2 tetap2" style="grid-template-columns:1fr 1fr"><div class="subkartu"><div class="mini mut">Diterima</div><div class="tebal">' + rp(u.diterima) + '</div></div><div class="subkartu"><div class="mini mut">Terpakai</div><div class="tebal oranye">' + rp(u.terpakai) + '</div></div></div></div>' +
        (t ? '<form class="kartu tumpuk lega" id="fBiaya"><h3>Biaya Baru</h3><div class="kategori-grid">' + kat.map(function (k) { return '<button type="button" class="' + (st.kategori === k ? 'aktif' : '') + '" data-aksi="kat" data-k="' + esc(k) + '">' + ik(IKON_BIAYA[k] || 'struk', 'lg') + esc(k) + '</button>'; }).join('') + '</div>' +
          isian('Nominal (Rp)', '<input class="input" name="nominal" data-tipe="rp" inputmode="numeric" placeholder="0" style="font-size:24px;font-weight:700;min-height:58px" value="' + esc(st.nominal || '') + '">') + isian('Keterangan (opsional)', inp('keterangan', st.ket || '', { ph: 'SPBU Maros, Tol Seksi 1, …' })) +
          '<div class="foto-pratinjau" style="aspect-ratio:16/9">' + (st.struk ? '<img src="' + st.struk + '" alt="Struk">' : '<div class="peta-tanpa" style="min-height:100%">' + ik('struk', 'xl') + '<div>Foto struk (disarankan)</div></div>') + '</div><button type="button" class="btn penuh" data-aksi="struk">' + ik('kamera', 'oranye') + (st.struk ? 'Ambil ulang struk' : 'Foto Struk') + '</button>' +
          '<button class="btn utama besar penuh glow">' + ik('centang') + 'Simpan Biaya</button></form>' : '<div class="kartu">' + kosong('Belum ada trip untuk dicatat biayanya.', 'struk') + '</div>') +
        '<h3>Riwayat Biaya</h3>' + (riwayat.length ? riwayat.slice(0, 30).map(function (b) { return '<div class="kartu rapat baris nowrap"><span class="kotak-ikon">' + ik(IKON_BIAYA[b.kategori] || 'struk') + '</span><div style="flex:1;min-width:0"><div class="baris antara"><b>' + esc(b.kategori) + '</b><b>' + rp(b.nominal) + '</b></div><div class="baris antara kecil mut"><span>' + esc(b.no_order) + ' · ' + tglJam(b.waktu) + '</span><span class="chip ' + (b.status === 'Disetujui' ? 'hijau' : b.status === 'Ditolak' ? 'merah' : 'oranye') + '">' + esc(b.status) + '</span></div>' + (b.alasan_tolak ? '<div class="mini merah">' + esc(b.alasan_tolak) + '</div>' : '') + '</div></div>'; }).join('') : kosong('Belum ada biaya tercatat', 'struk')) + '</div></div>';
      SopirUI.indikator();
      ctx.on('change', '#pilNo', function (e) { st.no = e.target.value; Router.ke('#/biaya-sopir?no=' + e.target.value, true); });
      ctx.aksi('kat', function (b) { st.kategori = b.dataset.k; $$('[data-aksi=kat]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); });
      ctx.on('input', '[name=nominal]', function (e) { st.nominal = e.target.value; });
      ctx.on('input', '[name=keterangan]', function (e) { st.ket = e.target.value; });
      ctx.aksi('struk', function (b) { pilihBerkas('image/*', true).then(function (f) { if (!f) return; sibuk(b, kompresFoto(f, { stempel: tglJam(new Date()) + ' · ' + no }).then(function (url) { st.struk = url; Router.segarkanDiam(); })); }); });
      ctx.on('submit', '#fBiaya', function (e) {
        e.preventDefault(); var f = bacaForm(e.target), btn = $('button.utama', e.target);
        if (!f.nominal) return toast('Isi nominal biaya.', 'peringatan');
        var p = { no: no, kategori: st.kategori, nominal: f.nominal, keterangan: f.keterangan, data: st.struk || '', waktu: new Date().toISOString(), _idem: 'b-' + idUnik() };
        if (GPS.terakhir) { p.lat = GPS.terakhir.lat; p.lng = GPS.terakhir.lng; }
        sibuk(btn, T('biaya.catat', p, { sesudah: [['sopir.tugas', {}], ['sopir.biaya', {}]] }).then(function () { toast('Biaya tersimpan, menunggu verifikasi Keuangan.', 'ok'); st.nominal = ''; st.ket = ''; st.struk = null; Router.segarkanDiam(); }, function (er) {
          if (er.code === 'JARINGAN') return Antrean.tambah({ action: 'biaya.catat', payload: p }).then(function () { toast('Tidak ada sinyal — biaya disimpan & dikirim otomatis.', 'peringatan'); st.nominal = ''; st.ket = ''; st.struk = null; Router.segarkanDiam(); });
          tampilGalat(e.target, er); toast(pesanGalat(er), 'galat');
        }));
      });
    });
  }
});

/* ============================================================
 * PETA SOPIR & PROFIL
 * ============================================================ */
Router.daftar('peta-sopir', {
  peran: SP, judul: 'Peta', shell: 'sopir', kerangka: 'peta',
  render: function (ctx) {
    return SopirUI.muatTugas().then(function (d) {
      if (ctx.basi()) return;
      var t = d.tugas.filter(function (x) { return AKTIF_GPS.indexOf(x.status) >= 0; })[0];
      ctx.el.innerHTML = '<div class="relatif"><div class="peta peta-penuh" id="petaSopir"></div>' + (t ? '<div class="peta-panel kartu rapat" style="left:12px;right:12px;bottom:12px"><div class="baris antara"><div><b>' + esc(t.no_order) + '</b><div class="kecil mut">' + esc(t.kota_asal) + ' → ' + esc(t.kota_tujuan) + '</div></div>' + chipStatus(t.status) + '</div></div>' : '') + '</div>';
      ctx.nanti(function () {
        Peta.buat($('#petaSopir'), { zum: 10 }).then(function (m) {
          if (!m) return; var b = [];
          if (t && t.lat_muat) { Peta.geofence(m, [t.lat_muat, t.lng_muat], t.radius, 'Muat'); b.push([t.lat_muat, t.lng_muat]); }
          if (t && t.lat_bongkar) { Peta.geofence(m, [t.lat_bongkar, t.lng_bongkar], t.radius, 'Bongkar', true); b.push([t.lat_bongkar, t.lng_bongkar]); }
          if (t) Q('peta.rute', { no: t.no_order }).then(function (r) { if (r.titik.length > 1) Peta.rute(m, r.titik.map(function (x) { return [x.lat, x.lng]; })); }).catch(function () { });
          GPS.ambil(10000).then(function (p) { if (p) { L.marker([p.lat, p.lng], { icon: Peta.ikonTruk() }).addTo(m).bindTooltip('Posisi Anda · ±' + p.acc + ' m', { permanent: true, direction: 'top', offset: [0, -22] }); b.push([p.lat, p.lng]); } if (b.length > 1) m.fitBounds(b, { padding: [40, 40] }); else if (b[0]) m.setView(b[0], 13); });
        });
      });
    });
  }
});
Router.daftar('profil', {
  peran: SP, judul: 'Profil', shell: 'sopir',
  render: function (ctx) {
    var s = (Sesi.boot && Sesi.boot.sopir) || {}, a = (Sesi.boot && Sesi.boot.armada && Sesi.boot.armada[0]) || null;
    return Antrean.hitung().then(function (n) {
      ctx.el.innerHTML = SopirUI.kepala(esc(s.nama || (Sesi.boot && Sesi.boot.me.nama) || 'Profil'), 'Sopir · ' + esc(s.id_sopir || '')) + '<div class="wadah konten-sopir" style="padding-top:18px"><div class="tumpuk lega">' +
        '<div class="kartu"><dl class="kv"><dt>No. WA</dt><dd>' + esc(s.no_wa || '-') + '</dd><dt>SIM</dt><dd>' + esc((s.jenis_SIM || '') + ' ' + (s.no_SIM || '')) + '</dd><dt>SIM berlaku</dt><dd>' + tgl(s.exp_SIM) + '</dd>' + (a ? '<dt>Armada default</dt><dd>' + esc(a.nopol) + ' · ' + esc(a.jenis) + '</dd>' : '') + '</dl></div>' +
        '<div class="kartu tumpuk"><h3>Status aplikasi</h3><div class="baris antara"><span>GPS</span><span class="' + (GPS.galat ? 'merah' : 'biru') + ' tebal">' + esc(GPS.galat || (GPS.aktif ? 'Aktif (tiap ' + Math.round(GPS.intervalMs() / 60000) + ' menit)' : 'Siaga')) + '</span></div><div class="baris antara"><span>Terakhir terkirim</span><span>' + (GPS.terakhirKirim ? tglJam(new Date(GPS.terakhirKirim)) : '-') + '</span></div><div class="baris antara"><span>Data menunggu dikirim</span><b class="' + (n ? 'oranye' : '') + '">' + n + '</b></div>' +
        '<div class="baris"><button class="btn" data-aksi="kirimSkrg">' + ik('segarkan') + 'Kirim sekarang</button><button class="btn" data-aksi="tesGps">' + ik('gps') + 'Tes GPS</button></div></div>' +
        '<div class="kartu tumpuk"><button class="btn penuh" data-aksi="pasang">' + ik('hp') + 'Pasang di layar utama</button><button class="btn penuh" data-aksi="sandi">' + ik('kunci') + 'Ubah kata sandi</button><button class="btn penuh garis-merah" data-aksi="keluar">' + ik('keluar') + 'Keluar</button></div>' +
        '<p class="tengah mini mut">PT. Mega Corindo Asia - Logistic and Transportation v' + esc((Sesi.boot && Sesi.boot.versi) || '') + ' · Biarkan aplikasi terbuka selama perjalanan agar GPS terkirim (layar boleh redup).</p></div></div>';
      SopirUI.indikator();
      ctx.aksi('kirimSkrg', function (b) { sibuk(b, Antrean.kirim().then(function () { toast(Antrean.n ? Antrean.n + ' data masih menunggu sinyal.' : 'Semua data terkirim.', Antrean.n ? 'peringatan' : 'ok'); Router.segarkanDiam(); })); });
      ctx.aksi('tesGps', function (b) { sibuk(b, GPS.kirimTitik('Status').then(function (p) { toast(p ? 'Lokasi terkirim (±' + p.acc + ' m).' : GPS.galat, p ? 'ok' : 'galat'); Router.segarkanDiam(); })); });
      ctx.aksi('pasang', pasangAplikasi);
      ctx.aksi('sandi', formUbahSandi);
      ctx.aksi('keluar', function () { if (Antrean.n) konfirmasi('Masih ada ' + Antrean.n + ' data belum terkirim', 'Jika keluar sekarang, data tetap tersimpan di HP dan dikirim saat Anda masuk lagi.', { tombol: 'Keluar' }).then(function (y) { if (y) Sesi.keluar(); }); else Sesi.keluar(); });
    });
  }
});
