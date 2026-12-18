/* ============================================================
 * demo.js — Mode demo: menjalankan backend ASLI (backend/*.gs yang
 * dirakit) di browser lewat simulator GAS + Airtable tiruan.
 * Aktif otomatis bila js/config.js belum berisi URL /exec.
 * Data demo tersimpan di localStorage perangkat ini saja.
 * ============================================================ */
(function () {
  var KUNCI = 'megacorindo-demo-v1', B = null, gas = null, siapP = null, berkasDemo = {};
  try { berkasDemo = JSON.parse(sessionStorage.getItem('ak_demo_berkas') || '{}'); } catch (e) { }
  function simpanState(S) { try { localStorage.setItem(KUNCI, JSON.stringify(S)); } catch (e) { console.warn('Demo: penyimpanan penuh', e); } }
  var tundaSimpan = null;
  var penyimpan = { muat: function () { try { return JSON.parse(localStorage.getItem(KUNCI) || 'null'); } catch (e) { return null; } }, simpan: function (S) { clearTimeout(tundaSimpan); tundaSimpan = setTimeout(function () { simpanState(S); }, 400); } };

  /* jalur kasar antara dua titik (dengan sedikit belokan) */
  function jalur(a, b, n, sampai) {
    var out = []; sampai = sampai === undefined ? 1 : sampai;
    for (var i = 0; i <= n; i++) { var f = i / n * sampai, bel = Math.sin(f * Math.PI) * 0.06; out.push([a[0] + (b[0] - a[0]) * f + bel * 0.4, a[1] + (b[1] - a[1]) * f - bel]); }
    return out;
  }
  var KOTA = { Makassar: [-5.1263, 119.4083], Parepare: [-4.0135, 119.6255], Palopo: [-3.0016, 120.1955], Bulukumba: [-5.5571, 120.1949], Maros: [-5.0062, 119.5729], Pangkep: [-4.8306, 119.5500] };
  function iso(menitLalu) { return new Date(Date.now() - menitLalu * 60000).toISOString(); }
  function tglIso(hariLalu) { var d = new Date(Date.now() - hariLalu * 86400000); return d.toISOString().slice(0, 10); }

  function seed() {
    var tok = {};
    var post = function (action, payload, t) { var r = B.doPost({ action: action, token: t || tok.owner, payload: payload || {} }); if (!r.ok) console.warn('seed', action, r.error); return r.data; };
    B.jalankan('setupAppEnvironment');
    var sandi = (gas.globals.Logger._log.join('\n').match(/Kata sandi\s+:\s+(\S+)/) || [])[1];
    localStorage.setItem('ak_demo_darurat', sandi || '');
    tok.owner = post('auth.login', { id: 'darurat', sandi: sandi }, '').token;
    var base = location.href.replace(/[#?].*$/, '').replace(/index\.html$/, '').replace(/\/$/, '');
    post('set.simpanRahasia', { nilai: { AIRTABLE_TOKEN: 'patDEMOdemo1234567890abcdef.x', AIRTABLE_BASE_ID: 'appDEMOdemoDEMO12', FONNTE_TOKEN: 'demo-fonnte', APP_URL: base } });
    post('sys.siapkanAirtable');
    post('set.simpan', { nilai: { nama_perusahaan: 'PT. Mega Corindo Asia', alamat: 'Jl. Urip Sumoharjo No. 88, Makassar', telepon: '0411-123456', email_perusahaan: 'halo@contoh.co.id', rekening_bank: 'BCA 123-456-7890 a.n. PT. Mega Corindo Asia', app_url: base, wilayah: 'Sulawesi Selatan', ppn_default_pct: '0' } });
    post('sys.dataContoh');
    post('mst.simpan', { tabel: 'Pengguna', data: { nama: 'Bapak Owner (Demo)', peran: 'Owner', no_wa: '081333333333', email: 'owner@example.com', sandi: 'owner12345' } });
    simpanState(gas.state);
    gas.kosongkanCache();
  }

  function siap() {
    if (siapP) return siapP;
    siapP = muatSkrip('./demo/gas-shim.js?v=' + (window.VERSI || '')).then(function () { return muatSkrip('./demo/backend.js?v=' + (window.VERSI || '')); }).then(function () {
      gas = window.buatGAS({ simpan: penyimpan });
      B = window.buatBackend(gas.globals);
      if (!gas.state.at.tables.Order) {
        var el = document.getElementById('isi'); if (el) el.innerHTML = '<div class="wadah halaman"><div class="kartu kosong"><span class="putar" style="width:28px;height:28px;border:3px solid var(--primary);border-right-color:transparent;border-radius:50%;animation:putar .7s linear infinite"></span><h3>Menyiapkan data demo…</h3><p>Hanya sekali, ±3 detik.</p></div></div>';
        return new Promise(function (ok) { setTimeout(function () { seed(); ok(); }, 50); });
      }
    });
    return siapP;
  }
  /* transport demo: latensi buatan 90–220 ms (meniru GAS hangat) */
  function panggil(req) {
    return siap().then(function () {
      return new Promise(function (ok) {
        var ms = 90 + Math.random() * 130;
        if (req.payload) ['data', 'bukti'].forEach(function (k) { if (typeof req.payload[k] === 'string' && req.payload[k].indexOf('data:') === 0) req.payload['_demo_' + k] = req.payload[k]; });
        setTimeout(function () {
          var res = B.doPost(JSON.parse(JSON.stringify(req)));
          /* simpan pratinjau gambar demo agar thumbnail bisa tampil */
          try { if (res.ok && res.data && res.data.url_drive && req.payload._demo_data) { var m = res.data.url_drive.match(/\/d\/([\w-]+)/); if (m) { berkasDemo[m[1]] = req.payload._demo_data.slice(0, 400000); sessionStorage.setItem('ak_demo_berkas', JSON.stringify(berkasDemo)); } } } catch (e) { }
          ok(res);
        }, ms);
      });
    });
  }
  window.DEMO = {
    siap: siap, panggil: panggil,
    reset: function () { localStorage.removeItem(KUNCI); sessionStorage.clear(); localStorage.removeItem('ak_token'); localStorage.removeItem('ak_tugas'); location.reload(); },
    berkas: function (id) { return berkasDemo[id] || null; },
    sandiDarurat: function () { return localStorage.getItem('ak_demo_darurat'); }
  };
  /* tampilkan gambar demo dari memori, bukan Drive */
  var asli = window.gambarDrive;
  window.gambarDrive = function (url, w) { var m = String(url || '').match(/\/d\/([\w-]+)/); if (m && berkasDemo[m[1]]) return berkasDemo[m[1]]; return asli ? asli(url, w) : url; };
})();
