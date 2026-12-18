/* ============================================================
 * halaman-admin.js — Master Data (armada, sopir, pelanggan, tarif,
 *   akun, pengguna + impor Excel), Persetujuan Owner, Pengaturan
 *   (umum, operasional, notifikasi, integrasi & rahasia, sistem), Audit.
 * ============================================================ */
var TAB_MASTER = [['Armada', 'truk'], ['Sopir', 'profil'], ['Pelanggan', 'gedung'], ['Tarif', 'rute'], ['Akun', 'uang'], ['Pengguna', 'pengguna']];
var FORM_MASTER = {
  Armada: [['nopol', 'Nopol *', 't', 'DD 8123 XY'], ['jenis', 'Jenis *', 'sel:jenis_armada'], ['kapasitas_ton', 'Kapasitas (ton)', 'n'], ['status', 'Status', 'sel:Tersedia,Bertugas,Servis,Nonaktif'], ['area_operasi', 'Area operasi', 't'], ['id_sopir_default', 'Sopir default', 'sopir'], ['exp_STNK', 'STNK berlaku s.d.', 'd'], ['exp_KIR', 'KIR berlaku s.d.', 'd'], ['exp_pajak', 'Pajak berlaku s.d.', 'd'], ['foto_url', 'URL foto (Drive/publik)', 't', 'https://…']],
  Sopir: [['nama', 'Nama *', 't'], ['no_wa', 'No. WA', 't', '08xxxxxxxxxx'], ['no_SIM', 'No. SIM', 't'], ['jenis_SIM', 'Jenis SIM', 'sel:A,B1,B1 Umum,B2,B2 Umum'], ['exp_SIM', 'SIM berlaku s.d.', 'd'], ['id_armada_default', 'Armada default', 'armada'], ['status', 'Status', 'sel:Aktif,Cuti,Nonaktif']],
  Pelanggan: [['nama_perusahaan', 'Nama perusahaan *', 't'], ['nama_kontak', 'Nama kontak', 't'], ['no_wa', 'No. WA', 't', '08xxxxxxxxxx'], ['email', 'Email', 't'], ['alamat', 'Alamat', 'lt'], ['termin_hari', 'Termin (hari)', 'n'], ['batas_kredit', 'Batas kredit (Rp)', 'rp'], ['opsi_notif', 'Kanal notifikasi', 'multi:WA,Email'], ['status', 'Status', 'sel:Aktif,Nonaktif']],
  Tarif: [['kota_asal', 'Kota asal *', 't'], ['kota_tujuan', 'Kota tujuan *', 't'], ['jenis_armada', 'Jenis armada *', 'sel:jenis_armada'], ['jenis_muatan', 'Jenis muatan (opsional)', 't'], ['tarif_standar', 'Tarif standar (Rp) *', 'rp'], ['uang_jalan_standar', 'Uang jalan standar (Rp)', 'rp'], ['estimasi_jam', 'Estimasi (jam)', 'n'], ['jarak_km', 'Jarak (km)', 'n']],
  Akun: [['kode_akun', 'Kode akun *', 't', '6-104'], ['nama_akun', 'Nama akun *', 't'], ['tipe', 'Tipe', 'sel:Kas,Bank,Pendapatan,Beban Operasional,Beban Umum,Piutang'], ['saldo_awal', 'Saldo awal (Rp)', 'rp']],
  Pengguna: [['nama', 'Nama *', 't'], ['peran', 'Peran *', 'sel:Owner,Admin,Keuangan,Sopir'], ['no_wa', 'No. WA', 't', '08xxxxxxxxxx'], ['email', 'Email', 't'], ['status', 'Status', 'sel:Aktif,Nonaktif'], ['sandi', 'Kata sandi (kosongkan = dikirim acak via WA)', 'pw']]
};
var PK_MASTER = { Armada: 'id_armada', Sopir: 'id_sopir', Pelanggan: 'id_pelanggan', Tarif: 'id_tarif', Akun: 'kode_akun', Pengguna: 'id_pengguna' };
function formMaster(tabel, row, cb) {
  var baru = !row; row = row || {};
  var html = '<form class="formulir" id="fMst"><div class="g2">' + FORM_MASTER[tabel].map(function (f) {
    var k = f[0], t = f[2], v = row[k];
    if (tabel === 'Akun' && k === 'kode_akun' && !baru) return isian(f[1], '<input class="input" value="' + esc(v) + '" disabled>');
    if (t === 'd') return isian(f[1], inp(k, v ? String(v).slice(0, 10) : '', { type: 'date' }));
    if (t === 'n') return isian(f[1], inp(k, v, { type: 'number', attr: 'step="any" min="0"' }));
    if (t === 'rp') return isian(f[1], inp(k, v, { tipe: 'rp' }));
    if (t === 'lt') return isian(f[1], '<textarea class="input" name="' + k + '" rows="2">' + esc(v || '') + '</textarea>');
    if (t === 'pw') return isian(f[1], '<input class="input" type="password" name="sandi" autocomplete="new-password" minlength="8"' + (baru ? '' : ' placeholder="Kosongkan bila tidak diubah"') + '>');
    if (t === 'sopir') return isian(f[1], sel(k, mst('sopir').map(function (s) { return { v: s.id_sopir, l: s.nama }; }), v, { kosong: '—' }));
    if (t === 'armada') return isian(f[1], sel(k, mst('armada').map(function (a) { return { v: a.id_armada, l: a.nopol + ' · ' + a.jenis }; }), v, { kosong: '—' }));
    if (t.indexOf('multi:') === 0) { var pil = Array.isArray(v) ? v : (v ? String(v).split(',') : ['WA']); return isian(f[1], '<div class="baris">' + t.slice(6).split(',').map(function (o) { return '<label class="cek"><input type="checkbox" name="' + k + '" data-grup="1" value="' + o + '"' + (pil.indexOf(o) >= 0 ? ' checked' : '') + '>' + o + '</label>'; }).join('') + '</div>'); }
    if (tabel === 'Armada' && k === 'jenis') {
      var opJ = ((Sesi.boot.enum || {}).jenis_armada || []).slice(); if (v && opJ.indexOf(v) < 0) opJ.push(v);
      return '<div class="isian"><label>' + esc(f[1]) + '</label>' + sel(k, opJ.concat([{ v: '__baru__', l: '+ Jenis baru…' }]), v || '', { kosong: '— Pilih —' }) +
        '<input class="input" name="jenis_baru" id="inJenisBaru" maxlength="30" placeholder="Tulis jenis baru, mis. Trailer" style="margin-top:8px;display:none" autocomplete="off">' +
        '<div class="kecil mut" id="infoJenisBaru" style="display:none;margin-top:4px">Jenis baru otomatis ditambahkan ke daftar pilihan Armada, Tarif, dan Order.</div></div>';
    }
    if (t.indexOf('sel:') === 0) { var op = t.slice(4) === 'jenis_armada' ? (Sesi.boot.enum || {}).jenis_armada : t.slice(4).split(','); return isian(f[1], sel(k, op, v || (k === 'status' ? op[0] : ''), { kosong: k === 'status' ? undefined : '— Pilih —' })); }
    return isian(f[1], inp(k, v, { ph: f[3] || '' }));
  }).join('') + '</div>' + (tabel === 'Sopir' && !row.id_pengguna ? '<label class="cek"><input type="checkbox" name="buat_akun" checked> Buat akun login aplikasi sopir (sandi dikirim lewat WA)</label>' : '') + '</form>';
  var m = modal({ judul: (baru ? 'Tambah ' : 'Ubah ') + tabel, ukuran: 'lebar', isi: html, kaki: (!baru && Sesi.peran === 'Owner' ? '<button class="btn garis-merah" id="bNonaktif" style="margin-right:auto">' + ik('larang', 'sm') + 'Nonaktifkan</button>' : '') + (!baru && tabel === 'Pengguna' ? '<button class="btn" id="bReset">' + ik('kunci', 'sm') + 'Reset sandi via WA</button>' : '') + '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="bMst">Simpan</button>' });
  var f = $('#fMst', m.el);
  var pilJenis = tabel === 'Armada' ? f.querySelector('[name=jenis]') : null, inJB = $('#inJenisBaru', m.el);
  if (pilJenis && inJB) pilJenis.addEventListener('change', function () {
    var on = pilJenis.value === '__baru__'; inJB.style.display = on ? '' : 'none'; $('#infoJenisBaru', m.el).style.display = on ? '' : 'none'; if (on) inJB.focus();
  });
  if (inJB) inJB.addEventListener('input', function () { inJB.classList.remove('salah'); var g = inJB.parentNode.querySelector('.galat'); if (g) g.remove(); });
  $('#bMst', m.el).onclick = function () {
    var d = bacaForm(f); if (!baru) d[PK_MASTER[tabel]] = row[PK_MASTER[tabel]]; if (d.sandi === '') delete d.sandi;
    if (tabel === 'Armada') {
      if (d.jenis === '__baru__') {
        var jb = String(d.jenis_baru || '').replace(/\s+/g, ' ').trim();
        if (!jb) { tampilGalat(f, { fields: { jenis_baru: 'Tulis nama jenis armada baru' } }); toast('Tulis nama jenis armada baru.', 'galat'); inJB.focus(); return; }
        d.jenis = jb;
      }
      delete d.jenis_baru;
    }
    sibuk(this, T('mst.simpan', { tabel: tabel, data: d }).then(function (r) { var jbBaru = r && r._jenis_armada; if (jbBaru && Sesi.boot.enum) Sesi.boot.enum.jenis_armada = r._jenis_armada; m.tutup(); toast(jbBaru ? 'Armada tersimpan. Jenis baru "' + r.jenis + '" ditambahkan ke daftar.' : tabel + ' tersimpan.', 'ok'); perbaruiMasterBoot(); if (cb) cb(r); else Router.segarkanDiam(); }).catch(function (er) { tampilGalat(f, er); toast(pesanGalat(er), 'galat'); }));
  };
  if ($('#bNonaktif', m.el)) $('#bNonaktif', m.el).onclick = function () { var b = this; konfirmasi('Nonaktifkan?', 'Data tidak dihapus, hanya disembunyikan dari pilihan.', { bahaya: true, tombol: 'Nonaktifkan' }).then(function (y) { if (y) sibuk(b, T('mst.hapus', { tabel: tabel, id: row[PK_MASTER[tabel]] }).then(function () { m.tutup(); toast('Dinonaktifkan.', 'ok'); perbaruiMasterBoot(); Router.segarkanDiam(); })); }); };
  if ($('#bReset', m.el)) $('#bReset', m.el).onclick = function () { sibuk(this, T('pengguna.resetSandi', { id: row.id_pengguna }).then(function (r) { if (r.sandi) modal({ judul: 'Sandi sementara', ukuran: 'sempit', isi: '<p class="mut">Pengguna tidak memiliki No. WA valid. Sampaikan sandi ini secara langsung:</p><div class="subkartu mono tengah" style="font-size:20px">' + esc(r.sandi) + '</div>' }); else toast('Sandi sementara dikirim lewat WhatsApp.', 'ok'); })); };
}
function perbaruiMasterBoot() { Sesi.muatBoot().then(function () { Shell.gambarUlang(); }).catch(function () { }); }

