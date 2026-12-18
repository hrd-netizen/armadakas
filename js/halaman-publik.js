/* ============================================================
 * halaman-publik.js — Beranda, Lacak Kiriman, Verifikasi QR,
 *   Minta Penawaran, Masuk. Tanpa login.
 * ============================================================ */
var FOTO_BAWAAN = (function () {
  var b = 'https://lh3.googleusercontent.com/aida-public/';
  return {
    hero: b + 'AB6AXuArK_fCl6mPqmXmKcC3d3zBAOAqH0z6HKYPLNgSLvw_1hpjRngdrkVm_oAdvXcvMqcs1tppdOmWH3-bjJwvNY6hO9CT6hbdBidCBRN0sNc_qID9Wf7Z3dEw-7jzVs5x4URq20rxgUv1Ww6o5U0CGxNbXtZg8EX6FC2nroGjMCogVO9NxG-cuGgN2TllRV0ConTYzrWtNBDW5Pl5vsGhiLag-aHdRgTxvfQEsWJyXJWW',
    Tronton: b + 'AB6AXuAShkM0ALAucZOFncTrWknUJw2YYazgXsEoz3LOKBdjy5zVCodN_7LJ9W-wv-_h3Bx2TJ5Ax-K1igI-CKVbtwLrohVcG5TXctffE0p-1qxK1n7FW-5ymbQ-yxZAxwrAPWI77gTYeNcnOHiMsxmFwJg0Y79J_XSiMBYg5Rpt3KI85rKJKzXqvggngzSl18kDa-zCbGrj9LpcdTUB4Kyq0PqKnZpahN1Wx9_QWTlol58w',
    Fuso: b + 'AB6AXuCMBIIxYTfT1K0Pk5CaMk8_lnOwbzdEJ5p3Hb62Jpg8HCXSN7lUXKs65LdVYZZKprITKeGsT3bPa7sa41YbdMCLlkS56jP-PoCTSmhExWTXgMGAdKv7qS2_qWOlfDP_ULmAKuUJMIKOB283pNeSzuMCoV3pTOVbR5R4GXWEivWx7t5ym5EgJXbm-nFYIx9kOB69LAP5udJPR0aJp3jMvGZxZSEnseVtjK8DHxdcJmXM',
    Wingbox: b + 'AB6AXuA4cFJdNQ18634HYVJnTYRGvPLQ2wBTItN_gFFFUdDClsAGjetU2_cRVqEezXCs3IIy8oepNGIR6mODEVN2Ox0Kdu837kR9bRnJlno7idw-g66KovwMoCBKxuMAeOK0Ow4e4aEeM9ILc1-OpDnjYJTbw36VGqhRPC7H-syyAaV3VWLSiZwNqgdwJb8IM2erW57_VpP6qiE1gvj9l6gMyvfqkQfk3qOQ6DjVJpVoZs0L',
    CDD: b + 'AB6AXuBAt31kptu3k0Il_cdRq_ZfwHyC1RjmvCd31mRX6-DTu0gUPus-A01bilyurj6H3mB0q-DbaeBEekEwhV62uqj-z1SaJzqEjNiJl5io1cGDxSUp1pOq9VmGElDSVT4kJ6RDst41dRtSQs2SbW0uc_Hg8Zu_HPu6ZoMC0NE4zvkJNpk0uMJhPA1OYlyw2sqjf_xgFzTcQVkmtzb4WrJ_9j1ceIKHgKx5rVQ58NGtYUJt'
  };
})();
FOTO_BAWAAN.Box = FOTO_BAWAAN.CDD; FOTO_BAWAAN['Truk Engkel'] = FOTO_BAWAAN.CDD; FOTO_BAWAAN.Pikap = FOTO_BAWAAN.CDD;
function fotoArmada(url, jenis) { return url ? gambarDrive(url, 900) : (FOTO_BAWAAN[jenis] || FOTO_BAWAAN.Fuso); }
function imgAman(src, alt) { return '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '" loading="lazy" onerror="this.remove()">'; }
var PUB = null;
function muatPub() { return Q('pub.info', {}, { ttl: 300000 }).then(function (d) { PUB = d; return d; }); }

/* ---------- BERANDA */
Router.daftar('beranda', {
  publik: true, judul: 'Lacak Armada', kerangka: 'kartu',
  muat: function () { return [['pub.info', {}]]; },
  render: function (ctx) {
    return muatPub().then(function (d) {
      var s = d.set || {}, contoh = d.contoh;
      ctx.el.innerHTML =
        '<section class="hero wadah"><div class="hero-grid"><div>' +
        '<h1>Lacak <em>Armada</em></h1><p class="sub">Manajemen armada lebih cerdas untuk bisnis yang terus bergerak.</p>' +
        '<p class="desk">Pelacakan GPS, dokumen digital, dan penagihan — semua dalam satu platform. ' + esc(s.nama_perusahaan || '') + ' melayani pengiriman ' + esc(s.wilayah || 'seluruh Indonesia') + '.</p>' +
        '<div class="baris" style="margin-top:28px"><a class="btn utama besar" href="#/lacak">Lacak Kiriman ' + ik('kanan') + '</a><a class="btn garis besar" href="#/masuk">' + ik('kunci') + 'Masuk</a></div>' +
        '<div class="fitur3"><div><span class="kotak-ikon">' + ik('target') + '</span>Pelacakan GPS</div><div><span class="kotak-ikon">' + ik('laporan') + '</span>Efisiensi Operasional</div><div><span class="kotak-ikon">' + ik('dunia') + '</span>Jangkauan Pengiriman</div></div></div>' +
        '<div class="hero-foto">' + imgAman(s.hero_foto_url ? gambarDrive(s.hero_foto_url, 1400) : FOTO_BAWAAN.hero, 'Armada perusahaan') +
        '<div class="info"><span class="bulat-oranye denyut"></span><div style="flex:1;min-width:0"><div class="tebal kecil">' + (d.aktif ? d.aktif + ' Armada Aktif Terpantau' : 'Armada Aktif Terpantau') + '</div><div class="mini mut potong">' + esc(contoh ? contoh.rute + (contoh.eta_menit !== null ? ' • ETA ' + durasi(contoh.eta_menit) : '') : 'Posisi diperbarui otomatis dari ponsel sopir') + '</div></div><span class="oranye tebal kecil">Live GPS</span></div></div></div></section>' +
        '<section class="wadah" id="b-lacak"><div class="kartu" style="padding:clamp(20px,3vw,34px)"><div class="baris antara" style="align-items:flex-start"><div><h2>Lacak Kiriman</h2><p class="mut" style="margin-top:6px">Masukkan nomor order dan 4 digit terakhir nomor WhatsApp untuk memantau status pengiriman.</p></div><span class="chip oranye">' + ik('perisai', 'sm') + 'Pembaruan Real-Time</span></div>' +
        '<form id="fLacak" class="g3" style="margin-top:22px;grid-template-columns:1fr 1fr auto;align-items:end"><div class="isian"><label>No. Order</label><div class="input-ikon">' + ik('struk') + '<input class="input" name="no" placeholder="Contoh: ORD-2612-0045" required autocomplete="off"></div></div>' +
        '<div class="isian"><label>4 Digit Terakhir No. WA</label><div class="input-ikon">' + ik('hp') + '<input class="input" name="wa4" placeholder="Contoh: 4920" inputmode="numeric" maxlength="4" required></div></div><button class="btn utama besar" style="min-height:46px">Lacak ' + ik('cari') + '</button></form></div></section>' +
        '<section class="wadah" id="b-armada" style="margin-top:56px"><div class="baris antara" style="align-items:flex-end;margin-bottom:22px"><div><h2 style="font-size:28px">Armada Kami</h2><p class="mut" style="margin-top:6px">Pilihan unit kendaraan terawat untuk berbagai skala kebutuhan logistik Anda.</p></div><a class="oranye tebal" href="#/?ke=penawaran">Minta Penawaran ' + ik('kanan', 'sm') + '</a></div>' +
        '<div class="g4 tetap2">' + (d.armada_jenis.length ? d.armada_jenis : [{ jenis: 'Tronton', unit: 0 }, { jenis: 'Fuso', unit: 0 }, { jenis: 'Wingbox', unit: 0 }, { jenis: 'CDD', unit: 0 }]).slice(0, 8).map(function (a) {
          return '<div class="kartu-foto"><div class="foto"><span class="ganti">' + ik('truk', 'xl') + '</span>' + imgAman(fotoArmada(a.foto_url, a.jenis), a.jenis) + '</div><div class="badan" style="display:grid;gap:8px"><div class="baris antara"><h3 style="font-size:19px">' + esc(a.jenis) + '</h3><span class="panah">' + ik('kanan', 'sm') + '</span></div>' +
            '<div class="kecil mut baris rapat">' + ik('truk', 'sm oranye') + (a.unit ? a.tersedia + ' dari ' + a.unit + ' unit tersedia' : 'Tersedia sesuai jadwal') + '</div>' + (a.kap_maks ? '<div class="kecil mut baris rapat">' + ik('rute', 'sm oranye') + 'Kapasitas ' + (a.kap_min === a.kap_maks ? a.kap_maks : a.kap_min + '–' + a.kap_maks) + ' ton' + (a.area ? ' • ' + esc(a.area) : '') + '</div>' : '') + '</div></div>';
        }).join('') + '</div></section>' +
        '<section class="wadah" id="b-layanan" style="margin-top:56px"><h2 style="font-size:28px;margin-bottom:22px">Layanan</h2><div class="g3">' +
        [['gps', 'Pelacakan Real-Time', 'Posisi armada dari ponsel sopir, riwayat rute, dan geofence titik muat & bongkar.'], ['dok', 'Dokumen Digital & POD', 'Surat jalan, foto bongkar, dan tanda tangan penerima tersimpan rapi per order.'], ['pesan', 'Notifikasi Otomatis', 'Kabar WhatsApp & email di setiap tahap: berangkat, tiba, serah terima, dan invoice.']].map(function (x) { return '<div class="kartu"><span class="kotak-ikon oranye">' + ik(x[0]) + '</span><h3 style="margin:16px 0 8px">' + x[1] + '</h3><p class="mut">' + x[2] + '</p></div>'; }).join('') + '</div></section>' +
        '<section class="wadah" id="b-penawaran" style="margin-top:56px"><div class="kartu"><div class="grid"><div class="k5"><span class="eyebrow">' + ik('kirim', 'sm') + 'Minta Penawaran</span><h2 style="font-size:28px">Kirim muatan Anda bersama kami</h2><p class="mut" style="margin-top:10px">Isi formulir singkat ini. Tim kami akan menghubungi Anda lewat WhatsApp dengan penawaran harga dan jadwal armada.</p>' +
        '<div class="tumpuk" style="margin-top:22px">' + (s.telepon ? '<div class="baris">' + ik('hp', 'oranye') + esc(s.telepon) + '</div>' : '') + (s.alamat ? '<div class="baris">' + ik('lokasi', 'oranye') + esc(s.alamat) + '</div>' : '') + '</div></div>' +
        '<form class="k7 formulir" id="fPenawaran"><div class="g2">' + isian('Nama Anda *', inp('nama', '', { wajib: true })) + isian('Perusahaan', inp('perusahaan', '')) + isian('No. WhatsApp *', inp('wa', '', { ph: '08xxxxxxxxxx', wajib: true, attr: 'inputmode="tel"' })) + isian('Email', inp('email', '', { type: 'email' })) +
        isian('Kota asal *', inp('asal', '', { wajib: true, ph: 'Makassar' })) + isian('Kota tujuan *', inp('tujuan', '', { wajib: true, ph: 'Parepare' })) + isian('Jenis armada', sel('jenis_armada', d.jenis_armada && d.jenis_armada.length ? d.jenis_armada : ['Truk Engkel', 'CDD', 'Fuso', 'Tronton', 'Wingbox', 'Box', 'Pikap'], '', { kosong: 'Belum tahu' })) + isian('Tanggal muat', inp('tanggal', '', { type: 'date' })) +
        isian('Jenis muatan', inp('muatan', '', { ph: 'Semen, sembako, …' })) + isian('Perkiraan berat (ton)', inp('berat', '', { type: 'number', attr: 'min="0" step="0.1"' })) + '</div>' + isian('Catatan', '<textarea class="input" name="catatan" rows="3"></textarea>') +
        '<input name="situs" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button class="btn utama besar">Kirim Permintaan ' + ik('kirim') + '</button></form></div></div></section>' +
        '<footer class="kaki-situs" id="b-tentang"><div class="wadah baris antara">' + Shell.logo(true) + '<p class="mut kecil">© ' + new Date().getFullYear() + ' ' + esc(s.nama_perusahaan || 'PT. Mega Corindo Asia - Logistic and Transportation') + '. Sistem Manajemen Transportasi & Pelacakan Armada Terpadu.</p><div class="baris kecil tebal"><a href="#/lacak">Lacak Kiriman</a><a href="#/masuk">Masuk Pegawai</a>' + (s.telepon ? '<a href="tel:' + esc(s.telepon) + '">Hubungi Kami</a>' : '') + '</div></div></footer>';
      ctx.on('submit', '#fLacak', function (e) { e.preventDefault(); var f = bacaForm(e.target); Router.ke('#/lacak?no=' + encodeURIComponent(f.no.trim().toUpperCase()) + '&wa4=' + encodeURIComponent(f.wa4.trim())); });
      ctx.on('submit', '#fPenawaran', function (e) {
        e.preventDefault(); var f = e.target, btn = $('button', f);
        sibuk(btn, T('pub.penawaran', bacaForm(f)).then(function (r) {
          f.outerHTML = '<div class="k7 catatan-info ok" style="align-items:center">' + ik('centangBulat', 'lg') + '<div><b>Permintaan terkirim.</b> Nomor permintaan Anda <b>' + esc(r.no_order || '') + '</b>. Tim kami akan segera menghubungi lewat WhatsApp.</div></div>';
        }).catch(function (er) { tampilGalat(f, er); toast(pesanGalat(er), 'galat'); }));
      });
      var ke = ctx.q.ke;
      if (ke) ctx.nanti(function () { var t = $('#b-' + ke); if (t) setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40); });
      Shell.tandai(ke || 'beranda');
    });
  }
});

