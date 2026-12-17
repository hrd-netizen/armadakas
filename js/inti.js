/* ============================================================
 * inti.js — Mesin aplikasi: klien API (POST text/plain, ulang otomatis
 * untuk baca), lapisan data SWR (dedupe, batch per tik, epoch tulis,
 * prefetch peran & niat, simpan sesi), sesi, router instan, komponen UI.
 * ============================================================ */
var CFG = window.CONFIG || {};
var DEMO_MODE = !CFG.GAS_API_URL || /TEMPEL|XXXX/.test(CFG.GAS_API_URL) || CFG.MODE === 'demo';

/* ---------- utilitas */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function angka(v) { var n = Number(v); return isNaN(n) ? 0 : n; }
function rp(n) { n = Math.round(angka(n)); return (n < 0 ? '-Rp ' : 'Rp ') + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rpSingkat(n) { n = angka(n); var a = Math.abs(n), s = n < 0 ? '-' : ''; if (a >= 1e9) return s + 'Rp ' + (a / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace('.', ',') + ' M'; if (a >= 1e6) return s + 'Rp ' + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace('.', ',').replace(',0', '') + ' jt'; if (a >= 1e3) return s + 'Rp ' + Math.round(a / 1e3) + ' rb'; return rp(n); }
function ribuan(n) { return Math.round(angka(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var ZONA = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };
function zona() { return ZONA[(Sesi.boot && Sesi.boot.set && Sesi.boot.set.zona_waktu) || (window.PUB && PUB.set && PUB.set.zona_waktu) || 'WITA'] || 'Asia/Makassar'; }
function namaZona() { return (Sesi.boot && Sesi.boot.set && Sesi.boot.set.zona_waktu) || 'WITA'; }
function bagianTgl(d) { var o = {}; try { new Intl.DateTimeFormat('en-GB', { timeZone: zona(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).forEach(function (p) { o[p.type] = p.value; }); } catch (e) { o = { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes() }; } if (o.hour === '24') o.hour = '00'; return o; }
function keTgl(v) { if (!v) return null; if (v instanceof Date) return v; var s = String(v); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s + 'T12:00:00'); var d = new Date(s); return isNaN(d) ? null : d; }
function tgl(v) { var d = keTgl(v); if (!d) return '-'; var p = bagianTgl(d); return +p.day + ' ' + BLN[+p.month - 1] + ' ' + p.year; }
function tglPendek(v) { var d = keTgl(v); if (!d) return '-'; var p = bagianTgl(d); return +p.day + ' ' + BLN[+p.month - 1]; }
function jam(v) { var d = keTgl(v); if (!d || /^\d{4}-\d{2}-\d{2}$/.test(String(v))) return '--:--'; var p = bagianTgl(d); return p.hour + ':' + p.minute; }
function tglJam(v) { return v ? tgl(v) + ', ' + jam(v) : '-'; }
function hariIni() { var p = bagianTgl(new Date()); return p.year + '-' + p.month + '-' + p.day; }
function isoLokal(v) { var d = keTgl(v) || new Date(); var p = bagianTgl(d); return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute; }
function dariIsoLokal(s) { if (!s) return ''; var off = { 'Asia/Jakarta': '+07:00', 'Asia/Makassar': '+08:00', 'Asia/Jayapura': '+09:00' }[zona()] || '+08:00'; return new Date(s + ':00' + off).toISOString(); }
function relatif(v) { var d = keTgl(v); if (!d) return '-'; var m = Math.round((Date.now() - d.getTime()) / 60000); if (m < 1) return 'baru saja'; if (m < 60) return m + ' menit lalu'; var j = Math.floor(m / 60); if (j < 24) return j + ' jam lalu'; return Math.floor(j / 24) + ' hari lalu'; }
function durasi(menit) { if (menit === null || menit === undefined) return '-'; var neg = menit < 0; menit = Math.abs(Math.round(menit)); var j = Math.floor(menit / 60), m = menit % 60; return (neg ? '-' : '') + (j ? j + 'j ' : '') + m + 'm'; }
function kelasStatus(s) { return 'st-' + String(s || 'Draft').split(/[\s/(]/)[0]; }
function chipStatus(s) { return '<span class="chip st ' + kelasStatus(s) + '"><span class="bulat"></span>' + esc(s) + '</span>'; }
function chipInvoice(s) { var k = { 'Lunas': 'abu', 'Sebagian': 'abu', 'Terkirim': 'biru-pekat', 'Jatuh Tempo': 'merah-pekat', 'Belum Ditagih': 'kuning', 'Batal': 'abu' }[s] || 'abu'; var w = { 'Lunas': '#A78BFA', 'Sebagian': '#F59E0B', 'Terkirim': '#fff', 'Jatuh Tempo': '#fca5a5', 'Belum Ditagih': '#FCD34D', 'Batal': '#94A3B8' }[s] || '#94A3B8'; return '<span class="chip ' + k + '"><span class="bulat" style="background:' + w + '"></span>' + esc(s) + '</span>'; }
function inisial(n) { return String(n || '?').split(/\s+/).filter(String).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
function wa62(s) { s = String(s || '').replace(/\D/g, ''); if (s.indexOf('0') === 0) s = '62' + s.slice(1); return s; }
function linkWa(no, teks) { return 'https://wa.me/' + wa62(no) + (teks ? '?text=' + encodeURIComponent(teks) : ''); }
function gambarDrive(url, lebar) { var m = String(url || '').match(/\/d\/([\w-]+)/); return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w' + (lebar || 800) : url; }
function idUnik() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function salinTeks(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Tersalin ke papan klip', 'ok'); }, function () { prompt('Salin teks ini:', t); }); }
var _skrip = {};
function muatSkrip(src) { if (!_skrip[src]) _skrip[src] = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete _skrip[src]; gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); return _skrip[src]; }
function muatCss(href) { if (document.querySelector('link[href="' + href + '"]')) return; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }

/* ============================================================
 * KLIEN API (turbo2 §4.1)
 * ============================================================ */
var BACA = {};
function aksiBaca(d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot order.list order.get order.opsiTugas tarif.cari mst.list set.get set.rahasia pst.list sopir.tugas sopir.biaya uj.list biaya.list kas.list kas.statusBuku inv.siap inv.list inv.get dash.data peta.data peta.rute lap.data notif.antrean pub.info pub.lacak pub.verifikasi sys.status audit.list');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var Muat = { n: 0, el: null, mulai: function () { this.n++; if (!this.el) this.el = $('#bilahMuat'); if (this.el) { this.el.style.opacity = 1; this.el.style.width = '35%'; var e = this.el; setTimeout(function () { if (Muat.n) e.style.width = '75%'; }, 400); } },
  selesai: function () { this.n = Math.max(0, this.n - 1); if (!this.n && this.el) { var e = this.el; e.style.width = '100%'; setTimeout(function () { if (!Muat.n) { e.style.opacity = 0; e.style.width = 0; } }, 250); } } };

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    /* tulis + baca ulang data halaman aktif dalam 1 perjalanan (turbo2 §3.10) */
    if (o.sesudah === undefined && !BACA[action] && !o.diam && action !== 'batch' && Router.rute && Halaman[Router.rute.id] && Halaman[Router.rute.id].muat) {
      try { o.sesudah = Halaman[Router.rute.id].muat(Router.rute.q || {}, Router.rute.params || []).slice(0, 6); } catch (e) { }
    }
    if (o.sesudah && o.sesudah.length) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _transport: function (req, o) {
    if (DEMO_MODE) return window.DEMO.panggil(req);
    var ctrl = window.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }, function (e) { clearTimeout(batas); throw e; })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Siapa saja".'); } });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch' || (req.payload && req.payload._idem);
    return this._transport(req, o).then(function (res) {
      self.putus = false; Shell.statusJaringan(true);
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      return res;
    }, function (err) {
      if (bolehUlang && coba < 2 && navigator.onLine !== false) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      self.putus = true; Shell.statusJaringan(false);
      throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : (navigator.onLine === false ? 'Tidak ada koneksi internet.' : 'Tidak dapat terhubung ke server.'));
    });
  },
  hangatkan: function (lingkup) {
    if (DEMO_MODE) return;
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { if (API.token) API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

/* ============================================================
 * LAPISAN DATA: SWR + dedupe + batch + epoch tulis + prefetch (turbo2 §4.2)
 * ============================================================ */
function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  _jaringan: function (a, p, k, latar, paksa) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pp = paksa ? Object.assign({}, p || {}, { _fresh: true }) : p;
    var pr = this._antre(a, pp, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) }).then(function (hasil) {
          paket.forEach(function (j, i) {
            var r = hasil[i] || {};
            if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
            if (r.ok) j.ok(r.data); else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message, (r.error || {}).fields)); }
          });
        }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* ============================================================
 * SESI
 * ============================================================ */
var Sesi = {
  uid: 'anon', boot: null,
  muatToken: function () { try { var t = localStorage.getItem('ak_token') || ''; if (t) { API.token = t; var p = JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); if (p.x < Date.now()) { this.hapus(); return false; } this.uid = p.id; this.peran = p.r; return true; } } catch (e) { } return false; },
  simpanToken: function (t) { try { localStorage.setItem('ak_token', t); } catch (e) { } },
  simpan: function (token, me) { API.token = token; this.simpanToken(token); this.uid = me.id; this.peran = me.peran; },
  terapkanBoot: function (b) { this.boot = b; this.peran = b.me.peran; try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } if (b.me.peran === 'Sopir') try { localStorage.setItem('ak_boot_sopir', JSON.stringify(b)); } catch (e) { } },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || (this.peran === 'Sopir' ? localStorage.getItem('ak_boot_sopir') : 'null') || 'null'); } catch (e) { return null; } },
  muatBoot: function () { return Q('auth.boot', {}, { paksa: true }).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
  masuk: function (id, sandi) {
    Data.hapusSemua();
    /* login → halaman awal dalam 1 panggilan: data dashboard (kantor) & tugas (sopir) ikut diminta; RBAC server menolak yang bukan milik peran */
    var calon = [['auth.boot', {}], ['dash.data', { periode: 'bulan' }], ['sopir.tugas', {}]];
    return T('auth.login', { id: id, sandi: sandi }, { lengkap: true, sesudah: calon }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      if (!boot || !boot.ok) return Sesi.muatBoot();
      Sesi.terapkanBoot(boot.data);
      Data.c[Data.kunci('auth.boot', {})] = { d: boot.data, t: Date.now(), h: hashData(boot.data) };
      return boot.data;
    });
  },
  hapus: function () { try { sessionStorage.removeItem('boot_' + this.uid); localStorage.removeItem('ak_token'); localStorage.removeItem('ak_boot_sopir'); localStorage.removeItem('ak_tugas'); } catch (e) { } Data.hapusSemua(); API.token = ''; this.boot = null; this.uid = 'anon'; this.peran = ''; window.HST = {}; },
  keluar: function () { if (window.GPS) GPS.berhenti(); this.hapus(); Router.ke('#/masuk'); toast('Anda telah keluar.'); },
  berakhir: function (pesan) { if (!API.token) return; this.hapus(); if (window.GPS) GPS.berhenti(); toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'peringatan'); Router.ke('#/masuk'); },
  punya: function (menu) { return !!(this.boot && this.boot.menu.indexOf(menu) >= 0); },
  kantor: function () { return ['Owner', 'Admin', 'Keuangan'].indexOf(this.peran) >= 0; }
};
window.HST = {};