Router.daftar('master', {
  peran: K_PERAN, menu: 'master', judul: 'Master Data', kerangka: 'tabel',
  muat: function (q) { return [['mst.list', { tabel: (HST.mst && HST.mst.tab) || 'Armada' }]]; },
  render: function (ctx) {
    HST.mst = HST.mst || { tab: 'Armada', q: '' };
    if (ctx.q.tab) HST.mst.tab = ctx.q.tab;
    var st = HST.mst, tab = st.tab, tabs = TAB_MASTER.filter(function (t) { return t[0] !== 'Pengguna' || Sesi.peran === 'Owner'; });
    var hak = { Armada: ['Owner', 'Admin'], Sopir: ['Owner', 'Admin'], Pelanggan: ['Owner', 'Admin', 'Keuangan'], Tarif: ['Owner', 'Admin'], Akun: ['Owner', 'Keuangan'], Pengguna: ['Owner'] }[tab], boleh = hak.indexOf(Sesi.peran) >= 0;
    return Q('mst.list', { tabel: tab }).then(function (rows) {
      if (ctx.basi()) return;
      var q = st.q.toLowerCase(), jenisF = ctx.q.jenis;
      var f = rows.filter(function (r) { return (!q || JSON.stringify(r).toLowerCase().indexOf(q) >= 0) && (!jenisF || r.jenis === jenisF); });
      var isi = '';
      if (tab === 'Armada') {
        var grup = {}; rows.filter(function (r) { return r.status !== 'Nonaktif'; }).forEach(function (r) { var g = grup[r.jenis] = grup[r.jenis] || { n: 0, foto: '', area: r.area_operasi }; g.n++; if (!g.foto && r.foto_url) g.foto = r.foto_url; });
        isi = '<div class="g4 tetap2" style="margin-bottom:20px">' + Object.keys(grup).map(function (j) { return '<a class="kartu-foto" href="#/master?tab=Armada' + (jenisF === j ? '' : '&jenis=' + encodeURIComponent(j)) + '" style="' + (jenisF === j ? 'border-color:var(--primary)' : '') + '"><div class="foto"><span class="ganti">' + ik('truk', 'xl') + '</span>' + imgAman(fotoArmada(grup[j].foto, j), j) + '</div><div class="badan"><div><div class="tebal" style="font-size:17px">' + esc(j) + '</div><div class="kecil mut">' + grup[j].n + ' unit' + (grup[j].area ? ' · ' + esc(grup[j].area) : '') + '</div></div><span class="panah">' + ik('kanan', 'sm') + '</span></div></a>'; }).join('') + '</div>' +
          tabelMaster(f, [['nopol', 'Nopol', function (r) { return '<span class="plat">' + esc(r.nopol) + '</span>'; }], ['jenis', 'Jenis'], ['kapasitas_ton', 'Kapasitas', function (r) { return r.kapasitas_ton ? r.kapasitas_ton + ' t' : '-'; }], ['status', 'Status', function (r) { return '<span class="chip ' + ({ Tersedia: 'hijau', Bertugas: 'biru', Servis: 'kuning', Nonaktif: 'abu' }[r.status] || 'abu') + '">' + esc(r.status) + '</span>' + (r.order_aktif ? '<div class="mini mut">' + esc(r.order_aktif) + '</div>' : ''); }], ['exp', 'Dokumen', function (r) { var h = r.hari_menuju_exp; return h === null || h === undefined ? '<span class="mini redup">belum diisi</span>' : '<span class="chip ' + (h < 0 ? 'merah' : h <= 30 ? 'oranye' : 'abu') + '">' + (h < 0 ? 'kedaluwarsa' : h + ' hari') + '</span>'; }], ['area_operasi', 'Area']]);
      } else if (tab === 'Sopir') isi = tabelMaster(f, [['nama', 'Nama', function (r) { return '<b>' + esc(r.nama) + '</b>' + (r.id_pengguna ? ' <span class="chip biru mini">akun aplikasi</span>' : ''); }], ['no_wa', 'No. WA'], ['jenis_SIM', 'SIM'], ['exp_SIM', 'SIM berlaku', function (r) { var h = r.hari_menuju_exp; return r.exp_SIM ? tgl(r.exp_SIM) + (h !== null && h <= 30 ? ' <span class="chip ' + (h < 0 ? 'merah' : 'oranye') + '">' + (h < 0 ? 'kedaluwarsa' : h + ' hari') + '</span>' : '') : '-'; }], ['jumlah_trip_bulan_ini', 'Trip bulan ini'], ['status', 'Status']]);
      else if (tab === 'Pelanggan') isi = tabelMaster(f, [['nama_perusahaan', 'Perusahaan', function (r) { return '<b>' + esc(r.nama_perusahaan) + '</b><div class="mini mut">' + esc(r.id_pelanggan) + '</div>'; }], ['nama_kontak', 'Kontak'], ['no_wa', 'No. WA'], ['termin_hari', 'Termin', function (r) { return (r.termin_hari || 0) + ' hari'; }], ['total_piutang', 'Piutang', function (r) { return '<span class="' + (r.total_piutang ? 'oranye tebal' : 'mut') + '">' + rp(r.total_piutang) + '</span>'; }], ['status', 'Status']]);
      else if (tab === 'Tarif') isi = tabelMaster(f.filter(function (r) { return r.aktif !== false; }), [['rute', 'Rute', function (r) { return '<b>' + esc(r.kota_asal) + ' → ' + esc(r.kota_tujuan) + '</b>' + (r.jenis_muatan ? '<div class="mini mut">' + esc(r.jenis_muatan) + '</div>' : ''); }], ['jenis_armada', 'Armada'], ['tarif_standar', 'Tarif', function (r) { return rp(r.tarif_standar); }], ['uang_jalan_standar', 'Uang jalan', function (r) { return rp(r.uang_jalan_standar); }], ['estimasi_jam', 'Estimasi', function (r) { return (r.estimasi_jam || '-') + ' jam · ' + (r.jarak_km || '-') + ' km'; }]]);
      else if (tab === 'Akun') isi = tabelMaster(f.filter(function (r) { return r.aktif !== false; }), [['kode_akun', 'Kode', function (r) { return '<span class="mono">' + esc(r.kode_akun) + '</span>'; }], ['nama_akun', 'Nama'], ['tipe', 'Tipe'], ['saldo_terkini', 'Saldo', function (r) { return ['Kas', 'Bank'].indexOf(r.tipe) >= 0 ? rp(r.saldo_terkini) : '<span class="redup">—</span>'; }]]);
      else isi = tabelMaster(f, [['nama', 'Nama', function (r) { return '<b>' + esc(r.nama) + '</b>'; }], ['peran', 'Peran', function (r) { return '<span class="chip ' + ({ Owner: 'ungu', Admin: 'biru', Keuangan: 'oranye', Sopir: 'abu' }[r.peran]) + '">' + esc(r.peran) + '</span>'; }], ['no_wa', 'No. WA'], ['email', 'Email'], ['login_terakhir', 'Login terakhir', function (r) { return r.login_terakhir ? relatif(r.login_terakhir) : '-'; }], ['status', 'Status']]);
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><h1>Master Data</h1><p>Armada, sopir, pelanggan, tarif, akun, dan pengguna.</p></div><div class="baris">' + (boleh && tab !== 'Akun' && tab !== 'Pengguna' ? '<button class="btn" data-aksi="impor">' + ik('unggah') + 'Impor Excel</button>' : '') + (boleh ? '<button class="btn utama" data-aksi="tambah">' + ik('tambah') + 'Tambah ' + tab + '</button>' : '') + '</div></div>' +
        '<div class="tab">' + tabs.map(function (t) { return '<button class="' + (tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + ik(t[1], 'sm') + t[0] + '</button>'; }).join('') + '</div>' +
        '<div class="baris" style="margin-bottom:16px"><div class="cari" style="flex:1;max-width:420px">' + ik('cari') + '<input class="input" id="cariMst" value="' + esc(st.q) + '" placeholder="Cari ' + tab.toLowerCase() + '…"></div><span class="mut kecil">' + f.length + ' data</span>' + (jenisF ? '<a class="chip oranye" href="#/master?tab=Armada">' + esc(jenisF) + ' ' + ik('tutup', 'sm') + '</a>' : '') + '</div>' + isi + '</div>';
      ctx.aksi('tab', function (b) { st.tab = b.dataset.t; st.q = ''; Router.ke('#/master?tab=' + b.dataset.t); });
      ctx.on('input', '#cariMst', debounce(function (e) { st.q = e.target.value; Router.segarkanDiam(); }, 250));
      ctx.aksi('tambah', function () { formMaster(tab, null); });
      ctx.on('click', 'tr[data-i]', function (e, tr) { if (boleh || (tab === 'Pelanggan' && Sesi.peran === 'Keuangan')) formMaster(tab, f[+tr.dataset.i]); });
      ctx.aksi('impor', function () { imporMaster(tab); });
    });
  }
});
function tabelMaster(rows, kol) {
  return '<div class="kartu tanpa"><div class="tabel-wadah"><table class="tabel responsif"><thead><tr>' + kol.map(function (k) { return '<th>' + k[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
    (rows.length ? rows.map(function (r, i) { return '<tr class="klik" data-i="' + i + '"' + (r.status === 'Nonaktif' ? ' style="opacity:.5"' : '') + '>' + kol.map(function (k) { return '<td data-l="' + k[1] + '">' + (k[2] ? k[2](r) : esc(r[k[0]] === undefined ? '-' : r[k[0]])) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + kol.length + '">' + kosong('Belum ada data') + '</td></tr>') + '</tbody></table></div></div>';
}
function imporMaster(tabel) {
  var contoh = { Armada: { nopol: 'DD 1234 AB', jenis: 'Tronton', kapasitas_ton: 20, exp_STNK: '2027-06-30', exp_KIR: '2027-03-31', exp_pajak: '2027-06-30', area_operasi: 'Sulawesi Selatan' }, Sopir: { nama: 'Nama Sopir', no_wa: '081234567890', no_SIM: '', jenis_SIM: 'B2 Umum', exp_SIM: '2028-01-31' }, Pelanggan: { nama_perusahaan: 'PT Contoh', nama_kontak: 'Bapak A', no_wa: '081234567890', email: '', alamat: '', termin_hari: 30 }, Tarif: { kota_asal: 'Makassar', kota_tujuan: 'Parepare', jenis_armada: 'Tronton', jenis_muatan: '', tarif_standar: 4500000, uang_jalan_standar: 1500000, estimasi_jam: 4, jarak_km: 155 } }[tabel];
  var m = modal({ judul: 'Impor ' + tabel + ' dari Excel/CSV', isi: '<p class="mut">Baris dicocokkan dengan kunci alami (' + { Armada: 'nopol', Sopir: 'No. WA / nama', Pelanggan: 'No. WA / nama perusahaan', Tarif: 'asal + tujuan + jenis armada + muatan' }[tabel] + '). Impor aman diulang: data yang sama tidak dobel.</p><button class="btn" id="tplM">' + ik('unduh') + 'Unduh template</button><div class="unggah" id="uM">' + ik('unggah', 'xl') + '<b>Pilih berkas .xlsx / .csv</b></div><div id="hM"></div>', kaki: '<button class="btn" data-tutup>Tutup</button><button class="btn utama" id="bM" disabled>Impor sekarang</button>' });
  var rows = null;
  $('#tplM', m.el).onclick = function () { Ekspor.xlsx('template-' + tabel.toLowerCase(), [contoh]); };
  $('#uM', m.el).onclick = function () { pilihBerkas('.xlsx,.xls,.csv').then(function (f) { if (!f) return; Ekspor.baca(f).then(function (r) { rows = r; return T('mst.impor', { tabel: tabel, rows: r, dryRun: true }); }).then(function (h) {
    $('#hM', m.el).innerHTML = '<div class="catatan-info ' + (h.galat.length ? 'peringatan' : 'ok') + '">' + ik('info') + '<div><b>Pindai:</b> ' + h.tambah + ' baru, ' + h.ubah + ' diperbarui, ' + h.lewat + ' sama/dilewati' + (h.galat.length ? ', ' + h.galat.length + ' bermasalah:<br>' + h.galat.slice(0, 8).map(function (g) { return 'Baris ' + g.baris + ': ' + esc(g.masalah); }).join('<br>') : '') + '</div></div>';
    $('#bM', m.el).disabled = !(h.tambah + h.ubah); }).catch(function (er) { toast(pesanGalat(er), 'galat'); }); }); };
  $('#bM', m.el).onclick = function () { sibuk(this, T('mst.impor', { tabel: tabel, rows: rows }).then(function (h) { m.tutup(); toast('Impor selesai: ' + h.tambah + ' baru, ' + h.ubah + ' diperbarui.', 'ok'); perbaruiMasterBoot(); Router.segarkanDiam(); })); };
}

/* ============================================================
 * PERSETUJUAN OWNER
 * ============================================================ */
Router.daftar('persetujuan', {
  peran: ['Owner'], menu: 'persetujuan', judul: 'Persetujuan', kerangka: 'tabel',
  muat: function () { return [['pst.list', {}]]; },
  render: function (ctx) {
    return Q('pst.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var tunggu = rows.filter(function (r) { return r.status === 'Menunggu'; }), lain = rows.filter(function (r) { return r.status !== 'Menunggu'; });
      var kartu = function (r) { return '<div class="kartu rapat"><div class="baris antara"><div class="baris"><span class="kotak-ikon ' + (r.status === 'Menunggu' ? 'oranye' : r.status === 'Disetujui' ? 'hijau' : 'merah') + '">' + ik({ Diskon: 'uang', 'Uang Jalan': 'dompet', 'Batal Order': 'larang', 'Batal Invoice': 'larang', 'Hapus Kas': 'hapus' }[r.jenis] || 'lencana') + '</span><div><div class="tebal">' + esc(r.jenis) + ' · ' + esc(r.referensi) + '</div><div class="kecil mut">' + esc(r.id_pemohon) + ' · ' + tglJam(r.waktu) + '</div></div></div><div class="tebal">' + rp(r.nilai) + '</div></div>' +
        (r.keterangan ? '<p class="mut kecil" style="margin-top:10px">' + esc(r.keterangan) + '</p>' : '') + (r.status === 'Menunggu' ? '<div class="baris" style="margin-top:14px;justify-content:flex-end"><button class="btn kecil garis-merah" data-aksi="tolak" data-id="' + esc(r.id_pst) + '">Tolak</button><button class="btn kecil utama" data-aksi="setuju" data-id="' + esc(r.id_pst) + '">Setujui & jalankan</button></div>' : '<div style="margin-top:10px"><span class="chip ' + (r.status === 'Disetujui' ? 'hijau' : 'merah') + '">' + esc(r.status) + '</span> <span class="mini mut">' + tglJam(r.waktu_putus) + '</span></div>') + '</div>'; };
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><h1>Persetujuan</h1><p>Diskon di atas batas, uang jalan di atas standar, pembatalan order berjalan, dan penghapusan kas.</p></div></div><h2 style="margin-bottom:14px">Menunggu (' + tunggu.length + ')</h2><div class="g2" style="margin-bottom:28px">' + (tunggu.length ? tunggu.map(kartu).join('') : '<div class="kartu">' + kosong('Tidak ada permintaan yang menunggu.', 'centangBulat') + '</div>') + '</div><h2 style="margin-bottom:14px">Riwayat</h2><div class="g2">' + lain.slice(0, 30).map(kartu).join('') + '</div></div>';
      var putus = function (b, setuju, catatan) { sibuk(b, T('pst.putus', { id: b.dataset.id, setuju: setuju, catatan: catatan }).then(function () { toast(setuju ? 'Disetujui & dijalankan.' : 'Ditolak.', 'ok'); perbaruiMasterBoot(); Router.segarkanDiam(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); })); };
      ctx.aksi('setuju', function (b) { putus(b, true); });
      ctx.aksi('tolak', function (b) { konfirmasi('Tolak permintaan?', 'Pemohon perlu mengajukan ulang.', { alasan: 'Catatan', bahaya: true, tombol: 'Tolak' }).then(function (a) { if (a) putus(b, false, a); }); });
    });
  }
});

/* ============================================================
 * PENGATURAN
 * ============================================================ */
Router.daftar('pengaturan', {
  peran: ['Owner'], menu: 'pengaturan', judul: 'Pengaturan',
  muat: function () { return [['set.get', {}]]; },
  render: function (ctx) {
    HST.set = HST.set || { tab: 'integrasi' };
    var st = HST.set;
    if (!Sesi.boot.db) st.tab = 'integrasi';
    var tabs = [['umum', 'Perusahaan', 'gedung'], ['operasional', 'Operasional', 'gps'], ['notifikasi', 'Notifikasi', 'pesan'], ['integrasi', 'Integrasi & Rahasia', 'kunci'], ['sistem', 'Sistem', 'aktivitas']];
    var ambil = st.tab === 'integrasi' ? Promise.all([Q('set.rahasia', {}, { ttl: 0 }), Sesi.boot.db ? Q('set.get', {}) : Promise.resolve({ nilai: {} })]) : st.tab === 'sistem' ? Promise.all([Q('sys.status', {}, { ttl: 10000 }), Q('notif.antrean', {}, { ttl: 10000 })]) : Promise.all([Q('set.get', {})]);
    return ambil.then(function (h) {
      if (ctx.basi()) return;
      var isi = '';
      var simpanBtn = '<div class="baris" style="justify-content:flex-end;margin-top:8px"><button class="btn utama" data-aksi="simpanSet">' + ik('centang') + 'Simpan pengaturan</button></div>';
      if (st.tab === 'umum' || st.tab === 'operasional') {
        var v = h[0].nilai;
        var f = st.tab === 'umum' ? [['nama_perusahaan', 'Nama perusahaan'], ['alamat', 'Alamat'], ['telepon', 'Telepon'], ['email_perusahaan', 'Email perusahaan'], ['logo_url', 'URL logo (untuk PDF)'], ['hero_foto_url', 'URL foto armada beranda'], ['rekening_bank', 'Rekening bank (di invoice)'], ['wilayah', 'Wilayah operasi'], ['app_url', 'Alamat aplikasi (GitHub Pages)'], ['zona_waktu', 'Zona waktu', ['WIB', 'WITA', 'WIT']]]
          : [['interval_gps_menit', 'Interval GPS sopir (menit)', 'n'], ['batas_tidak_lapor_menit', 'Batas "tidak melapor" (menit)', 'n'], ['radius_geofence_m', 'Radius geofence bawaan (meter)', 'n'], ['geofence_auto', 'Masuk geofence bongkar → status Tiba/Bongkar otomatis', ['on', 'off']], ['batas_diskon_pct', 'Batas diskon tanpa persetujuan Owner (%)', 'n'], ['ppn_default_pct', 'PPN bawaan invoice (%)', 'n']];
        isi = '<div class="kartu"><form class="formulir" id="fSet"><div class="g2">' + f.map(function (x) { return isian(x[1], Array.isArray(x[2]) ? sel(x[0], x[2], v[x[0]]) : inp(x[0], v[x[0]], { type: x[2] === 'n' ? 'number' : 'text' })); }).join('') + '</div></form>' + simpanBtn + '</div>';
      } else if (st.tab === 'notifikasi') {
        var v2 = h[0].nilai, ev = h[0].events;
        isi = '<div class="kartu tumpuk lega"><form id="fSet" class="tumpuk lega"><div class="baris"><label class="cek"><input type="checkbox" name="notif_wa_aktif"' + (v2.notif_wa_aktif !== 'off' ? ' checked' : '') + '> WhatsApp (Fonnte) aktif</label><label class="cek"><input type="checkbox" name="notif_email_aktif"' + (v2.notif_email_aktif !== 'off' ? ' checked' : '') + '> Email aktif</label>' + isian('Jeda antarpesan WA (detik)', inp('jeda_wa_detik', v2.jeda_wa_detik, { type: 'number' })) + '</div>' +
          '<p class="mut kecil">Variabel template: <span class="mono">{nama} {no_order} {rute} {jadwal} {link_lacak} {nopol} {sopir} {perusahaan} {no_invoice} {total} {jatuh_tempo} {link_pdf} {rekening}</span> dan lainnya sesuai kejadian.</p>' +
          ev.map(function (e) { return '<div class="subkartu tumpuk"><div class="baris antara"><div><b>' + esc(e.label) + '</b><div class="mini mut">' + esc(e.kode) + ' · ke ' + esc(e.ke.join(', ')) + '</div></div><div class="baris"><label class="cek"><input type="checkbox" data-mat="' + e.kode + '" data-k="wa"' + (e.wa ? ' checked' : '') + '> WA</label><label class="cek"><input type="checkbox" data-mat="' + e.kode + '" data-k="email"' + (e.email ? ' checked' : '') + '> Email</label></div></div>' +
            '<details><summary class="kecil oranye" style="cursor:pointer">Ubah template</summary><div class="tumpuk" style="margin-top:10px">' + isian('Subjek email', '<input class="input" name="sbj_' + e.kode + '" value="' + esc(e.subjek) + '">') + '<textarea class="input mono" name="tpl_' + e.kode + '" rows="4">' + esc(e.pesan) + '</textarea><button type="button" class="btn kecil hantu" data-aksi="tplBawaan" data-k="' + e.kode + '">Kembalikan bawaan</button></div></details></div>'; }).join('') + '</form>' + simpanBtn + '</div>';
        ctx.aksi('tplBawaan', function (b) { var e = ev.filter(function (x) { return x.kode === b.dataset.k; })[0]; $('[name="tpl_' + e.kode + '"]', ctx.el).value = e.bawaan; });
      } else if (st.tab === 'integrasi') {
        var r = h[0];
        var baris = function (k, label, bantu, ph) { return '<div class="subkartu tumpuk"><div class="baris antara"><b>' + label + '</b>' + (r[k] && r[k].ada ? '<span class="chip hijau">' + ik('centang', 'sm') + 'Tersimpan</span>' : '<span class="chip oranye">Belum diisi</span>') + '</div>' + (r[k] && r[k].tampil ? '<div class="mono kecil mut">' + esc(r[k].tampil) + '</div>' : '') + '<input class="input mono" name="' + k + '" placeholder="' + esc(ph || 'Tempel nilai baru (kosong = tidak diubah)') + '" autocomplete="off" spellcheck="false"><div class="mini mut">' + bantu + '</div></div>'; };
        isi = (!Sesi.boot.db ? '<div class="catatan-info peringatan" style="margin-bottom:18px">' + ik('peringatan') + '<div><b>Database belum terhubung.</b> Isi token & Base ID Airtable, simpan, lalu tekan <b>Siapkan tabel Airtable</b>.</div></div>' : '') +
          '<div class="grid"><div class="kartu k7"><h2 style="margin-bottom:6px">Rahasia (Script Properties)</h2><p class="mut kecil" style="margin-bottom:16px">Disimpan di server, tidak pernah dikirim balik ke browser — hanya ditampilkan tersamar.</p><form id="fRahasia" class="tumpuk">' +
          baris('AIRTABLE_TOKEN', 'Airtable Personal Access Token', 'Buat di airtable.com/create/tokens · scope: data.records:read, data.records:write, schema.bases:read, schema.bases:write (write boleh dicabut setelah tabel siap) · akses hanya base PT. Mega Corindo Asia.', 'pat…') +
          baris('AIRTABLE_BASE_ID', 'Airtable Base ID', 'Dari URL base: airtable.com/<b>appXXXXXXXXXXXXXX</b>/…', 'app…') +
          baris('FONNTE_TOKEN', 'Token Fonnte (WhatsApp)', 'Dari dashboard fonnte.com → Device → Token.') +
          baris('APP_URL', 'Alamat aplikasi', 'Mis. https://username.github.io/logistic-transportation — dipakai untuk tautan lacak & QR.', 'https://…') +
          '</form><div class="baris" style="justify-content:flex-end;margin-top:14px"><button class="btn utama" data-aksi="simpanRahasia">' + ik('kunci') + 'Simpan rahasia</button></div></div>' +
          '<div class="k5 tumpuk lega"><div class="kartu tumpuk"><h3>Database Airtable</h3><p class="mut kecil">Membuat 17 tabel & field secara otomatis (aman diulang). Lalu mengisi akun kas & pengaturan bawaan.</p><button class="btn utama" data-aksi="siapkan">' + ik('database') + 'Siapkan tabel Airtable</button><button class="btn" data-aksi="contoh">' + ik('truk') + 'Isi data contoh lengkap</button><p class="mut kecil">Untuk mencoba: 4 pelanggan, 7 armada, 4 sopir, tarif, akun Admin/Keuangan/Sopir, ±13 order di semua status (GPS, uang jalan, biaya, POD), 3 invoice, kas, dan riwayat 5 bulan. Hanya bisa saat data induk masih kosong. Tidak ada WA/email yang terkirim.</p></div>' +
          '<div class="kartu tumpuk"><h3>Uji notifikasi</h3><div class="baris">' + sel('kanal', ['WA', 'Email'], 'WA', { attr: 'id="ujiKanal" style="width:auto"' }) + '<input class="input" id="ujiTujuan" placeholder="08xx atau email" style="flex:1;min-width:160px"><button class="btn" data-aksi="uji">' + ik('kirim') + 'Kirim tes</button></div></div></div></div>';
      } else {
        var s = h[0], an = h[1], pakai = s.pemakaian_api_bulan_ini || 0;
        isi = '<div class="g4" style="margin-bottom:20px"><div class="stat"><div><div class="label">API Airtable bulan ini</div><div class="nilai">' + ribuan(pakai) + '</div><div class="ket">dari jatah ' + ribuan(s.jatah_api) + ' (' + Math.round(pakai / s.jatah_api * 100) + '%)</div><div class="progres" style="margin-top:10px"><i style="width:' + Math.min(100, pakai / s.jatah_api * 100) + '%;background:' + (pakai / s.jatah_api > .8 ? 'var(--danger)' : 'var(--primary)') + '"></i></div></div></div>' +
          '<div class="stat"><div><div class="label">Pemicu terjadwal</div><div class="nilai">' + s.pemicu.length + '/5</div><div class="ket">' + esc(s.pemicu.join(', ') || 'belum terpasang') + '</div></div></div>' +
          '<div class="stat"><div><div class="label">Kuota email hari ini</div><div class="nilai">' + s.kuota_email + '</div><div class="ket">sisa kiriman MailApp</div></div></div><div class="stat"><div><div class="label">Versi server</div><div class="nilai">' + esc(s.versi) + '</div><div class="ket">' + (s.airtable ? 'Airtable terhubung' : 'Airtable belum') + ' · ' + (s.fonnte ? 'Fonnte ✓' : 'Fonnte ✗') + '</div></div></div></div>' +
          '<div class="kartu tanpa" style="margin-bottom:20px"><div class="kartu-isi baris antara"><h2>Antrean Notifikasi</h2><div class="baris">' + (s.data_sheet ? '<a class="btn kecil" target="_blank" rel="noopener" href="' + esc(s.data_sheet) + '">' + ik('tabel', 'sm') + 'Spreadsheet data</a>' : '') + (s.gps_sheet ? '<a class="btn kecil" target="_blank" rel="noopener" href="' + esc(s.gps_sheet) + '">' + ik('gps', 'sm') + 'Log GPS</a>' : '') + '<button class="btn kecil" data-aksi="kuras">' + ik('kirim', 'sm') + 'Proses sekarang</button><button class="btn kecil" data-aksi="pemicu">' + ik('jam', 'sm') + 'Pasang ulang pemicu</button></div></div>' +
          '<div class="tabel-wadah" style="max-height:460px"><table class="tabel responsif"><thead><tr><th>Waktu</th><th>Kanal</th><th>Kejadian</th><th>Tujuan</th><th>Isi</th><th>Status</th><th></th></tr></thead><tbody>' +
          (an.baris.length ? an.baris.slice(0, 120).map(function (b) { return '<tr><td data-l="Waktu">' + tglJam(b.dibuat) + '</td><td data-l="Kanal"><span class="chip">' + esc(b.kanal) + '</span></td><td data-l="Kejadian" class="kecil">' + esc(b.event) + '<div class="mini mut">' + esc(b.ref) + '</div></td><td data-l="Tujuan" class="kecil mono">' + esc(b.tujuan) + '</td><td data-l="Isi" class="kecil mut" style="max-width:320px">' + esc(String(b.pesan).slice(0, 120)) + '</td><td data-l="Status"><span class="chip ' + ({ Terkirim: 'hijau', Gagal: 'merah', Antri: 'oranye', Ulang: 'kuning' }[b.status] || 'abu') + '">' + esc(b.status) + '</span>' + (b.status !== 'Terkirim' && b.respon ? '<div class="mini merah">' + esc(String(b.respon).slice(0, 80)) + '</div>' : '') + '</td><td data-l="">' + (b.status === 'Gagal' ? '<button class="btn kecil" data-aksi="ulang" data-b="' + b.baris + '">Ulang</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="7">' + kosong('Antrean kosong') + '</td></tr>') + '</tbody></table></div></div>' +
          '<div class="kartu"><h3 style="margin-bottom:10px">Jumlah record di cache panas</h3><div class="baris">' + Object.keys(s.jumlah_record_panas || {}).map(function (k) { return '<span class="chip">' + esc(k) + ': ' + esc(s.jumlah_record_panas[k]) + '</span>'; }).join('') + '</div><p class="mut kecil" style="margin-top:12px">Data yang diedit langsung di Airtable terlihat setelah ≤ 6 jam, atau segera setelah menu akun → <b>Segarkan data</b>. Batas Airtable Team: 50.000 record per base; arsip triwulanan memindahkan StatusLog & Dokumen lama ke spreadsheet.</p></div>';
      }
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><h1>Pengaturan</h1><p>Profil perusahaan, aturan operasional, notifikasi, integrasi, dan kesehatan sistem.</p></div></div><div class="tab">' + tabs.map(function (t) { return '<button class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + ik(t[2], 'sm') + t[1] + '</button>'; }).join('') + '</div>' + isi + '</div>';
      ctx.aksi('tab', function (b) { st.tab = b.dataset.t; Router.segarkanDiam(); });
      ctx.aksi('simpanSet', function (b) {
        var f = $('#fSet', ctx.el), d = bacaForm(f), nilai = {};
        Object.keys(d).forEach(function (k) { nilai[k] = typeof d[k] === 'boolean' ? (d[k] ? 'on' : 'off') : d[k]; });
        if (st.tab === 'notifikasi') { var mat = {}; $$('[data-mat]', ctx.el).forEach(function (c) { mat[c.dataset.mat] = mat[c.dataset.mat] || {}; mat[c.dataset.mat][c.dataset.k] = c.checked; }); nilai.notif_matriks = JSON.stringify(mat); }
        sibuk(b, T('set.simpan', { nilai: nilai }).then(function () { toast('Pengaturan disimpan.', 'ok'); perbaruiMasterBoot(); }).catch(function (er) { toast(pesanGalat(er), 'galat'); }));
      });
      ctx.aksi('simpanRahasia', function (b) { var f = $('#fRahasia', ctx.el); sibuk(b, T('set.simpanRahasia', { nilai: bacaForm(f) }).then(function () { toast('Rahasia tersimpan di Script Properties.', 'ok'); Sesi.muatBoot().then(function () { Router.segarkanDiam(); }); }).catch(function (er) { tampilGalat(f, er); toast(pesanGalat(er), 'galat'); })); });
      ctx.aksi('siapkan', function (b) { b.dataset.teksSibuk = 'Membuat tabel… (±30 dtk)'; sibuk(b, T('sys.siapkanAirtable', {}, { batasMs: 300000 }).then(function (r) { toast('Airtable siap: ' + r.tabel_baru.length + ' tabel baru, ' + r.field_baru + ' field baru.', 'ok', 6000); Sesi.muatBoot().then(function () { Shell.gambarUlang(); Router.segarkanDiam(); }); }).catch(function (er) { toast(pesanGalat(er), 'galat', 9000); })); });
      ctx.aksi('contoh', function (b) {
        konfirmasi('Isi data contoh lengkap?', 'Membuat pelanggan, armada, sopir, tarif, akun contoh, order, invoice, dan kas untuk mencoba aplikasi. Butuh ±30–90 detik. Semua nama contoh diberi tanda "(Contoh)".', { tombol: 'Isi data contoh' }).then(function (y) {
          if (!y) return;
          b.dataset.teksSibuk = 'Mengisi data contoh… (±1 menit)';
          sibuk(b, T('sys.dataContoh', {}, { batasMs: 330000 }).then(function (r) {
            perbaruiMasterBoot();
            modal({ judul: 'Data contoh siap', ukuran: 'sempit', isi: '<p>' + r.pelanggan + ' pelanggan · ' + r.armada + ' armada · ' + r.sopir + ' sopir · ' + r.tarif + ' tarif · ' + r.order + ' order · ' + r.invoice + ' invoice.</p><p class="mut kecil">Akun contoh untuk mencoba tiap peran:</p><div class="tabel-bungkus"><table class="tabel"><thead><tr><th>Peran</th><th>Masuk dengan</th><th>Sandi</th></tr></thead><tbody>' +
              (r.akun || []).map(function (a) { return '<tr><td>' + esc(a.peran) + '</td><td class="mono">' + esc(a.masuk) + '</td><td class="mono">' + esc(a.sandi) + '</td></tr>'; }).join('') +
              '</tbody></table></div><div class="catatan-info peringatan" style="margin-top:12px">' + ik('peringatan') + '<div>Sebelum dipakai sungguhan, <b>nonaktifkan akun contoh</b> di Master Data → Pengguna, atau ganti sandinya.</div></div>' });
          }).catch(function (er) { toast(pesanGalat(er), 'galat'); }));
        });
      });
      ctx.aksi('uji', function (b) { sibuk(b, T('notif.uji', { kanal: $('#ujiKanal').value, tujuan: $('#ujiTujuan').value }).then(function () { toast('Pesan tes dikirim. Periksa Pengaturan → Sistem untuk statusnya.', 'ok'); }).catch(function (er) { toast(pesanGalat(er), 'galat'); })); });
      ctx.aksi('kuras', function (b) { sibuk(b, T('notif.kuras', {}).then(function (r) { toast(r.diproses + ' item diproses.', 'ok'); Router.segarkanDiam(); })); });
      ctx.aksi('ulang', function (b) { sibuk(b, T('notif.ulang', { baris: b.dataset.b }).then(function () { Router.segarkanDiam(); })); });
      ctx.aksi('pemicu', function (b) { sibuk(b, T('sys.pasangPemicu', {}).then(function (r) { toast(r.jumlah + ' pemicu terpasang.', 'ok'); Router.segarkanDiam(); })); });
    });
  }
});

/* ============================================================
 * AUDIT LOG
 * ============================================================ */
Router.daftar('audit', {
  peran: ['Owner'], menu: 'audit', judul: 'Audit Log', kerangka: 'tabel',
  muat: function () { return [['audit.list', {}]]; },
  render: function (ctx) {
    HST.audit = HST.audit || { q: '' };
    return Q('audit.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var q = HST.audit.q.toLowerCase(), f = rows.filter(function (r) { return !q || (r.nama + ' ' + r.aksi + ' ' + r.tabel + ' ' + r.id_record).toLowerCase().indexOf(q) >= 0; });
      ctx.el.innerHTML = '<div class="wadah halaman"><div class="judul-hal"><div><h1>Audit Log</h1><p>300 perubahan terakhir pada data keuangan, status order, dan pengguna. Rahasia otomatis disamarkan.</p></div></div><div class="cari" style="max-width:420px;margin-bottom:16px">' + ik('cari') + '<input class="input" id="cariAudit" value="' + esc(HST.audit.q) + '" placeholder="Cari pengguna, aksi, tabel, ID…"></div>' +
        '<div class="kartu tanpa"><div class="tabel-wadah"><table class="tabel responsif"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Tabel</th><th>ID</th><th>Perubahan</th></tr></thead><tbody>' +
        (f.length ? f.map(function (r) { return '<tr><td data-l="Waktu">' + tglJam(r.waktu) + '</td><td data-l="Pengguna">' + esc(r.nama) + '</td><td data-l="Aksi"><span class="chip">' + esc(r.aksi) + '</span></td><td data-l="Tabel">' + esc(r.tabel) + '</td><td data-l="ID" class="mono kecil">' + esc(r.id_record) + '</td><td data-l="Perubahan" class="mini mut mono" style="max-width:420px;overflow-wrap:anywhere">' + esc(String(r.data_baru || r.data_lama || '').slice(0, 220)) + '</td></tr>'; }).join('') : '<tr><td colspan="6">' + kosong('Belum ada catatan') + '</td></tr>') + '</tbody></table></div></div></div>';
      ctx.on('input', '#cariAudit', debounce(function (e) { HST.audit.q = e.target.value; Router.segarkanDiam(); }, 250));
    });
  }
});