/* ---------- LACAK KIRIMAN (publik, tanpa login) */
Router.daftar('lacak', {
  publik: true, judul: 'Lacak Kiriman', kerangka: 'sopir',
  render: function (ctx) {
    var t = ctx.params[0] || ctx.q.t, no = ctx.q.no, wa4 = ctx.q.wa4;
    if (!t && !(no && wa4)) {
      ctx.el.innerHTML = '<div class="wadah halaman" style="max-width:640px"><div class="kartu"><h1 style="font-size:30px">Lacak Kiriman</h1><p class="mut" style="margin:8px 0 20px">Masukkan nomor order dan 4 digit terakhir nomor WhatsApp yang terdaftar.</p>' +
        '<form id="fL" class="formulir">' + isian('No. Order', '<div class="input-ikon">' + ik('struk') + '<input class="input" name="no" required placeholder="ORD-2612-0045" autocomplete="off"></div>') + isian('4 digit terakhir No. WA', '<div class="input-ikon">' + ik('hp') + '<input class="input" name="wa4" required maxlength="4" inputmode="numeric" placeholder="4920"></div>') + '<button class="btn utama besar penuh">Lacak ' + ik('cari') + '</button></form></div></div>';
      ctx.on('submit', '#fL', function (e) { e.preventDefault(); var f = bacaForm(e.target); Router.ke('#/lacak?no=' + encodeURIComponent(f.no.trim().toUpperCase()) + '&wa4=' + encodeURIComponent(f.wa4.trim())); });
      return;
    }
    var p = t ? { t: t } : { no: no, wa4: wa4 };
    return Promise.all([Q('pub.lacak', p, { ttl: 45000 }), muatPub().catch(function () { })]).then(function (h) {
      var d = h[0], aktifGps = ['Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar'].indexOf(d.status) >= 0;
      var eta = d.eta && aktifGps ? Math.round((new Date(d.eta) - Date.now()) / 60000) : null;
      ctx.el.innerHTML = '<div class="wadah halaman" style="max-width:760px"><div class="tumpuk lega">' +
        '<div class="kartu"><div class="baris antara">' + (d.dibatalkan ? '<span class="chip merah">Dibatalkan</span>' : chipStatus(d.status)) + (eta !== null ? '<span class="oranye tebal" style="font-size:18px">ETA ' + (eta > 0 ? durasi(eta) : 'segera') + '</span>' : '') + '</div>' +
        '<h1 style="font-size:clamp(30px,7vw,44px);margin:16px 0 10px">' + esc(d.no_order) + '</h1><div class="baris" style="font-size:18px">' + ik('rute', 'oranye') + esc(d.kota_asal) + ' ' + ik('kanan', 'sm') + ' ' + esc(d.kota_tujuan) + '</div></div>' +
        '<div class="kartu tanpa"><div class="peta" id="petaLacak" style="height:300px;border:0;border-radius:0"></div><div class="kartu-kaki baris antara">' +
        (d.posisi ? '<span class="baris rapat">' + ik('jam', 'oranye') + 'Diperbarui ' + jam(d.posisi.waktu) + ' · ' + relatif(d.posisi.waktu) + '</span><span class="biru tebal">GPS Aktif</span>' : '<span class="mut">' + (aktifGps ? 'Menunggu posisi pertama dari armada' : 'Posisi terakhir tidak ditampilkan setelah serah terima') + '</span>') + '</div></div>' +
        '<div class="kartu"><h2 style="margin-bottom:12px">Status Pengiriman</h2><div class="linimasa vertikal">' + d.timeline.map(function (x, i) {
          var kls = x.aktif ? 'aktif' : x.selesai ? 'selesai' : (i > 0 && d.timeline[i - 1].aktif ? 'berikut depan' : 'depan');
          return '<div class="lm ' + kls + '"><span class="jam">' + (x.waktu ? jam(x.waktu) : '--:--') + '</span><span class="tt"></span><div><div class="t1">' + esc(x.status) + (x.kota ? ' · ' + esc(x.kota) : '') + '</div>' + (x.waktu ? '<div class="t2">' + tgl(x.waktu) + '</div>' : '') + '</div></div>';
        }).join('') + '</div></div>' +
        (d.nopol ? '<div class="kartu"><div class="baris nowrap" style="gap:18px"><div style="width:120px;height:84px;border-radius:12px;overflow:hidden;background:var(--bg-elevated);flex-shrink:0">' + imgAman(fotoArmada(d.foto_armada, d.jenis_armada), d.nopol) + '</div><div style="flex:1;min-width:0"><div class="baris antara"><h2>' + esc(d.nopol) + '</h2><span class="chip">' + esc(d.jenis_armada) + '</span></div><div class="baris rapat" style="margin-top:8px">' + ik('profil', 'oranye sm') + 'Pengemudi: <b>' + esc(d.sopir || '-') + '</b></div></div></div></div>' : '') +
        (d.pod ? '<a class="btn utama besar penuh glow" href="' + esc(d.pod) + '" target="_blank" rel="noopener">' + ik('unduh') + 'Unduh Bukti Serah Terima (PDF)</a>' : d.pod_menyusul ? '<div class="catatan-info">' + ik('info') + 'Bukti serah terima sedang dibuat. Muat ulang halaman ini dalam 1–2 menit.</div>' : '') +
        '<p class="tengah mini mut">' + esc(d.perusahaan || '') + ' · Halaman diperbarui otomatis tiap menit.</p></div></div>';
      ctx.nanti(function () {
        Peta.buat($('#petaLacak'), { gulir: false, zum: 9 }).then(function (m) {
          if (!m) return; var batas = [];
          if (d.rute && d.rute.length > 1) { Peta.rute(m, d.rute); batas = batas.concat(d.rute); }
          if (d.muat) { Peta.geofence(m, d.muat, 300, 'Lokasi muat'); batas.push(d.muat); }
          if (d.bongkar) { Peta.geofence(m, d.bongkar, 300, 'Lokasi bongkar', true); batas.push(d.bongkar); }
          if (d.posisi) { L.marker([d.posisi.lat, d.posisi.lng], { icon: Peta.ikonTruk() }).addTo(m).bindTooltip(esc(d.nopol) + ' · ' + esc(d.status), { permanent: true, direction: 'top', offset: [0, -24] }); batas.push([d.posisi.lat, d.posisi.lng]); }
          if (batas.length > 1) m.fitBounds(batas, { padding: [30, 30] }); else if (batas[0]) m.setView(batas[0], 12);
        });
        if (aktifGps) { var iv = setInterval(function () { if (ctx.basi()) return clearInterval(iv); if (document.visibilityState === 'visible') Q('pub.lacak', p, { ttl: 0 }); }, 60000); setelahTutup(ctx, function () { clearInterval(iv); }); }
      });
    }).catch(function (er) {
      ctx.el.innerHTML = '<div class="wadah halaman" style="max-width:640px"><div class="kartu kosong">' + ik('cari', 'xl') + '<h2>' + (er.code === 'EXPIRED' ? 'Tautan kedaluwarsa' : 'Kiriman tidak ditemukan') + '</h2><p>' + esc(pesanGalat(er)) + '</p><a class="btn utama" href="#/lacak">Coba lagi</a></div></div>';
    });
  }
});

