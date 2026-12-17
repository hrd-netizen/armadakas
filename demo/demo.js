/* ============================================================
 * demo.js — Mode demo: menjalankan backend ASLI (backend/*.gs yang
 * dirakit) di browser lewat simulator GAS + Airtable tiruan.
 * Aktif otomatis bila js/config.js belum berisi URL /exec.
 * Data demo tersimpan di localStorage perangkat ini saja.
 * ============================================================ */
(function () {
  var KUNCI = 'armadakas-demo-v1', B = null, gas = null, siapP = null, berkasDemo = {};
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
    var log = function () { }, tok = {};
    var post = function (action, payload, t) { var r = B.doPost({ action: action, token: t || tok.owner, payload: payload || {} }); if (!r.ok) console.warn('seed', action, r.error); return r.data; };
    B.jalankan('setupAppEnvironment');
    var sandi = (gas.globals.Logger._log.join('\n').match(/Kata sandi\s+:\s+(\S+)/) || [])[1];
    localStorage.setItem('ak_demo_darurat', sandi || '');
    tok.owner = post('auth.login', { id: 'darurat', sandi: sandi }, '').token;
    var base = location.href.replace(/[#?].*$/, '').replace(/index\.html$/, '').replace(/\/$/, '');
    post('set.simpanRahasia', { nilai: { AIRTABLE_TOKEN: 'patDEMOdemo1234567890abcdef.x', AIRTABLE_BASE_ID: 'appDEMOdemoDEMO12', FONNTE_TOKEN: 'demo-fonnte', APP_URL: base } });
    post('sys.siapkanAirtable');
    post('set.simpan', { nilai: { nama_perusahaan: 'PT ArmadaKas Logistik Nusantara', alamat: 'Jl. Urip Sumoharjo No. 88, Makassar', telepon: '0411-123456', email_perusahaan: 'halo@armadakas.id', rekening_bank: 'BCA 123-456-7890 a.n. PT ArmadaKas Logistik', app_url: base, wilayah: 'Sulawesi Selatan', ppn_default_pct: '0' } });
    post('sys.dataContoh');
    post('mst.simpan', { tabel: 'Pengguna', data: { nama: 'Bapak Owner', peran: 'Owner', no_wa: '081333333333', email: 'owner@armadakas.id', sandi: 'owner12345' } });
    post('mst.simpan', { tabel: 'Pengguna', data: { nama: 'Sari Dispatcher', peran: 'Admin', no_wa: '081111111111', sandi: 'admin12345' } });
    post('mst.simpan', { tabel: 'Pengguna', data: { nama: 'Rina Keuangan', peran: 'Keuangan', no_wa: '081222222222', email: 'keuangan@armadakas.id', sandi: 'keu123456' } });
    post('mst.simpan', { tabel: 'Pelanggan', data: { nama_perusahaan: 'PT Wilmar Nabati', nama_kontak: 'Dewi Anggraini', no_wa: '081234560004', email: 'logistik@wilmar.contoh', termin_hari: 30, opsi_notif: ['WA', 'Email'] } });
    tok.admin = post('auth.login', { id: '081111111111', sandi: 'admin12345' }, '').token;
    tok.keu = post('auth.login', { id: '081222222222', sandi: 'keu123456' }, '').token;
    var boot = post('auth.boot', {}, tok.admin), m = boot.master;
    var pel = m.pelanggan, arm = m.armada, sop = m.sopir;
    var A = function (jenis, i) { return arm.filter(function (a) { return a.jenis === jenis; })[i || 0]; };
    var sTok = function (i) { return post('auth.login', { id: sop[i].no_wa, sandi: 'sopir12345' }, '').token; };
    var lokal = function (isoS) { return new Date(isoS).toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' }); };
    var buat = function (d) { if (d.jadwal_muat && new Date(d.jadwal_muat) < new Date()) d.tgl_order = lokal(d.jadwal_muat); return post('order.simpan', { data: d }, tok.admin); };
    var titik = function (asal, tujuan) { return { lat_muat: KOTA[asal][0], lng_muat: KOTA[asal][1], lat_bongkar: KOTA[tujuan][0], lng_bongkar: KOTA[tujuan][1], alamat_muat: 'Gudang ' + asal, alamat_bongkar: 'Gudang Penerima ' + tujuan }; };
    var img = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    var jalan = function (no, iSopir, tahap, persen) {
      var st = sTok(iSopir), o = post('order.get', { no: no }, tok.admin).order, a = [o.lat_muat, o.lng_muat], b = [o.lat_bongkar, o.lng_bongkar];
      var urut = ['Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar'];
      urut.slice(0, tahap).forEach(function (s, k) {
        var pos = s === 'Menuju Lokasi Muat' ? [a[0] - 0.03, a[1] + 0.02] : (s === 'Tiba/Bongkar' ? b : a);
        post('sopir.status', { no: no, status: s, lat: pos[0], lng: pos[1], waktu: iso((tahap - k) * 70) }, st);
      });
      if (tahap >= 3) { var pts = jalur(a, b, 14, persen || 1).map(function (p, i, arr) { return { lat: p[0], lng: p[1], acc: 12, spd: 45 + (i % 4) * 5, bat: 90 - i * 2, t: iso((arr.length - i) * 12), src: 'Interval' }; }); post('gps.kirim', { titik: pts }, st); }
      return st;
    };
    /* order aktif hari ini */
    var j = function (jamLagi) { return new Date(Date.now() + jamLagi * 3600e3).toISOString(); };
    var o1 = buat(Object.assign({ id_pelanggan: pel[0].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Parepare', jenis_armada: 'Tronton', jadwal_muat: j(-5), berat_ton: 24, jenis_muatan: 'Semen Curah', id_armada: A('Tronton').id_armada, id_sopir: sop[0].id_sopir, konfirmasi: true }, titik('Makassar', 'Parepare'))).no_order;
    post('uj.beri', { no: o1, metode: 'Tunai' }, tok.keu);
    var s0 = jalan(o1, 0, 3, 0.62);
    post('biaya.catat', { no: o1, kategori: 'BBM', nominal: 450000, keterangan: 'SPBU Maros', data: img }, s0);
    post('biaya.catat', { no: o1, kategori: 'Tol', nominal: 185000, keterangan: 'Tol Seksi 4', data: img }, s0);
    var o2 = buat(Object.assign({ id_pelanggan: pel[1].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Palopo', jenis_armada: 'Tronton', jadwal_muat: j(-1), berat_ton: 18, jenis_muatan: 'Sembako', id_armada: A('Tronton', 1).id_armada, id_sopir: sop[1].id_sopir, konfirmasi: true }, titik('Makassar', 'Palopo'))).no_order;
    post('uj.beri', { no: o2, metode: 'Transfer', kode_akun: '1-201' }, tok.keu);
    jalan(o2, 1, 1);
    var o3 = buat(Object.assign({ id_pelanggan: pel[3] ? pel[3].id_pelanggan : pel[2].id_pelanggan, kota_asal: 'Maros', kota_tujuan: 'Pangkep', jenis_armada: 'Wingbox', jadwal_muat: j(-4), berat_ton: 12, jenis_muatan: 'Minyak Goreng', id_armada: A('Wingbox').id_armada, id_sopir: sop[3].id_sopir, konfirmasi: true }, titik('Maros', 'Pangkep'))).no_order;
    post('uj.beri', { no: o3, metode: 'Tunai' }, tok.keu);
    var s3 = jalan(o3, 3, 4, 1);
    post('dok.unggah', { no: o3, jenis: 'Foto Bongkar', data: img }, s3);
    post('biaya.catat', { no: o3, kategori: 'Bongkar-Muat', nominal: 250000, keterangan: 'Kuli bongkar', data: img }, s3);
    var o4 = buat(Object.assign({ id_pelanggan: pel[2].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Bulukumba', jenis_armada: 'Fuso', jadwal_muat: j(-9), berat_ton: 8, jenis_muatan: 'Pupuk', id_armada: A('Fuso').id_armada, id_sopir: sop[2].id_sopir, konfirmasi: true }, titik('Makassar', 'Bulukumba'))).no_order;
    post('uj.beri', { no: o4, metode: 'Tunai' }, tok.keu);
    var s2 = jalan(o4, 2, 4, 1);
    ['Surat Jalan', 'Foto Bongkar'].forEach(function (x) { post('dok.unggah', { no: o4, jenis: x, data: img }, s2); });
    post('dok.unggah', { no: o4, jenis: 'TTD Penerima', data: img, nama_penerima: 'Pak Yusuf' }, s2);
    post('biaya.catat', { no: o4, kategori: 'BBM', nominal: 600000, data: img }, s2);
    post('sopir.status', { no: o4, status: 'Selesai (POD)', lat: KOTA.Bulukumba[0], lng: KOTA.Bulukumba[1], penerima: 'Pak Yusuf' }, s2);
    post('biaya.verifikasi', { ids: post('biaya.list', { status: 'Menunggu' }, tok.keu).filter(function (b) { return b.no_order === o4; }).map(function (b) { return b.id_biaya; }), setuju: true }, tok.keu);
    post('uj.rekonsiliasi', { id: post('uj.list', {}, tok.keu).daftar.filter(function (u) { return u.no_order === o4; })[0].id_uj }, tok.keu);
    buat({ id_pelanggan: pel[0].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Parepare', jenis_armada: 'CDD', jadwal_muat: j(5), berat_ton: 4.2, jenis_muatan: 'Kemasan', id_armada: A('CDD').id_armada, konfirmasi: true });
    buat({ id_pelanggan: pel[2].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Bulukumba', jenis_armada: 'Fuso', jadwal_muat: j(20), berat_ton: 6, jenis_muatan: 'Gabah' });
    post('pub.penawaran', { nama: 'Ibu Sari', perusahaan: 'UD Sumber Rezeki', wa: '085200001111', asal: 'Makassar', tujuan: 'Parepare', jenis_armada: 'CDD', tanggal: tglIso(-3), muatan: 'Air mineral', berat: 4 }, '');
    /* diskon perlu persetujuan */
    var oD = buat({ id_pelanggan: pel[1].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Palopo', jenis_armada: 'Tronton', jadwal_muat: j(28), tarif_sepakat: 7000000, berat_ton: 20 }).no_order;
    post('order.konfirmasi', { no: oD }, tok.admin);
    /* order selesai minggu lalu → invoice */
    var selesaiLalu = function (iPel, asal, tujuan, jenis, iSop, tarif) {
      var no = buat(Object.assign({ id_pelanggan: pel[iPel].id_pelanggan, kota_asal: asal, kota_tujuan: tujuan, jenis_armada: jenis, jadwal_muat: j(-30), id_armada: A(jenis).id_armada, id_sopir: sop[iSop].id_sopir, konfirmasi: true, tarif_sepakat: tarif }, titik(asal, tujuan))).no_order;
      post('uj.beri', { no: no, metode: 'Tunai' }, tok.keu);
      var st = jalan(no, iSop, 4, 1);
      ['Surat Jalan', 'Foto Bongkar'].forEach(function (x) { post('dok.unggah', { no: no, jenis: x, data: img }, st); });
      post('dok.unggah', { no: no, jenis: 'TTD Penerima', data: img, nama_penerima: 'Penerima Gudang' }, st);
      post('biaya.catat', { no: no, kategori: 'BBM', nominal: Math.round(tarif * 0.12 / 1000) * 1000, data: img }, st);
      post('sopir.status', { no: no, status: 'Selesai (POD)', lat: KOTA[tujuan][0], lng: KOTA[tujuan][1] }, st);
      post('biaya.verifikasi', { ids: post('biaya.list', { status: 'Menunggu' }, tok.keu).filter(function (b) { return b.no_order === no; }).map(function (b) { return b.id_biaya; }), setuju: true }, tok.keu);
      post('uj.rekonsiliasi', { id: post('uj.list', {}, tok.keu).daftar.filter(function (u) { return u.no_order === no; })[0].id_uj }, tok.keu);
      return no;
    };
    var x1 = selesaiLalu(0, 'Makassar', 'Parepare', 'Tronton', 1, 4500000), x2 = selesaiLalu(0, 'Maros', 'Pangkep', 'Wingbox', 3, 2500000), x3 = selesaiLalu(1, 'Makassar', 'Parepare', 'CDD', 2, 2200000), x4 = selesaiLalu(2, 'Makassar', 'Bulukumba', 'Fuso', 2, 3800000);
    var i1 = post('inv.buat', { id_pelanggan: pel[0].id_pelanggan, orders: [x1, x2], kirim: true }, tok.keu);
    post('inv.bayar', { no: i1.no_invoice, nominal: 3000000, tgl: tglIso(0), metode: 'Transfer' }, tok.keu);
    var i2 = post('inv.buat', { id_pelanggan: pel[1].id_pelanggan, orders: [x3], kirim: true }, tok.keu);
    post('inv.bayar', { no: i2.no_invoice, nominal: 2200000, tgl: tglIso(0), metode: 'Transfer' }, tok.keu);
    var i3 = post('inv.buat', { id_pelanggan: pel[2].id_pelanggan, orders: [x4], kirim: true }, tok.keu);
    post('kas.manual', { tgl: tglIso(0), kode_akun: '1-201', kode_akun_lawan: '6-102', jenis: 'Keluar', nominal: 3500000, keterangan: 'Sewa kantor bulan ini' }, tok.keu);
    post('kas.manual', { tgl: tglIso(0), kode_akun: '1-201', kode_akun_lawan: '5-102', jenis: 'Keluar', nominal: 1750000, keterangan: 'Ganti 2 ban', id_armada: A('Tronton').id_armada }, tok.keu);
    post('kas.manual', { tgl: tglIso(0), kode_akun: '1-201', kode_akun_lawan: '4-101', jenis: 'Masuk', nominal: 50000000, keterangan: 'Setoran modal kerja' }, tok.owner);
    post('notif.kuras', {}, tok.owner); post('notif.kuras', {}, tok.owner);

    /* mundurkan tanggal: order "lalu" selesai 8–12 hari lalu, invoice INV ke-3 sudah lewat tempo */
    var T = gas.state.at.tables;
    [x1, x2, x3, x4].forEach(function (no, k) {
      var r = T.Order.rows.filter(function (x) { return x.fields.no_order === no; })[0]; var hari = 12 - k;
      r.fields.tgl_order = tglIso(hari + 1); r.fields.jadwal_muat = iso((hari + 1) * 1440); r.fields.waktu_tiba = iso(hari * 1440 + 60); r.fields.waktu_selesai = iso(hari * 1440); r.fields.eta = iso(hari * 1440 + (k === 2 ? 120 : -30));
    });
    var r3 = T.Invoice.rows.filter(function (x) { return x.fields.no_invoice === i3.no_invoice; })[0]; r3.fields.tgl_terbit = tglIso(40); r3.fields.jatuh_tempo = tglIso(19); r3.fields.status = 'Jatuh Tempo';
    /* riwayat 5 bulan untuk grafik & laporan (langsung ke tabel tiruan) */
    var rute = [['Makassar', 'Parepare', 'Tronton', 4500000], ['Makassar', 'Palopo', 'Tronton', 8500000], ['Makassar', 'Bulukumba', 'Fuso', 3800000], ['Maros', 'Pangkep', 'Wingbox', 2500000], ['Makassar', 'Parepare', 'CDD', 2200000]];
    var seq = 500;
    for (var b = 5; b >= 1; b--) {
      var n = 14 + b * 2 + (b % 2) * 5;
      for (var q = 0; q < n; q++) {
        var rr = rute[(q + b) % rute.length], a = arm.filter(function (x) { return x.jenis === rr[2]; })[0] || arm[0], d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - b); d.setDate(1 + (q * 2) % 27);
        var t = rr[3] * (1 + ((q % 5) - 2) * 0.03), biaya = Math.round(t * (0.55 + (q % 7) * 0.025)), selesai = new Date(d.getTime() + 8 * 3600e3);
        var noH = 'ORD-' + String(d.getFullYear()).slice(2) + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + (seq++);
        T.Order.rows.push({ id: 'recH' + seq, createdTime: d.toISOString(), fields: { no_order: noH, tgl_order: d.toISOString().slice(0, 10), id_pelanggan: pel[q % pel.length].id_pelanggan, kota_asal: rr[0], kota_tujuan: rr[1], jenis_armada: rr[2], id_armada: a.id_armada, id_sopir: sop[q % sop.length].id_sopir, status: 'Lunas', tarif_sepakat: Math.round(t), total_uang_jalan: biaya, total_biaya_trip: biaya, laba_kotor: Math.round(t) - biaya, margin_pct: Math.round((t - biaya) / t * 1000) / 10, waktu_tiba: new Date(selesai.getTime() - 3600e3).toISOString(), waktu_selesai: selesai.toISOString(), eta: new Date(selesai.getTime() - (q % 9 === 0 ? 2 : 0.5) * 3600e3).toISOString(), dokumen_lengkap: 'Ya', jarak_tempuh_km: 150 + q * 3, jejak: '[]', token_lacak: 'h' + seq } });
      }
    }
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
