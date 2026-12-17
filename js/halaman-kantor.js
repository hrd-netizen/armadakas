/* ============================================================
 * halaman-kantor.js — Dashboard, Peta Live, Order & Dispatch
 *   (kanban/tabel, impor), form order (peta titik), detail order.
 * ============================================================ */
var K_PERAN = ['Owner', 'Admin', 'Keuangan'];
function mst(jenis) { return (Sesi.boot && Sesi.boot.master && Sesi.boot.master[jenis]) || []; }
function opsiPelanggan(nilai) { return sel('id_pelanggan', mst('pelanggan').map(function (p) { return { v: p.id_pelanggan, l: p.nama_perusahaan }; }), nilai, { kosong: '— Pilih pelanggan —' }); }
var URUT_STATUS = ['Draft', 'Terkonfirmasi', 'Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar', 'Selesai (POD)', 'Ditagih', 'Lunas'];
var BOLEH_UBAH_ORDER = function () { return ['Owner', 'Admin'].indexOf(Sesi.peran) >= 0; };

/* ============================================================
 * DASHBOARD
 * ============================================================ */
Router.daftar('dashboard', {
  peran: K_PERAN, menu: 'dashboard', judul: 'Dashboard', kerangka: 'kartu',
  muat: function (q) { return [['dash.data', { periode: (HST.dash && HST.dash.periode) || 'bulan' }]]; },
  render: function (ctx) {
    HST.dash = HST.dash || { periode: 'bulan' };
    return Q('dash.data', { periode: HST.dash.periode }).then(function (d) {
      if (ctx.basi()) return;
      var a = d.armada, uang = !!d.kpi.pendapatan, wil = (Sesi.boot.set && Sesi.boot.set.wilayah) || '';
      var kpi = function (ikon, warna, nilai, label, tren) { return '<div class="subkartu kpi"><span class="kotak-ikon bulat ' + warna + '">' + ik(ikon) + '</span><div style="min-width:0"><div class="nilai">' + nilai + '</div><div class="label">' + label + '</div>' + tren + '</div></div>'; };
      var k = d.kpi;
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="grid">' +
        /* baris 1: peta + ringkasan | pengiriman hari ini */
        '<div class="kartu k8"><div class="kartu-h"><h2>Peta Armada Live <span class="chip oranye"><span class="bulat"></span>Langsung</span></h2><span class="mut kecil">' + esc(wil) + ' · ' + a.semua + ' Armada</span></div>' +
        '<div class="grid" style="gap:16px"><div class="k8" style="min-width:0"><div class="peta" id="petaDash" style="height:340px"></div></div><div class="k4 ringkas-armada">' +
        '<a class="ra" href="#/peta">' + ik('truk') + '<span class="isi">Semua Armada</span><span class="lencana oranye">' + a.semua + '</span></a>' +
        '<a class="ra" href="#/peta?f=perjalanan">' + ik('rute') + '<span class="isi">Dalam Perjalanan</span><span class="lencana">' + a.perjalanan + '</span></a>' +
        '<a class="ra" href="#/peta?f=pool">' + ik('gudang') + '<span class="isi">Di Pool</span><span class="lencana">' + a.pool + '</span></a>' +
        '<a class="ra" href="#/peta?f=terlambat">' + ik('peringatan') + '<span class="isi">Tidak Melapor</span><span class="lencana ' + (a.terlambat ? 'merah' : '') + '">' + a.terlambat + '</span></a></div></div></div>' +
        '<div class="kartu k4"><div class="kartu-h"><h2>Pengiriman Hari Ini</h2><a class="lihat" href="#/order">Lihat Semua ' + ik('kanan', 'sm') + '</a></div><div class="linimasa">' +
        (d.hari_ini.length ? d.hari_ini.slice(0, 6).map(function (x) { return '<a class="lm ' + kelasStatus(x.status) + '" href="#/order-detail/' + esc(x.no_order) + '"><span class="jam">' + esc(x.jam) + '</span><span class="tt" style="background:var(--st)"></span><div><div class="t1">' + esc(x.status) + '</div><div class="t2">' + esc(x.kota || '') + ' · ' + esc(x.no_order) + '</div></div></a>'; }).join('') : kosong('Belum ada pengiriman hari ini', 'truk')) + '</div></div>' +
        /* baris 2: armada kami | ringkasan kinerja */
        '<div class="kartu k7"><div class="kartu-h"><h2>Armada Kami</h2><a class="lihat" href="#/master?tab=Armada">Lihat Armada ' + ik('kanan', 'sm') + '</a></div><div class="g4 tetap2">' +
        (d.armada_jenis.length ? d.armada_jenis.slice(0, 4).map(function (j) { return '<a class="kartu-foto" href="#/master?tab=Armada&jenis=' + encodeURIComponent(j.jenis) + '"><div class="foto"><span class="ganti">' + ik('truk', 'xl') + '</span>' + imgAman(fotoArmada(j.foto_url, j.jenis), j.jenis) + '</div><div class="badan"><div style="min-width:0"><div class="tebal" style="font-size:17px">' + esc(j.jenis) + '</div><div class="kecil mut">' + j.unit + ' unit</div></div><span class="panah">' + ik('kanan', 'sm') + '</span></div></a>'; }).join('') : '<div style="grid-column:1/-1">' + kosong('Belum ada armada. Tambahkan di Master Data.', 'truk') + '</div>') + '</div></div>' +
        '<div class="kartu k5"><div class="kartu-h"><h2>Ringkasan Kinerja</h2><select class="input" style="width:auto;min-height:40px" id="pilPeriode">' + [['hari', 'Hari Ini'], ['minggu', '7 Hari'], ['bulan', 'Bulan Ini']].map(function (o) { return '<option value="' + o[0] + '"' + (HST.dash.periode === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div><div class="g2">' +
        kpi('jam', 'oranye', k.tepat_waktu.nilai === null ? '—' : String(k.tepat_waktu.nilai).replace('.', ',') + '%', 'Tepat Waktu', trenHtml(k.tepat_waktu.tren)) +
        kpi('arsip', 'biru', ribuan(k.pengiriman.nilai), 'Total Pengiriman', trenHtml(k.pengiriman.tren)) +
        (uang ? kpi('uang', '', rpSingkat(k.pendapatan.nilai), 'Pendapatan', trenHtml(k.pendapatan.tren)) + kpi('tren', 'ungu', String(k.margin.nilai).replace('.', ',') + '%', 'Margin Laba', trenHtml(k.margin.tren, ' poin')) :
          kpi('truk', '', a.perjalanan, 'Armada di Jalan', '') + kpi('peringatan', 'kuning', a.terlambat, 'Tidak Melapor', '')) + '</div></div>' +
        (uang ? /* baris 3 keuangan */
          '<div class="kartu k4"><div class="kartu-h"><h3 style="font-size:20px">Pendapatan vs Biaya</h3><div class="legenda"><span class="oranye"><i style="background:#FF7A1A"></i>Pendapatan</span><span class="biru"><i style="background:#ADC6FF"></i>Biaya</span></div></div><div id="gArea">' + Grafik.area(d.grafik.map(function (g) { return g.bulan; }), [{ nama: 'Pendapatan', warna: '#FF7A1A', nilai: d.grafik.map(function (g) { return g.pendapatan; }) }, { nama: 'Biaya', warna: '#ADC6FF', nilai: d.grafik.map(function (g) { return g.biaya; }), garis: 'putus' }], { aria: 'Pendapatan vs biaya 6 bulan' }) + '</div></div>' +
          '<div class="kartu k3"><div class="kartu-h"><h3 style="font-size:20px">Laba per Armada</h3></div><div id="gBatang">' + (d.laba_jenis.length ? Grafik.batang(d.laba_jenis.slice(0, 5).map(function (x) { return { label: x.jenis, nilai: x.laba }; })) : kosong('Belum ada order selesai')) + '</div></div>' +
          '<div class="kartu k2"><div class="kartu-h"><h3 style="font-size:20px">Umur Piutang</h3></div><div id="gDonat">' + Grafik.donat([{ label: 'Belum jatuh tempo', nilai: d.piutang.belum, warna: '#FF7A1A' }, { label: '1–30 hari', nilai: d.piutang.d30, warna: '#ADC6FF' }, { label: '> 30 hari', nilai: d.piutang.d60 + d.piutang.d90 + d.piutang.lebih90, warna: '#EF4444' }], [rpSingkat(d.piutang.total).replace('Rp ', 'Rp '), 'Total']) +
          '<div class="baris antara kecil" style="margin-top:12px"><span class="mut">Belum tempo</span><b class="oranye">' + pct(d.piutang.belum, d.piutang.total) + '</b></div><div class="baris antara kecil"><span class="mut">Lewat tempo</span><b class="biru">' + pct(d.piutang.total - d.piutang.belum, d.piutang.total) + '</b></div></div></div>' +
          '<div class="kartu k3"><div class="kartu-h"><h3 style="font-size:20px">Tagihan Jatuh Tempo</h3><a class="lihat kecil" href="#/invoice">' + d.tempo.length + ' Tagihan</a></div><div class="daftar">' +
          (d.tempo.length ? d.tempo.map(function (t) { return '<a class="item" href="#/invoice-detail/' + esc(t.no_invoice) + '"><div class="isi"><div class="judul potong">' + esc(t.pelanggan) + '</div><div class="sub">' + rpSingkat(t.sisa) + '</div></div><span class="chip ' + (t.hari < 0 ? 'merah' : 'oranye') + '">' + (t.hari < 0 ? 'Lewat ' + (-t.hari) : t.hari === 0 ? 'Hari ini' : t.hari + ' Hari') + '</span></a>'; }).join('') : kosong('Tidak ada tagihan terbuka', 'centangBulat')) + '</div></div>' : '') +
        '</div></div>';
      $('#pilPeriode', ctx.el).onchange = function () { HST.dash.periode = this.value; Router.segarkanDiam(); };
      var bersihTip = [];
      ctx.nanti(function () {
        ['#gArea', '#gBatang', '#gDonat'].forEach(function (s) { var e = $(s); if (e) bersihTip.push(Grafik.tip(e)); });
        petaArmada($('#petaDash'), d.posisi, { mini: true });
      });
      setelahTutup(ctx, function () { bersihTip.forEach(function (f) { f(); }); });
    });
  }
});
function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '0%'; }
/* gambar marker armada di peta (dipakai dashboard & peta live) */
function petaArmada(el, armada, o) {
  o = o || {};
  return Peta.buat(el, { zum: 8, gulir: !o.mini }).then(function (m) {
    if (!m) return null; var batas = [], marker = {};
    armada.forEach(function (a) {
      if (!a.posisi) return;
      var kls = a.lapor === 'Terlambat' ? 'telat' : a.order ? '' : 'pool', ll = [a.posisi.lat, a.posisi.lng];
      var mk = L.marker(ll, { icon: Peta.ikonTruk(kls), zIndexOffset: a.order ? 500 : 0 }).addTo(m);
      mk.bindTooltip('<b>' + esc(a.nopol) + '</b>' + (a.order ? ' · ' + esc(a.order.status) + (a.order.eta_menit !== null ? ' · ETA ' + durasi(a.order.eta_menit) : '') + '<br><span class="mut">' + esc(a.order.rute) + '</span>' : ' · Di pool') + '<br><span class="mut">Diperbarui ' + jam(a.posisi.waktu_kirim) + ' · ' + relatif(a.posisi.waktu_kirim) + '</span>', { direction: 'top', offset: [0, -22] });
      if (o.klik) mk.on('click', function () { o.klik(a); });
      marker[a.id_armada] = mk; batas.push(ll);
    });
    if (batas.length > 1) m.fitBounds(batas, { padding: [40, 40], maxZoom: 12 }); else if (batas[0]) m.setView(batas[0], 11);
    m._marker = marker;
    return m;
  });
}

/* ============================================================
 * PETA LIVE
 * ============================================================ */
Router.daftar('peta', {
  peran: K_PERAN, menu: 'peta', judul: 'Peta Live', kerangka: 'peta',
  muat: function () { return [['peta.data', {}]]; },
  render: function (ctx) {
    HST.peta = HST.peta || { f: 'semua', q: '' };
    if (ctx.q.f) HST.peta.f = ctx.q.f;
    return Q('peta.data', {}, { ttl: 20000 }).then(function (d) {
      if (ctx.basi()) return;
      var st = HST.peta, pilih = st.pilih;
      var saring = function (a) {
        if (st.f === 'perjalanan' && !a.order) return false; if (st.f === 'pool' && (a.order || a.status === 'Servis')) return false; if (st.f === 'terlambat' && a.lapor !== 'Terlambat') return false;
        if (st.q && (a.nopol + ' ' + (a.order ? a.order.no_order + ' ' + a.order.sopir : '')).toLowerCase().indexOf(st.q.toLowerCase()) < 0) return false; return true;
      };
      var daftar = d.armada.filter(saring);
      ctx.el.innerHTML = '<div class="relatif"><div class="peta peta-penuh" id="petaLive"></div>' +
        '<div class="peta-panel kartu tanpa" style="left:20px;top:20px;width:min(380px,calc(100% - 40px));max-height:calc(100% - 40px);display:flex;flex-direction:column" id="panelPeta">' +
        '<div style="padding:18px 20px 12px"><div class="baris antara"><h2>Peta Live</h2><span class="chip oranye">' + d.ringkas.perjalanan + ' Aktif</span></div>' +
        '<div class="cari" style="margin-top:14px">' + ik('cari') + '<input class="input" id="cariPeta" value="' + esc(st.q) + '" placeholder="Cari plat, pengemudi, atau order…"></div>' +
        '<div class="baris rapat" style="margin-top:12px;flex-wrap:nowrap;overflow-x:auto">' + [['semua', 'Semua', d.ringkas.semua], ['perjalanan', 'Dalam Perjalanan', d.ringkas.perjalanan], ['pool', 'Di Pool', d.ringkas.pool], ['terlambat', 'Tidak Melapor', d.ringkas.terlambat]].map(function (x) { return '<button class="chip' + (st.f === x[0] ? ' oranye' : '') + '" style="cursor:pointer" data-aksi="f" data-f="' + x[0] + '">' + x[1] + ' ' + x[2] + '</button>'; }).join('') + '</div></div>' +
        '<div style="overflow:auto;flex:1" class="daftar">' + (daftar.length ? daftar.map(function (a) {
          var badge = a.lapor === 'Terlambat' ? '<span class="chip oranye">Tidak Melapor</span>' : a.order ? '<span class="chip biru">' + esc(a.order.status) + '</span>' : '<span class="chip abu">' + (a.status === 'Servis' ? 'Servis' : 'Di Pool') + '</span>';
          return '<button class="item" data-aksi="pilih" data-id="' + esc(a.id_armada) + '" style="width:100%;text-align:left;background:' + (pilih === a.id_armada ? 'var(--bg-elevated)' : 'none') + ';border:0;border-left:3px solid ' + (pilih === a.id_armada ? 'var(--primary)' : 'transparent') + ';padding:14px 20px;cursor:pointer;color:inherit;display:grid;gap:4px"><div class="baris antara"><b>' + esc(a.nopol) + '</b>' + badge + '</div>' +
            '<div class="kecil mut">Pengemudi: ' + esc(a.order ? a.order.sopir : '-') + '</div><div class="baris antara kecil"><span class="mut">' + esc(a.order ? a.order.no_order : a.jenis) + '</span><span class="' + (a.lapor === 'Terlambat' ? 'kuning' : 'hijau') + '">' + (a.posisi ? '● ' + relatif(a.posisi.waktu_kirim) : 'belum ada posisi') + '</span></div></button>';
        }).join('') : kosong('Tidak ada armada sesuai filter', 'truk')) + '</div></div>' +
        '<div class="peta-panel kartu" id="kartuPilih" style="right:20px;bottom:20px;width:min(640px,calc(100% - 40px));padding:18px 20px" hidden></div></div>';
      var peta = null, ruteLayer = null;
      var tampilPilih = function (id) {
        st.pilih = id; var a = d.armada.filter(function (x) { return x.id_armada === id; })[0], k = $('#kartuPilih', ctx.el); if (!a) { k.hidden = true; return; }
        $$('#panelPeta [data-aksi=pilih]', ctx.el).forEach(function (b) { var on = b.dataset.id === id; b.style.background = on ? 'var(--bg-elevated)' : 'none'; b.style.borderLeftColor = on ? 'var(--primary)' : 'transparent'; });
        k.hidden = false;
        k.innerHTML = '<div class="baris antara"><div class="baris"><span class="kotak-ikon">' + ik('truk') + '</span><div><div class="baris rapat"><h2>' + esc(a.nopol) + '</h2>' + (a.order ? '<span class="chip">' + esc(a.order.no_order) + '</span>' : '') + '</div><div class="kecil mut">' + (a.order ? 'Pengemudi: ' + esc(a.order.sopir) + ' • ' : '') + 'Pembaruan: ' + (a.posisi ? relatif(a.posisi.waktu_kirim) : '-') + (a.posisi && a.posisi.kecepatan_kmh ? ' • ' + a.posisi.kecepatan_kmh + ' km/j' : '') + (a.posisi && a.posisi.baterai_pct ? ' • baterai ' + a.posisi.baterai_pct + '%' : '') + '</div></div></div>' +
          '<div class="baris rapat">' + (a.order ? '<a class="btn utama kecil" href="#/order-detail/' + esc(a.order.no_order) + '">Detail Order</a>' : '') + '<button class="ikon-btn" data-aksi="tutupPilih" aria-label="Tutup">' + ik('tutup') + '</button></div></div>' +
          (a.order ? '<div class="pemisah"></div><div class="g2"><div class="baris nowrap" style="align-items:flex-start">' + ik('rute', 'oranye') + '<div><div class="mini mut">Rute Pengiriman</div><div class="tebal">' + esc(a.order.rute) + '</div></div></div><div class="baris nowrap" style="align-items:flex-start">' + ik('jam', 'oranye') + '<div><div class="mini mut">Estimasi Tiba (ETA)</div><div class="tebal">' + (a.order.eta_menit !== null ? jam(new Date(Date.now() + a.order.eta_menit * 60000)) + ' ' + namaZona() + ' • ' + (a.order.eta_menit > 0 ? durasi(a.order.eta_menit) + ' lagi' : 'lewat ' + durasi(-a.order.eta_menit)) : '-') + '</div></div></div></div>' : '');
        if (peta) {
          if (ruteLayer) { peta.removeLayer(ruteLayer); ruteLayer = null; }
          if (a.posisi) peta.setView([a.posisi.lat, a.posisi.lng], Math.max(peta.getZoom(), 10));
          if (a.order) Q('peta.rute', { no: a.order.no_order }).then(function (r) {
            if (ctx.basi() || st.pilih !== id || !peta) return;
            ruteLayer = L.layerGroup().addTo(peta);
            var pts = r.titik.map(function (t) { return [t.lat, t.lng]; });
            if (pts.length > 1) Peta.rute(ruteLayer, pts);
            if (a.order.lat_muat) L.circle([a.order.lat_muat, a.order.lng_muat], { radius: 300, color: '#FF7A1A', weight: 2, dashArray: '6 6', fillOpacity: .08 }).addTo(ruteLayer).bindTooltip('Geofence Muat', { permanent: false });
            if (a.order.lat_bongkar) L.circle([a.order.lat_bongkar, a.order.lng_bongkar], { radius: 300, color: '#22C55E', weight: 2, dashArray: '6 6', fillOpacity: .08 }).addTo(ruteLayer).bindTooltip('Geofence Bongkar');
            r.jejak.forEach(function (j) { L.marker([j.lat, j.lng], { icon: Peta.ikonTitik() }).addTo(ruteLayer).bindTooltip(esc(j.s) + ' · ' + jam(j.t)); });
          });
        }
      };
      ctx.aksi('f', function (b) { st.f = b.dataset.f; Router.segarkanDiam(); });
      ctx.aksi('pilih', function (b) { tampilPilih(b.dataset.id); });
      ctx.aksi('tutupPilih', function () { st.pilih = null; $('#kartuPilih', ctx.el).hidden = true; if (ruteLayer && peta) { peta.removeLayer(ruteLayer); ruteLayer = null; } });
      ctx.on('input', '#cariPeta', debounce(function (e) { st.q = e.target.value; Router.segarkanDiam(); }, 250));
      ctx.nanti(function () {
        petaArmada($('#petaLive'), daftar, { klik: function (a) { tampilPilih(a.id_armada); } }).then(function (m) { peta = m; if (st.pilih) tampilPilih(st.pilih); });
        var iv = setInterval(function () { if (ctx.basi()) return clearInterval(iv); if (document.visibilityState === 'visible') Q('peta.data', {}, { ttl: 0 }); }, 60000);
        setelahTutup(ctx, function () { clearInterval(iv); });
        if (window.innerWidth < 768) { var p = $('#panelPeta'); p.style.top = 'auto'; p.style.bottom = '12px'; p.style.left = '12px'; p.style.width = 'calc(100% - 24px)'; p.style.maxHeight = '42%'; }
      });
    });
  }
});

/* ============================================================
 * ORDER & DISPATCH (kanban / tabel)
 * ============================================================ */
Router.daftar('order', {
  peran: K_PERAN, menu: 'order', judul: 'Order', kerangka: 'tabel',
  muat: function () { return [['order.list', {}]]; },
  render: function (ctx) {
    HST.order = HST.order || { tampil: window.innerWidth < 768 ? 'tabel' : 'kanban', status: 'Semua', q: '' };
    var st = HST.order;
    return Q('order.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var q = st.q.toLowerCase();
      var f = rows.filter(function (o) { return (!q || (o.no_order + ' ' + o.pelanggan + ' ' + o.kota_asal + ' ' + o.kota_tujuan + ' ' + o.nopol + ' ' + o.sopir).toLowerCase().indexOf(q) >= 0); });
      var ubah = BOLEH_UBAH_ORDER();
      var kepala = '<div class="judul-hal"><div><h1>Order</h1><p>Kelola seluruh pesanan pengiriman, penugasan armada, dan status muatan secara real-time.</p></div><div class="baris">' +
        '<div class="pil"><button class="' + (st.tampil === 'kanban' ? 'aktif' : '') + '" data-aksi="tampil" data-t="kanban">' + ik('kanban', 'sm') + 'Kanban</button><button class="' + (st.tampil === 'tabel' ? 'aktif' : '') + '" data-aksi="tampil" data-t="tabel">' + ik('tabel', 'sm') + 'Tabel</button></div>' +
        (ubah ? '<button class="btn" data-aksi="impor">' + ik('unggah') + 'Impor Excel</button><a class="btn utama" href="#/order-baru">' + ik('tambah') + 'Order Baru</a>' : '') + '</div></div>' +
        '<div class="baris" style="margin-bottom:18px"><div class="cari" style="flex:1;max-width:420px">' + ik('cari') + '<input class="input" id="cariOrder" value="' + esc(st.q) + '" placeholder="Cari no. order, pelanggan, rute, nopol…"></div>' +
        (st.tampil === 'tabel' ? sel('fStatus', ['Semua'].concat(URUT_STATUS, ['Dibatalkan']), st.status, { attr: 'id="fStatus" style="width:auto"' }) : '') + '<span class="mut kecil">' + f.length + ' order</span></div>';
      var isi;
      if (st.tampil === 'kanban') {
        var kol = ['Draft', 'Terkonfirmasi', 'Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar', 'Selesai (POD)'];
        isi = '<div class="kanban">' + kol.map(function (s) {
          var o = f.filter(function (x) { return x.status === s; });
          return '<div class="kolom"><div class="kolom-h"><span><span class="bulat st ' + kelasStatus(s) + '"></span>' + esc(s.replace('Menuju Lokasi Muat', 'Menuju Muat')) + '</span><span class="n">' + o.length + '</span></div>' +
            (o.length ? o.slice(0, 40).map(kartuOrder).join('') + (o.length > 40 ? '<button class="btn kecil hantu" data-aksi="tampil" data-t="tabel">+' + (o.length - 40) + ' lainnya</button>' : '') : '<div class="mini redup tengah" style="padding:16px">Kosong</div>') + '</div>';
        }).join('') + '</div>';
      } else {
        var t = f.filter(function (o) { return st.status === 'Semua' || o.status === st.status; }).slice(0, 300);
        isi = '<div class="kartu tanpa"><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>No. Order</th><th>Tanggal</th><th>Pelanggan</th><th>Rute</th><th>Armada / Sopir</th><th>Jadwal Muat</th><th class="angka">Tarif</th><th>Status</th></tr></thead><tbody>' +
          (t.length ? t.map(function (o) { return '<tr class="klik" data-aksi="buka" data-no="' + esc(o.no_order) + '"><td data-l="No. Order"><b class="oranye">' + esc(o.no_order) + '</b></td><td data-l="Tanggal">' + tglPendek(o.tgl_order) + '</td><td data-l="Pelanggan">' + esc(o.pelanggan) + '</td><td data-l="Rute">' + esc(o.kota_asal) + ' → ' + esc(o.kota_tujuan) + '</td><td data-l="Armada">' + (o.nopol ? '<span class="plat">' + esc(o.nopol) + '</span> ' : '') + '<span class="kecil mut">' + esc(o.sopir || '—') + '</span></td><td data-l="Jadwal">' + tglJam(o.jadwal_muat) + '</td><td data-l="Tarif" class="angka">' + rp(o.tarif_sepakat) + '</td><td data-l="Status">' + chipStatus(o.status) + '</td></tr>'; }).join('') : '<tr><td colspan="8">' + kosong('Belum ada order') + '</td></tr>') + '</tbody></table></div></div>';
      }
      ctx.el.innerHTML = '<div class="wadah halaman">' + kepala + isi + '</div>';
      ctx.aksi('tampil', function (b) { st.tampil = b.dataset.t; Router.segarkanDiam(); });
      ctx.on('input', '#cariOrder', debounce(function (e) { st.q = e.target.value; Router.segarkanDiam(); }, 250));
      ctx.on('change', '#fStatus', function (e) { st.status = e.target.value; Router.segarkanDiam(); });
      ctx.on('click', '[data-aksi=buka]', function (e, t) { Router.ke('#/order-detail/' + t.dataset.no); });
      ctx.aksi('impor', imporOrder);
    });
  }
});
function kartuOrder(o) {
  return '<a class="kartu-order" href="#/order-detail/' + esc(o.no_order) + '"><div class="baris antara"><span class="no">' + esc(o.no_order) + '</span>' + (o.id_armada && o.id_sopir ? ik('centangBulat', 'sm hijau') : ik('titik3', 'sm redup')) + '</div>' +
    '<div class="pel">' + esc(o.pelanggan) + '</div><div class="rute">' + ik('rute', 'sm oranye') + esc(o.kota_asal) + ' → ' + esc(o.kota_tujuan) + '</div>' +
    '<div class="kaki"><span class="baris rapat potong">' + ik('profil', 'sm') + esc(o.sopir || 'Belum ditugaskan') + '</span>' + (o.nopol ? '<span class="plat">' + esc(o.nopol) + '</span>' : '') + '</div>' +
    '<div class="baris antara kecil mut"><span class="baris rapat">' + ik('kalender', 'sm') + tgl(o.jadwal_muat) + '</span><span>' + (o.berat_ton ? o.berat_ton + ' Ton' : '') + '</span></div></a>';
}
function imporOrder() {
  var m = modal({ judul: 'Impor order dari Excel/CSV', isi: '<p class="mut">Kolom: <span class="mono">pelanggan, kota_asal, kota_tujuan, jadwal_muat, jenis_armada, jenis_muatan, berat_ton, koli, alamat_muat, alamat_bongkar, tarif_sepakat, catatan</span>. Order masuk sebagai Draft.</p><button class="btn" id="tplOrder">' + ik('unduh') + 'Unduh template</button><div class="unggah" id="pilihImpor">' + ik('unggah', 'xl') + '<b>Pilih berkas .xlsx / .csv</b></div><div id="hasilImpor"></div>', kaki: '<button class="btn" data-tutup>Tutup</button><button class="btn utama" id="bImpor" disabled>Impor</button>' });
  var rows = null;
  $('#tplOrder', m.el).onclick = function () { Ekspor.xlsx('template-impor-order', [{ pelanggan: 'PT Contoh', kota_asal: 'Makassar', kota_tujuan: 'Parepare', jadwal_muat: '2027-01-05 08:00', jenis_armada: 'Tronton', jenis_muatan: 'Semen', berat_ton: 20, koli: '', alamat_muat: '', alamat_bongkar: '', tarif_sepakat: '', catatan: '' }]); };
  $('#pilihImpor', m.el).onclick = function () { pilihBerkas('.xlsx,.xls,.csv').then(function (f) { if (!f) return; Ekspor.baca(f).then(function (r) { rows = r; return T('order.impor', { rows: r, dryRun: true }); }).then(function (h) {
    $('#hasilImpor', m.el).innerHTML = '<div class="catatan-info ' + (h.gagal.length ? 'peringatan' : 'ok') + '">' + ik('info') + '<div>' + h.pratinjau.length + ' baris siap diimpor' + (h.gagal.length ? ', ' + h.gagal.length + ' bermasalah:<br>' + h.gagal.slice(0, 8).map(function (g) { return 'Baris ' + g.baris + ': ' + esc(g.masalah); }).join('<br>') : '') + '</div></div>';
    $('#bImpor', m.el).disabled = !h.pratinjau.length; }).catch(function (er) { toast(pesanGalat(er), 'galat'); }); }); };
  $('#bImpor', m.el).onclick = function () { sibuk(this, T('order.impor', { rows: rows }).then(function (h) { m.tutup(); toast(h.dibuat + ' order Draft dibuat' + (h.gagal.length ? ', ' + h.gagal.length + ' gagal' : ''), h.gagal.length ? 'peringatan' : 'ok'); Router.segarkanDiam(); })); };
}

/* ============================================================
 * FORM ORDER (buat / ubah)
 * ============================================================ */
Router.daftar('order-baru', {
  peran: ['Owner', 'Admin'], menu: 'order', judul: 'Order Baru',
  render: function (ctx) {
    var no = ctx.q.no, ambil = no ? Q('order.get', { no: no }) : Promise.resolve(null);
    return ambil.then(function (det) {
      if (ctx.basi()) return;
      var o = det ? det.order : { jadwal_muat: new Date(Date.now() + 3 * 3600e3).toISOString(), radius_geofence_m: 300 };
      var kota = {}; mst('pelanggan'); (Sesi.boot.master.tarif || []).forEach(function (t) { kota[t.kota_asal] = 1; kota[t.kota_tujuan] = 1; });
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><a class="mut kecil baris rapat" href="#/order">' + ik('kiri', 'sm') + 'Kembali ke Order</a><h1 style="margin-top:6px">' + (det ? 'Ubah ' + esc(o.no_order) : 'Buat Order Baru') + '</h1><p>Satu order cukup diinput sekali — mengalir ke dispatch, dokumen, biaya, invoice, dan kas.</p></div></div>' +
        '<form id="fOrder" class="grid"><div class="k8 tumpuk lega">' +
        '<div class="kartu bagian-form"><h3>' + ik('gedung', 'sm') + 'Pelanggan & Muatan</h3><div class="g2">' + isian('Pelanggan *', opsiPelanggan(o.id_pelanggan), '<a href="#" data-aksi="pelBaru" class="oranye">+ Pelanggan baru</a>') + isian('Jenis muatan', inp('jenis_muatan', o.jenis_muatan, { ph: 'Semen, sembako, …' })) +
        isian('Berat (ton)', inp('berat_ton', o.berat_ton, { type: 'number', attr: 'step="0.1" min="0"' })) + isian('Koli', inp('koli', o.koli, { type: 'number', attr: 'min="0"' })) + isian('Nilai barang (Rp)', inp('nilai_barang', o.nilai_barang, { tipe: 'rp' })) + isian('Jadwal muat *', inp('jadwal_muat', isoLokal(o.jadwal_muat), { type: 'datetime-local', wajib: true })) + '</div></div>' +
        '<div class="kartu bagian-form"><h3>' + ik('lokasi', 'sm') + 'Lokasi Muat & Bongkar</h3><p class="mut kecil">Klik peta untuk menaruh titik. Pilih dulu titik yang ingin diatur.</p>' +
        '<div class="g2">' + isian('Kota asal *', inp('kota_asal', o.kota_asal, { wajib: true, attr: 'list="dlKota"' })) + isian('Kota tujuan *', inp('kota_tujuan', o.kota_tujuan, { wajib: true, attr: 'list="dlKota"' })) +
        isian('Alamat muat', '<textarea class="input" name="alamat_muat" rows="2">' + esc(o.alamat_muat || '') + '</textarea>') + isian('Alamat bongkar', '<textarea class="input" name="alamat_bongkar" rows="2">' + esc(o.alamat_bongkar || '') + '</textarea>') + '</div>' +
        '<datalist id="dlKota">' + Object.keys(kota).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
        '<div class="baris"><div class="pil"><button type="button" class="aktif" data-aksi="titik" data-x="muat">' + ik('lokasi', 'sm') + 'Titik muat</button><button type="button" data-aksi="titik" data-x="bongkar">' + ik('lokasi', 'sm') + 'Titik bongkar</button></div><div class="cari" style="flex:1;min-width:200px">' + ik('cari') + '<input class="input" id="cariAlamat" placeholder="Cari alamat lalu Enter…"></div></div>' +
        '<div class="peta" id="petaForm" style="height:340px"></div>' +
        '<div class="g3">' + isian('Koordinat muat', '<input class="input mono" name="koord_muat" value="' + (o.lat_muat ? o.lat_muat + ', ' + o.lng_muat : '') + '" placeholder="-5.1263, 119.4083">') + isian('Koordinat bongkar', '<input class="input mono" name="koord_bongkar" value="' + (o.lat_bongkar ? o.lat_bongkar + ', ' + o.lng_bongkar : '') + '" placeholder="-4.0135, 119.6255">') + isian('Radius geofence (m)', inp('radius_geofence_m', o.radius_geofence_m || 300, { type: 'number', attr: 'min="50" max="5000" step="50"' })) + '</div></div>' +
        '<div class="kartu bagian-form"><h3>' + ik('dok', 'sm') + 'Catatan</h3><textarea class="input" name="catatan" rows="3" placeholder="Instruksi untuk sopir / gudang">' + esc(o.catatan || '') + '</textarea></div></div>' +
        '<div class="k4 tumpuk lega"><div class="kartu bagian-form" style="position:sticky;top:calc(var(--nav-h) + 16px)"><h3>' + ik('uang', 'sm') + 'Tarif & Penugasan</h3>' +
        isian('Jenis armada', sel('jenis_armada', (Sesi.boot.enum || {}).jenis_armada || [], o.jenis_armada, { kosong: '— Semua jenis —' })) +
        '<div class="subkartu" id="infoTarif"><span class="mut kecil">Isi kota asal, tujuan, dan jenis armada untuk tarif otomatis.</span></div>' +
        isian('Tarif sepakat (Rp)', inp('tarif_sepakat', o.tarif_sepakat, { tipe: 'rp', ph: 'Otomatis dari master tarif' }), 'Diskon di atas batas Pengaturan memerlukan persetujuan Owner.') +
        (det && URUT_STATUS.indexOf(o.status) > 1 ? '' : isian('Armada', '<select class="input" name="id_armada" id="pilArmada"><option value="">— Pilih nanti —</option></select>') + isian('Sopir', '<select class="input" name="id_sopir" id="pilSopir"><option value="">— Pilih nanti —</option></select>') + '<div id="infoBentrok"></div>') +
        '<div class="pemisah"></div><div class="tumpuk">' + (det ? '<button class="btn utama besar" data-k="0">' + ik('centang') + 'Simpan Perubahan</button>' : '<button class="btn utama besar" data-k="1">' + ik('centang') + 'Simpan & Konfirmasi</button><button class="btn besar" data-k="0">Simpan sebagai Draft</button>') + '</div></div></div></form></div>';
      var form = $('#fOrder', ctx.el), mode = 'muat', peta = null, mk = {};
      var setKoord = function (x, lat, lng) { form.elements['koord_' + x].value = lat.toFixed(6) + ', ' + lng.toFixed(6); gambarTitik(); };
      var parseK = function (x) { var v = String(form.elements['koord_' + x].value || '').split(/[,\s]+/).map(Number); return v.length >= 2 && !isNaN(v[0]) && !isNaN(v[1]) && v[0] ? v : null; };
      var gambarTitik = function () { if (!peta) return; ['muat', 'bongkar'].forEach(function (x) { var k = parseK(x); if (mk[x]) { peta.removeLayer(mk[x]); mk[x] = null; } if (k) { mk[x] = L.layerGroup([L.circle(k, { radius: Number(form.elements.radius_geofence_m.value) || 300, color: x === 'muat' ? '#FF7A1A' : '#22C55E', weight: 2, dashArray: '6 6', fillOpacity: .08 }), L.marker(k, { icon: Peta.ikonTitik(x === 'muat' ? '' : 'hijau') }).bindTooltip(x === 'muat' ? 'Muat' : 'Bongkar', { permanent: true, direction: 'top', offset: [0, -8] })]).addTo(peta); } }); };
      ctx.aksi('titik', function (b) { mode = b.dataset.x; $$('[data-aksi=titik]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); });
      ctx.on('change', '[name=koord_muat],[name=koord_bongkar],[name=radius_geofence_m]', gambarTitik);
      ctx.on('keydown', '#cariAlamat', function (e) {
        if (e.key !== 'Enter') return; e.preventDefault(); var q = e.target.value.trim(); if (!q) return;
        fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=' + encodeURIComponent(q), { headers: { 'Accept-Language': 'id' } }).then(function (r) { return r.json(); }).then(function (h) {
          if (!h[0]) return toast('Alamat tidak ditemukan. Klik peta untuk menaruh titik.', 'peringatan');
          var lat = +h[0].lat, lng = +h[0].lon; setKoord(mode, lat, lng); if (peta) peta.setView([lat, lng], 15);
          var al = form.elements['alamat_' + mode]; if (al && !al.value) al.value = h[0].display_name;
        }).catch(function () { toast('Pencarian alamat gagal.', 'galat'); });
      });
      /* tarif otomatis & opsi penugasan */
      var cekTarif = debounce(function () {
        var f = bacaForm(form); if (!f.kota_asal || !f.kota_tujuan) return;
        Q('tarif.cari', { asal: f.kota_asal, tujuan: f.kota_tujuan, jenis_armada: f.jenis_armada, jenis_muatan: f.jenis_muatan }).then(function (t) {
          var el = $('#infoTarif', ctx.el); if (!el) return;
          if (!t) { el.innerHTML = '<span class="kuning kecil">' + ik('peringatan', 'sm') + ' Tarif rute ini belum ada di master. Isi tarif sepakat manual.</span>'; return; }
          el.innerHTML = '<dl class="kv"><dt>Tarif standar</dt><dd>' + rp(t.tarif_standar) + '</dd><dt>Uang jalan standar</dt><dd>' + rp(t.uang_jalan_standar) + '</dd><dt>Estimasi</dt><dd>' + (t.estimasi_jam || '-') + ' jam · ' + (t.jarak_km || '-') + ' km</dd></dl>';
          var ts = form.elements.tarif_sepakat; if (!ts.value) ts.value = ribuan(t.tarif_standar);
        });
      }, 300);
      var muatOpsi = debounce(function () {
        var pa = $('#pilArmada', ctx.el); if (!pa) return; var f = bacaForm(form);
        Q('order.opsiTugas', { jadwal: f.jadwal_muat, jenis_armada: f.jenis_armada, no: no || '' }).then(function (op) {
          var ps = $('#pilSopir', ctx.el), va = pa.value || o.id_armada || '', vs = ps.value || o.id_sopir || '';
          pa.innerHTML = '<option value="">— Pilih nanti —</option>' + op.armada.map(function (a) { return '<option value="' + esc(a.id_armada) + '"' + (a.boleh ? '' : ' disabled') + (a.id_armada === va ? ' selected' : '') + ' data-sopir="' + esc(a.id_sopir_default || '') + '" data-bentrok="' + esc(a.bentrok.join(', ')) + '">' + esc(a.nopol + ' · ' + a.jenis + ' · ' + a.kapasitas_ton + ' t') + (a.alasan ? ' — ' + esc(a.alasan) : '') + (a.bentrok.length ? ' ⚠ terjadwal' : '') + '</option>'; }).join('');
          ps.innerHTML = '<option value="">— Pilih nanti —</option>' + op.sopir.map(function (s) { return '<option value="' + esc(s.id_sopir) + '"' + (s.boleh ? '' : ' disabled') + (s.id_sopir === vs ? ' selected' : '') + ' data-bentrok="' + esc(s.bentrok.join(', ')) + '">' + esc(s.nama) + (s.alasan ? ' — ' + esc(s.alasan) : '') + (s.bentrok.length ? ' ⚠ terjadwal' : '') + '</option>'; }).join('');
          infoBentrok();
        });
      }, 250);
      var infoBentrok = function () { var pa = $('#pilArmada', ctx.el), ps = $('#pilSopir', ctx.el); if (!pa) return; var w = []; var oa = pa.selectedOptions[0], os = ps.selectedOptions[0]; if (oa && oa.dataset.bentrok) w.push('Armada juga terjadwal: ' + oa.dataset.bentrok); if (os && os.dataset.bentrok) w.push('Sopir juga terjadwal: ' + os.dataset.bentrok); $('#infoBentrok', ctx.el).innerHTML = w.length ? '<div class="catatan-info peringatan kecil">' + ik('peringatan', 'sm') + '<span>' + esc(w.join('. ')) + '</span></div>' : ''; };
      ctx.on('change', '#pilArmada', function (e) { var s = e.target.selectedOptions[0] && e.target.selectedOptions[0].dataset.sopir, ps = $('#pilSopir', ctx.el); if (s && !ps.value) ps.value = s; infoBentrok(); });
      ctx.on('change', '#pilSopir', infoBentrok);
      ctx.on('input', '[name=kota_asal],[name=kota_tujuan],[name=jenis_muatan]', cekTarif);
      ctx.on('change', '[name=jenis_armada]', function () { cekTarif(); muatOpsi(); });
      ctx.on('change', '[name=jadwal_muat]', muatOpsi);
      ctx.aksi('pelBaru', function () { formMaster('Pelanggan', null, function (p) { Sesi.boot.master.pelanggan.push(p); form.elements.id_pelanggan.innerHTML = opsiPelanggan(p.id_pelanggan).replace(/^<select[^>]*>|<\/select>$/g, ''); form.elements.id_pelanggan.value = p.id_pelanggan; }); });
      ctx.on('submit', '#fOrder', function (e) { e.preventDefault(); });
      ctx.on('click', '#fOrder button[data-k]', function (e, b) {
        e.preventDefault(); var f = bacaForm(form), d = {};
        ['id_pelanggan', 'kota_asal', 'kota_tujuan', 'alamat_muat', 'alamat_bongkar', 'jenis_muatan', 'jenis_armada', 'berat_ton', 'koli', 'nilai_barang', 'tarif_sepakat', 'jadwal_muat', 'catatan', 'radius_geofence_m'].forEach(function (k) { d[k] = f[k]; });
        var km = parseK('muat'), kb = parseK('bongkar'); d.lat_muat = km ? km[0] : ''; d.lng_muat = km ? km[1] : ''; d.lat_bongkar = kb ? kb[0] : ''; d.lng_bongkar = kb ? kb[1] : '';
        if (no) d.no_order = no; else { d.id_armada = f.id_armada; d.id_sopir = f.id_sopir; d.konfirmasi = b.dataset.k === '1'; }
        sibuk(b, T('order.simpan', { data: d }).then(function (r) {
          if (no && (f.id_armada || f.id_sopir) && (f.id_armada !== (o.id_armada || '') || f.id_sopir !== (o.id_sopir || ''))) return T('order.tugaskan', { no: no, id_armada: f.id_armada, id_sopir: f.id_sopir, abaikan: true }).then(function () { return r; });
          return r;
        }).then(function (r) {
          if (r.perlu_persetujuan) toast(r.pesan, 'peringatan', 7000); else toast('Order ' + r.no_order + ' tersimpan.', 'ok');
          Router.ke('#/order-detail/' + r.no_order);
        }).catch(function (er) { tampilGalat(form, er); toast(pesanGalat(er), 'galat'); }));
      });
      ctx.nanti(function () {
        Peta.buat($('#petaForm'), { zum: 9, pusat: o.lat_muat ? [o.lat_muat, o.lng_muat] : [-4.9, 119.5] }).then(function (m) { if (!m) return; peta = m; m.on('click', function (e) { setKoord(mode, e.latlng.lat, e.latlng.lng); }); gambarTitik(); var b = [parseK('muat'), parseK('bongkar')].filter(Boolean); if (b.length > 1) m.fitBounds(b, { padding: [40, 40] }); });
        cekTarif(); muatOpsi();
      });
    });
  }
});

/* ============================================================
 * DETAIL ORDER
 * ============================================================ */
Router.daftar('order-detail', {
  peran: K_PERAN, menu: 'order', judul: function (r) { return r.params[0] || 'Detail Order'; },
  muat: function (q, params) { return params && params[0] ? [['order.get', { no: params[0] }]] : []; },
  render: function (ctx) {
    var no = ctx.params[0];
    return Q('order.get', { no: no }).then(function (d) {
      if (ctx.basi()) return;
      var o = d.order, ubah = BOLEH_UBAH_ORDER(), iS = URUT_STATUS.indexOf(o.status), berikut = URUT_STATUS[iS + 1], batal = o.status === 'Dibatalkan';
      var aksi = [];
      if (ubah && !batal) {
        if (o.status === 'Draft') aksi.push('<button class="btn utama" data-aksi="konfirmasi">' + ik('centang') + 'Konfirmasi Order</button>');
        if (iS <= 2) aksi.push('<button class="btn" data-aksi="tugaskan">' + ik('truk') + (o.id_armada ? 'Ganti Armada/Sopir' : 'Tugaskan') + '</button>');
        if (iS >= 1 && iS <= 5) aksi.push('<button class="btn garis-oranye" data-aksi="maju">' + ik('kanan') + esc(berikut) + '</button>');
        if (iS <= 1) aksi.push('<a class="btn" href="#/order-baru?no=' + esc(no) + '">' + ik('sunting') + 'Ubah</a>');
      }
      var lebihAksi = ubah ? '<div class="relatif"><button class="btn" data-aksi="lebih" aria-label="Aksi lain">' + ik('titik3') + '</button><div class="dropdown" id="ddOrder" hidden>' +
        '<button data-aksi="duplikat">' + ik('salin') + 'Duplikat order</button>' + (iS > 1 && !batal && iS < 7 ? '<button data-aksi="mundur">' + ik('kiri') + 'Mundurkan status</button>' : '') + (d.link_lacak ? '<button data-aksi="salinLacak">' + ik('tautan') + 'Salin tautan lacak</button>' : '') + '<button data-aksi="unggahDok">' + ik('unggah') + 'Unggah dokumen</button>' + (!batal && iS < 7 ? '<div class="pemisah"></div><button data-aksi="batal" class="merah">' + ik('larang') + 'Batalkan order</button>' : '') + '</div></div>' : '';
      var cekLengkap = d.cek_dokumen.filter(function (c) { return c.ada; }).length;
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><a class="mut kecil baris rapat" href="#/order">' + ik('kiri', 'sm') + 'Order</a><div class="baris" style="margin-top:6px"><h1>' + esc(no) + '</h1>' + chipStatus(o.status) + (o.sumber === 'Web' ? '<span class="chip ungu">Dari web</span>' : '') + '</div><p class="baris rapat">' + ik('rute', 'sm oranye') + esc(o.kota_asal) + ' → ' + esc(o.kota_tujuan) + ' · ' + esc(d.pelanggan ? d.pelanggan.nama_perusahaan : '') + '</p></div><div class="baris">' + aksi.join('') + lebihAksi + '</div></div>' +
        '<div class="grid"><div class="k8 tumpuk lega">' +
        '<div class="kartu tanpa"><div class="peta" id="petaOrder" style="height:360px;border:0;border-radius:0"></div><div class="kartu-kaki baris antara kecil"><span class="mut">' + (d.posisi ? 'Posisi terakhir ' + jam(d.posisi.waktu_kirim) + ' · ' + relatif(d.posisi.waktu_kirim) : 'Belum ada posisi GPS') + '</span><span class="mut">' + (o.jarak_tempuh_km ? 'Jarak tempuh ' + o.jarak_tempuh_km + ' km' : '') + '</span></div></div>' +
        '<div class="g2"><div class="kartu"><div class="kartu-h"><h3>' + ik('lokasi', 'oranye') + 'Muat</h3><span class="mut kecil">' + tglJam(o.jadwal_muat) + '</span></div><p>' + esc(o.alamat_muat || o.kota_asal) + '</p>' + (o.lat_muat ? '<a class="kecil oranye" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + o.lat_muat + ',' + o.lng_muat + '">Buka di Google Maps ↗</a>' : '<p class="kecil kuning">Titik muat belum diatur (geofence tidak aktif)</p>') + '</div>' +
        '<div class="kartu"><div class="kartu-h"><h3>' + ik('lokasi', 'hijau') + 'Bongkar</h3><span class="mut kecil">ETA ' + (o.eta ? tglJam(o.eta) : '-') + '</span></div><p>' + esc(o.alamat_bongkar || o.kota_tujuan) + '</p>' + (o.lat_bongkar ? '<a class="kecil oranye" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + o.lat_bongkar + ',' + o.lng_bongkar + '">Buka di Google Maps ↗</a>' : '<p class="kecil kuning">Titik bongkar belum diatur</p>') + '</div></div>' +
        '<div class="kartu"><div class="kartu-h"><h3>' + ik('dok') + 'Dokumen & POD</h3><span class="chip ' + (cekLengkap === 3 ? 'hijau' : 'oranye') + '">' + cekLengkap + '/3 lengkap</span></div>' +
        '<div class="baris" style="margin-bottom:14px">' + d.cek_dokumen.map(function (c) { return '<span class="chip ' + (c.ada ? 'biru' : 'abu') + '">' + ik(c.ada ? 'centangBulat' : 'bulat', 'sm') + esc(c.jenis) + '</span>'; }).join('') + '</div>' +
        (d.dokumen.length ? '<div class="galeri">' + d.dokumen.map(function (x) { var pdf = /PDF|SJ Sistem/.test(x.jenis); return '<a href="' + esc(x.url_drive) + '" target="_blank" rel="noopener" ' + (pdf ? '' : 'data-aksi="lihat" data-src="' + esc(gambarDrive(x.url_drive, 1200)) + '"') + '><div class="g" style="' + (pdf ? '' : 'background-image:url(' + esc(gambarDrive(x.url_drive, 300)) + ')') + '">' + (pdf ? ik('dok', 'xl') : '') + '</div><span><b>' + esc(x.jenis) + '</b><br>' + tglJam(x.waktu) + (x.nama_penerima ? '<br>Penerima: ' + esc(x.nama_penerima) : '') + '</span></a>'; }).join('') + '</div>' : kosong('Belum ada dokumen. Sopir mengunggah lewat aplikasi.', 'kamera')) + '</div>' +
        (d.biaya.length || d.uang_jalan.length ? '<div class="kartu tanpa"><div class="kartu-isi"><div class="kartu-h" style="margin:0"><h3>' + ik('struk') + 'Uang Jalan & Biaya Trip</h3></div></div><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Waktu</th><th>Jenis</th><th>Keterangan</th><th class="angka">Nominal</th><th>Status</th></tr></thead><tbody>' +
          d.uang_jalan.map(function (u) { return '<tr><td data-l="Waktu">' + tglJam(u.tgl_serah) + '</td><td data-l="Jenis">Uang jalan</td><td data-l="Ket">' + esc(u.metode) + '</td><td data-l="Nominal" class="angka">' + rp(u.nominal_diberikan) + '</td><td data-l="Status"><span class="chip ' + (u.status === 'Direkonsiliasi' ? 'hijau' : 'biru') + '">' + esc(u.status) + '</span></td></tr>'; }).join('') +
          d.biaya.map(function (b) { return '<tr><td data-l="Waktu">' + tglJam(b.waktu) + '</td><td data-l="Jenis">' + esc(b.kategori) + '</td><td data-l="Ket">' + (b.url_struk ? '<a class="oranye" href="' + esc(b.url_struk) + '" target="_blank" rel="noopener">Struk ↗</a> ' : '') + esc(b.keterangan || b.alasan_tolak || '') + '</td><td data-l="Nominal" class="angka">' + rp(b.nominal) + '</td><td data-l="Status"><span class="chip ' + (b.status === 'Disetujui' ? 'hijau' : b.status === 'Ditolak' ? 'merah' : 'oranye') + '">' + esc(b.status) + '</span></td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
        '</div><div class="k4 tumpuk lega">' +
        '<div class="kartu"><h3 style="margin-bottom:14px">Ringkasan</h3><dl class="kv"><dt>Pelanggan</dt><dd>' + esc(d.pelanggan ? d.pelanggan.nama_perusahaan : '-') + '</dd><dt>Armada</dt><dd>' + (d.armada ? esc(d.armada.nopol) + ' · ' + esc(d.armada.jenis) : '<span class="kuning">Belum</span>') + '</dd><dt>Sopir</dt><dd>' + (d.sopir ? esc(d.sopir.nama) : '<span class="kuning">Belum</span>') + '</dd>' +
        '<dt>Muatan</dt><dd>' + esc(o.jenis_muatan || '-') + (o.berat_ton ? ' · ' + o.berat_ton + ' t' : '') + (o.koli ? ' · ' + o.koli + ' koli' : '') + '</dd>' + (Sesi.peran !== 'Admin' || true ? '<dt>Tarif sepakat</dt><dd>' + rp(o.tarif_sepakat) + (o.tarif_standar && o.tarif_standar != o.tarif_sepakat ? '<div class="mini mut">standar ' + rp(o.tarif_standar) + '</div>' : '') + '</dd><dt>Uang jalan</dt><dd>' + rp(o.total_uang_jalan) + '</dd><dt>Biaya trip</dt><dd>' + rp(o.total_biaya_trip) + '</dd><dt>Laba kotor</dt><dd class="' + (o.laba_kotor < 0 ? 'merah' : 'hijau') + '">' + rp(o.laba_kotor) + ' <span class="mini mut">(' + String(o.margin_pct || 0).replace('.', ',') + '%)</span></dd>' : '') +
        (d.invoice ? '<dt>Invoice</dt><dd><a class="oranye" href="#/invoice-detail/' + esc(d.invoice.no_invoice) + '">' + esc(d.invoice.no_invoice) + '</a> · ' + esc(d.invoice.status) + '</dd>' : '') + '</dl>' +
        (d.link_lacak ? '<div class="pemisah"></div><div class="mini mut" style="margin-bottom:8px">Tautan lacak pelanggan</div><div class="baris rapat"><button class="btn kecil" data-aksi="salinLacak">' + ik('salin', 'sm') + 'Salin</button>' + (d.pelanggan && d.pelanggan.no_wa ? '<a class="btn kecil" target="_blank" rel="noopener" href="' + linkWa(d.pelanggan.no_wa, 'Lacak kiriman ' + no + ': ' + d.link_lacak) + '">' + ik('pesan', 'sm') + 'Kirim WA</a>' : '') + '<a class="btn kecil" target="_blank" rel="noopener" href="' + esc(d.link_lacak) + '">' + ik('luar', 'sm') + 'Buka</a></div>' : '') + '</div>' +
        '<div class="kartu"><h3 style="margin-bottom:8px">Riwayat Status</h3><div class="linimasa">' + d.jejak.slice().reverse().map(function (j) { return '<div class="lm ' + kelasStatus(j.s) + '"><span class="jam">' + jam(j.t) + '</span><span class="tt" style="background:var(--st)"></span><div><div class="t1">' + esc(j.s) + '</div><div class="t2">' + tglPendek(j.t) + ' · ' + esc(j.oleh || '') + (j.src && j.src !== 'Tombol' ? ' · ' + esc(j.src) : '') + (j.cat ? '<br>' + esc(j.cat) : '') + '</div></div></div>'; }).join('') + '</div></div></div></div></div>';
      var jalan = function (b, janji, pesan) { return sibuk(b, janji.then(function (r) { if (r && r.perlu_persetujuan) toast(r.pesan, 'peringatan', 7000); else toast(pesan || 'Tersimpan.', 'ok'); Router.segarkanDiam(); }).catch(function (er) { if (er.code === 'DOK_KURANG') toast(er.message + ' Unggah dari menu ⋯ → Unggah dokumen.', 'peringatan', 8000); else toast(pesanGalat(er), 'galat'); })); };
      ctx.aksi('konfirmasi', function (b) { jalan(b, T('order.konfirmasi', { no: no }), 'Order dikonfirmasi. Notifikasi dikirim ke pelanggan.'); });
      ctx.aksi('maju', function (b) { konfirmasi('Ubah status ke "' + berikut + '"?', 'Status akan tercatat atas nama Anda (sumber: Admin).').then(function (ya) { if (ya) jalan(b, T('order.status', { no: no, status: berikut }), 'Status diperbarui.'); }); });
      ctx.aksi('mundur', function (b) { konfirmasi('Mundurkan status ke "' + URUT_STATUS[iS - 1] + '"?', 'Wajib menuliskan alasan.', { alasan: 'Alasan', tombol: 'Mundurkan' }).then(function (a) { if (a) jalan(b, T('order.status', { no: no, status: URUT_STATUS[iS - 1], alasan: a }), 'Status dimundurkan.'); }); });
      ctx.aksi('batal', function (b) { konfirmasi('Batalkan order ' + no + '?', iS >= 4 ? 'Order sudah berjalan — pembatalan memerlukan persetujuan Owner.' : 'Order akan berstatus Dibatalkan.', { alasan: 'Alasan pembatalan', bahaya: true, tombol: 'Batalkan order' }).then(function (a) { if (a) jalan(b, T('order.batal', { no: no, alasan: a }), 'Order dibatalkan.'); }); });
      ctx.aksi('duplikat', function (b) { sibuk(b, T('order.duplikat', { no: no }).then(function (r) { toast('Order duplikat ' + r.no_order + ' dibuat (Draft).', 'ok'); Router.ke('#/order-baru?no=' + r.no_order); })); });
      ctx.aksi('lebih', function () { var dd = $('#ddOrder', ctx.el); dd.hidden = !dd.hidden; });
      ctx.aksi('salinLacak', function () { salinTeks(d.link_lacak); });
      ctx.aksi('lihat', function (a, e) { lihatGambar(a.dataset.src); });
      ctx.aksi('tugaskan', function () { formTugaskan(o); });
      ctx.aksi('unggahDok', function () { formUnggahDok(no); });
      ctx.nanti(function () {
        Peta.buat($('#petaOrder'), { zum: 9 }).then(function (m) {
          if (!m) return; var batas = [];
          if (o.lat_muat) { Peta.geofence(m, [o.lat_muat, o.lng_muat], o.radius_geofence_m, 'Geofence Muat'); batas.push([o.lat_muat, o.lng_muat]); }
          if (o.lat_bongkar) { Peta.geofence(m, [o.lat_bongkar, o.lng_bongkar], o.radius_geofence_m, 'Geofence Bongkar', true); batas.push([o.lat_bongkar, o.lng_bongkar]); }
          var akhir = function () { if (d.posisi && URUT_STATUS.indexOf(o.status) >= 2 && URUT_STATUS.indexOf(o.status) <= 5) { L.marker([d.posisi.lat, d.posisi.lng], { icon: Peta.ikonTruk() }).addTo(m).bindTooltip(esc(d.armada ? d.armada.nopol : '') + ' · ' + relatif(d.posisi.waktu_kirim), { direction: 'top', offset: [0, -22] }); batas.push([d.posisi.lat, d.posisi.lng]); } if (batas.length > 1) m.fitBounds(batas, { padding: [40, 40] }); else if (batas[0]) m.setView(batas[0], 12); };
          d.jejak.filter(function (j) { return j.lat; }).forEach(function (j) { L.marker([j.lat, j.lng], { icon: Peta.ikonTitik() }).addTo(m).bindTooltip(esc(j.s) + ' · ' + jam(j.t)); });
          if (o.rute_ringkas) { var pts = Peta.dekode(o.rute_ringkas); Peta.rute(m, pts); batas = batas.concat(pts); akhir(); }
          else if (iS >= 2) Q('peta.rute', { no: no }).then(function (r) { if (ctx.basi()) return; var pts = r.titik.map(function (t) { return [t.lat, t.lng]; }); Peta.rute(m, pts); batas = batas.concat(pts); akhir(); }).catch(akhir);
          else akhir();
        });
      });
    });
  }
});
function formTugaskan(o) {
  Q('order.opsiTugas', { jadwal: o.jadwal_muat, jenis_armada: o.jenis_armada, no: o.no_order }).then(function (op) {
    var m = modal({ judul: 'Tugaskan armada & sopir', isi: '<form class="formulir" id="fTugas">' + isian('Armada', '<select class="input" name="id_armada"><option value="">—</option>' + op.armada.map(function (a) { return '<option value="' + esc(a.id_armada) + '"' + (a.boleh ? '' : ' disabled') + (a.id_armada === o.id_armada ? ' selected' : '') + '>' + esc(a.nopol + ' · ' + a.jenis) + (a.alasan ? ' — ' + esc(a.alasan) : '') + (a.bentrok.length ? ' ⚠ ' + esc(a.bentrok.join(', ')) : '') + '</option>'; }).join('') + '</select>') +
      isian('Sopir', '<select class="input" name="id_sopir"><option value="">—</option>' + op.sopir.map(function (s) { return '<option value="' + esc(s.id_sopir) + '"' + (s.boleh ? '' : ' disabled') + (s.id_sopir === o.id_sopir ? ' selected' : '') + '>' + esc(s.nama) + (s.alasan ? ' — ' + esc(s.alasan) : '') + (s.bentrok.length ? ' ⚠ ' + esc(s.bentrok.join(', ')) : '') + '</option>'; }).join('') + '</select>') + '<div id="wBentrok"></div></form>',
      kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bTugas">Simpan</button>' });
    var simpan = function (btn, abaikan) { var f = bacaForm($('#fTugas', m.el)); f.no = o.no_order; f.abaikan = abaikan; sibuk(btn, T('order.tugaskan', f).then(function () { m.tutup(); toast('Penugasan disimpan. Sopir diberi tahu lewat WA.', 'ok'); Router.segarkanDiam(); }).catch(function (er) {
      if (er.code === 'BENTROK') { $('#wBentrok', m.el).innerHTML = '<div class="catatan-info peringatan">' + ik('peringatan') + '<div>' + esc(er.message) + '<div style="margin-top:10px"><button type="button" class="btn kecil garis-oranye" id="bTetap">Simpan tetap</button></div></div></div>'; $('#bTetap', m.el).onclick = function () { simpan(this, true); }; }
      else toast(pesanGalat(er), 'galat'); })); };
    $('#bTugas', m.el).onclick = function () { simpan(this, false); };
  });
}
function formUnggahDok(no) {
  var m = modal({ judul: 'Unggah dokumen ' + no, ukuran: 'sempit', isi: '<form class="formulir" id="fDok">' + isian('Jenis dokumen', sel('jenis', ['DO', 'Surat Jalan', 'Foto Muat', 'Foto Bongkar', 'TTD Penerima', 'Lainnya'], 'DO')) + isian('Nama penerima (untuk TTD)', inp('nama_penerima', '')) + '<div class="unggah" id="uDok">' + ik('unggah', 'xl') + '<b>Pilih foto / PDF</b><span class="mini">JPG, PNG, PDF · dikompres otomatis</span></div><div id="pDok"></div></form>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bDok" disabled>Unggah</button>' });
  var data = null;
  $('#uDok', m.el).onclick = function () { pilihBerkas('image/*,application/pdf').then(function (f) { if (!f) return; kompresFoto(f).then(function (u) { data = u; $('#pDok', m.el).innerHTML = /^data:image/.test(u) ? '<img src="' + u + '" style="border-radius:10px;max-height:200px">' : '<div class="chip">' + ik('dok', 'sm') + esc(f.name) + '</div>'; $('#bDok', m.el).disabled = false; }).catch(function (er) { toast(er.message, 'galat'); }); }); };
  $('#bDok', m.el).onclick = function () { var f = bacaForm($('#fDok', m.el)); sibuk(this, T('dok.unggah', { no: no, jenis: f.jenis, nama_penerima: f.nama_penerima, data: data }).then(function () { m.tutup(); toast('Dokumen diunggah.', 'ok'); Router.segarkanDiam(); }).catch(function (er) { tampilGalat($('#fDok', m.el), er); toast(pesanGalat(er), 'galat'); })); };
}