/* ---------- VERIFIKASI QR DOKUMEN */
Router.daftar('verifikasi', {
  publik: true, judul: 'Verifikasi Dokumen',
  render: function (ctx) {
    var kode = ctx.params.join('/');
    if (!kode) {
      ctx.el.innerHTML = '<div class="wadah halaman" style="max-width:620px"><div class="kartu"><h1 style="font-size:30px">Verifikasi Dokumen</h1><p class="mut" style="margin:8px 0 18px">Pindai QR pada invoice, kwitansi, surat jalan, atau bukti serah terima, atau masukkan kodenya.</p><form id="fV" class="formulir">' + isian('Nomor dan kode (mis. INV-2612-0001.AB12CD34EF)', '<input class="input" name="k" required>') + '<button class="btn utama besar">Periksa</button></form></div></div>';
      ctx.on('submit', '#fV', function (e) { e.preventDefault(); Router.ke('#/verifikasi/' + encodeURIComponent(bacaForm(e.target).k.trim())); });
      return;
    }
    return Q('pub.verifikasi', { kode: kode }).then(function (d) {
      var baris = [['Jenis dokumen', d.jenis], ['Nomor', d.nomor], ['Tanggal', d.tanggal ? tgl(d.tanggal) : ''], ['Total', d.total ? rp(d.total) : ''], ['Status', d.status], ['Pelanggan', d.pelanggan], ['Rute', d.rute], ['Referensi', d.referensi], ['Jatuh tempo', d.jatuh_tempo ? tgl(d.jatuh_tempo) : ''], ['Jumlah order', d.jumlah_order]].filter(function (b) { return b[1]; });
      ctx.el.innerHTML = '<div class="wadah halaman" style="max-width:620px"><div class="kartu tengah" style="display:grid;gap:16px;justify-items:center">' +
        (d.valid ? '<span class="kotak-ikon hijau bulat" style="width:84px;height:84px">' + ik('perisai', 'xl') + '</span><h1 style="font-size:28px">Dokumen Asli</h1><p class="mut">Kode verifikasi cocok dengan catatan ' + esc(d.perusahaan || 'perusahaan') + '.</p>'
          : '<span class="kotak-ikon merah bulat" style="width:84px;height:84px">' + ik('peringatan', 'xl') + '</span><h1 style="font-size:28px">Tidak Valid</h1><p class="mut">Kode verifikasi tidak cocok. Dokumen ini mungkin palsu atau telah diubah. Hubungi kami untuk konfirmasi.</p>') +
        (d.valid ? '<dl class="kv" style="width:100%;text-align:left;margin-top:10px">' + baris.map(function (b) { return '<dt>' + b[0] + '</dt><dd>' + esc(b[1]) + '</dd>'; }).join('') + '</dl>' : '<div class="mono mut">' + esc(d.nomor) + '</div>') +
        '<a class="btn garis" href="#/">' + ik('rumah') + 'Ke beranda</a></div></div>';
    });
  }
});