/* ============================================================
 * ROUTER INSTAN (skeleton tertunda 90 ms, penjaga seq, segarkan diam)
 * ============================================================ */
var Halaman = {};
var Router = {
  seq: 0, kini: null, rute: null,
  daftar: function (id, def) { Halaman[id] = def; },
  urai: function () {
    var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), q = {}, path = qi >= 0 ? h.slice(0, qi) : h;
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
    var bag = path.split('/').filter(String).map(decodeURIComponent);
    return { id: bag[0] || '', params: bag.slice(1), q: q, hash: location.hash };
  },
  ke: function (hash, ganti) { if (location.hash === hash) this.tampilkan(); else if (ganti) { history.replaceState(null, '', hash); this.tampilkan(); } else location.hash = hash; },
  bawaan: function () { if (!API.token) return 'beranda'; return Sesi.peran === 'Sopir' ? 'tugas' : 'dashboard'; },
  tampilkan: function (diam) {
    var r = this.urai(); if (!r.id) r.id = this.bawaan();
    var def = Halaman[r.id];
    if (!def) { r.id = 'tidak-ada'; def = Halaman['tidak-ada']; }
    if (!def.publik && !API.token) { sessionStorage.setItem('ak_tujuan', location.hash); return this.ke('#/masuk', true); }
    if (!def.publik && def.peran && def.peran.indexOf(Sesi.peran) < 0) { r.id = this.bawaan(); def = Halaman[r.id]; if (!diam) history.replaceState(null, '', '#/' + r.id); }
    if (def.menu && Sesi.boot && !Sesi.punya(def.menu)) { r.id = this.bawaan(); def = Halaman[r.id]; history.replaceState(null, '', '#/' + r.id); }
    var seq = ++this.seq, self = this, isi = $('#isi'), el = document.createElement('div');
    el.className = 'isi-hal'; el.dataset.hal = r.id;
    var lama = this.rute && this.rute.id === r.id && diam;
    Shell.pasang(def.shell || (def.publik ? 'publik' : (Sesi.peran === 'Sopir' ? 'sopir' : 'kantor')), r.id);
    document.title = (def.judul ? (typeof def.judul === 'function' ? def.judul(r) : def.judul) + ' · ' : '') + 'PT. Mega Corindo Asia - Logistic and Transportation';
    var penangan = [], nanti = [];
    var ctx = { el: el, q: r.q, params: r.params, id: r.id, seq: seq, basi: function () { return seq !== self.seq; },
      on: function (ev, sel, fn) { var h = function (e) { var t = e.target.closest && e.target.closest(sel); if (t && el.contains(t)) fn.call(t, e, t); }; el.addEventListener(ev, h); penangan.push(h); },
      aksi: function (nama, fn) { ctx.on('click', '[data-aksi="' + nama + '"]', function (e, t) { e.preventDefault(); fn(t, e); }); },
      nanti: function (fn) { nanti.push(fn); }, muatUlang: function () { Router.segarkanDiam(true); } };
    var tSkel = null;
    if (!lama) tSkel = setTimeout(function () { if (seq === self.seq) { isi.innerHTML = kerangka(def.kerangka || 'kartu'); } }, 90);
    else isi.firstElementChild && isi.firstElementChild.classList.add('memuat-ulang');
    var gulir = lama ? window.scrollY : 0;
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(tSkel); if (ctx.basi()) return;
      if (self.kini && self.kini.bersih) try { self.kini.bersih(); } catch (e) { }
      isi.innerHTML = ''; if (lama) el.classList.remove('isi-hal'); isi.appendChild(el);
      self.kini = { id: r.id, bersih: ctx.bersih }; self.rute = r;
      ctx.bersih = ctx.bersih || null;
      self.kini.bersih = function () { if (ctx.saatTutup) ctx.saatTutup.forEach(function (f) { try { f(); } catch (e) { } }); };
      window.scrollTo(0, gulir);
      nanti.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    }).catch(function (er) {
      clearTimeout(tSkel); if (ctx.basi()) return;
      console.error(er);
      isi.innerHTML = '<div class="wadah halaman"><div class="kartu kosong">' + ik('peringatan', 'xl') + '<h3>Gagal memuat halaman</h3><p>' + esc(er.message || er) + '</p><button class="btn utama" onclick="Router.segarkanDiam(true)">' + ik('segarkan') + 'Coba lagi</button></div></div>';
    });
  },
  segarkanDiam: debounce(function () { if (Router.rute) Router.tampilkan(true); }, 120)
};
window.addEventListener('hashchange', function () { Router.tampilkan(); });
function setelahTutup(ctx, fn) { (ctx.saatTutup = ctx.saatTutup || []).push(fn); }

