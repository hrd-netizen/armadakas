/* ============================================================
 * halaman-keuangan.js — Uang Jalan & Verifikasi Biaya & Rekonsiliasi,
 *   Invoice & Piutang, Detail Invoice + pembayaran, Buku Kas, Laporan
 *   (8 jenis + unduh Excel/PDF di browser).
 * ============================================================ */
var KO = ['Owner', 'Keuangan'];
function bolehUang() { return KO.indexOf(Sesi.peran) >= 0; }
function opsiAkunKas(nilai) { return sel('kode_akun', mst('akun').filter(function (a) { return a.tipe === 'Kas' || a.tipe === 'Bank'; }).map(function (a) { return { v: a.kode_akun, l: a.kode_akun + ' · ' + a.nama_akun }; }), nilai); }
var IKON_BIAYA = { BBM: 'bbm', Tol: 'tol', Parkir: 'parkir', 'Bongkar-Muat': 'paket', Makan: 'makan', Retribusi: 'gedung', Perbaikan: 'kunciInggris', Lainnya: 'titik3' };

/* ============================================================
 * KEUANGAN OPERASIONAL
 * ============================================================ */
Router.daftar('keuangan', {
  peran: K_PERAN, menu: 'keuangan', judul: 'Uang Jalan & Verifikasi Biaya', kerangka: 'tabel',
  muat: function () { return [['uj.list', {}], ['biaya.list', { status: 'Menunggu' }]]; },
  render: function (ctx) {
    HST.keu = HST.keu || { tab: 'verifikasi', q: '' };
    if (ctx.q.tab) HST.keu.tab = ctx.q.tab;
    var st = HST.keu;
    return Promise.all([Q('uj.list', {}), Q('biaya.list', { status: 'Menunggu' })]).then(function (h) {
      if (ctx.basi()) return;
      var uj = h[0], biaya = h[1], boleh = bolehUang();
      var q = st.q.toLowerCase(), byF = biaya.filter(function (b) { return !q || (b.no_order + ' ' + b.sopir + ' ' + b.nopol).toLowerCase().indexOf(q) >= 0; });
      var aktifRek = st.rek ? uj.daftar.filter(function (u) { return u.id_uj === st.rek; })[0] : uj.daftar.filter(function (u) { return u.status === 'Diberikan' && ['Tiba/Bongkar', 'Selesai (POD)', 'Ditagih', 'Lunas'].indexOf(u.status_order) >= 0; })[0];
      var panelRek = aktifRek ? '<div class="kartu"><div class="kartu-h" style="align-items:flex-start"><div><div class="eyebrow" style="text-transform:uppercase;letter-spacing:.06em">Ringkasan Trip Aktif</div><h2>Rekonsiliasi Trip</h2><div class="mut kecil" style="margin-top:4px">' + esc(aktifRek.no_order) + ' • ' + esc(aktifRek.rute) + '</div></div><span class="kotak-ikon">' + ik('struk') + '</span></div>' +
        '<div class="subkartu"><dl class="kv"><dt>Uang Jalan Diberikan</dt><dd>' + rp(aktifRek.nominal_diberikan) + '</dd><dt>Biaya Terverifikasi</dt><dd class="biru">' + rp(aktifRek.biaya_terverifikasi) + '</dd></dl><div class="pemisah"></div><div class="baris antara"><b>Selisih</b><span class="oranye angka-besar" style="font-size:28px">' + rp(aktifRek.selisih_sementara) + '</span></div></div>' +
        '<div class="catatan-info" style="margin-top:16px">' + ik('info', 'oranye') + '<span>' + (aktifRek.selisih_sementara >= 0 ? 'Selisih positif dicatat sebagai pengembalian sisa uang jalan ke kas.' : 'Selisih negatif dibayarkan ke sopir sebagai kekurangan uang jalan.') + (aktifRek.biaya_menunggu ? ' Masih ada <b>' + aktifRek.biaya_menunggu + '</b> biaya menunggu verifikasi.' : '') + '</span></div>' +
        (boleh && aktifRek.status === 'Diberikan' ? '<button class="btn utama besar penuh glow" style="margin-top:16px" data-aksi="rekon" data-id="' + esc(aktifRek.id_uj) + '"' + (aktifRek.biaya_menunggu ? ' disabled' : '') + '>Selesaikan Rekonsiliasi ' + ik('kanan', 'sm') + '</button>' : '<div class="chip hijau" style="margin-top:16px">' + ik('centang', 'sm') + aktifRek.status + '</div>') + '</div>'
        : '<div class="kartu">' + kosong('Tidak ada trip yang menunggu rekonsiliasi.', 'centangBulat') + '</div>';
      var isi = '';
      if (st.tab === 'verifikasi') {
        isi = '<div class="grid"><div class="kartu tanpa k8"><div class="kartu-isi baris antara"><div><h2>Antrean Verifikasi Biaya</h2><p class="mut kecil" style="margin-top:4px">Periksa struk digital sebelum menyetujui klaim perjalanan.</p></div><div class="cari">' + ik('cari') + '<input class="input" id="cariBiaya" value="' + esc(st.q) + '" placeholder="Cari sopir / No. Order…"></div></div>' +
          '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Struk</th><th>Sopir</th><th>No. Order</th><th>Kategori</th><th class="angka">Nominal</th><th>Status</th><th class="kanan">Aksi</th></tr></thead><tbody>' +
          (byF.length ? byF.map(function (b) { return '<tr><td data-l="Struk">' + (b.thumb ? '<img class="thumb" src="' + esc(b.thumb) + '" alt="Struk" data-aksi="lihat" data-src="' + esc(gambarDrive(b.url_struk, 1400)) + '" loading="lazy">' : '<span class="thumb kosong-t">' + ik('struk') + '</span>') + '</td>' +
            '<td data-l="Sopir"><b>' + esc(b.sopir) + '</b><div class="kecil mut">' + esc(b.nopol) + (b.jenis_armada ? ' • ' + esc(b.jenis_armada) : '') + '</div></td><td data-l="Order"><a class="biru tebal" href="#/order-detail/' + esc(b.no_order) + '">' + esc(b.no_order) + '</a><div class="mini mut">' + tglJam(b.waktu) + '</div></td>' +
            '<td data-l="Kategori"><span class="chip">' + ik(IKON_BIAYA[b.kategori] || 'struk', 'sm oranye') + esc(b.kategori) + '</span>' + (b.keterangan ? '<div class="mini mut">' + esc(b.keterangan) + '</div>' : '') + '</td><td data-l="Nominal" class="angka tebal">' + rp(b.nominal) + '</td><td data-l="Status"><span class="chip oranye"><span class="bulat"></span>Menunggu</span></td>' +
            '<td data-l="Aksi">' + (boleh ? '<div class="aksi"><button class="btn kecil garis-biru" data-aksi="setujui" data-id="' + esc(b.id_biaya) + '">Setujui</button><button class="btn kecil garis-merah" data-aksi="tolak" data-id="' + esc(b.id_biaya) + '">Tolak</button></div>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="7">' + kosong('Tidak ada biaya yang menunggu verifikasi.', 'centangBulat') + '</td></tr>') + '</tbody></table></div>' +
          (boleh && byF.length > 1 ? '<div class="kartu-kaki baris antara"><span class="mut kecil">' + byF.length + ' struk · total ' + rp(byF.reduce(function (s, b) { return s + angka(b.nominal); }, 0)) + '</span><button class="btn kecil garis-biru" data-aksi="setujuiSemua">Setujui semua yang tampil</button></div>' : '') + '</div><div class="k4">' + panelRek + '</div></div>';
      } else if (st.tab === 'uang') {
        isi = (uj.perlu.length ? '<div class="kartu tanpa" style="margin-bottom:20px"><div class="kartu-isi"><h2>Perlu Uang Jalan</h2><p class="mut kecil">Order terkonfirmasi yang belum diberi uang jalan. Default dari tarif standar rute.</p></div><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>No. Order</th><th>Rute</th><th>Sopir / Armada</th><th>Jadwal</th><th class="angka">Standar</th><th class="kanan">Aksi</th></tr></thead><tbody>' +
          uj.perlu.map(function (o) { return '<tr><td data-l="Order"><a class="oranye tebal" href="#/order-detail/' + esc(o.no_order) + '">' + esc(o.no_order) + '</a></td><td data-l="Rute">' + esc(o.kota_asal) + ' → ' + esc(o.kota_tujuan) + '</td><td data-l="Sopir">' + esc(o.sopir || '—') + ' ' + (o.nopol ? '<span class="plat">' + esc(o.nopol) + '</span>' : '') + '</td><td data-l="Jadwal">' + tglJam(o.jadwal_muat) + '</td><td data-l="Standar" class="angka">' + rp(o.uang_jalan_standar) + '</td><td data-l="Aksi">' + (boleh && o.id_sopir ? '<div class="aksi"><button class="btn kecil utama" data-aksi="beri" data-no="' + esc(o.no_order) + '" data-std="' + o.uang_jalan_standar + '">Beri Uang Jalan</button></div>' : '<span class="mini mut">' + (o.id_sopir ? '' : 'Belum ada sopir') + '</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
          '<div class="kartu tanpa"><div class="kartu-isi"><h2>Riwayat Uang Jalan</h2></div><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>ID</th><th>Order</th><th>Sopir</th><th>Diserahkan</th><th class="angka">Diberikan</th><th class="angka">Biaya OK</th><th class="angka">Selisih</th><th>Status</th><th></th></tr></thead><tbody>' +
          (uj.daftar.length ? uj.daftar.map(function (u) { return '<tr><td data-l="ID" class="mono kecil">' + esc(u.id_uj) + '</td><td data-l="Order"><a class="oranye" href="#/order-detail/' + esc(u.no_order) + '">' + esc(u.no_order) + '</a><div class="mini mut">' + esc(u.rute) + '</div></td><td data-l="Sopir">' + esc(u.sopir) + '</td><td data-l="Diserahkan">' + tglJam(u.tgl_serah) + ' · ' + esc(u.metode) + '</td><td data-l="Diberikan" class="angka">' + rp(u.nominal_diberikan) + '</td><td data-l="Biaya OK" class="angka">' + rp(u.biaya_terverifikasi) + '</td><td data-l="Selisih" class="angka ' + (u.status === 'Direkonsiliasi' ? '' : 'oranye') + '">' + rp(u.status === 'Direkonsiliasi' ? u.selisih : u.selisih_sementara) + '</td><td data-l="Status"><span class="chip ' + (u.status === 'Direkonsiliasi' ? 'hijau' : 'biru') + '">' + esc(u.status) + '</span></td><td data-l=""><button class="btn kecil hantu" data-aksi="pilihRek" data-id="' + esc(u.id_uj) + '">Rekonsiliasi ' + ik('chevKanan', 'sm') + '</button></td></tr>'; }).join('') : '<tr><td colspan="9">' + kosong('Belum ada uang jalan') + '</td></tr>') + '</tbody></table></div></div>';
      } else {
        var siap = uj.daftar.filter(function (u) { return u.status === 'Diberikan'; });
        isi = '<div class="grid"><div class="k5 tumpuk">' + (siap.length ? siap.map(function (u) { return '<button class="ra' + (aktifRek && aktifRek.id_uj === u.id_uj ? ' aktif' : '') + '" data-aksi="pilihRek" data-id="' + esc(u.id_uj) + '" style="text-align:left;color:inherit">' + ik('struk', 'oranye') + '<span class="isi"><b>' + esc(u.no_order) + '</b><div class="kecil mut">' + esc(u.sopir) + ' · ' + esc(u.status_order) + '</div></span><span class="angka">' + rp(u.selisih_sementara) + '</span></button>'; }).join('') : kosong('Semua uang jalan sudah direkonsiliasi.', 'centangBulat')) + '</div><div class="k7">' + panelRek + '</div></div>';
      }
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><div class="eyebrow">' + ik('dompet', 'sm') + 'Keuangan Operasional</div><h1>Uang Jalan & Verifikasi Biaya</h1><p>Tinjau bukti pengeluaran sopir, setujui klaim perjalanan, dan selesaikan rekonsiliasi trip.</p></div><span class="chip" style="padding:10px 16px">' + ik('kalender', 'sm oranye') + 'Periode: Hari Ini, ' + tgl(new Date()) + '</span></div>' +
        '<div class="tab">' + [['uang', 'Uang Jalan', uj.perlu.length], ['verifikasi', 'Verifikasi Biaya', biaya.length], ['rekon', 'Rekonsiliasi', uj.daftar.filter(function (u) { return u.status === 'Diberikan'; }).length]].map(function (t) { return '<button class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + t[1] + (t[2] ? '<span class="lencana-mini">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' + isi + '</div>';
      ctx.aksi('tab', function (b) { st.tab = b.dataset.t; Router.segarkanDiam(); });
      ctx.aksi('lihat', function (b) { lihatGambar(b.dataset.src); });
      ctx.on('input', '#cariBiaya', debounce(function (e) { st.q = e.target.value; Router.segarkanDiam(); }, 250));
      ctx.aksi('pilihRek', function (b) { st.rek = b.dataset.id; if (st.tab === 'uang') st.tab = 'rekon'; Router.segarkanDiam(); });
      var verif = function (b, ids, setuju, alasan) { sibuk(b, T('biaya.verifikasi', { ids: ids, setuju: setuju, alasan: alasan }).then(function () { toast(setuju ? 'Biaya disetujui.' : 'Biaya ditolak.', 'ok'); Router.segarkanDiam(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); })); };
      ctx.aksi('setujui', function (b) { verif(b, [b.dataset.id], true); });
      ctx.aksi('setujuiSemua', function (b) { konfirmasi('Setujui ' + byF.length + ' biaya?', 'Total ' + rp(byF.reduce(function (s, x) { return s + angka(x.nominal); }, 0)) + '. Pastikan struk sudah diperiksa.').then(function (y) { if (y) verif(b, byF.map(function (x) { return x.id_biaya; }), true); }); });
      ctx.aksi('tolak', function (b) { konfirmasi('Tolak biaya ini?', 'Sopir akan melihat alasan penolakan.', { alasan: 'Alasan penolakan', bahaya: true, tombol: 'Tolak' }).then(function (a) { if (a) verif(b, [b.dataset.id], false, a); }); });
      ctx.aksi('rekon', function (b) { konfirmasi('Selesaikan rekonsiliasi?', 'Selisih akan dicatat otomatis di buku kas.').then(function (y) { if (y) sibuk(b, T('uj.rekonsiliasi', { id: b.dataset.id }).then(function (r) { toast('Rekonsiliasi selesai. Selisih ' + rp(r.selisih) + ' dicatat di kas.', 'ok'); st.rek = null; Router.segarkanDiam(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); })); }); });
      ctx.aksi('beri', function (b) {
        var m = modal({ judul: 'Beri uang jalan ' + b.dataset.no, ukuran: 'sempit', isi: '<form class="formulir" id="fUj">' + isian('Nominal (Rp)', inp('nominal', b.dataset.std, { tipe: 'rp' }), 'Standar rute: ' + rp(b.dataset.std) + '. Di atas standar perlu persetujuan Owner.') + isian('Metode', sel('metode', ['Tunai', 'Transfer'], 'Tunai')) + isian('Dari akun', opsiAkunKas('1-101')) + '</form>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bUj">Simpan & catat kas keluar</button>' });
        $('#bUj', m.el).onclick = function () { var f = bacaForm($('#fUj', m.el)); f.no = b.dataset.no; sibuk(this, T('uj.beri', f).then(function (r) { m.tutup(); toast(r.perlu_persetujuan ? r.pesan : 'Uang jalan dicatat.', r.perlu_persetujuan ? 'peringatan' : 'ok'); Router.segarkanDiam(); }).catch(function (er) { tampilGalat($('#fUj', m.el), er); toast(pesanGalat(er), 'galat'); })); };
      });
    });
  }
});

/* ============================================================
 * INVOICE & PIUTANG
 * ============================================================ */
Router.daftar('invoice', {
  peran: K_PERAN, menu: 'invoice', judul: 'Invoice & Piutang', kerangka: 'tabel',
  muat: function () { return bolehUang() ? [['inv.siap', {}], ['inv.list', {}]] : [['inv.list', {}]]; },
  render: function (ctx) {
    HST.inv = HST.inv || { status: 'Semua', pilih: {} };
    var st = HST.inv, boleh = bolehUang();
    return Promise.all([boleh ? Q('inv.siap', {}) : Promise.resolve([]), Q('inv.list', {})]).then(function (h) {
      if (ctx.basi()) return;
      var siap = h[0], inv = h[1], bulan = hariIni().slice(0, 7);
      var buka = inv.filter(function (i) { return ['Lunas', 'Batal'].indexOf(i.status) < 0; });
      var jt = buka.filter(function (i) { return i.lewat_hari > 0; });
      var lunasBln = inv.filter(function (i) { return i.status === 'Lunas'; });
      var stat = function (judul, nilai, ket, ikon, warna) { return '<div class="stat"><div style="min-width:0"><div class="label">' + judul + '</div><div class="nilai ' + (warna || '') + '">' + nilai + '</div><div class="ket">' + ket + '</div></div><span class="kotak-ikon ' + (warna || '') + '">' + ik(ikon) + '</span></div>'; };
      var grupAktif = st.grup && siap.filter(function (g) { return g.id_pelanggan === st.grup; })[0] || siap[0];
      var dipilih = grupAktif ? grupAktif.orders.filter(function (o) { return st.pilih[o.no_order] !== false; }) : [];
      var daftar = inv.filter(function (i) { return st.status === 'Semua' || (st.status === 'Jatuh Tempo' ? i.lewat_hari > 0 && ['Lunas', 'Batal'].indexOf(i.status) < 0 : i.status === st.status); });
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><h1>Invoice & Piutang</h1><p>Kelola penagihan pelanggan, pantau jatuh tempo, dan catat pembayaran.</p></div><div class="baris">' + (boleh ? '<button class="btn" data-aksi="ekspor">' + ik('unduh') + 'Ekspor Laporan</button>' : '') + '</div></div>' +
        '<div class="g4" style="margin-bottom:22px">' + stat('Siap Ditagih', rp(siap.reduce(function (s, g) { return s + g.total; }, 0)), siap.reduce(function (s, g) { return s + g.orders.length; }, 0) + ' order selesai (POD)', 'struk', 'oranye') +
        stat('Terkirim', rp(buka.reduce(function (s, i) { return s + angka(i.sisa); }, 0)), buka.length + ' invoice menunggu bayar', 'kirim', 'biru') +
        stat('Jatuh Tempo', rp(jt.reduce(function (s, i) { return s + angka(i.sisa); }, 0)), jt.length + ' invoice perlu tindak lanjut', 'peringatan', 'kuning') +
        stat('Lunas', rp(lunasBln.reduce(function (s, i) { return s + angka(i.total); }, 0)), lunasBln.length + ' invoice lunas (90 hari)', 'centangBulat', 'ungu') + '</div>' +
        (boleh && grupAktif ? '<div class="kartu" style="margin-bottom:22px"><div class="kartu-h" style="align-items:flex-start"><div class="baris nowrap" style="align-items:flex-start"><span class="kotak-ikon">' + ik('gedung') + '</span><div><div class="baris rapat"><h2>Siap Ditagih — ' + esc(grupAktif.pelanggan) + '</h2><span class="chip">' + grupAktif.orders.length + ' Order Tersedia</span></div><p class="mut kecil" style="margin-top:4px">Pilih order yang POD-nya lengkap untuk digabungkan dalam satu invoice. Termin ' + (grupAktif.termin_hari || 0) + ' hari.</p></div></div>' +
          '<div class="baris">' + (siap.length > 1 ? sel('gp', siap.map(function (g) { return { v: g.id_pelanggan, l: g.pelanggan + ' (' + g.orders.length + ')' }; }), grupAktif.id_pelanggan, { attr: 'id="pilGrup" style="width:auto"' }) : '') + '<button class="btn utama" data-aksi="buatInv"' + (dipilih.length ? '' : ' disabled') + '>' + ik('tambah') + 'Buat Invoice (' + dipilih.length + ' order)</button></div></div>' +
          '<div class="daftar">' + grupAktif.orders.map(function (o) { var on = st.pilih[o.no_order] !== false; return '<label class="item" style="cursor:pointer"><input type="checkbox" class="cek" data-no="' + esc(o.no_order) + '"' + (on ? ' checked' : '') + ' style="width:22px;height:22px;accent-color:var(--primary)"><div class="isi"><div class="judul">' + esc(o.no_order) + ' • ' + esc(o.kota_asal) + ' → ' + esc(o.kota_tujuan) + '</div><div class="sub">' + esc(o.jenis_armada || '') + (o.nopol ? ' (' + esc(o.nopol) + ')' : '') + ' • Selesai ' + tgl(o.waktu_selesai) + '</div></div><div class="kanan"><div class="tebal">' + rp(o.tarif_sepakat) + '</div><div class="mini biru">POD Terverifikasi</div></div></label>'; }).join('') + '</div></div>' : '') +
        '<div class="kartu tanpa"><div class="kartu-isi baris antara"><div><h2>Daftar Invoice</h2><p class="mut kecil" style="margin-top:4px">Riwayat penagihan dan status pelunasan piutang pelanggan.</p></div><div class="baris rapat">' + ['Semua', 'Jatuh Tempo', 'Sebagian', 'Terkirim', 'Lunas'].map(function (s) { return '<button class="btn kecil ' + (st.status === s ? 'utama' : 'hantu') + '" data-aksi="fs" data-s="' + s + '">' + s + '</button>'; }).join('') + '</div></div>' +
        '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>No. Invoice</th><th>Pelanggan</th><th>Tgl Terbit</th><th>Jatuh Tempo</th><th class="angka">Total</th><th class="angka">Sisa</th><th>Status</th><th class="kanan">Aksi</th></tr></thead><tbody>' +
        (daftar.length ? daftar.map(function (i) { var telat = i.lewat_hari > 0 && ['Lunas', 'Batal'].indexOf(i.status) < 0; return '<tr><td data-l="No."><a class="tebal" href="#/invoice-detail/' + esc(i.no_invoice) + '">' + esc(i.no_invoice) + '</a></td><td data-l="Pelanggan">' + esc(i.pelanggan) + '</td><td data-l="Terbit">' + tgl(i.tgl_terbit) + '</td><td data-l="Tempo" class="' + (telat ? 'oranye' : '') + '">' + tgl(i.jatuh_tempo) + '</td><td data-l="Total" class="angka tebal">' + rp(i.total) + '</td><td data-l="Sisa" class="angka ' + (angka(i.sisa) > 0 ? 'oranye tebal' : '') + '">' + rp(i.sisa) + '</td><td data-l="Status">' + chipInvoice(telat ? 'Jatuh Tempo' : i.status) + '</td>' +
          '<td data-l="Aksi">' + (boleh ? '<div class="aksi"><button class="btn kecil" data-aksi="pdf" data-no="' + esc(i.no_invoice) + '">PDF</button>' + (i.status !== 'Batal' && i.status !== 'Lunas' ? '<button class="btn kecil" data-aksi="kirim" data-no="' + esc(i.no_invoice) + '">Kirim WA/Email</button><button class="btn kecil utama" data-aksi="bayar" data-no="' + esc(i.no_invoice) + '" data-sisa="' + i.sisa + '">Catat Bayar</button>' : '<button class="btn kecil hantu" disabled>Catat Bayar</button>') + '</div>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="8">' + kosong('Belum ada invoice') + '</td></tr>') + '</tbody></table></div></div></div>';
      ctx.on('change', '.cek', function (e, c) { st.pilih[c.dataset.no] = c.checked; Router.segarkanDiam(); });
      ctx.on('change', '#pilGrup', function (e) { st.grup = e.target.value; st.pilih = {}; Router.segarkanDiam(); });
      ctx.aksi('fs', function (b) { st.status = b.dataset.s; Router.segarkanDiam(); });
      ctx.aksi('buatInv', function () { formBuatInvoice(grupAktif, dipilih); });
      ctx.aksi('pdf', function (b) { bukaPdfInvoice(b, b.dataset.no); });
      ctx.aksi('kirim', function (b) { sibuk(b, T('inv.kirim', { no: b.dataset.no }).then(function () { toast('Invoice dikirim ke antrean WA/Email pelanggan.', 'ok'); Router.segarkanDiam(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); })); });
      ctx.aksi('bayar', function (b) { formBayar(b.dataset.no, angka(b.dataset.sisa)); });
      ctx.aksi('ekspor', function () { Ekspor.xlsx('invoice-' + hariIni(), inv.map(function (i) { return { 'No. Invoice': i.no_invoice, Pelanggan: i.pelanggan, 'Tgl Terbit': i.tgl_terbit, 'Jatuh Tempo': i.jatuh_tempo, Total: angka(i.total), Dibayar: angka(i.total_dibayar), Sisa: angka(i.sisa), Status: i.status }; })); });
    });
  }
});
function bukaPdfInvoice(btn, no) {
  var w = window.open('', '_blank');
  sibuk(btn, T('inv.pdf', { no: no }).then(function (r) { if (w) w.location = r.url; else window.open(r.url, '_blank'); }).catch(function (er) { if (w) w.close(); toast(pesanGalat(er), 'galat'); }));
}
function formBuatInvoice(grup, orders) {
  var sub = orders.reduce(function (s, o) { return s + angka(o.tarif_sepakat); }, 0), ppn0 = angka((Sesi.boot.set || {}).ppn_default_pct);
  var tempo = new Date(Date.now() + (grup.termin_hari || 0) * 86400e3).toISOString().slice(0, 10);
  var m = modal({ judul: 'Buat invoice — ' + grup.pelanggan, isi: '<div class="daftar">' + orders.map(function (o) { return '<div class="item"><div class="isi"><b>' + esc(o.no_order) + '</b> · ' + esc(o.kota_asal + ' → ' + o.kota_tujuan) + '</div><span>' + rp(o.tarif_sepakat) + '</span></div>'; }).join('') + '</div>' +
    '<form class="formulir" id="fInv"><div class="g3">' + isian('Diskon (Rp)', inp('diskon', '', { tipe: 'rp', ph: '0' })) + isian('PPN (%)', inp('ppn_pct', ppn0, { type: 'number', attr: 'min="0" max="12" step="0.5"' })) + isian('Jatuh tempo', inp('jatuh_tempo', tempo, { type: 'date' })) + '</div>' + isian('Catatan', '<textarea class="input" name="catatan" rows="2"></textarea>') +
    '<div class="subkartu"><dl class="kv"><dt>Subtotal</dt><dd>' + rp(sub) + '</dd><dt>Total</dt><dd class="oranye" id="totInv" style="font-size:20px">' + rp(sub) + '</dd></dl></div><label class="cek"><input type="checkbox" name="kirim" checked> Kirim ke pelanggan (WhatsApp & Email) sekarang</label></form>',
    kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bInv">Terbitkan Invoice</button>' });
  var f = $('#fInv', m.el), hitung = function () { var x = bacaForm(f), d = angka(x.diskon), p = angka(x.ppn_pct), t = (sub - d) + Math.round((sub - d) * p / 100); $('#totInv', m.el).textContent = rp(t); };
  f.addEventListener('input', hitung); hitung();
  $('#bInv', m.el).onclick = function () { var x = bacaForm(f); x.id_pelanggan = grup.id_pelanggan; x.orders = orders.map(function (o) { return o.no_order; }); sibuk(this, T('inv.buat', x).then(function (r) { m.tutup(); HST.inv.pilih = {}; toast('Invoice ' + r.no_invoice + ' terbit' + (x.kirim ? ' & dikirim.' : '.'), 'ok'); Router.ke('#/invoice-detail/' + r.no_invoice); }).catch(function (er) { tampilGalat(f, er); toast(pesanGalat(er), 'galat'); })); };
}
function formBayar(no, sisa) {
  var m = modal({ judul: 'Catat pembayaran ' + no, ukuran: 'sempit', isi: '<form class="formulir" id="fBayar">' + isian('Nominal (Rp)', inp('nominal', sisa, { tipe: 'rp' }), 'Sisa tagihan ' + rp(sisa) + '. Boleh bayar sebagian.') + '<div class="g2">' + isian('Tanggal bayar', inp('tgl', hariIni(), { type: 'date' })) + isian('Metode', sel('metode', ['Transfer', 'Tunai', 'Giro'], 'Transfer')) + '</div>' + isian('Masuk ke akun', opsiAkunKas('1-201')) +
    '<div class="unggah" id="uBukti">' + ik('unggah') + '<span>Bukti transfer (opsional)</span></div><div id="pBukti"></div></form>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bBayar">Simpan & terbitkan kwitansi</button>' });
  var bukti = null;
  $('#uBukti', m.el).onclick = function () { pilihBerkas('image/*,application/pdf').then(function (f) { if (!f) return; kompresFoto(f).then(function (u) { bukti = u; $('#pBukti', m.el).innerHTML = '<span class="chip hijau">' + ik('centang', 'sm') + esc(f.name) + '</span>'; }); }); };
  $('#bBayar', m.el).onclick = function () { var x = bacaForm($('#fBayar', m.el)); x.no = no; x.bukti = bukti; sibuk(this, T('inv.bayar', x).then(function (r) { m.tutup(); toast('Pembayaran dicatat · kwitansi ' + r.no_kwitansi + (r.status_invoice === 'Lunas' ? ' · LUNAS' : ''), 'ok'); Router.segarkanDiam(); }).catch(function (er) { tampilGalat($('#fBayar', m.el), er); toast(pesanGalat(er), 'galat'); })); };
}

Router.daftar('invoice-detail', {
  peran: KO, menu: 'invoice', judul: function (r) { return r.params[0] || 'Invoice'; },
  muat: function (q, p) { return p && p[0] ? [['inv.get', { no: p[0] }]] : []; },
  render: function (ctx) {
    var no = ctx.params[0];
    return Q('inv.get', { no: no }).then(function (d) {
      if (ctx.basi()) return;
      var i = d.invoice, buka = ['Lunas', 'Batal'].indexOf(i.status) < 0, telat = i.lewat_hari > 0 && buka;
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><a class="mut kecil baris rapat" href="#/invoice">' + ik('kiri', 'sm') + 'Invoice</a><div class="baris" style="margin-top:6px"><h1>' + esc(no) + '</h1>' + chipInvoice(telat ? 'Jatuh Tempo' : i.status) + '</div><p>' + esc(i.pelanggan) + ' · terbit ' + tgl(i.tgl_terbit) + ' · jatuh tempo ' + tgl(i.jatuh_tempo) + '</p></div><div class="baris">' +
        '<button class="btn" data-aksi="pdf">' + ik('dok') + 'PDF</button>' + (buka ? '<button class="btn" data-aksi="kirim">' + ik('kirim') + 'Kirim WA/Email</button><button class="btn utama" data-aksi="bayar">' + ik('uang') + 'Catat Bayar</button>' : '') +
        (Sesi.peran === 'Owner' && buka && !angka(i.total_dibayar) ? '<button class="btn garis-merah" data-aksi="batal">' + ik('larang') + 'Batalkan</button>' : '') + '</div></div>' +
        '<div class="grid"><div class="k8 tumpuk lega"><div class="kartu tanpa"><div class="kartu-isi"><h3>Order dalam invoice</h3></div><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>No. Order</th><th>Rute</th><th>Selesai</th><th>Armada</th><th class="angka">Tarif</th></tr></thead><tbody>' +
        d.orders.map(function (o) { return '<tr><td data-l="Order"><a class="oranye tebal" href="#/order-detail/' + esc(o.no_order) + '">' + esc(o.no_order) + '</a></td><td data-l="Rute">' + esc((o.kota_asal || '') + ' → ' + (o.kota_tujuan || '')) + '</td><td data-l="Selesai">' + tgl(o.waktu_selesai) + '</td><td data-l="Armada">' + esc(o.nopol || '-') + '</td><td data-l="Tarif" class="angka">' + rp(o.tarif_sepakat) + '</td></tr>'; }).join('') + '</tbody><tfoot><tr><td colspan="4" class="kanan">Subtotal</td><td class="angka">' + rp(i.subtotal) + '</td></tr>' +
        (angka(i.diskon) ? '<tr><td colspan="4" class="kanan">Diskon</td><td class="angka">-' + rp(i.diskon) + '</td></tr>' : '') + (angka(i.ppn) ? '<tr><td colspan="4" class="kanan">PPN ' + i.ppn_pct + '%</td><td class="angka">' + rp(i.ppn) + '</td></tr>' : '') + '<tr><td colspan="4" class="kanan">TOTAL</td><td class="angka oranye">' + rp(i.total) + '</td></tr></tfoot></table></div></div>' +
        '<div class="kartu tanpa"><div class="kartu-isi"><h3>Pembayaran & kwitansi</h3></div><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Tanggal</th><th>No. Kwitansi</th><th>Metode</th><th class="angka">Nominal</th><th></th></tr></thead><tbody>' +
        (d.pembayaran.length ? d.pembayaran.map(function (b) { return '<tr><td data-l="Tanggal">' + tgl(b.tgl_bayar) + '</td><td data-l="Kwitansi" class="mono">' + esc(b.no_kwitansi) + '</td><td data-l="Metode">' + esc(b.metode) + '</td><td data-l="Nominal" class="angka">' + rp(b.nominal) + '</td><td data-l=""><div class="aksi">' + (b.url_kwitansi_pdf ? '<a class="btn kecil" target="_blank" rel="noopener" href="' + esc(b.url_kwitansi_pdf) + '">Kwitansi</a>' : '<span class="mini mut">PDF menyusul</span>') + (b.url_bukti ? '<a class="btn kecil hantu" target="_blank" rel="noopener" href="' + esc(b.url_bukti) + '">Bukti</a>' : '') + (b.link_verifikasi ? '<button class="btn kecil hantu" data-aksi="salin" data-t="' + esc(b.link_verifikasi) + '">' + ik('qr', 'sm') + '</button>' : '') + '</div></td></tr>'; }).join('') : '<tr><td colspan="5">' + kosong('Belum ada pembayaran') + '</td></tr>') + '</tbody></table></div></div></div>' +
        '<div class="k4 tumpuk lega"><div class="kartu"><dl class="kv"><dt>Total</dt><dd>' + rp(i.total) + '</dd><dt>Dibayar</dt><dd class="hijau">' + rp(i.total_dibayar) + '</dd><dt>Sisa</dt><dd class="oranye" style="font-size:22px">' + rp(i.sisa) + '</dd><dt>Umur</dt><dd>' + (telat ? '<span class="merah">lewat ' + i.lewat_hari + ' hari</span>' : buka ? 'belum jatuh tempo' : '-') + '</dd></dl></div>' +
        '<div class="kartu"><h3 style="margin-bottom:10px">Pelanggan</h3><p class="tebal">' + esc(d.pelanggan.nama_perusahaan) + '</p><p class="mut kecil">' + esc(d.pelanggan.nama_kontak || '') + '<br>' + esc(d.pelanggan.no_wa || '') + '<br>' + esc(d.pelanggan.email || '') + '</p>' + (d.pelanggan.no_wa && buka ? '<a class="btn kecil" style="margin-top:12px" target="_blank" rel="noopener" href="' + linkWa(d.pelanggan.no_wa, 'Yth. ' + (d.pelanggan.nama_kontak || '') + ', berikut pengingat invoice ' + no + ' sisa ' + rp(i.sisa) + ', jatuh tempo ' + tgl(i.jatuh_tempo) + '.') + '">' + ik('pesan', 'sm') + 'Chat WA manual</a>' : '') + '</div>' +
        (i.link_verifikasi ? '<div class="kartu"><h3 style="margin-bottom:10px">QR verifikasi</h3><p class="mut kecil">Kode: <span class="mono">' + esc(i.kode_verifikasi) + '</span></p><button class="btn kecil" style="margin-top:10px" data-aksi="salin" data-t="' + esc(i.link_verifikasi) + '">' + ik('salin', 'sm') + 'Salin tautan verifikasi</button></div>' : '') + '</div></div></div>';
      ctx.aksi('pdf', function (b) { bukaPdfInvoice(b, no); });
      ctx.aksi('kirim', function (b) { sibuk(b, T('inv.kirim', { no: no }).then(function () { toast('Invoice masuk antrean kirim.', 'ok'); })); });
      ctx.aksi('bayar', function () { formBayar(no, angka(i.sisa)); });
      ctx.aksi('salin', function (b) { salinTeks(b.dataset.t); });
      ctx.aksi('batal', function (b) { konfirmasi('Batalkan invoice ' + no + '?', 'Order kembali ke daftar Siap Ditagih.', { alasan: 'Alasan', bahaya: true, tombol: 'Batalkan invoice' }).then(function (a) { if (a) sibuk(b, T('inv.batal', { no: no, alasan: a }).then(function () { toast('Invoice dibatalkan.', 'ok'); Router.segarkanDiam(); })); }); });
    });
  }
});

/* ============================================================
 * BUKU KAS / BANK
 * ============================================================ */
Router.daftar('kas', {
  peran: KO, menu: 'kas', judul: 'Buku Kas', kerangka: 'tabel',
  muat: function () { var b = hariIni().slice(0, 7); return [['kas.list', { dari: (HST.kas && HST.kas.dari) || b + '-01', sampai: (HST.kas && HST.kas.sampai) || hariIni(), kode_akun: (HST.kas && HST.kas.akun) || '' }]]; },
  render: function (ctx) {
    HST.kas = HST.kas || { dari: hariIni().slice(0, 7) + '-01', sampai: hariIni(), akun: '' };
    var st = HST.kas;
    return Q('kas.list', { dari: st.dari, sampai: st.sampai, kode_akun: st.akun }).then(function (d) {
      if (ctx.basi()) return;
      var periode = st.dari.slice(0, 7);
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><div class="eyebrow">' + ik('uang', 'sm') + 'Pembukuan</div><h1>Buku Kas & Bank</h1><p>Saldo berjalan per akun. Jurnal otomatis dari uang jalan, rekonsiliasi, dan pembayaran pelanggan.</p></div><div class="baris">' +
        '<button class="btn" data-aksi="unduh">' + ik('unduh') + 'Unduh Excel</button>' + (d.tutup ? '<span class="chip merah">' + ik('kunci', 'sm') + 'Periode ' + periode + ' ditutup</span>' + (Sesi.peran === 'Owner' ? '<button class="btn kecil" data-aksi="buka">Buka kembali</button>' : '') : '<button class="btn" data-aksi="tutup">' + ik('kunci') + 'Tutup Buku ' + periode + '</button>') + '<button class="btn utama" data-aksi="manual"' + (d.tutup ? ' disabled' : '') + '>' + ik('tambah') + 'Transaksi Manual</button></div></div>' +
        '<div class="g4" style="margin-bottom:20px">' + d.akun.map(function (a) { return '<button class="stat" style="text-align:left;cursor:pointer;color:inherit;' + (st.akun === a.kode_akun ? 'border-color:var(--primary)' : '') + '" data-aksi="akun" data-k="' + esc(a.kode_akun) + '"><div style="min-width:0"><div class="label">' + esc(a.nama_akun) + '</div><div class="nilai ' + (a.saldo_terkini < 0 ? 'merah' : '') + '">' + rp(a.saldo_terkini) + '</div><div class="ket">Periode: <span class="hijau">+' + rpSingkat(a.masuk) + '</span> · <span class="merah">-' + rpSingkat(a.keluar) + '</span></div></div><span class="kotak-ikon">' + ik(a.tipe === 'Bank' ? 'bank' : 'dompet') + '</span></button>'; }).join('') + '</div>' +
        '<div class="kartu tanpa"><div class="kartu-isi baris"><div class="isian"><label>Dari</label><input class="input" type="date" id="kDari" value="' + st.dari + '"></div><div class="isian"><label>Sampai</label><input class="input" type="date" id="kSampai" value="' + st.sampai + '"></div><div class="isian"><label>Akun</label><select class="input" id="kAkun"><option value="">Semua akun kas & bank</option>' + d.akun.map(function (a) { return '<option value="' + esc(a.kode_akun) + '"' + (st.akun === a.kode_akun ? ' selected' : '') + '>' + esc(a.nama_akun) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Tanggal</th><th>Akun</th><th>Keterangan</th><th>Kategori</th><th>Ref.</th><th class="angka">Masuk</th><th class="angka">Keluar</th><th class="angka">Saldo</th><th></th></tr></thead><tbody>' +
        (d.transaksi.length ? d.transaksi.slice().reverse().map(function (t) { return '<tr><td data-l="Tanggal">' + tgl(t.tgl) + '</td><td data-l="Akun">' + esc(t.nama_akun) + '</td><td data-l="Ket">' + esc(t.keterangan) + '</td><td data-l="Kategori" class="kecil mut">' + esc(t.nama_lawan || '') + '</td><td data-l="Ref" class="mini mut">' + esc(t.referensi_tipe) + (t.referensi_id ? ' · ' + esc(t.referensi_id) : '') + '</td><td data-l="Masuk" class="angka hijau">' + (t.jenis === 'Masuk' ? rp(t.nominal) : '') + '</td><td data-l="Keluar" class="angka merah">' + (t.jenis === 'Keluar' ? rp(t.nominal) : '') + '</td><td data-l="Saldo" class="angka tebal">' + rp(t.saldo_berjalan) + '</td><td data-l="">' + ((t.referensi_tipe === 'Manual' || t.referensi_tipe === 'Armada') && !d.tutup ? '<button class="ikon-btn" data-aksi="hapus" data-id="' + esc(t.id_transaksi) + '" aria-label="Hapus">' + ik('hapus', 'sm') + '</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="9">' + kosong('Tidak ada transaksi pada periode ini') + '</td></tr>') + '</tbody></table></div></div></div>';
      var ubah = function () { st.dari = $('#kDari').value; st.sampai = $('#kSampai').value; st.akun = $('#kAkun').value; Router.segarkanDiam(); };
      ctx.on('change', '#kDari,#kSampai,#kAkun', ubah);
      ctx.aksi('akun', function (b) { st.akun = st.akun === b.dataset.k ? '' : b.dataset.k; Router.segarkanDiam(); });
      ctx.aksi('manual', formKasManual);
      ctx.aksi('unduh', function () { Ekspor.xlsx('buku-kas-' + st.dari + '_' + st.sampai, d.transaksi.map(function (t) { return { Tanggal: t.tgl, Akun: t.nama_akun, Keterangan: t.keterangan, Kategori: t.nama_lawan, Referensi: t.referensi_tipe + ' ' + (t.referensi_id || ''), Masuk: t.jenis === 'Masuk' ? angka(t.nominal) : 0, Keluar: t.jenis === 'Keluar' ? angka(t.nominal) : 0, Saldo: t.saldo_berjalan }; })); });
      ctx.aksi('tutup', function (b) { konfirmasi('Tutup buku ' + periode + '?', 'Transaksi pada periode ini tidak dapat diubah kecuali dibuka kembali oleh Owner.').then(function (y) { if (y) sibuk(b, T('kas.tutupBuku', { periode: periode }).then(function () { toast('Periode ditutup.', 'ok'); Router.segarkanDiam(); })); }); });
      ctx.aksi('buka', function (b) { sibuk(b, T('kas.bukaBuku', { periode: periode }).then(function () { toast('Periode dibuka kembali.', 'ok'); Router.segarkanDiam(); })); });
      ctx.aksi('hapus', function (b) { konfirmasi('Hapus transaksi?', Sesi.peran === 'Owner' ? 'Saldo akun akan dikoreksi.' : 'Penghapusan memerlukan persetujuan Owner.', { alasan: 'Alasan', bahaya: true, tombol: 'Hapus' }).then(function (a) { if (a) sibuk(b, T('kas.hapus', { id: b.dataset.id, alasan: a }).then(function (r) { toast(r && r.perlu_persetujuan ? r.pesan : 'Transaksi dihapus.', r && r.perlu_persetujuan ? 'peringatan' : 'ok'); Router.segarkanDiam(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); })); }); });
    });
  }
});
function formKasManual() {
  var beban = mst('akun').filter(function (a) { return ['Pendapatan', 'Beban Operasional', 'Beban Umum'].indexOf(a.tipe) >= 0; });
  var m = modal({ judul: 'Transaksi manual', isi: '<form class="formulir" id="fKas"><div class="g2">' + isian('Tanggal', inp('tgl', hariIni(), { type: 'date' })) + isian('Jenis', sel('jenis', ['Keluar', 'Masuk'], 'Keluar')) + isian('Akun kas/bank', opsiAkunKas('1-101')) + isian('Kategori akun', sel('kode_akun_lawan', beban.map(function (a) { return { v: a.kode_akun, l: a.kode_akun + ' · ' + a.nama_akun }; }), '6-101')) +
    isian('Nominal (Rp)', inp('nominal', '', { tipe: 'rp' })) + isian('Biaya armada (opsional)', sel('id_armada', mst('armada').map(function (a) { return { v: a.id_armada, l: a.nopol + ' · ' + a.jenis }; }), '', { kosong: '— Bukan biaya armada —' }), 'Isi untuk servis, ban, pajak, asuransi → masuk laporan laba per armada.') + '</div>' + isian('Keterangan', inp('keterangan', '', { ph: 'Gaji Desember, sewa kantor, ganti ban DD 8123 XY…' })) + '</form>',
    kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bKas">Simpan</button>' });
  $('#bKas', m.el).onclick = function () { var f = $('#fKas', m.el); sibuk(this, T('kas.manual', bacaForm(f)).then(function () { m.tutup(); toast('Transaksi dicatat.', 'ok'); Router.segarkanDiam(); }).catch(function (er) { tampilGalat(f, er); toast(pesanGalat(er), 'galat'); })); };
}

/* ============================================================
 * LAPORAN
 * ============================================================ */
var JENIS_LAP = [['order', 'Laporan Order', 'order'], ['biaya', 'Uang Jalan & Biaya Trip', 'struk'], ['aging', 'Umur Piutang', 'jam'], ['kas', 'Buku Kas/Bank', 'uang'], ['laba', 'Laba-Rugi', 'tren'], ['sopir', 'Kinerja Sopir', 'profil'], ['perjalanan', 'Perjalanan & Jarak', 'rute'], ['dokumen', 'Dokumen Kendaraan & SIM', 'dok']];
Router.daftar('laporan', {
  peran: KO, menu: 'laporan', judul: 'Laporan', kerangka: 'tabel',
  muat: function () { var s = HST.lap || {}; return [['lap.data', parLap(s)], ['dash.data', { periode: 'bulan' }]]; },
  render: function (ctx) {
    HST.lap = HST.lap || { jenis: 'order', dari: hariIni().slice(0, 7) + '-01', sampai: hariIni(), grup: '' };
    var st = HST.lap;
    return Promise.all([Q('lap.data', parLap(st)), Q('dash.data', { periode: 'bulan' })]).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], dash = h[1], perluGrup = st.jenis === 'laba' || st.jenis === 'biaya';
      var opsiGrup = st.jenis === 'laba' ? [['order', 'Per order'], ['armada', 'Per armada'], ['pelanggan', 'Per pelanggan'], ['bulanan', 'Bulanan']] : [['sopir', 'Per sopir'], ['armada', 'Per armada'], ['kategori', 'Per kategori']];
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><h1>Laporan & Analitik</h1><p>Semua laporan dengan filter, ringkasan, dan unduh Excel/PDF.</p></div><div class="baris"><button class="btn garis-oranye" data-aksi="xlsx">' + ik('tabel') + 'Unduh Excel</button><button class="btn garis-oranye" data-aksi="pdf">' + ik('dok') + 'Unduh PDF</button></div></div>' +
        '<div class="grid" style="margin-bottom:20px"><div class="kartu k8"><div class="kartu-h"><h3 style="font-size:20px">Pendapatan vs Biaya (6 bulan)</h3><div class="legenda"><span class="oranye"><i style="background:#FF7A1A"></i>Pendapatan</span><span class="biru"><i style="background:#3B82F6"></i>Biaya</span><span class="hijau"><i style="background:#22C55E"></i>Laba</span></div></div><div id="gLap">' + Grafik.area(dash.grafik.map(function (g) { return g.bulan; }), [{ nama: 'Pendapatan', warna: '#FF7A1A', nilai: dash.grafik.map(function (g) { return g.pendapatan; }) }, { nama: 'Biaya', warna: '#3B82F6', nilai: dash.grafik.map(function (g) { return g.biaya; }), garis: 'putus' }, { nama: 'Laba', warna: '#22C55E', nilai: dash.grafik.map(function (g) { return g.laba; }), garis: 'tebal' }], { tinggi: 200 }) + '</div></div>' +
        '<div class="kartu k4 tumpuk"><h3 style="font-size:20px">Bulan ini</h3><dl class="kv"><dt>Ketepatan waktu</dt><dd>' + (dash.kpi.tepat_waktu.nilai === null ? '—' : dash.kpi.tepat_waktu.nilai + '%') + '</dd><dt>Pengiriman selesai</dt><dd>' + dash.kpi.pengiriman.nilai + '</dd><dt>Pendapatan</dt><dd>' + rp(dash.kpi.pendapatan.nilai) + '</dd><dt>Laba kotor</dt><dd class="hijau">' + rp(dash.kpi.margin.laba) + '</dd><dt>Margin</dt><dd>' + dash.kpi.margin.nilai + '%</dd><dt>Piutang terbuka</dt><dd class="oranye">' + rp(dash.piutang.total) + '</dd></dl></div></div>' +
        '<div class="tab">' + JENIS_LAP.map(function (j) { return '<button class="' + (st.jenis === j[0] ? 'aktif' : '') + '" data-aksi="jenis" data-j="' + j[0] + '">' + ik(j[2], 'sm') + j[1] + '</button>'; }).join('') + '</div>' +
        '<div class="kartu tanpa"><div class="kartu-isi baris" style="align-items:flex-end">' + (st.jenis !== 'aging' && st.jenis !== 'dokumen' ? '<div class="isian"><label>Dari</label><input class="input" type="date" id="lDari" value="' + st.dari + '"></div><div class="isian"><label>Sampai</label><input class="input" type="date" id="lSampai" value="' + st.sampai + '"></div>' : '') +
        (perluGrup ? '<div class="isian"><label>Kelompok</label><select class="input" id="lGrup">' + opsiGrup.map(function (o) { return '<option value="' + o[0] + '"' + ((st.grup || opsiGrup[0][0]) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' : '') +
        (['order', 'laba', 'aging'].indexOf(st.jenis) >= 0 ? '<div class="isian"><label>Pelanggan</label><select class="input" id="lPel"><option value="">Semua</option>' + mst('pelanggan').map(function (p) { return '<option value="' + esc(p.id_pelanggan) + '"' + (st.id_pelanggan === p.id_pelanggan ? ' selected' : '') + '>' + esc(p.nama_perusahaan) + '</option>'; }).join('') + '</select></div>' : '') +
        (['order', 'biaya', 'laba', 'sopir', 'perjalanan'].indexOf(st.jenis) >= 0 ? '<div class="isian"><label>Armada</label><select class="input" id="lArm"><option value="">Semua</option>' + mst('armada').map(function (a) { return '<option value="' + esc(a.id_armada) + '"' + (st.id_armada === a.id_armada ? ' selected' : '') + '>' + esc(a.nopol) + '</option>'; }).join('') + '</select></div><div class="isian"><label>Sopir</label><select class="input" id="lSop"><option value="">Semua</option>' + mst('sopir').map(function (s) { return '<option value="' + esc(s.id_sopir) + '"' + (st.id_sopir === s.id_sopir ? ' selected' : '') + '>' + esc(s.nama) + '</option>'; }).join('') + '</select></div>' : '') +
        (st.jenis === 'order' ? '<div class="isian"><label>Status</label>' + sel('x', ['Semua'].concat(URUT_STATUS, ['Dibatalkan']), st.status || 'Semua', { attr: 'id="lSt"' }) + '</div><div class="isian"><label>Rute</label><input class="input" id="lRute" value="' + esc(st.rute || '') + '" placeholder="mis. Parepare"></div>' : '') + '</div>' +
        '<div class="kartu-isi baris" style="padding-top:0">' + Object.keys(d.ringkasan || {}).map(function (k) { return '<div class="subkartu" style="padding:12px 16px"><div class="mini mut">' + esc(k) + '</div><div class="tebal">' + esc(d.ringkasan[k]) + '</div></div>'; }).join('') + '</div>' +
        '<div class="tabel-wadah" style="max-height:620px"><table class="tabel responsif" id="tblLap"><thead><tr>' + d.kolom.map(function (c) { return '<th class="' + (['rp', 'n', 'pct'].indexOf(c.t) >= 0 ? 'angka' : '') + '">' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (d.baris.length ? d.baris.slice(0, 1000).map(function (r) { return '<tr>' + d.kolom.map(function (c) { return '<td data-l="' + esc(c.l) + '" class="' + (['rp', 'n', 'pct'].indexOf(c.t) >= 0 ? 'angka' : '') + '">' + selLap(r[c.k], c.t) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + d.kolom.length + '">' + kosong('Tidak ada data pada filter ini', 'laporan') + '</td></tr>') + '</tbody></table></div></div></div>';
      var ubah = function () { var g = function (id) { var e = $(id); return e ? e.value : ''; }; if ($('#lDari')) { st.dari = g('#lDari'); st.sampai = g('#lSampai'); } st.grup = g('#lGrup'); st.id_pelanggan = g('#lPel'); st.id_armada = g('#lArm'); st.id_sopir = g('#lSop'); st.status = g('#lSt'); st.rute = g('#lRute'); Router.segarkanDiam(); };
      ctx.on('change', '#lDari,#lSampai,#lGrup,#lPel,#lArm,#lSop,#lSt', ubah);
      ctx.on('input', '#lRute', debounce(ubah, 500));
      ctx.aksi('jenis', function (b) { st.jenis = b.dataset.j; st.grup = ''; Router.segarkanDiam(); });
      var namaBerkas = function () { return 'laporan-' + st.jenis + (st.grup ? '-' + st.grup : '') + '-' + st.dari + '_' + st.sampai; };
      ctx.aksi('xlsx', function () { Ekspor.xlsx(namaBerkas(), d.baris.map(function (r) { var o = {}; d.kolom.forEach(function (c) { o[c.l] = c.t === 'tgl' ? (r[c.k] ? String(r[c.k]).slice(0, 10) : '') : (['rp', 'n', 'pct'].indexOf(c.t) >= 0 ? (r[c.k] === null || r[c.k] === undefined ? '' : Number(r[c.k])) : r[c.k]); }); return o; }), d.judul); });
      ctx.aksi('pdf', function (b) { sibuk(b, Ekspor.pdf(namaBerkas(), d.judul + ' · ' + (st.jenis === 'aging' || st.jenis === 'dokumen' ? 'per ' + tgl(new Date()) : tgl(st.dari) + ' – ' + tgl(st.sampai)), d.kolom, d.baris, d.ringkasan)); });
      ctx.nanti(function () { var e = $('#gLap'); if (e) setelahTutup(ctx, Grafik.tip(e)); });
    });
  }
});
function parLap(s) { s = s || {}; var j = s.jenis || 'order'; return { jenis: j, dari: s.dari || hariIni().slice(0, 7) + '-01', sampai: s.sampai || hariIni(), grup: s.grup || '', id_pelanggan: s.id_pelanggan || '', id_armada: s.id_armada || '', id_sopir: s.id_sopir || '', status: s.status || '', rute: s.rute || '' }; }
function selLap(v, t) { if (v === null || v === undefined || v === '') return '<span class="redup">—</span>'; if (t === 'rp') return rp(v); if (t === 'pct') return String(v).replace('.', ',') + '%'; if (t === 'n') return String(Math.round(Number(v) * 10) / 10).replace('.', ','); if (t === 'tgl') return tgl(v); if (v === 'Kedaluwarsa') return '<span class="chip merah">' + v + '</span>'; if (v === 'Segera') return '<span class="chip oranye">' + v + '</span>'; return esc(v); }

/* ============================================================
 * EKSPOR (dimuat malas: SheetJS & jsPDF)
 * ============================================================ */
var Ekspor = {
  xlsxSiap: function () { return muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); },
  xlsx: function (nama, rows, judul) {
    return this.xlsxSiap().then(function () { var ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Info: 'Tidak ada data' }]), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, String(judul || 'Data').slice(0, 30).replace(/[\\\/?*\[\]:]/g, '')); XLSX.writeFile(wb, nama + '.xlsx'); }).catch(function (er) { toast('Gagal membuat Excel: ' + er.message, 'galat'); });
  },
  baca: function (file) {
    return this.xlsxSiap().then(function () { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { try { var wb = XLSX.read(r.result, { type: 'array', cellDates: true }); ok(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false, dateNF: 'yyyy-mm-dd hh:mm' })); } catch (e) { gagal(e); } }; r.onerror = gagal; r.readAsArrayBuffer(file); }); });
  },
  pdf: function (nama, judul, kolom, baris, ringkas) {
    return muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(function () { return muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'); }).then(function () {
      var doc = new window.jspdf.jsPDF({ orientation: kolom.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' }), set = Sesi.boot.set || {};
      doc.setFillColor(255, 122, 26); doc.rect(0, 0, doc.internal.pageSize.getWidth(), 6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(set.nama_perusahaan || 'PT. Mega Corindo Asia - Logistic and Transportation', 40, 40);
      doc.setFontSize(11); doc.setTextColor(80); doc.text(judul, 40, 58); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('Dicetak ' + tglJam(new Date()) + ' oleh ' + Sesi.boot.me.nama, 40, 72);
      var y = 84; Object.keys(ringkas || {}).forEach(function (k, i) { doc.text(k + ': ' + ringkas[k], 40 + (i % 3) * 200, y + Math.floor(i / 3) * 12); }); y += Math.ceil(Object.keys(ringkas || {}).length / 3) * 12 + 6;
      doc.autoTable({ startY: y, head: [kolom.map(function (c) { return c.l; })], body: baris.map(function (r) { return kolom.map(function (c) { var v = r[c.k]; if (v === null || v === undefined) return ''; return c.t === 'rp' ? rp(v) : c.t === 'tgl' ? tgl(v) : c.t === 'pct' ? v + '%' : String(v); }); }),
        styles: { fontSize: 8, cellPadding: 4 }, headStyles: { fillColor: [10, 15, 28] }, alternateRowStyles: { fillColor: [246, 247, 250] }, columnStyles: kolom.reduce(function (o, c, i) { if (['rp', 'n', 'pct'].indexOf(c.t) >= 0) o[i] = { halign: 'right' }; return o; }, {}) });
      doc.save(nama + '.pdf');
    }).catch(function (er) { toast('Gagal membuat PDF: ' + er.message, 'galat'); });
  }
};