/* ---------- MASUK */
Router.daftar('masuk', {
  publik: true, judul: 'Masuk', shell: 'polos',
  render: function (ctx) {
    if (API.token && Sesi.boot) { Router.ke('#/' + Router.bawaan(), true); return; }
    API.hangatkan('masuk');
    var demo = DEMO_MODE ? '<div class="subkartu tumpuk"><div class="baris rapat tebal kecil">' + ik('info', 'sm oranye') + 'Mode demo — pilih peran untuk mencoba:</div><div class="baris rapat">' +
      [['Owner', '081333333333', 'owner12345'], ['Admin', '081100000301', 'admin12345'], ['Keuangan', '081100000302', 'keu123456'], ['Sopir', '081100000201', 'sopir12345']].map(function (x) { return '<button type="button" class="btn kecil" data-demo="' + x[1] + '|' + x[2] + '">' + x[0] + '</button>'; }).join('') + '</div></div>' : '';
    ctx.el.innerHTML = '<div class="masuk-layout"><div class="masuk-kiri">' + imgAman(FOTO_BAWAAN.hero, '').replace('<img', '<img class="latar"') + Shell.logo(true) +
      '<div class="sembunyi-hp"><span class="chip" style="margin-bottom:18px"><span class="bulat-oranye" style="width:8px;height:8px"></span>Sistem Manajemen Transportasi Terpadu</span><h1 style="font-size:clamp(30px,3.4vw,44px);max-width:16ch">Kendali Penuh Armada & Keuangan dalam Satu Platform.</h1><p class="mut" style="margin-top:14px;max-width:48ch;color:#D5DCE8">Pantau pergerakan armada secara langsung, kelola biaya operasional, dan optimalkan setiap rute pengiriman.</p></div></div>' +
      '<div class="masuk-kanan"><div class="kartu kartu-masuk" style="padding:clamp(22px,3vw,40px)"><div class="logo" style="margin-bottom:24px"><span class="kotak gelap">' + ik('truk') + '</span><span class="merek"><b>PT. Mega Corindo Asia</b><small>Logistic and Transportation</small></span></div><h2 style="font-size:28px;font-weight:800">Masuk ke Aplikasi</h2><p class="mut" style="margin:6px 0 24px">Masukkan No. WA atau Email dan kata sandi Anda</p>' +
      '<form id="fMasuk" class="formulir">' + isian('No. WA atau Email', '<input class="input" name="id" autocomplete="username" required placeholder="Contoh: 081234567890 atau nama@perusahaan.id">') +
      '<div class="isian"><div class="baris antara"><label>Kata Sandi</label><a class="oranye kecil tebal" href="#" data-aksi="lupa">Lupa Kata Sandi?</a></div><div class="input-ikon" style="position:relative"><input class="input" name="sandi" type="password" autocomplete="current-password" required placeholder="Masukkan kata sandi Anda" style="padding-left:14px;padding-right:50px"><button type="button" class="ikon-btn kanan-btn" data-aksi="mata" aria-label="Tampilkan sandi" style="width:38px;height:38px">' + ik('mata') + '</button></div></div>' +
      '<div id="galatMasuk"></div><button class="btn utama besar penuh glow">Masuk ' + ik('kanan', 'sm') + '</button></form>' + (demo ? '<div style="margin-top:18px">' + demo + '</div>' : '') +
      '<div class="pemisah" style="margin:22px 0"></div><div class="tengah kecil mut baris rapat" style="justify-content:center">' + ik('kunci', 'sm oranye') + 'Koneksi aman & terenkripsi · <a href="#/" class="oranye">Beranda</a></div></div></div></div>';
    var kirim = function (id, sandi, btn) {
      $('#galatMasuk').innerHTML = '';
      return sibuk(btn, Sesi.masuk(id, sandi).then(function () {
        var tujuan = sessionStorage.getItem('ak_tujuan'); sessionStorage.removeItem('ak_tujuan');
        _pasca = false; Router.ke(tujuan && tujuan.indexOf('#/masuk') < 0 ? tujuan : '#/' + Router.bawaan(), true); pascaBoot();
        toast('Selamat datang, ' + Sesi.boot.me.nama + '.', 'ok');
      }).catch(function (er) { $('#galatMasuk').innerHTML = '<div class="catatan-info galat">' + ik('peringatan') + '<span>' + esc(pesanGalat(er)) + '</span></div>'; }));
    };
    ctx.on('submit', '#fMasuk', function (e) { e.preventDefault(); var f = bacaForm(e.target); kirim(f.id.trim(), f.sandi, $('button.utama', e.target)); });
    ctx.aksi('mata', function (b) { var i = $('input[name=sandi]', ctx.el); i.type = i.type === 'password' ? 'text' : 'password'; });
    ctx.aksi('lupa', function () { modal({ judul: 'Lupa kata sandi', ukuran: 'sempit', isi: '<p class="mut">Hubungi Owner perusahaan. Owner dapat mengirim sandi sementara ke WhatsApp Anda dari menu <b>Master Data → Pengguna</b>.</p>' }); });
    ctx.on('click', '[data-demo]', function (e, b) { var x = b.dataset.demo.split('|'); $('input[name=id]', ctx.el).value = x[0]; $('input[name=sandi]', ctx.el).value = x[1]; kirim(x[0], x[1], $('#fMasuk button.utama', ctx.el)); });
  }
});

Router.daftar('tidak-ada', { publik: true, judul: 'Tidak ditemukan', render: function (ctx) { ctx.el.innerHTML = '<div class="wadah halaman"><div class="kartu kosong">' + ik('peta', 'xl') + '<h2>Halaman tidak ditemukan</h2><a class="btn utama" href="#/">Ke beranda</a></div></div>'; } });