function kerangka(jenis) {
  var s = '<div class="wadah skel-hal" aria-busy="true"><div class="skel" style="height:44px;width:min(340px,70%)"></div>';
  if (jenis === 'tabel') s += '<div class="skel" style="height:58px"></div>' + '<div class="skel" style="height:420px"></div>';
  else if (jenis === 'peta') s = '<div class="skel" style="height:calc(100vh - 80px);border-radius:0"></div>';
  else if (jenis === 'sopir') s = '<div class="wadah skel-hal"><div class="skel" style="height:40px;width:60%"></div><div class="skel" style="height:300px"></div><div class="skel" style="height:110px"></div><div class="skel" style="height:110px"></div>';
  else s += '<div class="g4"><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div></div><div class="skel" style="height:360px"></div>';
  return s + '</div>';
}

/* ---------- prefetch niat: kursor/jari mendekati tautan menu */
(function () {
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !API.token) return;
      var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
      if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
      if (d.peran && d.peran.indexOf(Sesi.peran) < 0) return;
      niat[id] = Date.now(); Data.prefetch(d.muat({}, []), true);
    }, { passive: true });
  });
})();

/* ============================================================
 * KOMPONEN UI
 * ============================================================ */
function toast(pesan, jenis, ms) {
  var w = $('#toast'); if (!w) return;
  var t = document.createElement('div'); t.className = 'toast ' + (jenis || ''); t.setAttribute('role', 'status');
  t.innerHTML = ik(jenis === 'ok' ? 'centangBulat' : jenis === 'galat' ? 'peringatan' : jenis === 'peringatan' ? 'peringatan' : 'info') + '<div>' + esc(pesan) + '</div>';
  w.appendChild(t); setTimeout(function () { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, ms || (jenis === 'galat' ? 6000 : 3200));
}
function pesanGalat(er) { return er && er.message ? er.message : String(er); }
function modal(o) {
  var lp = document.createElement('div'); lp.className = 'lapis';
  lp.innerHTML = '<div class="modal ' + (o.ukuran || '') + '" role="dialog" aria-modal="true"><div class="modal-h"><h2>' + esc(o.judul || '') + '</h2><button class="ikon-btn" data-tutup aria-label="Tutup">' + ik('tutup') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' + (o.kaki !== false ? '<div class="modal-kaki">' + (o.kaki || '<button class="btn" data-tutup>Tutup</button>') + '</div>' : '') + '</div>';
  document.body.appendChild(lp);
  var m = { el: lp, tutup: function () { lp.remove(); document.removeEventListener('keydown', esc_); if (o.saatTutup) o.saatTutup(); } };
  var esc_ = function (e) { if (e.key === 'Escape') m.tutup(); };
  document.addEventListener('keydown', esc_);
  lp.addEventListener('click', function (e) { if (e.target === lp || e.target.closest('[data-tutup]')) m.tutup(); });
  setTimeout(function () { var f = lp.querySelector('input:not([type=hidden]):not([disabled]),select,textarea'); if (f && o.fokus !== false && window.innerWidth > 767) f.focus(); }, 30);
  if (o.siap) o.siap(m);
  return m;
}
function konfirmasi(judul, pesan, o) {
  o = o || {};
  return new Promise(function (ok) {
    var jawab = false;
    var m = modal({ judul: judul, ukuran: 'sempit', isi: '<p class="mut">' + pesan + '</p>' + (o.alasan ? '<div class="isian"><label>' + esc(o.alasan) + '</label><textarea class="input" id="kfAlasan" rows="3"></textarea></div>' : ''),
      kaki: '<button class="btn" data-tutup>Batal</button><button class="btn ' + (o.bahaya ? 'merah' : 'utama') + '" id="kfYa">' + esc(o.tombol || 'Ya, lanjutkan') + '</button>', saatTutup: function () { ok(jawab); } });
    $('#kfYa', m.el).onclick = function () { if (o.alasan) { var a = $('#kfAlasan', m.el).value.trim(); if (!a) { $('#kfAlasan', m.el).classList.add('salah'); return; } jawab = a; } else jawab = true; m.tutup(); };
  });
}
function lihatGambar(url) { var d = document.createElement('div'); d.className = 'gambar-besar'; d.innerHTML = '<img alt="Pratinjau" src="' + esc(url) + '">'; d.onclick = function () { d.remove(); }; document.body.appendChild(d); }
/* tombol dengan status memuat */
function sibuk(btn, janji) {
  if (!btn || btn.dataset.sibuk) return janji;
  var asli = btn.innerHTML; btn.dataset.sibuk = 1; btn.disabled = true; btn.innerHTML = '<span class="putar"></span>' + (btn.dataset.teksSibuk || 'Memproses…');
  return Promise.resolve(janji).finally(function () { btn.disabled = false; delete btn.dataset.sibuk; btn.innerHTML = asli; });
}
/* formulir: baca nilai & tampilkan galat per field */
function bacaForm(form) {
  var o = {};
  $$('[name]', form).forEach(function (el) {
    if (el.type === 'checkbox') { if (el.dataset.grup) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; }
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.dataset.tipe === 'rp') o[el.name] = Number(String(el.value).replace(/\D/g, '')) || '';
    else if (el.type === 'number') o[el.name] = el.value === '' ? '' : Number(el.value);
    else if (el.type === 'datetime-local') o[el.name] = el.value ? dariIsoLokal(el.value) : '';
    else o[el.name] = el.value;
  });
  return o;
}
function tampilGalat(form, er) {
  $$('.galat', form).forEach(function (g) { g.remove(); }); $$('.salah', form).forEach(function (g) { g.classList.remove('salah'); });
  var f = er && er.fields; if (!f) return;
  Object.keys(f).forEach(function (k) {
    var el = form.querySelector('[name="' + k + '"]'); if (!el) return;
    el.classList.add('salah'); var g = document.createElement('div'); g.className = 'galat'; g.textContent = f[k];
    (el.closest('.isian') || el.parentNode).appendChild(g);
  });
  var pertama = form.querySelector('.salah'); if (pertama) pertama.focus();
}
function isian(label, html, bantu) { return '<div class="isian"><label>' + esc(label) + '</label>' + html + (bantu ? '<div class="bantu">' + bantu + '</div>' : '') + '</div>'; }
function inp(name, nilai, o) { o = o || {}; return '<input class="input" name="' + name + '" ' + (o.tipe === 'rp' ? 'data-tipe="rp" inputmode="numeric" ' : 'type="' + (o.type || 'text') + '" ') + 'value="' + esc(o.tipe === 'rp' && nilai !== '' && nilai !== undefined && nilai !== null ? ribuan(nilai) : (nilai === undefined || nilai === null ? '' : nilai)) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.wajib ? ' required' : '') + (o.attr ? ' ' + o.attr : '') + '>'; }
function sel(name, opsi, nilai, o) { o = o || {}; return '<select class="input" name="' + name + '"' + (o.attr ? ' ' + o.attr : '') + '>' + (o.kosong !== undefined ? '<option value="">' + esc(o.kosong) + '</option>' : '') + opsi.map(function (x) { var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x; return '<option value="' + esc(v) + '"' + (String(v) === String(nilai === undefined || nilai === null ? '' : nilai) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>'; }
document.addEventListener('input', function (e) { var el = e.target; if (el.dataset && el.dataset.tipe === 'rp') { var pos = el.value.length - el.selectionStart; var n = el.value.replace(/\D/g, ''); el.value = n ? ribuan(n) : ''; try { el.setSelectionRange(el.value.length - pos, el.value.length - pos); } catch (x) { } } });
function kosong(pesan, ikon) { return '<div class="kosong">' + ik(ikon || 'arsip') + '<div>' + esc(pesan) + '</div></div>'; }
function trenHtml(t, satuan) { if (t === null || t === undefined) return '<span class="tren datar">—</span>'; var naik = t >= 0; return '<span class="tren ' + (t === 0 ? 'datar' : naik ? 'naik' : 'turun') + '">' + (naik ? '▲' : '▼') + ' ' + (naik ? '+' : '') + String(Math.round(t * 10) / 10).replace('.', ',') + (satuan || '%') + '</span>'; }
/* kompres foto di perangkat (lebar maks 1280 px, ±300 KB) + stempel waktu & koordinat */
function kompresFoto(file, o) {
  o = o || {};
  return new Promise(function (ok, gagal) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maks = o.lebar || 1280, s = Math.min(1, maks / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s);
        var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
        if (o.stempel) { var fs = Math.max(14, Math.round(w / 45)); g.font = '600 ' + fs + 'px Inter, sans-serif'; var tw = g.measureText(o.stempel).width; g.fillStyle = 'rgba(10,15,28,.78)'; g.fillRect(10, h - fs * 2 - 10, tw + fs * 1.4, fs * 2); g.fillStyle = '#fff'; g.fillText(o.stempel, 10 + fs * .7, h - fs * .75 - 10); }
        var q = 0.82, url = c.toDataURL('image/jpeg', q);
        while (url.length > 680000 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
        ok(url);
      };
      img.onerror = function () { gagal(new Error('Berkas bukan gambar yang valid.')); };
      img.src = r.result;
    };
    r.onerror = function () { gagal(new Error('Gagal membaca berkas.')); };
    if (file.type === 'application/pdf') { r.onload = function () { if (r.result.length > 7e6) gagal(new Error('PDF maks. 5 MB.')); else ok(r.result); }; }
    r.readAsDataURL(file);
  });
}
function pilihBerkas(accept, capture) {
  return new Promise(function (ok) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = accept || 'image/*'; if (capture) i.setAttribute('capture', 'environment');
    i.onchange = function () { ok(i.files && i.files[0] ? i.files[0] : null); }; i.click();
  });
}
