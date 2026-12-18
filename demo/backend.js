/* DIBANGUN OTOMATIS dari backend/*.gs — jangan diedit. 2026-12-18T06:01:18.768Z */
(function (root) {
  root.buatBackend = function (G) {
    var PropertiesService = G.PropertiesService, CacheService = G.CacheService, LockService = G.LockService, Utilities = G.Utilities, ContentService = G.ContentService, Session = G.Session, Logger = G.Logger, UrlFetchApp = G.UrlFetchApp, SpreadsheetApp = G.SpreadsheetApp, DriveApp = G.DriveApp, MailApp = G.MailApp, ScriptApp = G.ScriptApp, HtmlService = G.HtmlService;
/* ===== Config.gs ===== */
/* ============================================================
 * Config.gs — Struktur tabel Airtable, alur status, peran,
 *             kejadian notifikasi, dan pengaturan bawaan.
 * PT. Mega Corindo Asia - Logistic and Transportation TMS · tidak ada rahasia di berkas ini.
 * ============================================================ */
var APP_VERSION = '1.0.2';
var APP_NAME = 'PT. Mega Corindo Asia - Logistic and Transportation';

/* Peran pengguna */
var PERAN = { OWNER: 'Owner', ADMIN: 'Admin', KEU: 'Keuangan', SOPIR: 'Sopir' };
var KANTOR = ['Owner', 'Admin', 'Keuangan'];

/* Alur status order (F-ORD-04) */
var STATUS = ['Draft', 'Terkonfirmasi', 'Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar', 'Selesai (POD)', 'Ditagih', 'Lunas'];
var ST_BATAL = 'Dibatalkan';
var ST_AKTIF_GPS = ['Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar'];
var ST_SOPIR = ['Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar', 'Selesai (POD)'];
var DOK_WAJIB = ['Surat Jalan', 'Foto Bongkar', 'TTD Penerima'];

var JENIS_ARMADA = ['Truk Engkel', 'CDD', 'Fuso', 'Tronton', 'Wingbox', 'Box', 'Pikap'];
/* Daftar jenis armada aktif = bawaan + yang ditambahkan dari form Armada (Pengaturan: jenis_armada_tambahan, dipisah "|") */
function jenisArmada_() {
  var out = JENIS_ARMADA.slice(), kecil = out.map(function (x) { return x.toLowerCase(); });
  String(set_('jenis_armada_tambahan', '') || '').split('|').forEach(function (j) {
    j = j.trim(); if (j && kecil.indexOf(j.toLowerCase()) < 0) { out.push(j); kecil.push(j.toLowerCase()); }
  });
  return out;
}
/* Nama jenis dirapikan & dicocokkan tanpa beda huruf besar/kecil. Kembalikan nama baku atau '' bila belum ada. */
function jenisBaku_(j) {
  j = String(j || '').replace(/\s+/g, ' ').trim(); if (!j) return '';
  var cocok = jenisArmada_().filter(function (x) { return x.toLowerCase() === j.toLowerCase(); })[0];
  return cocok || '';
}
function tambahJenisArmada_(j) {
  j = String(j || '').replace(/\s+/g, ' ').trim();
  if (jenisBaku_(j)) return jenisBaku_(j);
  var tambahan = String(set_('jenis_armada_tambahan', '') || '').split('|').map(function (x) { return x.trim(); }).filter(String);
  tambahan.push(j);
  var nilai = tambahan.join('|'), ada = DB.cari('Pengaturan', function (r) { return r.kunci === 'jenis_armada_tambahan'; })[0];
  if (ada) DB.update('Pengaturan', ada, { nilai: nilai }); else DB.insert('Pengaturan', [{ kunci: 'jenis_armada_tambahan', nilai: nilai }]);
  if (typeof _SET !== 'undefined' && _SET) _SET.jenis_armada_tambahan = nilai;
  return j;
}
var KATEGORI_BIAYA = ['BBM', 'Tol', 'Parkir', 'Bongkar-Muat', 'Makan', 'Retribusi', 'Perbaikan', 'Lainnya'];
var JENIS_DOK = ['Surat Jalan', 'DO', 'Foto Muat', 'Foto Bongkar', 'TTD Penerima', 'Lainnya', 'SJ Sistem', 'POD PDF'];

/* ------------------------------------------------------------
 * SKEMA AIRTABLE
 * Kode tipe: t teks, lt teks panjang, n angka, rp rupiah (angka bulat),
 * d tanggal, dt tanggal+jam, email, url, cb centang, [..] pilihan tunggal,
 * {m:[..]} pilihan ganda. Field pertama = primary field (kunci bisnis).
 * hot: true = seluruh tabel di-cache; teks = formula filter set "panas".
 * Relasi memakai kunci bisnis berbentuk teks (id_pelanggan, no_order, …)
 * agar ringan dibaca & di-cache tanpa memecah ID record.
 * ------------------------------------------------------------ */
function skema_() {
  var d90 = "IS_AFTER({%s}, DATEADD(TODAY(), -90, 'days'))";
  return {
    Pengguna: { pk: 'id_pengguna', hot: true, f: {
      id_pengguna: 't', nama: 't', peran: ['Owner', 'Admin', 'Keuangan', 'Sopir'], no_wa: 't', email: 'email',
      hash_sandi: 't', salt: 't', status: ['Aktif', 'Nonaktif'], login_terakhir: 'dt' } },
    Pelanggan: { pk: 'id_pelanggan', hot: true, f: {
      id_pelanggan: 't', nama_perusahaan: 't', nama_kontak: 't', no_wa: 't', email: 'email', alamat: 'lt',
      termin_hari: 'n', batas_kredit: 'rp', opsi_notif: { m: ['WA', 'Email'] }, status: ['Aktif', 'Nonaktif'] } },
    Armada: { pk: 'id_armada', hot: true, f: {
      id_armada: 't', nopol: 't', jenis: 't', kapasitas_ton: 'n', foto_url: 'url', area_operasi: 't',
      exp_STNK: 'd', exp_KIR: 'd', exp_pajak: 'd', status: ['Tersedia', 'Bertugas', 'Servis', 'Nonaktif'], id_sopir_default: 't' } },
    Sopir: { pk: 'id_sopir', hot: true, f: {
      id_sopir: 't', nama: 't', id_pengguna: 't', no_SIM: 't', jenis_SIM: ['A', 'B1', 'B1 Umum', 'B2', 'B2 Umum'], exp_SIM: 'd',
      no_wa: 't', id_armada_default: 't', status: ['Aktif', 'Cuti', 'Nonaktif'] } },
    Tarif: { pk: 'id_tarif', hot: true, f: {
      id_tarif: 't', kota_asal: 't', kota_tujuan: 't', jenis_armada: 't', jenis_muatan: 't',
      tarif_standar: 'rp', uang_jalan_standar: 'rp', estimasi_jam: 'n', jarak_km: 'n', aktif: 'cb' } },
    Order: { pk: 'no_order', hot: "OR(" + d90.replace('%s', 'tgl_order') + ", AND({status}!='Lunas', {status}!='Dibatalkan'))", besar: ['rute_ringkas'], f: {
      no_order: 't', tgl_order: 'd', id_pelanggan: 't', kota_asal: 't', kota_tujuan: 't',
      alamat_muat: 'lt', lat_muat: 'n', lng_muat: 'n', alamat_bongkar: 'lt', lat_bongkar: 'n', lng_bongkar: 'n',
      radius_geofence_m: 'n', jenis_muatan: 't', jenis_armada: 't', berat_ton: 'n', koli: 'n', nilai_barang: 'rp',
      id_tarif: 't', tarif_standar: 'rp', tarif_sepakat: 'rp', id_armada: 't', id_sopir: 't', jadwal_muat: 'dt', eta: 'dt',
      status: STATUS.concat([ST_BATAL]), token_lacak: 't', jejak: 'lt', dok_ada: 't', rute_ringkas: 'lt', jarak_tempuh_km: 'n',
      waktu_tiba: 'dt', waktu_selesai: 'dt', total_uang_jalan: 'rp', total_biaya_trip: 'rp', laba_kotor: 'rp', margin_pct: 'n',
      dokumen_lengkap: ['Ya', 'Tidak'], no_invoice: 't', sumber: ['Kantor', 'Web', 'Impor', 'Duplikat'], catatan: 'lt', dibuat_oleh: 't' } },
    StatusLog: { pk: 'id_log', hot: false, f: {
      id_log: 't', no_order: 't', status: 't', waktu: 'dt', lat: 'n', lng: 'n', sumber: ['Tombol', 'Geofence', 'Admin', 'Sistem'], id_pengguna: 't', catatan: 'lt' } },
    Dokumen: { pk: 'id_dok', hot: false, f: {
      id_dok: 't', no_order: 't', jenis: JENIS_DOK, url_drive: 'url', id_file_drive: 't', nama_penerima: 't',
      waktu: 'dt', lat: 'n', lng: 'n', id_pengunggah: 't', publik: 'cb' } },
    PosisiTerkini: { pk: 'id_armada', hot: false, f: {
      id_armada: 't', no_order: 't', lat: 'n', lng: 'n', akurasi_m: 'n', kecepatan_kmh: 'n', waktu_kirim: 'dt', baterai_pct: 'n' } },
    UangJalan: { pk: 'id_uj', hot: "OR(" + d90.replace('%s', 'tgl_serah') + ", {status}='Diberikan')", f: {
      id_uj: 't', no_order: 't', id_sopir: 't', nominal_diberikan: 'rp', tgl_serah: 'dt', metode: ['Tunai', 'Transfer'],
      status: ['Diberikan', 'Direkonsiliasi'], total_biaya_terverifikasi: 'rp', selisih: 'rp', tgl_rekonsiliasi: 'dt', kode_akun: 't' } },
    BiayaTrip: { pk: 'id_biaya', hot: "OR({status}='Menunggu', " + d90.replace('%s', 'waktu') + ")", f: {
      id_biaya: 't', no_order: 't', id_sopir: 't', kategori: KATEGORI_BIAYA, nominal: 'rp', url_struk: 'url', id_file_drive: 't',
      waktu: 'dt', lat: 'n', lng: 'n', status: ['Menunggu', 'Disetujui', 'Ditolak'], alasan_tolak: 't', id_verifikator: 't', keterangan: 't' } },
    Invoice: { pk: 'no_invoice', hot: "OR(" + d90.replace('%s', 'tgl_terbit') + ", AND({status}!='Lunas', {status}!='Batal'))", f: {
      no_invoice: 't', id_pelanggan: 't', daftar_order: 'lt', tgl_terbit: 'd', jatuh_tempo: 'd', subtotal: 'rp', diskon: 'rp',
      ppn_pct: 'n', ppn: 'rp', total: 'rp', total_dibayar: 'rp', sisa: 'rp',
      status: ['Belum Ditagih', 'Terkirim', 'Jatuh Tempo', 'Sebagian', 'Lunas', 'Batal'], url_pdf: 'url', id_file_pdf: 't',
      kode_verifikasi: 't', dibuat_oleh: 't', catatan: 'lt' } },
    Pembayaran: { pk: 'id_bayar', hot: d90.replace('%s', 'tgl_bayar'), f: {
      id_bayar: 't', no_invoice: 't', id_pelanggan: 't', tgl_bayar: 'd', nominal: 'rp', metode: ['Transfer', 'Tunai', 'Giro'],
      kode_akun: 't', url_bukti: 'url', id_pencatat: 't', no_kwitansi: 't', url_kwitansi_pdf: 'url', kode_verifikasi: 't' } },
    Kas: { pk: 'id_transaksi', hot: false, f: {
      id_transaksi: 't', tgl: 'd', kode_akun: 't', kode_akun_lawan: 't', jenis: ['Masuk', 'Keluar'], nominal: 'rp',
      referensi_tipe: ['Order', 'UangJalan', 'Rekonsiliasi', 'Pembayaran', 'Armada', 'Manual'], referensi_id: 't',
      keterangan: 't', id_pencatat: 't', dihapus: 'cb' } },
    Akun: { pk: 'kode_akun', hot: true, f: {
      kode_akun: 't', nama_akun: 't', tipe: ['Kas', 'Bank', 'Pendapatan', 'Beban Operasional', 'Beban Umum', 'Piutang'],
      saldo_awal: 'rp', saldo_terkini: 'rp', aktif: 'cb' } },
    Persetujuan: { pk: 'id_pst', hot: "OR({status}='Menunggu', " + d90.replace('%s', 'waktu') + ")", f: {
      id_pst: 't', jenis: ['Diskon', 'Uang Jalan', 'Batal Order', 'Batal Invoice', 'Hapus Kas', 'Mundur Status'], referensi: 't',
      nilai: 'rp', keterangan: 'lt', aksi: 't', payload_json: 'lt', status: ['Menunggu', 'Disetujui', 'Ditolak'],
      id_pemohon: 't', id_pemutus: 't', waktu: 'dt', waktu_putus: 'dt' } },
    Pengaturan: { pk: 'kunci', hot: true, f: { kunci: 't', nilai: 'lt' } }
  };
}
var _SKEMA = null;
function SK_(t) { if (!_SKEMA) _SKEMA = skema_(); if (t) { if (!_SKEMA[t]) throw galat_('SERVER', 'Tabel ' + t + ' tidak dikenal.'); return _SKEMA[t]; } return _SKEMA; }

/* Prefiks nomor/ID */
var PREFIKS = { Pengguna: 'USR', Pelanggan: 'PLG', Armada: 'ARM', Sopir: 'SPR', Tarif: 'TRF', StatusLog: 'LOG', Dokumen: 'DOK',
  UangJalan: 'UJ', BiayaTrip: 'BYA', Pembayaran: 'BYR', Kas: 'KAS', Persetujuan: 'PST' };

/* ------------------------------------------------------------
 * PENGATURAN BAWAAN (tabel Pengaturan menimpa nilai ini)
 * ------------------------------------------------------------ */
function pengaturanBawaan_() {
  return {
    nama_perusahaan: 'PT. Mega Corindo Asia', alamat: 'Jl. Contoh No. 1, Makassar', telepon: '0411-000000', email_perusahaan: '',
    logo_url: '', rekening_bank: 'BCA 000-000-0000 a.n. PT. Mega Corindo Asia', zona_waktu: 'WITA', app_url: '',
    batas_diskon_pct: '10', interval_gps_menit: '30', batas_tidak_lapor_menit: '45', geofence_auto: 'on', radius_geofence_m: '300',
    hero_foto_url: '', wilayah: 'Sulawesi Selatan', ppn_default_pct: '0', notif_wa_aktif: 'on', notif_email_aktif: 'on',
    notif_matriks: '', jeda_wa_detik: '2'
  };
}
/* Pengaturan yang boleh dibaca publik / semua pengguna */
var SETTING_PUBLIK = ['nama_perusahaan', 'alamat', 'telepon', 'email_perusahaan', 'logo_url', 'zona_waktu', 'wilayah', 'hero_foto_url', 'app_url'];
var SETTING_KANTOR = SETTING_PUBLIK.concat(['rekening_bank', 'batas_diskon_pct', 'interval_gps_menit', 'batas_tidak_lapor_menit',
  'geofence_auto', 'radius_geofence_m', 'ppn_default_pct', 'notif_wa_aktif', 'notif_email_aktif', 'notif_matriks', 'jeda_wa_detik']);
var ZONA = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };

/* Rahasia yang boleh diisi dari menu Pengaturan (allowlist, R5) */
var RAHASIA_DASHBOARD = ['AIRTABLE_TOKEN', 'AIRTABLE_BASE_ID', 'FONNTE_TOKEN', 'ALLOWED_ORIGIN', 'APP_URL'];
var RAHASIA_KRITIS = ['AIRTABLE_TOKEN', 'FONNTE_TOKEN'];

/* Akun bawaan (F-BUK-04) */
function akunBawaan_() {
  return [
    ['1-101', 'Kas Kantor', 'Kas'], ['1-102', 'Kas Sopir (Uang Jalan)', 'Kas'], ['1-201', 'Bank Operasional', 'Bank'],
    ['1-301', 'Piutang Usaha', 'Piutang'], ['4-101', 'Pendapatan Jasa Angkut', 'Pendapatan'],
    ['5-101', 'Beban Perjalanan (Biaya Trip)', 'Beban Operasional'], ['5-102', 'Beban Servis & Ban', 'Beban Operasional'],
    ['5-103', 'Beban Pajak & Asuransi Armada', 'Beban Operasional'], ['6-101', 'Beban Gaji', 'Beban Umum'],
    ['6-102', 'Beban Sewa Kantor', 'Beban Umum'], ['6-103', 'Beban Listrik, Air & Internet', 'Beban Umum'], ['6-199', 'Beban Lain-lain', 'Beban Umum']
  ];
}

/* ------------------------------------------------------------
 * KEJADIAN NOTIFIKASI (4.6) — template bisa diubah Owner (Pengaturan → tpl_<KODE>)
 * penerima: pelanggan | sopir | admin | keuangan | owner | pengguna
 * ------------------------------------------------------------ */
function notifEvents_() {
  return {
    ORDER_KONFIRMASI: { label: 'Order terkonfirmasi', ke: ['pelanggan'], wa: true, email: true, subjek: 'Order {no_order} terkonfirmasi',
      pesan: 'Yth. {nama},\nOrder *{no_order}* ({rute}) telah kami konfirmasi. Jadwal muat: {jadwal}.\nLacak kiriman: {link_lacak}\n— {perusahaan}' },
    TUGAS_BARU: { label: 'Tugas baru untuk sopir', ke: ['sopir'], wa: true, email: false, subjek: 'Tugas baru',
      pesan: 'Halo {nama}, ada tugas baru *{no_order}*: {rute}.\nMuat: {jadwal} di {alamat_muat}.\nArmada: {nopol}. Buka aplikasi PT. Mega Corindo Asia untuk detail.' },
    BERANGKAT: { label: 'Armada berangkat / mulai perjalanan', ke: ['pelanggan'], wa: true, email: false, subjek: 'Status {no_order}',
      pesan: 'Yth. {nama},\nKiriman *{no_order}*: {status}. Armada {nopol} (sopir {sopir}).\nLacak: {link_lacak}\n— {perusahaan}' },
    TIBA_BONGKAR: { label: 'Tiba di lokasi bongkar', ke: ['pelanggan', 'admin'], wa: true, email: false, subjek: 'Tiba di lokasi bongkar',
      pesan: 'Kiriman *{no_order}* ({rute}) telah tiba di lokasi bongkar pukul {jam}.\nLacak: {link_lacak}\n— {perusahaan}' },
    POD_SELESAI: { label: 'Serah terima (POD) selesai', ke: ['pelanggan', 'admin', 'keuangan'], wa: true, email: true, subjek: 'Bukti serah terima {no_order}',
      pesan: 'Kiriman *{no_order}* telah diterima oleh {penerima} pada {jam}.\nBukti serah terima: {link_pod}\n— {perusahaan}' },
    TIDAK_MELAPOR: { label: 'Armada tidak melapor', ke: ['admin'], wa: true, email: false, subjek: 'Armada tidak melapor',
      pesan: '⚠️ Armada {nopol} ({no_order}) tidak mengirim posisi selama {menit} menit. Posisi terakhir {jam}.' },
    DI_LUAR_GEOFENCE: { label: 'Tiba di luar radius geofence', ke: ['admin'], wa: true, email: false, subjek: 'Penyimpangan lokasi',
      pesan: '⚠️ Sopir {sopir} menekan "{status}" pada {no_order} di luar radius ({jarak} m dari titik). Alasan: {alasan}' },
    BIAYA_MENUNGGU: { label: 'Rekap biaya menunggu verifikasi', ke: ['keuangan'], wa: true, email: false, subjek: 'Biaya menunggu verifikasi',
      pesan: 'Ada {jumlah} biaya trip menunggu verifikasi (total {total}). Buka menu Keuangan → Verifikasi Biaya.' },
    INVOICE_TERBIT: { label: 'Invoice terbit', ke: ['pelanggan'], wa: true, email: true, subjek: 'Invoice {no_invoice} — {perusahaan}',
      pesan: 'Yth. {nama},\nInvoice *{no_invoice}* sebesar *{total}* telah terbit, jatuh tempo {jatuh_tempo}.\nUnduh: {link_pdf}\nPembayaran ke: {rekening}\n— {perusahaan}' },
    PENGINGAT_TEMPO: { label: 'Pengingat jatuh tempo (H-3, H-0, H+7)', ke: ['pelanggan', 'keuangan'], wa: true, email: true, subjek: 'Pengingat invoice {no_invoice}',
      pesan: 'Yth. {nama},\nPengingat: invoice *{no_invoice}* sisa *{sisa}* {keterangan_tempo} ({jatuh_tempo}).\nUnduh: {link_pdf}\nPembayaran ke: {rekening}\n— {perusahaan}' },
    BAYAR_DITERIMA: { label: 'Pembayaran diterima', ke: ['pelanggan'], wa: true, email: true, subjek: 'Kwitansi {no_kwitansi}',
      pesan: 'Yth. {nama},\nPembayaran *{nominal}* untuk invoice {no_invoice} telah kami terima. Sisa tagihan: {sisa}.\nKwitansi: {link_kwitansi}\nTerima kasih. — {perusahaan}' },
    DOKUMEN_EXP: { label: 'Dokumen kendaraan/SIM akan kedaluwarsa', ke: ['admin', 'owner'], wa: true, email: true, subjek: 'Dokumen akan kedaluwarsa',
      pesan: '📄 Dokumen akan kedaluwarsa:\n{daftar}' },
    PERSETUJUAN: { label: 'Persetujuan khusus diperlukan', ke: ['owner'], wa: true, email: false, subjek: 'Persetujuan diperlukan',
      pesan: '🔔 Persetujuan {jenis} untuk {referensi} ({nilai}) diminta oleh {pemohon}.\n{keterangan}\nBuka aplikasi PT. Mega Corindo Asia → Persetujuan.' },
    REKAP_HARIAN: { label: 'Rekap harian pukul 20.00', ke: ['owner'], wa: true, email: false, subjek: 'Rekap harian',
      pesan: '📊 Rekap {tanggal}\nOrder baru: {order_baru} · Selesai: {order_selesai}\nPendapatan: {pendapatan}\nBiaya trip: {biaya}\nKas masuk: {kas_masuk}\nPiutang: {piutang}' },
    LAPORAN_BULANAN: { label: 'Laporan bulanan tanggal 1', ke: ['owner', 'keuangan'], wa: false, email: true, subjek: 'Laporan bulanan {periode}',
      pesan: 'Laporan {periode}\nPendapatan: {pendapatan}\nBiaya: {biaya}\nLaba kotor: {laba}\nPiutang: {piutang}' },
    PENAWARAN_MASUK: { label: 'Permintaan penawaran dari web', ke: ['admin'], wa: true, email: false, subjek: 'Permintaan penawaran',
      pesan: '📥 Permintaan penawaran *{no_order}* dari {pemohon} ({wa}): {rute}, {jenis_armada}, {tanggal}.' },
    RESET_SANDI: { label: 'Sandi sementara', ke: ['pengguna'], wa: true, email: false, subjek: 'Sandi sementara',
      pesan: 'Halo {nama}, sandi sementara aplikasi PT. Mega Corindo Asia Anda: *{sandi}*\nSegera ganti setelah masuk.' }
  };
}

/* ===== Core.gs ===== */
/* ============================================================
 * Core.gs — Inti server: pintu masuk REST (doPost/doGet), batch,
 *           cache 2 lapis berversi, lock pendek, registry aksi, RBAC.
 * Kontrak: POST text/plain {action, token, payload}
 *       → {ok, data, error:{code,message,fields}, ms, v, cached?, tokenBaru?, nq?, sesudah?}
 * ============================================================ */

/* ---------- status per eksekusi (direset setiap eksekusi oleh GAS) */
var _NQ = 0;            // jumlah antrean notifikasi yang ditambahkan
var _ANTRE = [];        // baris antrean menunggu ditulis ke Sheets
var _AUDIT = [];        // baris audit menunggu ditulis ke Sheets
var _UBAH = {};         // tabel Airtable yang berubah pada eksekusi ini
var _DALAM_KUNCI = false;

/* ============================================================
 * PINTU MASUK
 * ============================================================ */
function doPost(e) {
  var t0 = Date.now(), req, res;
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  try {
    if (req.action === 'batch') {
      var calls = (req.payload && req.payload.calls) || [];
      res = { ok: true, data: calls.slice(0, 10).map(function (c) {
        var a = aksi_(c.action);
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
        return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
      }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah;
      if (sesudah) delete req.payload._sesudah;
      res = jalankan_(req);
      if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
    }
  } catch (err) { res = galatRes_(err); }
  try { tutupEksekusi_(); } catch (x) { console.error('tutupEksekusi_: ' + x.message); }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (_NQ > 0) res.nq = _NQ;
  if (res.ms > 5000) console.warn('LAMBAT ' + (req && req.action) + ' ' + res.ms + ' ms');
  return json_(res);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w)) });
    if (p.ping !== undefined) return json_({ ok: true, success: true, data: { app: APP_NAME, versi: APP_VERSION, waktu: new Date().toISOString(), airtable: !!prop_('AIRTABLE_TOKEN') } });
    if (p.action) { // akses baca publik lewat GET (mis. tautan verifikasi)
      var a = aksi_(p.action);
      if (!a || !a.publik || a.tulis) return json_({ ok: false, error: { code: 'FORBIDDEN', message: 'Aksi tidak tersedia lewat GET.' } });
      var payload = {}; Object.keys(p).forEach(function (k) { if (k !== 'action') payload[k] = p[k]; });
      return json_(jalankan_({ action: p.action, payload: payload }));
    }
    return json_({ ok: true, success: true, data: { app: APP_NAME, versi: APP_VERSION } });
  } catch (err) { return json_(galatRes_(err)); }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ============================================================
 * REGISTRY AKSI — setiap modul mengembalikan peta aksinya.
 * def: { peran:[..]|null, tulis:bool, kunci:bool(default=tulis), publik:bool, cache:detik, fn(ctx) }
 * ============================================================ */
var _A = null;
function aksi_(nama) {
  if (!_A) {
    _A = {};
    [aksiAuth_, aksiMaster_, aksiOrder_, aksiSopir_, aksiKeuangan_, aksiInvoice_, aksiLaporan_, aksiNotif_, aksiPublik_, aksiSistem_, aksiMigrasi_]
      .forEach(function (f) { var m = f(); Object.keys(m).forEach(function (k) { _A[k] = m[k]; }); });
  }
  return _A[nama];
}

function jalankan_(req) {
  var a = aksi_(req.action);
  if (!a) return { ok: false, error: { code: 'NOT_FOUND', message: 'Aksi tidak dikenal: ' + req.action } };
  var p = req.payload || {}, sesi = {}, u = null;
  if (!a.publik || req.token) {
    u = verifikasiToken_(req.token, sesi);
    if (!u && !a.publik) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan masuk kembali.' } };
    if (u && a.peran && a.peran.indexOf(u.r) < 0 && !a.publik) return { ok: false, error: { code: 'FORBIDDEN', message: 'Peran Anda tidak memiliki akses untuk tindakan ini.' } };
  }
  var kunci = null;
  if (!a.tulis && a.cache && !p._fresh) {
    kunci = 'r_' + versi_('data') + '_' + (u ? u.id : 'publik') + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
    var hit = CacheX.get(kunci);
    if (hit) { hit.cached = true; if (sesi.tokenBaru) hit.tokenBaru = sesi.tokenBaru; return hit; }
  }
  var segar = !!p._fresh; delete p._fresh;
  if (segar && !a.tulis) _TB_SEGAR = true;
  /* idempotensi tulis: antrean offline aplikasi sopir aman dikirim ulang */
  var idem = a.tulis && p._idem ? 'idem_' + (u ? u.id : 'publik') + '_' + String(p._idem).slice(0, 60) : null; delete p._idem;
  if (idem) { var lama = CacheX.get(idem); if (lama) { lama.ulang = true; return lama; } }
  var ctx = { u: u, p: p, aksi: req.action };
  var res;
  try {
    var pakaiKunci = a.kunci === undefined ? !!a.tulis : !!a.kunci;
    var data = pakaiKunci ? kunci_(function () { return a.fn(ctx); }) : a.fn(ctx);
    res = { ok: true, data: data === undefined ? null : data };
  } catch (err) { res = galatRes_(err); }
  if (idem && (res.ok || ['VALIDATION', 'FORBIDDEN', 'NOT_FOUND'].indexOf(res.error.code) >= 0)) CacheX.put(idem, res, 21600);
  if (kunci && res.ok) CacheX.put(kunci, { ok: true, data: res.data }, a.cache);
  if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
  return res;
}

/* Tulis + baca dalam satu eksekusi (turbo2 §3.10) */
function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = aksi_(c[0]);
    if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } };
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

/* ============================================================
 * GALAT
 * ============================================================ */
function galat_(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
function galatRes_(err) {
  var code = err.code || 'SERVER';
  if (code === 'SERVER') console.error((err.stack || err.message));
  return { ok: false, error: { code: code, message: err.message || 'Terjadi kesalahan di server.', fields: err.fields || null } };
}
function wajib_(p, daftar) {
  var kosong = {};
  daftar.forEach(function (k) { if (p[k] === undefined || p[k] === null || String(p[k]).trim() === '') kosong[k] = 'Wajib diisi'; });
  if (Object.keys(kosong).length) throw galat_('VALIDATION', 'Lengkapi isian yang wajib.', kosong);
}

/* ============================================================
 * LOCK PENDEK — hanya untuk aksi tulis
 * ============================================================ */
function kunci_(fn) {
  if (_DALAM_KUNCI) return fn();
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  _DALAM_KUNCI = true;
  try { _TB = {}; _VERS = null; var r = fn(); simpanTabelBerubah_(); flushProp_(); return r; }
  catch (e) { _TB = {}; _ANTRE = []; _AUDIT = []; _PROP_UBAH = {}; throw e; }
  finally { _DALAM_KUNCI = false; l.releaseLock(); }
}

/* Dipanggil sekali di akhir doPost: tulis antrean & audit ke Sheets (di luar lock) */
function tutupEksekusi_() {
  if (_ANTRE.length) { lembarTambah_('AntreanNotif', _ANTRE); _ANTRE = []; setProp_('ANTRIAN_ADA', '1'); }
  if (_AUDIT.length) { lembarTambah_('AuditLog', _AUDIT); _AUDIT = []; }
  if (Object.keys(_UBAH).length && !_DALAM_KUNCI) simpanTabelBerubah_();
  flushProp_();
  catatPemakaianAT_();
}

/* ============================================================
 * SCRIPT PROPERTIES — baca sekali, tulis sekali (R2)
 * ============================================================ */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); }
function setProps_(o) { Object.keys(o).forEach(function (k) { setProp_(k, o[k]); }); flushProp_(); }
function delProp_(k) { PROPS.deleteProperty(k); if (_PROP) delete _PROP[k]; delete _PROP_UBAH[k]; }
function flushProp_() { if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; } }

/* ============================================================
 * CacheX (nilai besar dipecah 90 KB) & versi cache
 * ============================================================ */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl || 600); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) { console.warn('CacheX: ' + key + ' terlalu besar (' + s.length + ')'); return false; }
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl || 600); c.put(key, '__chunks:' + n, ttl || 600); return true;
    } catch (e) { return false; }
  },
  del: function (key) { try { this.c().remove(key); } catch (e) { } }
};

var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/* Jalankan manual setelah mengedit data langsung di Airtable */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; _TB = {}; Logger.log('✅ Cache dibersihkan. Data dibaca ulang dari Airtable pada permintaan berikutnya.'); }

/* ============================================================
 * UTILITAS
 * ============================================================ */
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).slice(0, 16); }
function uuid_() { return Utilities.getUuid(); }
function sekarang_() { return new Date().toISOString(); }
function tz_() { return ZONA[set_('zona_waktu', 'WITA')] || 'Asia/Makassar'; }
function fmt_(d, pola) { if (!d) return ''; var x = d instanceof Date ? d : new Date(d); if (isNaN(x)) return String(d); return Utilities.formatDate(x, tz_(), pola || 'dd MMM yyyy HH:mm'); }
function tgl_(d) { return fmt_(d || new Date(), 'yyyy-MM-dd'); }
function jam_(d) { return fmt_(d, 'HH:mm'); }
var BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function tglId_(d) { if (!d) return '-'; var s = fmt_(d, 'yyyy-MM-dd'); var p = s.split('-'); return +p[2] + ' ' + BULAN_ID[+p[1] - 1] + ' ' + p[0]; }
function tglJamId_(d) { return d ? tglId_(d) + ' ' + jam_(d) : '-'; }
function rp_(n) { n = Math.round(Number(n) || 0); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '-Rp ' : 'Rp ') + s; }
function angka_(v) { if (v === null || v === undefined || v === '') return 0; if (typeof v === 'number') return v; var n = Number(String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; }
function tambahHari_(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
function selisihHari_(a, b) { return Math.round((new Date(tgl_(a)) - new Date(tgl_(b))) / 86400000); }
function pad_(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
function bersih_(s, maks) { s = s === null || s === undefined ? '' : String(s).trim(); return maks ? s.slice(0, maks) : s; }
function salin_(o) { return JSON.parse(JSON.stringify(o)); }
function pilih_(o, kunci) { var r = {}; kunci.forEach(function (k) { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; }
function petakan_(rows, k) { var m = {}; rows.forEach(function (r) { m[r[k]] = r; }); return m; }
function jumlah_(rows, k) { return rows.reduce(function (s, r) { return s + angka_(r[k]); }, 0); }
function dalamPeriode_(d, dari, sampai) { if (!d) return false; var s = String(d).slice(0, 10); if (s.length < 10) s = tgl_(d); return (!dari || s >= dari) && (!sampai || s <= sampai); }

/* Nomor urut aman (di dalam lock) — ORD-YYMM-0001 */
function nomorBaru_(pref, opsi) {
  opsi = opsi || {};
  var yymm = fmt_(new Date(), opsi.tahunan ? 'yyyy' : 'yyMM'), k = 'SEQ_' + pref + '_' + yymm;
  var n = Number(prop_(k, '0')) + 1; setProp_(k, String(n));
  return pref + '-' + yymm + '-' + pad_(n, opsi.lebar || 4);
}
function idBaru_(tabel) { var pref = PREFIKS[tabel] || 'ID'; var k = 'SEQ_ID_' + pref, n = Number(prop_(k, '0')) + 1; setProp_(k, String(n)); return pref + '-' + pad_(n, 4); }

/* Normalisasi nomor WA (5.12): simpan 62xxx */
function wa62_(s) {
  s = String(s || '').replace(/[^\d]/g, '');
  if (!s) return '';
  if (s.indexOf('0') === 0) s = '62' + s.slice(1);
  else if (s.indexOf('8') === 0) s = '62' + s;
  return s;
}
function waValid_(s) { return /^62\d{8,13}$/.test(wa62_(s)); }
function emailValid_(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim()); }
function koordinatValid_(lat, lng) { lat = Number(lat); lng = Number(lng); return lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141; }
function nopolValid_(s) { return /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{0,3}$/.test(String(s || '').toUpperCase().trim()); }

/* Audit (6.4) — ditulis ke Sheets di akhir eksekusi */
function audit_(u, aksi, tabel, id, lama, baru) {
  _AUDIT.push([sekarang_(), u ? u.id : 'sistem', u ? u.n : 'Sistem', aksi, tabel, id || '', lama ? JSON.stringify(redaksi_(lama)).slice(0, 4000) : '', baru ? JSON.stringify(redaksi_(baru)).slice(0, 4000) : '']);
}

/* ===== Keamanan.gs ===== */
/* ============================================================
 * Keamanan.gs — Kriptografi, hash sandi + salt, token sesi HMAC
 *               stateless, pencabutan sesi, samaran & redaksi log.
 * Semua rahasia hanya di Script Properties (zero literal secrets).
 * ============================================================ */
var SESI_JAM_KANTOR = 12, SESI_HARI_SOPIR = 7;

function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 10); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }

function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }

function secret_() { var s = prop_('SESSION_SECRET'); if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); flushProp_(); } return s; }
function qrSecret_() { var s = prop_('QR_SECRET'); if (!s) { s = acak_(48); setProp_('QR_SECRET', s); flushProp_(); } return s; }
function hmac_(s, kunci) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, kunci || secret_())).replace(/=+$/, ''); }

/* Kode verifikasi QR dokumen (invoice/kwitansi/POD/SJ) */
function kodeVerifikasi_(nomor) { return hmac_('V|' + nomor, qrSecret_()).replace(/[-_]/g, '').slice(0, 10).toUpperCase(); }

/* ---------- token sesi: payload.base64url + "." + HMAC */
function signToken_(p) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatSesi_(u) {
  var now = Date.now(), umur = u.peran === 'Sopir' ? SESI_HARI_SOPIR * 86400e3 : SESI_JAM_KANTOR * 3600e3;
  return signToken_({ id: u.id_pengguna, r: u.peran, n: u.nama || '', s: u.id_sopir || '', i: now, x: now + umur, d: u.darurat ? 1 : 0 });
}
function verifikasiToken_(t, sesi) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    var c = CacheService.getScriptCache(), rk = 'rev_' + p.id, rev = c.get(rk);
    if (rev === null) { rev = prop_('REV_' + p.id, '0'); c.put(rk, String(rev), 21600); }
    if (p.i < Number(rev)) return null;              // sesi dicabut (logout semua / nonaktif / ganti sandi)
    if (sesi && Date.now() - p.i > (p.x - p.i) / 2) { // sliding session
      var baru = salin_(p), umur = p.x - p.i; baru.i = Date.now(); baru.x = baru.i + umur; sesi.tokenBaru = signToken_(baru);
    }
    return p;
  } catch (e) { return null; }
}
function cabutSesi_(idPengguna) {
  var t = String(Date.now() - 1);
  setProp_('REV_' + idPengguna, t);
  CacheService.getScriptCache().put('rev_' + idPengguna, t, 21600);
}
function rotasiSecretSesi() { setProp_('SESSION_SECRET', acak_(64)); flushProp_(); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.'); }

/* ---------- akses darurat (Owner) untuk masuk pertama kali */
function setupRahasia_() {
  secret_(); qrSecret_();
  if (!prop_('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(14), salt = Utilities.getUuid();
    setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali di log ini):');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
  } else Logger.log('🔐 Akses darurat sudah ada (tidak diubah). Jalankan resetAksesDarurat bila lupa.');
}
function resetAksesDarurat() {
  var p = sandiAcak_(14), salt = Utilities.getUuid();
  setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  delProp_('DARURAT_GAGAL'); delProp_('DARURAT_KUNCI_SAMPAI');
  cabutSesi_('darurat'); flushProp_();
  Logger.log('🔐 Akses darurat baru: darurat / ' + p);
}

/* ---------- redaksi log/audit (R6) */
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|base64|foto_data)/i;
function redaksi_(o, depth) {
  depth = depth || 0;
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, depth + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1); });
  return out;
}
/* Data pengguna aman untuk dikirim ke browser */
function penggunaAman_(u) { var r = salin_(u); delete r.hash_sandi; delete r.salt; delete r._id; return r; }

/* ===== Airtable.gs ===== */
/* ============================================================
 * Airtable.gs — Penghubung Airtable Web API: rate limiter (≤4 req/dtk),
 *   batch 10 record, retry 429/5xx, hitung pemakaian bulanan,
 *   cache tabel "panas" berversi (L1) + write-through.
 * Token & Base ID hanya dari Script Properties.
 * ============================================================ */
var _TB = {}, _TB_SEGAR = false, _AT_N = 0, _AT_LAST = 0;

var AT = {
  siap: function () { return !!(prop_('AIRTABLE_TOKEN') && prop_('AIRTABLE_BASE_ID')); },
  _jeda: function () {
    var gap = Date.now() - _AT_LAST; if (gap < 230) Utilities.sleep(230 - gap);
    try { // pembatas antar-eksekusi: maks. 4 permintaan per detik per base
      var c = CacheService.getScriptCache(), dtk = Math.floor(Date.now() / 1000), k = 'rl_' + dtk, n = Number(c.get(k) || 0);
      if (n >= 4) { Utilities.sleep(1000 - (Date.now() % 1000) + 30); k = 'rl_' + Math.floor(Date.now() / 1000); n = Number(c.get(k) || 0); }
      c.put(k, String(n + 1), 5);
    } catch (e) { }
    _AT_LAST = Date.now();
  },
  fetch: function (method, path, body, coba) {
    if (!AT.siap()) throw galat_('CONFIG', 'Airtable belum dihubungkan. Isi token & Base ID di Pengaturan → Integrasi.');
    coba = coba || 0;
    AT._jeda(); _AT_N++;
    var opsi = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + prop_('AIRTABLE_TOKEN') } };
    if (body) { opsi.contentType = 'application/json'; opsi.payload = JSON.stringify(body); }
    var r = UrlFetchApp.fetch('https://api.airtable.com/v0/' + path, opsi), code = r.getResponseCode(), teks = r.getContentText();
    if (code === 429 && coba < 1) { Utilities.sleep(30000); return AT.fetch(method, path, body, coba + 1); }
    if (code >= 500 && coba < 2) { Utilities.sleep(800 * (coba + 1)); return AT.fetch(method, path, body, coba + 1); }
    var j = {}; try { j = teks ? JSON.parse(teks) : {}; } catch (e) { }
    if (code >= 400) {
      var pesan = (j.error && (j.error.message || j.error.type || j.error)) || teks.slice(0, 200);
      if (code === 401 || code === 403) throw galat_('CONFIG', 'Airtable menolak akses (' + code + '). Periksa token & scope. ' + pesan);
      if (code === 404) throw galat_('CONFIG', 'Tabel/base Airtable tidak ditemukan: ' + pesan + '. Jalankan "Siapkan tabel Airtable".');
      if (code === 429) throw galat_('SERVER_BUSY', 'Batas permintaan Airtable tercapai, coba sebentar lagi.');
      throw galat_('AIRTABLE', 'Airtable: ' + pesan);
    }
    return j;
  },
  jalur_: function (t) { return prop_('AIRTABLE_BASE_ID') + '/' + encodeURIComponent(t); },
  /* list dengan pagination; o: {filterByFormula, fields[], sort:[{field,direction}], maxRecords} */
  list: function (t, o) {
    if (_ATBUF) kurasPenyanggaAT_(t);
    o = o || {}; var out = [], offset = null, q = [];
    if (o.filterByFormula) q.push('filterByFormula=' + encodeURIComponent(o.filterByFormula));
    (o.fields || []).forEach(function (f) { q.push('fields%5B%5D=' + encodeURIComponent(f)); });
    (o.sort || []).forEach(function (s, i) { q.push('sort%5B' + i + '%5D%5Bfield%5D=' + encodeURIComponent(s.field)); q.push('sort%5B' + i + '%5D%5Bdirection%5D=' + (s.direction || 'asc')); });
    if (o.maxRecords) q.push('maxRecords=' + o.maxRecords);
    q.push('pageSize=100');
    do {
      var j = AT.fetch('get', AT.jalur_(t) + '?' + q.join('&') + (offset ? '&offset=' + encodeURIComponent(offset) : ''));
      (j.records || []).forEach(function (r) { out.push(dariRecord_(r)); });
      offset = j.offset;
      if (o.maxRecords && out.length >= o.maxRecords) break;
    } while (offset);
    return out;
  },
  getById: function (t, id) { if (_ATBUF) { kurasPenyanggaAT_(t); id = _ATBUF.peta[id] || id; } return dariRecord_(AT.fetch('get', AT.jalur_(t) + '/' + id)); },
  create: function (t, rows) {
    if (_ATBUF) return rows.map(function (r) { return sanggaBuat_(t, r); });
    var out = [];
    potong_(rows, 10).forEach(function (grup) {
      var j = AT.fetch('post', AT.jalur_(t), { records: grup.map(function (r) { return { fields: keField_(t, r) }; }), typecast: true });
      (j.records || []).forEach(function (r) { out.push(dariRecord_(r)); });
    });
    return out;
  },
  update: function (t, rows) { // rows: [{_id, ...patch}]
    if (_ATBUF) return rows.map(function (r) { return sanggaUbah_(t, r); });
    var out = [];
    potong_(rows, 10).forEach(function (grup) {
      var j = AT.fetch('patch', AT.jalur_(t), { records: grup.map(function (r) { return { id: r._id, fields: keField_(t, r) }; }), typecast: true });
      (j.records || []).forEach(function (r) { out.push(dariRecord_(r)); });
    });
    return out;
  },
  upsert: function (t, rows, merge) {
    if (_ATBUF) return rows.map(function (r) { return sanggaUpsert_(t, r, merge); });
    var out = [];
    potong_(rows, 10).forEach(function (grup) {
      var j = AT.fetch('patch', AT.jalur_(t), { performUpsert: { fieldsToMergeOn: merge }, records: grup.map(function (r) { return { fields: keField_(t, r) }; }), typecast: true });
      (j.records || []).forEach(function (r) { out.push(dariRecord_(r)); });
    });
    return out;
  },
  del: function (t, ids) {
    if (_ATBUF) { kurasPenyanggaAT_(t); ids = ids.map(function (id) { return _ATBUF.peta[id] || id; }); }
    potong_(ids, 10).forEach(function (grup) { AT.fetch('delete', AT.jalur_(t) + '?' + grup.map(function (id) { return 'records%5B%5D=' + id; }).join('&')); });
  },
  meta: function (method, path, body) { return AT.fetch(method, 'meta/bases/' + prop_('AIRTABLE_BASE_ID') + '/' + path, body); }
};
/* ---------- Penyangga tulis (dipakai Data contoh): semua tulis ditampung di memori lalu
 * dikirim per 10 record di akhir. Baca tabel yang punya tulisan tertunda → tabel itu dikirim dulu.
 * Bila proses gagal, penyangga dibuang sehingga tidak ada yang tertulis setengah jadi. */
var _ATBUF = null;
function mulaiPenyanggaAT_() { _ATBUF = { c: {}, u: {}, up: {}, peta: {}, tmp: {}, n: 0 }; }
function buangPenyanggaAT_() { _ATBUF = null; }
function selesaiPenyanggaAT_() {
  if (!_ATBUF) return;
  var t = {}; ['c', 'u', 'up'].forEach(function (k) { Object.keys(_ATBUF[k]).forEach(function (x) { t[x] = 1; }); });
  Object.keys(t).forEach(kurasPenyanggaAT_);
  _ATBUF = null;
}
function rekamMirip_(t, r) { var f = keField_(t, r), o = {}; Object.keys(f).forEach(function (k) { var v = f[k]; if (v === null || v === '' || v === false || (Array.isArray(v) && !v.length)) return; o[k] = v; }); return o; }
function sanggaBuat_(t, r) {
  var o = rekamMirip_(t, r); o._id = 'tmp' + (++_ATBUF.n) + 'Z';
  (_ATBUF.c[t] = _ATBUF.c[t] || []).push(o); _ATBUF.tmp[o._id] = o; return o;
}
function sanggaUbah_(t, r) {
  var id = _ATBUF.peta[r._id] || r._id, patch = keField_(t, r);
  var c = _ATBUF.tmp[id];
  if (c) { Object.keys(patch).forEach(function (k) { if (patch[k] === null || patch[k] === '') delete c[k]; else c[k] = patch[k]; }); return c; }
  var u = (_ATBUF.u[t] = _ATBUF.u[t] || {}), lama = u[id] = u[id] || {};
  Object.keys(patch).forEach(function (k) { lama[k] = patch[k]; });
  var o = salin_(lama); o._id = id; return o;
}
function sanggaUpsert_(t, r, merge) {
  var f = keField_(t, r), kunci = merge.map(function (k) { return String(f[k]); }).join('|'), up = (_ATBUF.up[t] = _ATBUF.up[t] || { merge: merge, baris: {} });
  var lama = up.baris[kunci] = up.baris[kunci] || {}; Object.keys(f).forEach(function (k) { lama[k] = f[k]; });
  return salin_(lama);
}
function kurasPenyanggaAT_(t) {
  var b = _ATBUF; if (!b) return; _ATBUF = null;
  try {
    var c = b.c[t] || []; delete b.c[t];
    if (c.length) {
      var asli = c.map(function (o) { var x = salin_(o); delete x._id; return x; }), hasil = AT.create(t, asli);
      c.forEach(function (o, i) { var tmp = o._id; if (hasil[i]) { b.peta[tmp] = hasil[i]._id; o._id = hasil[i]._id; } delete b.tmp[tmp]; });
    }
    var u = b.u[t]; delete b.u[t];
    if (u) AT.update(t, Object.keys(u).map(function (id) { var x = salin_(u[id]); x._id = id; return x; }));
    var up = b.up[t]; delete b.up[t];
    if (up) AT.upsert(t, Object.keys(up.baris).map(function (k) { return up.baris[k]; }), up.merge);
  } finally { _ATBUF = b; }
}
function potong_(arr, n) { var o = []; for (var i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; }
function dariRecord_(r) { var o = { _id: r.id }; var f = r.fields || {}; Object.keys(f).forEach(function (k) { o[k] = f[k]; }); return o; }
/* string literal aman untuk filterByFormula */
function fq_(s) { return '"' + String(s === null || s === undefined ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }

/* Paksa tipe sesuai skema (kosong → null agar Airtable tidak menolak) */
function keField_(t, r) {
  var f = SK_(t).f, o = {};
  Object.keys(r).forEach(function (k) {
    if (k.charAt(0) === '_' || f[k] === undefined) return;
    var tipe = f[k], v = r[k];
    if (v === undefined) return;
    if (tipe === 'n' || tipe === 'rp') o[k] = v === '' || v === null ? null : (tipe === 'rp' ? Math.round(angka_(v)) : angka_(v));
    else if (tipe === 'cb') o[k] = v === true || v === 'true' || v === 1 || v === 'Ya';
    else if (tipe === 'd') o[k] = v ? String(v).slice(0, 10) : null;
    else if (tipe === 'dt') o[k] = v ? new Date(v).toISOString() : null;
    else if (tipe === 'email' || tipe === 'url') o[k] = v ? String(v).trim() : null;
    else if (Array.isArray(tipe)) o[k] = v ? String(v) : null;
    else if (tipe && tipe.m) o[k] = Array.isArray(v) ? v : (v ? String(v).split(/\s*,\s*/).filter(String) : []);
    else o[k] = v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
  });
  return o;
}

/* ============================================================
 * CACHE TABEL PANAS (L1) — dibaca dari Airtable sekali, lalu dari cache
 * ============================================================ */
function kolomHot_(t) { var s = SK_(t), besar = s.besar || []; return Object.keys(s.f).filter(function (k) { return besar.indexOf(k) < 0; }); }
function tb_(t) {
  if (_TB[t]) return _TB[t];
  var s = SK_(t);
  if (!s.hot) throw galat_('SERVER', 'Tabel ' + t + ' bukan tabel panas.');
  var key = 't_' + t + '_' + versi_('tab_' + t), rows = _TB_SEGAR ? null : CacheX.get(key);
  if (!rows) {
    rows = AT.siap() ? AT.list(t, { filterByFormula: s.hot === true ? '' : s.hot, fields: kolomHot_(t) }) : [];
    if (AT.siap()) CacheX.put(key, rows, 21600);
  }
  _TB[t] = { rows: rows, idx: null, n: rows.length };
  return _TB[t];
}
function idx_(t) {
  var T = tb_(t), pk = SK_(t).pk;
  if (!T.idx || T.idxN !== T.rows.length) { T.idx = {}; T.rows.forEach(function (r, i) { if (r[pk]) T.idx[r[pk]] = i; }); T.idxN = T.rows.length; }
  return T.idx;
}

var DB = {
  all: function (t) { return tb_(t).rows; },
  get: function (t, pk) { var i = idx_(t)[pk]; return i === undefined ? null : tb_(t).rows[i]; },
  cari: function (t, fn) { return tb_(t).rows.filter(fn); },
  /* ambil satu baris: dari cache panas, bila tidak ada → Airtable */
  ambil: function (t, pk) {
    var s = SK_(t);
    if (s.hot) { var r = DB.get(t, pk); if (r) return r; }
    var h = AT.list(t, { filterByFormula: '{' + s.pk + '}=' + fq_(pk), maxRecords: 1 });
    return h[0] || null;
  },
  query: function (t, formula, o) { o = o || {}; o.filterByFormula = formula; return AT.list(t, o); },
  insert: function (t, rows, opsi) {
    if (!rows.length) return [];
    var T = SK_(t).hot ? tb_(t) : null;            // muat dulu agar baris baru tidak tercatat dua kali
    var hasil = AT.create(t, rows);
    if (T) { var ada = {}; T.rows.forEach(function (r) { ada[r._id] = 1; }); hasil.forEach(function (r) { if (!ada[r._id]) T.rows.push(r); }); }
    if (!(opsi && opsi.diam)) _UBAH[t] = 1;
    return hasil;
  },
  /* update(t, pk|baris, patch) — baris harus punya _id bila bukan tabel panas */
  update: function (t, x, patch) {
    var row = typeof x === 'object' ? x : DB.ambil(t, x);
    if (!row || !row._id) throw galat_('NOT_FOUND', 'Data ' + (typeof x === 'object' ? '' : x) + ' tidak ditemukan di ' + t + '.');
    var p = salin_(patch); p._id = row._id;
    AT.update(t, [p]);
    DB._terapkan(t, row, patch);
    _UBAH[t] = 1;
    return row;
  },
  updateBanyak: function (t, daftar) { // [{row, patch}]
    if (!daftar.length) return;
    AT.update(t, daftar.map(function (d) { var p = salin_(d.patch); p._id = d.row._id; return p; }));
    daftar.forEach(function (d) { DB._terapkan(t, d.row, d.patch); });
    _UBAH[t] = 1;
  },
  _terapkan: function (t, row, patch) {
    Object.keys(patch).forEach(function (k) { row[k] = patch[k]; });
    if (SK_(t).hot) { var i = idx_(t)[row[SK_(t).pk]]; var T = tb_(t); if (i !== undefined && T.rows[i] !== row) Object.keys(patch).forEach(function (k) { T.rows[i][k] = patch[k]; }); }
  },
  hapus: function (t, rows) {
    if (!rows.length) return;
    AT.del(t, rows.map(function (r) { return r._id; }));
    if (SK_(t).hot) { var ids = {}; rows.forEach(function (r) { ids[r._id] = 1; }); var T = tb_(t); T.rows = T.rows.filter(function (r) { return !ids[r._id]; }); T.idx = null; }
    _UBAH[t] = 1;
  }
};

/* Setelah tulis: naikkan versi tabel yang berubah + data (L2 mati), simpan tabel baru (write-through) */
function simpanTabelBerubah_() {
  var t = Object.keys(_UBAH); if (!t.length) return;
  var lingkup = ['data'];
  t.forEach(function (x) { if (SK_(x).hot && _TB[x]) lingkup.push('tab_' + x); });
  naikkanVersi_(lingkup);
  t.forEach(function (x) { if (SK_(x).hot && _TB[x]) CacheX.put('t_' + x + '_' + versi_('tab_' + x), _TB[x].rows, 21600); });
  _UBAH = {};
}

/* Pemakaian API per bulan (dipantau di Pengaturan → Sistem) */
function catatPemakaianAT_() {
  if (!_AT_N) return;
  try { var c = CacheService.getScriptCache(), k = 'atc_' + fmt_(new Date(), 'yyyyMM'), n = Number(c.get(k) || 0) + _AT_N; c.put(k, String(n), 21600); } catch (e) { }
  _AT_N = 0;
}
function pemakaianAT_() {
  var b = fmt_(new Date(), 'yyyyMM'), k = 'atc_' + b;
  var c = Number(CacheService.getScriptCache().get(k) || 0);
  return Number(prop_('ATC_' + b, '0')) + c;
}
function simpanPemakaianAT_() { // dipanggil pemicu menit: pindahkan hitungan cache → Properties
  var b = fmt_(new Date(), 'yyyyMM'), k = 'atc_' + b, c = CacheService.getScriptCache(), n = Number(c.get(k) || 0);
  if (n) { setProp_('ATC_' + b, String(Number(prop_('ATC_' + b, '0')) + n)); c.remove(k); flushProp_(); }
}

/* ===== Lembar.gs ===== */
/* ============================================================
 * Lembar.gs — Google Sheets untuk data bervolume tinggi:
 *   log GPS bulanan & geofence (spreadsheet GPS per tahun),
 *   antrean notifikasi, audit log, dan arsip (spreadsheet Data).
 * Tulis selalu 1 setValues per kelompok baris.
 * ============================================================ */
var HEADER_LEMBAR = {
  AntreanNotif: ['id', 'dibuat', 'kanal', 'tujuan', 'nama', 'subjek', 'pesan', 'event', 'ref', 'status', 'percobaan', 'respon', 'dikirim', 'lampiran'],
  AuditLog: ['waktu', 'id_pengguna', 'nama', 'aksi', 'tabel', 'id_record', 'data_lama', 'data_baru'],
  LogGPS: ['waktu_kirim', 'waktu_titik', 'id_armada', 'no_order', 'lat', 'lng', 'akurasi_m', 'kecepatan_kmh', 'sumber', 'baterai_pct'],
  GeofenceEvent: ['waktu', 'no_order', 'id_armada', 'jenis', 'jarak_m'],
  Penawaran: ['waktu', 'nama', 'wa', 'email', 'asal', 'tujuan', 'jenis_armada', 'tanggal', 'catatan', 'no_order']
};
var _SS = {};
function bukaSS_(id) { if (!_SS[id]) _SS[id] = SpreadsheetApp.openById(id); return _SS[id]; }
function ssData_() {
  var id = prop_('DATA_SHEET_ID');
  if (!id) throw galat_('CONFIG', 'Spreadsheet data belum dibuat. Jalankan setupAppEnvironment.');
  return bukaSS_(id);
}
function ssGps_(tahun) {
  tahun = tahun || fmt_(new Date(), 'yyyy');
  var k = 'GPS_SHEET_' + tahun, id = prop_(k);
  if (!id) {
    var ss = SpreadsheetApp.create('PT. Mega Corindo Asia - Logistic and Transportation - GPS ' + tahun);
    try { var root = prop_('DRIVE_ROOT_ID'); if (root) DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(root)); } catch (e) { }
    id = ss.getId(); setProp_(k, id); flushProp_();
    var sh = ss.getSheets()[0]; sh.setName('GeofenceEvent'); siapkanHeader_(sh, HEADER_LEMBAR.GeofenceEvent);
    _SS[id] = ss;
  }
  return bukaSS_(id);
}
function siapkanHeader_(sh, header) {
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  sh.setFrozenRows(1);
}
function lembar_(nama, buat) {
  var ss, header;
  if (nama.indexOf('LogGPS_') === 0) { ss = ssGps_(nama.slice(7, 11)); header = HEADER_LEMBAR.LogGPS; }
  else if (nama === 'GeofenceEvent') { ss = ssGps_(); header = HEADER_LEMBAR.GeofenceEvent; }
  else { ss = ssData_(); header = HEADER_LEMBAR[nama] || (nama.indexOf('Arsip_') === 0 ? Object.keys(SK_(nama.slice(6)).f) : null); }
  var sh = ss.getSheetByName(nama);
  if (!sh && buat !== false) {
    sh = ss.insertSheet(nama);
    if (header) { siapkanHeader_(sh, header); sh.getRange(1, 1, sh.getMaxRows(), header.length).setNumberFormat('@'); }
  }
  return sh;
}
function lembarTambah_(nama, rows) {
  if (!rows || !rows.length) return;
  var sh = lembar_(nama), lebar = rows[0].length, mulai = sh.getLastRow() + 1;
  if (mulai + rows.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 500);
  sh.getRange(mulai, 1, rows.length, lebar).setValues(rows.map(function (r) { return r.map(selAman_); }));
}
function selAman_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;
  return v;
}
function bacaLembar_(nama, mulaiBaris) {
  var sh = lembar_(nama, false); if (!sh) return { sh: null, head: [], rows: [], mulai: 2 };
  var last = sh.getLastRow(), lastCol = sh.getLastColumn(); mulaiBaris = Math.max(2, mulaiBaris || 2);
  if (last < mulaiBaris) return { sh: sh, head: sh.getRange(1, 1, 1, lastCol).getValues()[0], rows: [], mulai: mulaiBaris };
  var vals = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  return { sh: sh, head: vals.map(String), rows: sh.getRange(mulaiBaris, 1, last - mulaiBaris + 1, lastCol).getValues(), mulai: mulaiBaris };
}

/* Baris antrean notifikasi */
function barisAntre_(o) {
  return [o.id || uuid_().slice(0, 12), sekarang_(), o.kanal, o.tujuan || '', o.nama || '', o.subjek || '', o.pesan || '', o.event || '', o.ref || '', 'Antri', 0, '', '', o.lampiran || ''];
}

/* Titik GPS sebuah order (lintas bulan) */
function titikGpsOrder_(order) {
  var mulai = new Date(order.jadwal_muat || order.tgl_order || new Date()), akhir = order.waktu_selesai ? new Date(order.waktu_selesai) : new Date();
  mulai = tambahHari_(mulai, -2);
  var bulan = [], d = new Date(mulai.getFullYear(), mulai.getMonth(), 1);
  while (d <= akhir && bulan.length < 4) { bulan.push(fmt_(d, 'yyyy_MM')); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); }
  var out = [];
  bulan.forEach(function (b) {
    var sh = lembar_('LogGPS_' + b, false); if (!sh) return;
    var last = sh.getLastRow(); if (last < 2) return;
    var vals = sh.getRange(2, 2, last - 1, 5).getValues(); // waktu_titik, id_armada, no_order, lat, lng
    vals.forEach(function (r) { if (r[2] === order.no_order) out.push({ t: String(r[0]), lat: Number(r[3]), lng: Number(r[4]) }); });
  });
  out.sort(function (a, b) { return a.t < b.t ? -1 : 1; });
  return out;
}

/* Polyline sederhana (Google encoded polyline) untuk Order.rute_ringkas */
function enkodePolyline_(pts) {
  var out = '', plat = 0, plng = 0;
  function enc(v) { v = v < 0 ? ~(v << 1) : (v << 1); var s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); }
  pts.forEach(function (p) { var la = Math.round(p.lat * 1e5), ln = Math.round(p.lng * 1e5); out += enc(la - plat) + enc(ln - plng); plat = la; plng = ln; });
  return out;
}
/* Ramer–Douglas–Peucker untuk memadatkan rute */
function padatkanRute_(pts, eps) {
  eps = eps || 0.0003;
  if (pts.length < 3) return pts;
  function jarak(p, a, b) { var x = b.lng - a.lng, y = b.lat - a.lat, l = x * x + y * y; if (!l) return Math.hypot(p.lng - a.lng, p.lat - a.lat); var t = Math.max(0, Math.min(1, ((p.lng - a.lng) * x + (p.lat - a.lat) * y) / l)); return Math.hypot(p.lng - (a.lng + t * x), p.lat - (a.lat + t * y)); }
  var maks = 0, idx = 0;
  for (var i = 1; i < pts.length - 1; i++) { var dd = jarak(pts[i], pts[0], pts[pts.length - 1]); if (dd > maks) { maks = dd; idx = i; } }
  if (maks > eps) { var kiri = padatkanRute_(pts.slice(0, idx + 1), eps), kanan = padatkanRute_(pts.slice(idx), eps); return kiri.slice(0, -1).concat(kanan); }
  return [pts[0], pts[pts.length - 1]];
}
function haversine_(lat1, lng1, lat2, lng2) {
  var R = 6371000, r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function panjangRuteKm_(pts) { var s = 0; for (var i = 1; i < pts.length; i++) s += haversine_(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng); return Math.round(s / 100) / 10; }

/* ===== Auth.gs ===== */
/* ============================================================
 * Auth.gs — Login (WA/email + sandi, akses darurat), boot shell
 *           satu panggilan, ganti sandi, keluar dari semua perangkat.
 * ============================================================ */
function aksiAuth_() {
  return {
    'auth.login': { publik: true, tulis: true, fn: authLogin_ },
    'auth.boot': { peran: null, cache: 300, fn: authBoot_ },
    'auth.ubahSandi': { peran: null, tulis: true, fn: authUbahSandi_ },
    'auth.keluarSemua': { peran: null, tulis: true, fn: function (ctx) { cabutSesi_(ctx.u.id); return { ok: true }; } }
  };
}

var MENU_PERAN = {
  Owner: ['dashboard', 'peta', 'order', 'keuangan', 'invoice', 'kas', 'laporan', 'master', 'persetujuan', 'pengaturan', 'audit'],
  Admin: ['dashboard', 'peta', 'order', 'invoice', 'master'],
  Keuangan: ['dashboard', 'peta', 'order', 'keuangan', 'invoice', 'kas', 'laporan', 'master'],
  Sopir: ['tugas', 'peta-sopir', 'kamera', 'biaya-sopir', 'profil']
};

function authLogin_(ctx) {
  var p = ctx.p, id = bersih_(p.id, 120).toLowerCase(), sandi = String(p.sandi || '');
  if (!id || !sandi) throw galat_('VALIDATION', 'Isi nomor WA/email dan kata sandi.');
  var c = CacheService.getScriptCache();

  /* akses darurat (R9: 5× gagal → kunci 15 menit) */
  if (id === prop_('EMERGENCY_USER', 'darurat')) {
    var sampai = Number(prop_('DARURAT_KUNCI_SAMPAI', '0'));
    if (sampai > Date.now()) throw galat_('LOCKED', 'Akses darurat dikunci sementara. Coba lagi ' + Math.ceil((sampai - Date.now()) / 60000) + ' menit lagi.');
    if (!samaAman_(hashPass_(sandi, prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'))) {
      var g = Number(prop_('DARURAT_GAGAL', '0')) + 1;
      setProp_('DARURAT_GAGAL', String(g)); if (g >= 5) { setProp_('DARURAT_KUNCI_SAMPAI', String(Date.now() + 15 * 60000)); setProp_('DARURAT_GAGAL', '0'); }
      throw galat_('AUTH', 'Nama pengguna atau kata sandi salah.');
    }
    setProp_('DARURAT_GAGAL', '0');
    var ud = { id_pengguna: 'darurat', nama: 'Akses Darurat', peran: 'Owner', darurat: true };
    audit_({ id: 'darurat', n: 'Akses Darurat' }, 'login', 'Pengguna', 'darurat');
    return { token: buatSesi_(ud), me: { id: 'darurat', nama: ud.nama, peran: 'Owner', darurat: true } };
  }

  if (!AT.siap()) throw galat_('CONFIG', 'Database belum dihubungkan. Masuk dengan akses darurat lalu isi Pengaturan → Integrasi.');
  var wa = wa62_(id), u = DB.cari('Pengguna', function (r) { return (r.email && String(r.email).toLowerCase() === id) || (wa && r.no_wa && wa62_(r.no_wa) === wa); })[0];
  var kk = 'kunci_' + (u ? u.id_pengguna : id);
  if (c.get(kk)) throw galat_('LOCKED', 'Akun dikunci sementara karena 5× gagal masuk. Coba lagi dalam 15 menit.');
  if (!u || u.status !== 'Aktif' || !samaAman_(hashPass_(sandi, u.salt || ''), u.hash_sandi || 'x')) {
    var gk = 'gagal_' + (u ? u.id_pengguna : id), n = Number(c.get(gk) || 0) + 1;
    c.put(gk, String(n), 900); if (n >= 5) { c.put(kk, '1', 900); c.remove(gk); }
    throw galat_('AUTH', u && u.status !== 'Aktif' ? 'Akun Anda nonaktif. Hubungi Owner.' : 'Nomor WA/email atau kata sandi salah.');
  }
  c.remove('gagal_' + u.id_pengguna);
  var s = u.peran === 'Sopir' ? DB.cari('Sopir', function (r) { return r.id_pengguna === u.id_pengguna; })[0] : null;
  var info = { id_pengguna: u.id_pengguna, nama: u.nama, peran: u.peran, id_sopir: s ? s.id_sopir : '' };
  DB.update('Pengguna', u, { login_terakhir: sekarang_() });
  audit_({ id: u.id_pengguna, n: u.nama }, 'login', 'Pengguna', u.id_pengguna);
  return { token: buatSesi_(info), me: { id: u.id_pengguna, nama: u.nama, peran: u.peran, id_sopir: info.id_sopir } };
}

function authBoot_(ctx) {
  var u = ctx.u, peran = u.r, set = pengaturan_(peran === 'Sopir' ? SETTING_PUBLIK.concat(['interval_gps_menit', 'radius_geofence_m']) : SETTING_KANTOR);
  var out = {
    me: { id: u.id, nama: u.n, peran: peran, id_sopir: u.s || '', darurat: !!u.d },
    menu: MENU_PERAN[peran] || [], set: set, versi: APP_VERSION, db: AT.siap(), server: sekarang_()
  };
  if (!AT.siap()) return out;
  if (peran === 'Sopir') {
    var sp = DB.get('Sopir', u.s) || {};
    out.sopir = pilih_(sp, ['id_sopir', 'nama', 'no_wa', 'no_SIM', 'jenis_SIM', 'exp_SIM', 'id_armada_default', 'status']);
    out.armada = DB.all('Armada').filter(function (a) { return a.id_armada === sp.id_armada_default; }).map(armadaRingkas_);
    out.kategori = KATEGORI_BIAYA;
    return out;
  }
  out.master = {
    pelanggan: DB.all('Pelanggan').filter(function (r) { return r.status !== 'Nonaktif'; }).map(function (r) { return pilih_(r, ['id_pelanggan', 'nama_perusahaan', 'nama_kontak', 'no_wa', 'email', 'termin_hari', 'alamat']); }),
    armada: DB.all('Armada').map(armadaRingkas_),
    sopir: DB.all('Sopir').map(function (r) { return pilih_(r, ['id_sopir', 'nama', 'no_wa', 'exp_SIM', 'status', 'id_armada_default']); }),
    tarif: DB.all('Tarif').filter(function (r) { return r.aktif !== false; }).map(function (r) { return pilih_(r, ['id_tarif', 'kota_asal', 'kota_tujuan', 'jenis_armada', 'jenis_muatan', 'tarif_standar', 'uang_jalan_standar']); }),
    akun: DB.all('Akun').filter(function (r) { return r.aktif !== false; }).map(function (r) { return pilih_(r, ['kode_akun', 'nama_akun', 'tipe', 'saldo_terkini']); })
  };
  out.badge = hitungBadge_(peran);
  out.enum = { status: STATUS.concat([ST_BATAL]), jenis_armada: jenisArmada_(), kategori: KATEGORI_BIAYA, dok: JENIS_DOK };
  return out;
}
function armadaRingkas_(r) { return pilih_(r, ['id_armada', 'nopol', 'jenis', 'kapasitas_ton', 'foto_url', 'status', 'id_sopir_default', 'area_operasi', 'exp_STNK', 'exp_KIR', 'exp_pajak']); }

function hitungBadge_(peran) {
  var b = {};
  if (peran === 'Owner') b.persetujuan = DB.cari('Persetujuan', function (r) { return r.status === 'Menunggu'; }).length;
  if (peran === 'Owner' || peran === 'Keuangan') {
    b.keuangan = DB.cari('BiayaTrip', function (r) { return r.status === 'Menunggu'; }).length;
    b.invoice = DB.cari('Order', function (r) { return r.status === 'Selesai (POD)' && !r.no_invoice; }).length;
  }
  b.order = DB.cari('Order', function (r) { return r.status === 'Draft'; }).length;
  return b;
}

function authUbahSandi_(ctx) {
  var p = ctx.p;
  if (ctx.u.id === 'darurat') {
    if (!samaAman_(hashPass_(String(p.lama || ''), prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'))) throw galat_('AUTH', 'Sandi lama salah.');
    if (String(p.baru || '').length < 8) throw galat_('VALIDATION', 'Sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter' });
    var salt0 = Utilities.getUuid(); setProps_({ EMERGENCY_SALT: salt0, EMERGENCY_PASS_HASH: hashPass_(p.baru, salt0) });
    cabutSesi_('darurat');
    return { ok: true, keluar: true };
  }
  var u = DB.get('Pengguna', ctx.u.id); if (!u) throw galat_('NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (!samaAman_(hashPass_(String(p.lama || ''), u.salt || ''), u.hash_sandi || 'x')) throw galat_('AUTH', 'Sandi lama salah.', { lama: 'Sandi lama salah' });
  if (String(p.baru || '').length < 8) throw galat_('VALIDATION', 'Sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter' });
  var salt = Utilities.getUuid();
  DB.update('Pengguna', u, { salt: salt, hash_sandi: hashPass_(p.baru, salt) });
  audit_(ctx.u, 'ubah sandi', 'Pengguna', u.id_pengguna);
  return { ok: true };
}

/* ===== Master.gs ===== */
/* ============================================================
 * Master.gs — Master data (armada, sopir, pelanggan, tarif, akun,
 *   pengguna), pengaturan & rahasia (allowlist), persetujuan Owner.
 * ============================================================ */
function aksiMaster_() {
  var K = KANTOR;
  return {
    'mst.list': { peran: K, cache: 300, fn: mstList_ },
    'mst.simpan': { peran: K, tulis: true, fn: mstSimpan_ },
    'mst.hapus': { peran: ['Owner'], tulis: true, fn: mstHapus_ },
    'pengguna.resetSandi': { peran: ['Owner'], tulis: true, fn: penggunaReset_ },
    'set.get': { peran: ['Owner'], fn: function () { return { nilai: pengaturan_(null, true), bawaan: pengaturanBawaan_(), events: daftarEvent_() }; } },
    'set.simpan': { peran: ['Owner'], tulis: true, fn: setSimpan_ },
    'set.rahasia': { peran: ['Owner'], fn: setRahasia_ },
    'set.simpanRahasia': { peran: ['Owner'], tulis: true, fn: setSimpanRahasia_ },
    'pst.list': { peran: ['Owner'], cache: 120, fn: function () { return DB.all('Persetujuan').slice().sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }); } },
    'pst.putus': { peran: ['Owner'], tulis: true, fn: pstPutus_ }
  };
}

/* ---------- pengaturan */
var _SET = null;
function pengaturan_(kunci, semua) {
  if (!_SET) {
    _SET = pengaturanBawaan_();
    if (AT.siap()) { try { DB.all('Pengaturan').forEach(function (r) { if (r.kunci) _SET[r.kunci] = r.nilai === undefined ? '' : r.nilai; }); } catch (e) { } }
    if (prop_('APP_URL')) _SET.app_url = prop_('APP_URL');
  }
  if (semua) return salin_(_SET);
  var o = {}; (kunci || []).forEach(function (k) { o[k] = _SET[k] === undefined ? '' : _SET[k]; }); return o;
}
function set_(k, def) { var v = pengaturan_([k])[k]; return v === '' || v === undefined ? (def === undefined ? '' : def) : v; }
function setSimpan_(ctx) {
  var nilai = ctx.p.nilai || {}, lama = DB.all('Pengaturan'), peta = petakan_(lama, 'kunci'), baru = [], ubah = [];
  Object.keys(nilai).forEach(function (k) {
    if (SETTING_KANTOR.indexOf(k) < 0 && k.indexOf('tpl_') !== 0 && k.indexOf('sbj_') !== 0) return;
    var v = String(nilai[k] === null ? '' : nilai[k]).slice(0, 5000);
    if (peta[k]) { if (String(peta[k].nilai || '') !== v) ubah.push({ row: peta[k], patch: { nilai: v } }); }
    else baru.push({ kunci: k, nilai: v });
  });
  if (baru.length) DB.insert('Pengaturan', baru);
  if (ubah.length) DB.updateBanyak('Pengaturan', ubah);
  _SET = null;
  audit_(ctx.u, 'ubah pengaturan', 'Pengaturan', Object.keys(nilai).join(','));
  return { tersimpan: baru.length + ubah.length };
}
function setRahasia_() {
  var o = {};
  RAHASIA_DASHBOARD.forEach(function (k) { var v = prop_(k); o[k] = { ada: !!v, tampil: RAHASIA_KRITIS.indexOf(k) >= 0 ? samarkan_(v) : v }; });
  o.SESSION_SECRET = { ada: !!prop_('SESSION_SECRET'), tampil: '(otomatis)' };
  return o;
}
function setSimpanRahasia_(ctx) {
  var d = ctx.p.nilai || {}, n = 0;
  Object.keys(d).forEach(function (k) {
    if (RAHASIA_DASHBOARD.indexOf(k) < 0) throw galat_('FORBIDDEN', 'Kunci ' + k + ' tidak boleh diubah dari aplikasi.');
    var v = String(d[k] === null || d[k] === undefined ? '' : d[k]).trim();
    if (v === '') return;                                 // kosong = tidak diubah
    if (v === '__HAPUS__') { delProp_(k); n++; return; }
    if (k === 'AIRTABLE_BASE_ID' && !/^app[A-Za-z0-9]{14}$/.test(v)) throw galat_('VALIDATION', 'Base ID Airtable berawalan "app" dan 17 karakter.', { AIRTABLE_BASE_ID: 'Format tidak valid' });
    if (k === 'AIRTABLE_TOKEN' && !/^pat[A-Za-z0-9.]{20,}$/.test(v)) throw galat_('VALIDATION', 'Token Airtable berawalan "pat".', { AIRTABLE_TOKEN: 'Format tidak valid' });
    if ((k === 'APP_URL' || k === 'ALLOWED_ORIGIN')) v = v.replace(/\/+$/, '');
    setProp_(k, v); n++;
  });
  flushProp_();
  if (d.AIRTABLE_TOKEN || d.AIRTABLE_BASE_ID) bersihkanCache();
  audit_(ctx.u, 'ubah rahasia', 'ScriptProperties', Object.keys(d).filter(function (k) { return d[k]; }).join(','));
  return { tersimpan: n, status: setRahasia_() };
}

/* ---------- master data */
var MST_HAK = { // peran yang boleh membuat/mengubah
  Armada: ['Owner', 'Admin'], Sopir: ['Owner', 'Admin'], Pelanggan: ['Owner', 'Admin', 'Keuangan'], Tarif: ['Owner', 'Admin'],
  Akun: ['Owner', 'Keuangan'], Pengguna: ['Owner']
};
function mstList_(ctx) {
  var t = ctx.p.tabel;
  if (!MST_HAK[t]) throw galat_('VALIDATION', 'Tabel tidak dikenal.');
  if (t === 'Pengguna' && ctx.u.r !== 'Owner') throw galat_('FORBIDDEN', 'Hanya Owner.');
  var rows = DB.all(t);
  if (t === 'Pengguna') rows = rows.map(penggunaAman_);
  else rows = rows.map(function (r) { var o = salin_(r); delete o._id; return o; });
  if (t === 'Armada') { // statistik kartu "Armada Kami"
    var aktif = petakan_(DB.cari('Order', function (o) { return ST_AKTIF_GPS.indexOf(o.status) >= 0; }), 'id_armada');
    rows.forEach(function (r) { r.hari_menuju_exp = hariMenujuExp_(r); r.order_aktif = aktif[r.id_armada] ? aktif[r.id_armada].no_order : ''; });
  }
  if (t === 'Sopir') {
    var bln = fmt_(new Date(), 'yyyy-MM');
    var trip = {}; DB.all('Order').forEach(function (o) { if (o.id_sopir && String(o.waktu_selesai || '').slice(0, 7) === bln) trip[o.id_sopir] = (trip[o.id_sopir] || 0) + 1; });
    rows.forEach(function (r) { r.jumlah_trip_bulan_ini = trip[r.id_sopir] || 0; r.hari_menuju_exp = r.exp_SIM ? selisihHari_(r.exp_SIM, new Date()) : null; });
  }
  if (t === 'Pelanggan') {
    var piut = {}; DB.all('Invoice').forEach(function (i) { if (['Lunas', 'Batal'].indexOf(i.status) < 0) piut[i.id_pelanggan] = (piut[i.id_pelanggan] || 0) + angka_(i.sisa); });
    rows.forEach(function (r) { r.total_piutang = piut[r.id_pelanggan] || 0; });
  }
  return rows;
}
function hariMenujuExp_(a) {
  var h = ['exp_STNK', 'exp_KIR', 'exp_pajak'].filter(function (k) { return a[k]; }).map(function (k) { return selisihHari_(a[k], new Date()); });
  return h.length ? Math.min.apply(null, h) : null;
}

function mstSimpan_(ctx) {
  var t = ctx.p.tabel, d = ctx.p.data || {}, s = SK_(t), u = ctx.u;
  if (!MST_HAK[t]) throw galat_('VALIDATION', 'Tabel tidak dikenal.');
  if (MST_HAK[t].indexOf(u.r) < 0) throw galat_('FORBIDDEN', 'Peran Anda tidak boleh mengubah ' + t + '.');
  var pk = s.pk, lama = d[pk] ? DB.get(t, d[pk]) : null;
  if (u.r === 'Keuangan' && t === 'Pelanggan') { // Keuangan: hanya termin & batas kredit
    if (!lama) throw galat_('FORBIDDEN', 'Keuangan hanya boleh mengubah termin pelanggan.');
    d = pilih_(d, ['id_pelanggan', 'termin_hari', 'batas_kredit']);
  }
  var data = {}; Object.keys(s.f).forEach(function (k) { if (d[k] !== undefined && k !== 'hash_sandi' && k !== 'salt' && k !== 'saldo_terkini') data[k] = typeof d[k] === 'string' ? d[k].trim() : d[k]; });
  validasiMaster_(t, data, lama);
  var jenisBaru = '';
  if (data._jenis_baru) { jenisBaru = data.jenis = tambahJenisArmada_(data._jenis_baru); delete data._jenis_baru; }
  var hasil;
  if (lama) {
    var patch = {}; Object.keys(data).forEach(function (k) { if (k !== pk && String(lama[k] === undefined ? '' : lama[k]) !== String(data[k])) patch[k] = data[k]; });
    if (t === 'Pengguna' && d.sandi) { if (String(d.sandi).length < 8) throw galat_('VALIDATION', 'Sandi minimal 8 karakter.', { sandi: 'Minimal 8 karakter' }); patch.salt = Utilities.getUuid(); patch.hash_sandi = hashPass_(d.sandi, patch.salt); }
    if (Object.keys(patch).length) { var sebelum = pilih_(lama, Object.keys(patch)); DB.update(t, lama, patch); audit_(u, 'ubah', t, lama[pk], sebelum, patch); }
    if (t === 'Pengguna' && (patch.status === 'Nonaktif' || patch.peran || patch.hash_sandi)) cabutSesi_(lama.id_pengguna);
    hasil = lama;
  } else {
    if (t === 'Akun') { if (!data.kode_akun) throw galat_('VALIDATION', 'Kode akun wajib.', { kode_akun: 'Wajib' }); data.saldo_terkini = angka_(data.saldo_awal); if (data.aktif === undefined) data.aktif = true; }
    else data[pk] = idBaru_(t);
    if (t === 'Pengguna') {
      var sandi = d.sandi || sandiAcak_(10); if (String(sandi).length < 8) throw galat_('VALIDATION', 'Sandi minimal 8 karakter.', { sandi: 'Minimal 8 karakter' });
      data.salt = Utilities.getUuid(); data.hash_sandi = hashPass_(sandi, data.salt); data.status = data.status || 'Aktif';
      if (!d.sandi) antreLangsung_('RESET_SANDI', { nama: data.nama, no_wa: data.no_wa }, { nama: data.nama, sandi: sandi }, data.id_pengguna);
    }
    if (t === 'Tarif' && data.aktif === undefined) data.aktif = true;
    if ((t === 'Armada' && !data.status)) data.status = 'Tersedia';
    if ((t === 'Sopir' || t === 'Pelanggan') && !data.status) data.status = 'Aktif';
    hasil = DB.insert(t, [data])[0];
    audit_(u, 'buat', t, data[pk], null, data);
  }
  /* sopir: buat akun login sekaligus */
  if (t === 'Sopir' && d.buat_akun && !hasil.id_pengguna) {
    if (!waValid_(hasil.no_wa)) throw galat_('VALIDATION', 'No. WA sopir wajib untuk akun login.', { no_wa: 'Wajib' });
    var ada = DB.cari('Pengguna', function (r) { return wa62_(r.no_wa) === wa62_(hasil.no_wa); })[0];
    var sandiS = d.sandi || sandiAcak_(10), salt = Utilities.getUuid();
    var pg = ada || DB.insert('Pengguna', [{ id_pengguna: idBaru_('Pengguna'), nama: hasil.nama, peran: 'Sopir', no_wa: wa62_(hasil.no_wa), status: 'Aktif', salt: salt, hash_sandi: hashPass_(sandiS, salt) }])[0];
    DB.update('Sopir', hasil, { id_pengguna: pg.id_pengguna });
    if (!ada && !d.sandi) antreLangsung_('RESET_SANDI', { nama: hasil.nama, no_wa: hasil.no_wa }, { nama: hasil.nama, sandi: sandiS }, pg.id_pengguna);
  }
  var out = salin_(hasil); delete out._id; delete out.hash_sandi; delete out.salt;
  if (jenisBaru) out._jenis_armada = jenisArmada_();
  return out;
}

function validasiMaster_(t, d, lama) {
  var e = {};
  if (d.no_wa !== undefined && d.no_wa !== '') { d.no_wa = wa62_(d.no_wa); if (!waValid_(d.no_wa)) e.no_wa = 'Nomor WA diawali 62/08, 10–15 digit'; }
  if (d.email) { d.email = String(d.email).toLowerCase(); if (!emailValid_(d.email)) e.email = 'Format email tidak valid'; }
  if (t === 'Armada') {
    if (!lama && !d.nopol) e.nopol = 'Wajib';
    if (d.nopol) {
      d.nopol = String(d.nopol).toUpperCase().replace(/\s+/g, ' ').trim();
      if (!nopolValid_(d.nopol)) e.nopol = 'Format plat Indonesia, mis. DD 8123 XY';
      else if (DB.cari('Armada', function (r) { return r.nopol === d.nopol && (!lama || r.id_armada !== lama.id_armada); }).length) e.nopol = 'Nopol sudah terdaftar';
    }
    if (!lama && !d.jenis) e.jenis = 'Wajib';
    if (d.jenis) {
      var jb = jenisBaku_(d.jenis);
      if (jb) d.jenis = jb;
      else if (!/^[A-Za-z0-9][A-Za-z0-9 .,()\/+-]{1,29}$/.test(String(d.jenis).replace(/\s+/g, ' ').trim())) e.jenis = 'Jenis baru 2–30 karakter (huruf, angka, spasi, . , ( ) / + -)';
      else d._jenis_baru = String(d.jenis).replace(/\s+/g, ' ').trim();
    }
  }
  if (t === 'Tarif' && d.jenis_armada) { var jt = jenisBaku_(d.jenis_armada); if (jt) d.jenis_armada = jt; else e.jenis_armada = 'Pilih jenis armada yang terdaftar'; }
  if (t === 'Sopir' && !lama && !d.nama) e.nama = 'Wajib';
  if (t === 'Pelanggan' && !lama && !d.nama_perusahaan) e.nama_perusahaan = 'Wajib';
  if (t === 'Pelanggan' && d.termin_hari !== undefined && (angka_(d.termin_hari) < 0 || angka_(d.termin_hari) > 180)) e.termin_hari = '0–180 hari';
  if (t === 'Tarif') {
    ['kota_asal', 'kota_tujuan', 'jenis_armada'].forEach(function (k) { if (!lama && !d[k]) e[k] = 'Wajib'; });
    if (d.tarif_standar !== undefined && angka_(d.tarif_standar) <= 0) e.tarif_standar = 'Harus > 0';
  }
  if (t === 'Pengguna') {
    if (!lama && !d.nama) e.nama = 'Wajib';
    if (!lama && !d.peran) e.peran = 'Wajib';
    if (!lama && !d.no_wa && !d.email) e.no_wa = 'Isi No. WA atau email';
    var dup = DB.cari('Pengguna', function (r) { return (!lama || r.id_pengguna !== lama.id_pengguna) && ((d.no_wa && wa62_(r.no_wa) === d.no_wa) || (d.email && String(r.email || '').toLowerCase() === d.email)); });
    if (dup.length) e.no_wa = 'No. WA/email sudah dipakai pengguna lain';
  }
  if (t === 'Akun' && d.kode_akun && !lama && DB.get('Akun', d.kode_akun)) e.kode_akun = 'Kode sudah ada';
  ['exp_STNK', 'exp_KIR', 'exp_pajak', 'exp_SIM'].forEach(function (k) { if (d[k] && !/^\d{4}-\d{2}-\d{2}/.test(d[k])) e[k] = 'Format tanggal YYYY-MM-DD'; });
  if (Object.keys(e).length) throw galat_('VALIDATION', 'Periksa kembali isian.', e);
}

function mstHapus_(ctx) {
  var t = ctx.p.tabel, id = ctx.p.id;
  if (!MST_HAK[t]) throw galat_('VALIDATION', 'Tabel tidak dikenal.');
  var r = DB.get(t, id); if (!r) throw galat_('NOT_FOUND', 'Data tidak ditemukan.');
  if (t === 'Akun' || t === 'Tarif') DB.update(t, r, { aktif: false });
  else DB.update(t, r, { status: 'Nonaktif' });
  if (t === 'Pengguna') cabutSesi_(id);
  audit_(ctx.u, 'nonaktifkan', t, id);
  return { ok: true };
}
function penggunaReset_(ctx) {
  var u = DB.get('Pengguna', ctx.p.id); if (!u) throw galat_('NOT_FOUND', 'Pengguna tidak ditemukan.');
  var sandi = sandiAcak_(10), salt = Utilities.getUuid();
  DB.update('Pengguna', u, { salt: salt, hash_sandi: hashPass_(sandi, salt) });
  cabutSesi_(u.id_pengguna);
  antreLangsung_('RESET_SANDI', { nama: u.nama, no_wa: u.no_wa }, { nama: u.nama, sandi: sandi }, u.id_pengguna);
  audit_(ctx.u, 'reset sandi', 'Pengguna', u.id_pengguna);
  return { ok: true, terkirim: waValid_(u.no_wa), sandi: waValid_(u.no_wa) ? '' : sandi };
}

/* ============================================================
 * PERSETUJUAN OWNER (3.3)
 * mintaSetuju_ membuat permintaan; saat disetujui, aksi asal dijalankan
 * ulang di server dengan ctx.izin = true (tidak bisa dipalsukan klien).
 * ============================================================ */
function mintaSetuju_(ctx, jenis, referensi, nilai, keterangan) {
  if (ctx.izin || ctx.u.r === 'Owner') return false; // Owner / sudah disetujui → lanjut
  var ada = DB.cari('Persetujuan', function (r) { return r.status === 'Menunggu' && r.jenis === jenis && r.referensi === referensi; })[0];
  if (ada) return { perlu_persetujuan: true, id_pst: ada.id_pst, pesan: 'Permintaan persetujuan ' + jenis + ' untuk ' + referensi + ' sudah dikirim dan masih menunggu Owner.' };
  var p = salin_(ctx.p);
  var row = { id_pst: idBaru_('Persetujuan'), jenis: jenis, referensi: referensi, nilai: nilai || 0, keterangan: keterangan || '', aksi: ctx.aksi,
    payload_json: JSON.stringify(p).slice(0, 90000), status: 'Menunggu', id_pemohon: ctx.u.id, waktu: sekarang_() };
  DB.insert('Persetujuan', [row]);
  antreKe_('PERSETUJUAN', ['owner'], { jenis: jenis, referensi: referensi, nilai: rp_(nilai), pemohon: ctx.u.n, keterangan: keterangan || '' }, row.id_pst);
  return { perlu_persetujuan: true, id_pst: row.id_pst, pesan: 'Perlu persetujuan Owner (' + jenis + '). Permintaan sudah dikirim ke Owner.' };
}
function pstPutus_(ctx) {
  var r = DB.get('Persetujuan', ctx.p.id); if (!r) throw galat_('NOT_FOUND', 'Permintaan tidak ditemukan.');
  if (r.status !== 'Menunggu') throw galat_('VALIDATION', 'Permintaan sudah diputuskan.');
  var hasil = null;
  if (ctx.p.setuju) {
    var a = aksi_(r.aksi); if (!a) throw galat_('SERVER', 'Aksi asal tidak dikenal.');
    var pemohon = DB.get('Pengguna', r.id_pemohon) || { id_pengguna: r.id_pemohon, nama: r.id_pemohon, peran: 'Admin' };
    hasil = a.fn({ u: { id: pemohon.id_pengguna, n: pemohon.nama, r: pemohon.peran }, p: JSON.parse(r.payload_json || '{}'), aksi: r.aksi, izin: true });
  }
  DB.update('Persetujuan', r, { status: ctx.p.setuju ? 'Disetujui' : 'Ditolak', id_pemutus: ctx.u.id, waktu_putus: sekarang_(), keterangan: [r.keterangan, ctx.p.catatan].filter(String).join(' · ') });
  audit_(ctx.u, ctx.p.setuju ? 'setujui' : 'tolak', 'Persetujuan', r.id_pst);
  return { ok: true, hasil: hasil };
}

/* ===== Order.gs ===== */
/* ============================================================
 * Order.gs — Order & dispatch: buat/ubah, tarif otomatis, konfirmasi,
 *   penugasan armada & sopir, alur status + StatusLog, batal,
 *   duplikasi, impor massal, perhitungan laba per order.
 * ============================================================ */
function aksiOrder_() {
  var K = KANTOR, AO = ['Owner', 'Admin'];
  return {
    'order.list': { peran: K, cache: 60, fn: orderList_ },
    'order.get': { peran: K, cache: 60, fn: orderGet_ },
    'order.simpan': { peran: AO, tulis: true, fn: orderSimpan_ },
    'order.konfirmasi': { peran: AO, tulis: true, fn: orderKonfirmasi_ },
    'order.opsiTugas': { peran: AO, cache: 30, fn: orderOpsiTugas_ },
    'order.tugaskan': { peran: AO, tulis: true, fn: orderTugaskan_ },
    'order.status': { peran: AO, tulis: true, fn: orderStatusKantor_ },
    'order.batal': { peran: AO, tulis: true, fn: orderBatal_ },
    'order.duplikat': { peran: AO, tulis: true, fn: orderDuplikat_ },
    'order.impor': { peran: AO, tulis: true, fn: orderImpor_ },
    'tarif.cari': { peran: K, cache: 300, fn: function (ctx) { return cariTarif_(ctx.p.asal, ctx.p.tujuan, ctx.p.jenis_armada, ctx.p.jenis_muatan); } }
  };
}

/* ---------- bantu baca */
function namaPelanggan_(id) { var p = DB.get('Pelanggan', id); return p ? p.nama_perusahaan : (id || '-'); }
function orderRingkas_(o) {
  var a = o.id_armada ? DB.get('Armada', o.id_armada) : null, s = o.id_sopir ? DB.get('Sopir', o.id_sopir) : null;
  return {
    no_order: o.no_order, tgl_order: o.tgl_order, status: o.status, id_pelanggan: o.id_pelanggan, pelanggan: namaPelanggan_(o.id_pelanggan),
    kota_asal: o.kota_asal || '', kota_tujuan: o.kota_tujuan || '', id_armada: o.id_armada || '', nopol: a ? a.nopol : '', jenis_armada: o.jenis_armada || (a ? a.jenis : ''),
    id_sopir: o.id_sopir || '', sopir: s ? s.nama : '', jadwal_muat: o.jadwal_muat || '', eta: o.eta || '', berat_ton: o.berat_ton || 0, koli: o.koli || 0,
    tarif_sepakat: o.tarif_sepakat || 0, laba_kotor: o.laba_kotor || 0, margin_pct: o.margin_pct || 0, dokumen_lengkap: o.dokumen_lengkap || 'Tidak',
    no_invoice: o.no_invoice || '', waktu_tiba: o.waktu_tiba || '', waktu_selesai: o.waktu_selesai || '', jenis_muatan: o.jenis_muatan || '', sumber: o.sumber || ''
  };
}
function jejak_(o) { try { return JSON.parse(o.jejak || '[]'); } catch (e) { return []; } }

function orderList_(ctx) {
  var p = ctx.p, q = String(p.q || '').toLowerCase();
  var rows = DB.all('Order');
  if (p.dari || p.sampai) {
    rows = rows.filter(function (o) { return dalamPeriode_(o.tgl_order, p.dari, p.sampai) || ST_AKTIF_GPS.indexOf(o.status) >= 0; });
    if (p.dari && p.dari < tgl_(tambahHari_(new Date(), -85))) { // periode lama → ambil dari Airtable
      var lama = DB.query('Order', "AND(IS_AFTER({tgl_order}, DATEADD(" + fq_(p.dari) + ", -1, 'days')), IS_BEFORE({tgl_order}, DATEADD(" + fq_(p.sampai || tgl_()) + ", 1, 'days')))", { fields: kolomHot_('Order') });
      var ada = petakan_(rows, 'no_order'); lama.forEach(function (o) { if (!ada[o.no_order]) rows.push(o); });
    }
  }
  rows = rows.map(orderRingkas_).filter(function (o) {
    if (p.status && p.status !== 'Semua' && o.status !== p.status) return false;
    if (p.id_pelanggan && o.id_pelanggan !== p.id_pelanggan) return false;
    if (p.id_armada && o.id_armada !== p.id_armada) return false;
    if (q && (o.no_order + ' ' + o.pelanggan + ' ' + o.kota_asal + ' ' + o.kota_tujuan + ' ' + o.nopol + ' ' + o.sopir).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  rows.sort(function (a, b) { return String(b.no_order).localeCompare(String(a.no_order)); });
  return rows;
}

function orderGet_(ctx) {
  var no = ctx.p.no || ctx.p.no_order, o = DB.ambil('Order', no);
  if (!o) throw galat_('NOT_FOUND', 'Order ' + no + ' tidak ditemukan.');
  var penuh = salin_(o);
  if (o._id) { try { var rec = AT.getById('Order', o._id); penuh.rute_ringkas = rec.rute_ringkas || ''; } catch (e) { } }
  delete penuh._id;
  var dok = DB.query('Dokumen', '{no_order}=' + fq_(no), { sort: [{ field: 'waktu', direction: 'asc' }] }).map(function (d) { var x = salin_(d); delete x._id; return x; });
  var biaya = DB.cari('BiayaTrip', function (b) { return b.no_order === no; });
  if (!biaya.length && o.tgl_order && o.tgl_order < tgl_(tambahHari_(new Date(), -85))) biaya = DB.query('BiayaTrip', '{no_order}=' + fq_(no));
  var uj = DB.cari('UangJalan', function (r) { return r.no_order === no; });
  var tarifRow = o.id_tarif ? DB.get('Tarif', o.id_tarif) : null;
  return {
    order: penuh, ringkas: orderRingkas_(o), jejak: jejak_(o),
    pelanggan: DB.get('Pelanggan', o.id_pelanggan), armada: o.id_armada ? armadaRingkas_(DB.get('Armada', o.id_armada) || {}) : null,
    sopir: o.id_sopir ? pilih_(DB.get('Sopir', o.id_sopir) || {}, ['id_sopir', 'nama', 'no_wa', 'exp_SIM']) : null,
    dokumen: dok, cek_dokumen: cekDokumen_(dok), biaya: biaya.map(bersihId_), uang_jalan: uj.map(bersihId_),
    tarif: tarifRow ? bersihId_(tarifRow) : null, posisi: posisiArmada_(o.id_armada),
    link_lacak: linkLacak_(o), invoice: o.no_invoice ? bersihId_(DB.get('Invoice', o.no_invoice) || {}) : null
  };
}
function bersihId_(r) { var x = salin_(r || {}); delete x._id; return x; }
function cekDokumen_(dok) { var ada = {}; dok.forEach(function (d) { ada[d.jenis] = true; }); return DOK_WAJIB.map(function (j) { return { jenis: j, ada: !!ada[j] }; }); }
function linkLacak_(o) { var base = set_('app_url'); return o.token_lacak && base ? base.replace(/\/+$/, '') + '/lacak.html?t=' + o.token_lacak : ''; }

/* ---------- tarif */
function cariTarif_(asal, tujuan, jenis, muatan) {
  asal = String(asal || '').toLowerCase().trim(); tujuan = String(tujuan || '').toLowerCase().trim();
  var kandidat = DB.cari('Tarif', function (t) { return t.aktif !== false && String(t.kota_asal || '').toLowerCase() === asal && String(t.kota_tujuan || '').toLowerCase() === tujuan && (!jenis || t.jenis_armada === jenis); });
  if (muatan) { var pas = kandidat.filter(function (t) { return String(t.jenis_muatan || '').toLowerCase() === String(muatan).toLowerCase(); }); if (pas.length) kandidat = pas; }
  var t = kandidat[0];
  return t ? bersihId_(t) : null;
}

/* ---------- simpan (buat / ubah Draft & Terkonfirmasi) */
var FIELD_ORDER = ['tgl_order', 'id_pelanggan', 'kota_asal', 'kota_tujuan', 'alamat_muat', 'lat_muat', 'lng_muat', 'alamat_bongkar', 'lat_bongkar', 'lng_bongkar',
  'radius_geofence_m', 'jenis_muatan', 'jenis_armada', 'berat_ton', 'koli', 'nilai_barang', 'tarif_sepakat', 'jadwal_muat', 'catatan'];
function orderSimpan_(ctx) {
  var d = ctx.p.data || ctx.p, lama = d.no_order ? DB.ambil('Order', d.no_order) : null;
  if (lama && STATUS.indexOf(lama.status) > 1 && !ctx.p.paksa) throw galat_('VALIDATION', 'Order yang sudah berjalan hanya bisa diubah statusnya.');
  var o = {}; FIELD_ORDER.forEach(function (k) { if (d[k] !== undefined) o[k] = typeof d[k] === 'string' ? d[k].trim() : d[k]; });
  var e = {};
  if (!lama) { wajib_(o, ['id_pelanggan', 'kota_asal', 'kota_tujuan', 'jadwal_muat']); }
  if (o.id_pelanggan && !DB.get('Pelanggan', o.id_pelanggan)) e.id_pelanggan = 'Pelanggan tidak dikenal';
  ['muat', 'bongkar'].forEach(function (x) { var la = o['lat_' + x], ln = o['lng_' + x]; if (la !== undefined && la !== '' && la !== null && !koordinatValid_(la, ln)) e['lat_' + x] = 'Koordinat di luar wilayah Indonesia'; });
  var tglO = o.tgl_order || (lama && lama.tgl_order) || tgl_();
  if (o.jadwal_muat && tgl_(o.jadwal_muat) < String(tglO).slice(0, 10)) e.jadwal_muat = 'Jadwal muat ≥ tanggal order';
  if (o.berat_ton !== undefined && o.berat_ton !== '' && angka_(o.berat_ton) < 0) e.berat_ton = 'Tidak boleh negatif';
  if (Object.keys(e).length) throw galat_('VALIDATION', 'Periksa kembali isian order.', e);
  var basis = Object.assign({}, lama || {}, o);
  var tarif = cariTarif_(basis.kota_asal, basis.kota_tujuan, basis.jenis_armada, basis.jenis_muatan);
  if (tarif) { o.id_tarif = tarif.id_tarif; o.tarif_standar = tarif.tarif_standar; if (o.tarif_sepakat === undefined || o.tarif_sepakat === '' || (!lama && !angka_(o.tarif_sepakat))) o.tarif_sepakat = tarif.tarif_standar; }
  if (o.tarif_sepakat !== undefined && angka_(o.tarif_sepakat) <= 0 && !tarif) throw galat_('VALIDATION', 'Tarif belum ada di master untuk rute ini. Isi tarif sepakat.', { tarif_sepakat: 'Wajib (> 0)' });
  if (!basis.radius_geofence_m) o.radius_geofence_m = Number(set_('radius_geofence_m', '300'));
  var hasil;
  if (lama) {
    var patch = {}; Object.keys(o).forEach(function (k) { if (String(lama[k] === undefined ? '' : lama[k]) !== String(o[k])) patch[k] = o[k]; });
    if (Object.keys(patch).length) {
      if (patch.tarif_sepakat !== undefined) Object.assign(patch, hitungLaba_(Object.assign({}, lama, patch)));
      DB.update('Order', lama, patch); audit_(ctx.u, 'ubah', 'Order', lama.no_order, null, patch);
    }
    hasil = lama;
  } else {
    o.no_order = nomorBaru_('ORD'); o.tgl_order = tglO; o.status = 'Draft'; o.sumber = d.sumber || 'Kantor'; o.dibuat_oleh = ctx.u.id;
    o.dokumen_lengkap = 'Tidak'; o.jejak = JSON.stringify([{ s: 'Draft', t: sekarang_(), src: 'Admin', oleh: ctx.u.n }]);
    Object.assign(o, hitungLaba_(o));
    hasil = DB.insert('Order', [o])[0];
    audit_(ctx.u, 'buat', 'Order', o.no_order, null, o);
    if (d.id_armada || d.id_sopir) tugaskanInti_(ctx, hasil, d.id_armada, d.id_sopir, true);
    if (d.konfirmasi) { var k = orderKonfirmasi_({ u: ctx.u, p: { no: hasil.no_order }, aksi: 'order.konfirmasi', izin: ctx.izin }); if (k && k.perlu_persetujuan) return Object.assign(orderRingkas_(hasil), k); }
  }
  return orderRingkas_(hasil);
}

/* ---------- konfirmasi */
function orderKonfirmasi_(ctx) {
  var o = DB.ambil('Order', ctx.p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  if (o.status !== 'Draft') throw galat_('VALIDATION', 'Hanya order Draft yang bisa dikonfirmasi.');
  if (!angka_(o.tarif_sepakat)) throw galat_('VALIDATION', 'Tarif sepakat belum diisi.');
  var std = angka_(o.tarif_standar), batas = angka_(set_('batas_diskon_pct', '10'));
  if (std && angka_(o.tarif_sepakat) < std * (1 - batas / 100)) {
    var pst = mintaSetuju_(ctx, 'Diskon', o.no_order, std - angka_(o.tarif_sepakat), 'Tarif ' + rp_(o.tarif_sepakat) + ' (standar ' + rp_(std) + ', diskon ' + Math.round((1 - angka_(o.tarif_sepakat) / std) * 100) + '%)');
    if (pst) return pst;
  }
  var eta = o.eta;
  if (o.jadwal_muat && !eta) { var tr = o.id_tarif ? DB.get('Tarif', o.id_tarif) : null; var jam = tr ? angka_(tr.estimasi_jam) : 0; if (jam) eta = new Date(new Date(o.jadwal_muat).getTime() + (jam + 2) * 3600e3).toISOString(); }
  var patch = { status: 'Terkonfirmasi', token_lacak: o.token_lacak || acak_(24), eta: eta || null };
  patch.jejak = JSON.stringify(jejak_(o).concat([{ s: 'Terkonfirmasi', t: sekarang_(), src: 'Admin', oleh: ctx.u.n }]));
  DB.update('Order', o, patch);
  logStatus_(ctx, o, 'Terkonfirmasi', {}, 'Admin');
  var pel = DB.get('Pelanggan', o.id_pelanggan);
  antreKe_('ORDER_KONFIRMASI', [orangPelanggan_(pel)], varsOrder_(o), o.no_order);
  antreJob_('SJ_PDF', o.no_order);
  if (o.id_sopir) notifTugas_(o);
  audit_(ctx.u, 'konfirmasi', 'Order', o.no_order);
  return orderRingkas_(o);
}

/* ---------- penugasan */
function dokArmadaBerlaku_(a, tgl) { tgl = tgl || tgl_(); return ['exp_STNK', 'exp_KIR', 'exp_pajak'].filter(function (k) { return a[k] && String(a[k]).slice(0, 10) < tgl; }); }
function bentrok_(jenis, id, jadwal, kecualiNo) {
  var hari = String(jadwal || '').slice(0, 10);
  return DB.cari('Order', function (o) {
    if (o.no_order === kecualiNo || o[jenis] !== id) return false;
    if (ST_AKTIF_GPS.indexOf(o.status) >= 0) return true;
    if (o.status === 'Terkonfirmasi' || o.status === 'Draft') return String(o.jadwal_muat || '').slice(0, 10) === hari;
    return false;
  }).map(function (o) { return o.no_order; });
}
function orderOpsiTugas_(ctx) {
  var jadwal = ctx.p.jadwal || sekarang_(), hari = String(jadwal).slice(0, 10), no = ctx.p.no || '';
  var armada = DB.all('Armada').filter(function (a) { return a.status !== 'Nonaktif'; }).map(function (a) {
    var exp = dokArmadaBerlaku_(a, hari), b = bentrok_('id_armada', a.id_armada, jadwal, no), alasan = [];
    if (a.status === 'Servis') alasan.push('Sedang servis');
    if (exp.length) alasan.push(exp.map(function (k) { return k.replace('exp_', ''); }).join('/') + ' kedaluwarsa');
    if (ctx.p.jenis_armada && a.jenis !== ctx.p.jenis_armada) alasan.push('Jenis ' + a.jenis);
    return { id_armada: a.id_armada, nopol: a.nopol, jenis: a.jenis, kapasitas_ton: a.kapasitas_ton, status: a.status, id_sopir_default: a.id_sopir_default,
      boleh: a.status !== 'Servis' && !exp.length, bentrok: b, alasan: alasan.join(' · ') };
  });
  var sopir = DB.all('Sopir').filter(function (s) { return s.status !== 'Nonaktif'; }).map(function (s) {
    var exp = s.exp_SIM && String(s.exp_SIM).slice(0, 10) < hari, b = bentrok_('id_sopir', s.id_sopir, jadwal, no);
    return { id_sopir: s.id_sopir, nama: s.nama, status: s.status, boleh: !exp && s.status === 'Aktif', bentrok: b, alasan: exp ? 'SIM kedaluwarsa' : (s.status !== 'Aktif' ? s.status : '') };
  });
  return { armada: armada, sopir: sopir };
}
function orderTugaskan_(ctx) {
  var o = DB.ambil('Order', ctx.p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  if (['Draft', 'Terkonfirmasi', 'Menuju Lokasi Muat'].indexOf(o.status) < 0) throw galat_('VALIDATION', 'Penugasan hanya untuk order Draft/Terkonfirmasi.');
  var w = tugaskanInti_(ctx, o, ctx.p.id_armada, ctx.p.id_sopir, ctx.p.abaikan);
  return Object.assign(orderRingkas_(o), { peringatan: w });
}
function tugaskanInti_(ctx, o, idA, idS, abaikan) {
  var a = idA ? DB.get('Armada', idA) : null, s = idS ? DB.get('Sopir', idS) : null, hari = String(o.jadwal_muat || tgl_()).slice(0, 10), w = [];
  if (idA && !a) throw galat_('VALIDATION', 'Armada tidak dikenal.');
  if (idS && !s) throw galat_('VALIDATION', 'Sopir tidak dikenal.');
  if (a) { if (a.status === 'Servis' || a.status === 'Nonaktif') throw galat_('VALIDATION', 'Armada ' + a.nopol + ' berstatus ' + a.status + '.'); var exp = dokArmadaBerlaku_(a, hari); if (exp.length) throw galat_('VALIDATION', 'Dokumen kendaraan ' + a.nopol + ' kedaluwarsa: ' + exp.join(', ').replace(/exp_/g, '')); }
  if (s) { if (s.status !== 'Aktif') throw galat_('VALIDATION', 'Sopir ' + s.nama + ' berstatus ' + s.status + '.'); if (s.exp_SIM && String(s.exp_SIM).slice(0, 10) < hari) throw galat_('VALIDATION', 'SIM ' + s.nama + ' kedaluwarsa.'); }
  if (a) { var b = bentrok_('id_armada', a.id_armada, o.jadwal_muat, o.no_order); if (b.length) w.push('Armada ' + a.nopol + ' juga terjadwal di ' + b.join(', ')); }
  if (s) { var b2 = bentrok_('id_sopir', s.id_sopir, o.jadwal_muat, o.no_order); if (b2.length) w.push('Sopir ' + s.nama + ' juga terjadwal di ' + b2.join(', ')); }
  if (w.length && !abaikan) throw galat_('BENTROK', w.join('. ') + '. Simpan tetap?', { bentrok: w });
  var patch = {}, sopirBaru = idS && idS !== o.id_sopir;
  if (idA) { patch.id_armada = idA; if (!o.jenis_armada) patch.jenis_armada = a.jenis; }
  if (idS) patch.id_sopir = idS;
  if (!Object.keys(patch).length) return w;
  DB.update('Order', o, patch);
  if (a && o.status !== 'Draft' && a.status === 'Tersedia') DB.update('Armada', a, { status: 'Bertugas' });
  if (sopirBaru && o.status !== 'Draft') notifTugas_(o);
  audit_(ctx.u, 'tugaskan', 'Order', o.no_order, null, patch);
  return w;
}
function notifTugas_(o) {
  var s = DB.get('Sopir', o.id_sopir); if (!s) return;
  antreKe_('TUGAS_BARU', [{ nama: s.nama, no_wa: s.no_wa, kanal: ['WA'] }], varsOrder_(o), o.no_order);
}

/* ---------- status (inti bersama kantor, sopir, geofence) */
function orderStatusKantor_(ctx) {
  var o = DB.ambil('Order', ctx.p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  return orderRingkas_(ubahStatus_(ctx, o, ctx.p.status, { alasan: ctx.p.alasan, lat: ctx.p.lat, lng: ctx.p.lng, sumber: 'Admin' }));
}
function ubahStatus_(ctx, o, baru, info) {
  info = info || {};
  var iLama = STATUS.indexOf(o.status), iBaru = STATUS.indexOf(baru), mundur = iBaru < iLama;
  if (iBaru < 0) throw galat_('VALIDATION', 'Status tidak dikenal.');
  if (o.status === ST_BATAL) throw galat_('VALIDATION', 'Order sudah dibatalkan.');
  if (['Ditagih', 'Lunas'].indexOf(baru) >= 0 && !info.sistem) throw galat_('VALIDATION', 'Status Ditagih/Lunas diatur otomatis dari invoice.');
  if (baru === 'Terkonfirmasi' && o.status === 'Draft' && !info.sistem) throw galat_('VALIDATION', 'Gunakan tombol "Konfirmasi Order".');
  if (iBaru === iLama) return o;
  if (mundur) {
    if (info.sumber !== 'Admin' || ['Owner', 'Admin'].indexOf(ctx.u.r) < 0) throw galat_('VALIDATION', 'Status hanya bisa maju berurutan.');
    if (!bersih_(info.alasan)) throw galat_('VALIDATION', 'Alasan wajib diisi untuk memundurkan status.', { alasan: 'Wajib' });
  } else if (iBaru !== iLama + 1 && !info.sistem) throw galat_('VALIDATION', 'Status harus berurutan: berikutnya "' + STATUS[iLama + 1] + '".');
  if (baru === 'Menuju Lokasi Muat' && (!o.id_armada || !o.id_sopir)) throw galat_('VALIDATION', 'Tugaskan armada & sopir terlebih dahulu.');
  var patch = {}, waktu = info.waktu || sekarang_();
  if (baru === 'Selesai (POD)' && !mundur) {
    var dok = DB.query('Dokumen', '{no_order}=' + fq_(o.no_order), { fields: ['jenis'] }), cek = cekDokumen_(dok), kurang = cek.filter(function (c) { return !c.ada; }).map(function (c) { return c.jenis; });
    if (kurang.length) throw galat_('DOK_KURANG', 'Dokumen POD belum lengkap: ' + kurang.join(', ') + '.', { kurang: kurang });
    patch.dokumen_lengkap = 'Ya'; patch.waktu_selesai = waktu;
    try { var pts = titikGpsOrder_(o); if (pts.length > 1) { patch.rute_ringkas = enkodePolyline_(padatkanRute_(pts)); patch.jarak_tempuh_km = panjangRuteKm_(pts); } } catch (e) { console.warn('rute: ' + e.message); }
  }
  if (baru === 'Tiba/Bongkar' && !mundur) patch.waktu_tiba = waktu;
  patch.status = baru;
  patch.jejak = JSON.stringify(jejak_(o).concat([{ s: baru, t: waktu, lat: info.lat || null, lng: info.lng || null, src: info.sumber || 'Tombol', oleh: ctx.u ? ctx.u.n : 'Sistem', cat: info.alasan || '' }]));
  DB.update('Order', o, patch);
  logStatus_(ctx, o, baru, info, info.sumber || 'Tombol', waktu);
  /* efek samping */
  var a = o.id_armada ? DB.get('Armada', o.id_armada) : null;
  if (!mundur) {
    var pel = DB.get('Pelanggan', o.id_pelanggan), v = varsOrder_(o);
    if (baru === 'Menuju Lokasi Muat') { if (a && a.status !== 'Bertugas') DB.update('Armada', a, { status: 'Bertugas' }); v.status = 'armada menuju lokasi muat'; antreKe_('BERANGKAT', [orangPelanggan_(pel)], v, o.no_order); }
    if (baru === 'Dalam Perjalanan') { v.status = 'muatan selesai dimuat, dalam perjalanan ke ' + (o.kota_tujuan || 'tujuan'); antreKe_('BERANGKAT', [orangPelanggan_(pel)], v, o.no_order); }
    if (baru === 'Tiba/Bongkar') { v.jam = jam_(waktu); antreKe_('TIBA_BONGKAR', [orangPelanggan_(pel), 'admin'], v, o.no_order); }
    if (baru === 'Selesai (POD)') {
      if (a && a.status === 'Bertugas' && !DB.cari('Order', function (x) { return x.id_armada === a.id_armada && x.no_order !== o.no_order && ST_AKTIF_GPS.indexOf(x.status) >= 0; }).length) DB.update('Armada', a, { status: 'Tersedia' });
      antreJob_('POD_PDF', o.no_order);
      var ttd = dok.filter(function (d) { return d.jenis === 'TTD Penerima'; })[0];
      v.penerima = (info.penerima || (ttd && ttd.nama_penerima) || 'penerima'); v.jam = tglJamId_(waktu); v.link_pod = '{PDF:POD:' + o.no_order + '}';
      antreKe_('POD_SELESAI', [orangPelanggan_(pel), 'admin', 'keuangan'], v, o.no_order, { lampiran: 'POD:' + o.no_order });
      CacheService.getScriptCache().remove('pos_ord_' + o.id_armada);
    }
  }
  return o;
}
function logStatus_(ctx, o, status, info, sumber, waktu) {
  DB.insert('StatusLog', [{ id_log: 'LOG-' + uuid_().slice(0, 10), no_order: o.no_order, status: status, waktu: waktu || sekarang_(), lat: info.lat || null, lng: info.lng || null,
    sumber: sumber, id_pengguna: ctx.u ? ctx.u.id : 'sistem', catatan: info.alasan || '' }]);
}

function orderBatal_(ctx) {
  var o = DB.ambil('Order', ctx.p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  if (['Ditagih', 'Lunas'].indexOf(o.status) >= 0) throw galat_('VALIDATION', 'Order sudah ditagih. Batalkan invoice terlebih dahulu.');
  if (o.status === ST_BATAL) return orderRingkas_(o);
  wajib_(ctx.p, ['alasan']);
  if (STATUS.indexOf(o.status) >= STATUS.indexOf('Dalam Perjalanan')) { var pst = mintaSetuju_(ctx, 'Batal Order', o.no_order, o.tarif_sepakat, ctx.p.alasan); if (pst) return pst; }
  DB.update('Order', o, { status: ST_BATAL, jejak: JSON.stringify(jejak_(o).concat([{ s: ST_BATAL, t: sekarang_(), src: 'Admin', oleh: ctx.u.n, cat: ctx.p.alasan }])) });
  logStatus_(ctx, o, ST_BATAL, { alasan: ctx.p.alasan }, 'Admin');
  var a = o.id_armada ? DB.get('Armada', o.id_armada) : null;
  if (a && a.status === 'Bertugas' && !DB.cari('Order', function (x) { return x.id_armada === a.id_armada && x.no_order !== o.no_order && ST_AKTIF_GPS.indexOf(x.status) >= 0; }).length) DB.update('Armada', a, { status: 'Tersedia' });
  audit_(ctx.u, 'batal', 'Order', o.no_order, null, { alasan: ctx.p.alasan });
  return orderRingkas_(o);
}
function orderDuplikat_(ctx) {
  var o = DB.ambil('Order', ctx.p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  var d = pilih_(o, FIELD_ORDER); d.tgl_order = tgl_(); d.sumber = 'Duplikat';
  d.jadwal_muat = ctx.p.jadwal_muat || new Date(Date.now() + 86400e3).toISOString();
  if (ctx.p.ikut_armada) { d.id_armada = o.id_armada; d.id_sopir = o.id_sopir; }
  return orderSimpan_({ u: ctx.u, p: { data: d }, aksi: 'order.simpan' });
}
function orderImpor_(ctx) {
  var rows = ctx.p.rows || [], dry = !!ctx.p.dryRun, hasil = { dibuat: 0, gagal: [], pratinjau: [] };
  if (rows.length > 200) throw galat_('VALIDATION', 'Maksimal 200 baris per impor.');
  var pel = DB.all('Pelanggan');
  rows.forEach(function (r, i) {
    var cari = String(r.id_pelanggan || r.pelanggan || '').toLowerCase().trim();
    var p = pel.filter(function (x) { return x.id_pelanggan.toLowerCase() === cari || String(x.nama_perusahaan || '').toLowerCase() === cari; })[0];
    var masalah = [];
    if (!p) masalah.push('pelanggan "' + (r.pelanggan || r.id_pelanggan || '') + '" tidak dikenal');
    if (!r.kota_asal || !r.kota_tujuan) masalah.push('kota asal/tujuan kosong');
    var jadwal = r.jadwal_muat ? new Date(r.jadwal_muat) : null; if (!jadwal || isNaN(jadwal)) masalah.push('jadwal_muat tidak valid');
    if (masalah.length) { hasil.gagal.push({ baris: i + 2, masalah: masalah.join(', ') }); return; }
    var d = { id_pelanggan: p.id_pelanggan, kota_asal: r.kota_asal, kota_tujuan: r.kota_tujuan, alamat_muat: r.alamat_muat || '', alamat_bongkar: r.alamat_bongkar || '',
      jenis_muatan: r.jenis_muatan || '', jenis_armada: r.jenis_armada || '', berat_ton: angka_(r.berat_ton), koli: angka_(r.koli), nilai_barang: angka_(r.nilai_barang),
      tarif_sepakat: angka_(r.tarif_sepakat) || '', jadwal_muat: jadwal.toISOString(), catatan: r.catatan || '', sumber: 'Impor' };
    if (dry) { var t = cariTarif_(d.kota_asal, d.kota_tujuan, d.jenis_armada, d.jenis_muatan); hasil.pratinjau.push({ baris: i + 2, pelanggan: p.nama_perusahaan, rute: d.kota_asal + ' → ' + d.kota_tujuan, tarif: d.tarif_sepakat || (t ? t.tarif_standar : 0) }); return; }
    try { orderSimpan_({ u: ctx.u, p: { data: d }, aksi: 'order.simpan' }); hasil.dibuat++; } catch (e) { hasil.gagal.push({ baris: i + 2, masalah: e.message }); }
  });
  return hasil;
}

/* ---------- laba per order (F-BYA-04) */
function hitungLaba_(o) {
  var uj = o.no_order ? DB.cari('UangJalan', function (r) { return r.no_order === o.no_order; }) : [];
  var ujBeri = jumlah_(uj, 'nominal_diberikan'), direkon = uj.length > 0 && uj.every(function (r) { return r.status === 'Direkonsiliasi'; });
  var biaya = o.no_order ? jumlah_(DB.cari('BiayaTrip', function (r) { return r.no_order === o.no_order && r.status === 'Disetujui'; }), 'nominal') : 0;
  var beban = direkon ? biaya : Math.max(ujBeri, biaya), tarif = angka_(o.tarif_sepakat);
  return { total_uang_jalan: ujBeri, total_biaya_trip: biaya, laba_kotor: tarif - beban, margin_pct: tarif ? Math.round((tarif - beban) / tarif * 1000) / 10 : 0 };
}
function perbaruiLaba_(noOrder) { var o = DB.ambil('Order', noOrder); if (!o) return; var l = hitungLaba_(o); if (l.laba_kotor !== o.laba_kotor || l.total_biaya_trip !== o.total_biaya_trip || l.total_uang_jalan !== o.total_uang_jalan) DB.update('Order', o, l); }

/* Variabel template notifikasi untuk order */
function varsOrder_(o) {
  var a = o.id_armada ? DB.get('Armada', o.id_armada) : null, s = o.id_sopir ? DB.get('Sopir', o.id_sopir) : null, pel = DB.get('Pelanggan', o.id_pelanggan);
  return { no_order: o.no_order, rute: (o.kota_asal || '') + ' → ' + (o.kota_tujuan || ''), jadwal: tglJamId_(o.jadwal_muat), alamat_muat: o.alamat_muat || o.kota_asal || '',
    nopol: a ? a.nopol : '-', sopir: s ? String(s.nama).split(' ')[0] : '-', link_lacak: linkLacak_(o), nama: pel ? (pel.nama_kontak || pel.nama_perusahaan) : '' };
}
function orangPelanggan_(p) { if (!p) return null; return { nama: p.nama_kontak || p.nama_perusahaan, no_wa: p.no_wa, email: p.email, kanal: (p.opsi_notif && p.opsi_notif.length) ? p.opsi_notif : ['WA', 'Email'] }; }

/* ===== Sopir.gs ===== */
/* ============================================================
 * Sopir.gs — Aplikasi sopir: daftar tugas, ubah status + geofence,
 *   kirim GPS (interval & offline-sync), unggah dokumen/POD/TTD,
 *   catat biaya trip, ringkasan uang jalan.
 * ============================================================ */
function aksiSopir_() {
  var SP = ['Sopir'], SEMUA = ['Owner', 'Admin', 'Sopir'];
  return {
    'sopir.tugas': { peran: SP, cache: 60, fn: sopirTugas_ },
    'sopir.status': { peran: SP, tulis: true, fn: sopirStatus_ },
    'gps.kirim': { peran: SP, tulis: true, kunci: false, fn: gpsKirim_ },
    'dok.unggah': { peran: SEMUA, tulis: true, kunci: false, fn: dokUnggah_ },
    'biaya.catat': { peran: SP, tulis: true, kunci: false, fn: biayaCatat_ },
    'sopir.biaya': { peran: SP, cache: 60, fn: function (ctx) { return DB.cari('BiayaTrip', function (b) { return b.id_sopir === ctx.u.s; }).map(bersihId_).sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }); } }
  };
}

function orderMilikSopir_(ctx, no) {
  var o = DB.ambil('Order', no);
  if (!o || o.id_sopir !== ctx.u.s) throw galat_('FORBIDDEN', 'Order ini bukan tugas Anda.');
  return o;
}

function sopirTugas_(ctx) {
  var sid = ctx.u.s, hariIni = tgl_();
  var rows = DB.cari('Order', function (o) {
    if (o.id_sopir !== sid) return false;
    if (['Terkonfirmasi'].concat(ST_AKTIF_GPS).indexOf(o.status) >= 0) return true;
    return o.status === 'Selesai (POD)' && String(o.waktu_selesai || '').slice(0, 10) >= tgl_(tambahHari_(new Date(), -1));
  });
  rows.sort(function (a, b) {
    var aa = ST_AKTIF_GPS.indexOf(a.status) >= 0 ? 0 : (a.status === 'Terkonfirmasi' ? 1 : 2), bb = ST_AKTIF_GPS.indexOf(b.status) >= 0 ? 0 : (b.status === 'Terkonfirmasi' ? 1 : 2);
    return aa - bb || String(a.jadwal_muat || '').localeCompare(String(b.jadwal_muat || ''));
  });
  var tugas = rows.map(function (o) {
    var pel = DB.get('Pelanggan', o.id_pelanggan) || {}, a = o.id_armada ? DB.get('Armada', o.id_armada) : null;
    var uj = DB.cari('UangJalan', function (r) { return r.no_order === o.no_order; }), by = DB.cari('BiayaTrip', function (b) { return b.no_order === o.no_order; });
    var diterima = jumlah_(uj, 'nominal_diberikan'), terpakai = jumlah_(by.filter(function (b) { return b.status !== 'Ditolak'; }), 'nominal');
    var ada = String(o.dok_ada || '').split(',');
    return Object.assign(orderRingkas_(o), {
      alamat_muat: o.alamat_muat || '', lat_muat: o.lat_muat || null, lng_muat: o.lng_muat || null,
      alamat_bongkar: o.alamat_bongkar || '', lat_bongkar: o.lat_bongkar || null, lng_bongkar: o.lng_bongkar || null,
      radius: o.radius_geofence_m || 300, catatan: o.catatan || '', kontak: pel.nama_kontak || '', kontak_wa: pel.no_wa || '',
      nopol: a ? a.nopol : '', jejak: jejak_(o), cek_dokumen: DOK_WAJIB.map(function (j) { return { jenis: j, ada: ada.indexOf(j) >= 0 }; }),
      uang_jalan: { diterima: diterima, terpakai: terpakai, sisa: diterima - terpakai },
      berikut: STATUS[STATUS.indexOf(o.status) + 1] || ''
    });
  });
  return { tugas: tugas, hari_ini: hariIni, interval_menit: Number(set_('interval_gps_menit', '30')) };
}

/* ---------- ubah status oleh sopir (+ geofence F-DRV-03) */
function sopirStatus_(ctx) {
  var p = ctx.p, o = orderMilikSopir_(ctx, p.no);
  if (ST_SOPIR.indexOf(p.status) < 0) throw galat_('VALIDATION', 'Status tidak boleh diubah dari aplikasi sopir.');
  if (o.status === p.status) return { ok: true, order: orderRingkas_(o), sama: true };
  var cek = null;
  if (p.status === 'Proses Muat' || p.status === 'Tiba/Bongkar') {
    var x = p.status === 'Proses Muat' ? 'muat' : 'bongkar', la = Number(o['lat_' + x]), ln = Number(o['lng_' + x]), r = Number(o.radius_geofence_m || set_('radius_geofence_m', '300'));
    if (la && ln && p.lat && p.lng) {
      var jarak = Math.round(haversine_(Number(p.lat), Number(p.lng), la, ln));
      cek = { jarak: jarak, radius: r, di_dalam: jarak <= r };
      if (!cek.di_dalam && !bersih_(p.alasan)) throw galat_('GEOFENCE', 'Anda berada ' + jarak + ' m dari titik ' + x + ' (radius ' + r + ' m). Tulis alasan untuk melanjutkan.', { jarak: jarak, radius: r });
    }
  }
  ubahStatus_(ctx, o, p.status, { lat: p.lat, lng: p.lng, alasan: p.alasan, sumber: 'Tombol', waktu: p.waktu, penerima: p.penerima });
  if (cek && !cek.di_dalam) {
    var s = DB.get('Sopir', o.id_sopir);
    antreKe_('DI_LUAR_GEOFENCE', ['admin'], { sopir: s ? s.nama : ctx.u.n, status: p.status, no_order: o.no_order, jarak: cek.jarak, alasan: p.alasan }, o.no_order);
    lembarTambah_('GeofenceEvent', [[sekarang_(), o.no_order, o.id_armada, 'Tombol di luar radius (' + p.status + ')', cek.jarak]]);
  }
  if (p.lat && p.lng) catatTitik_([{ lat: p.lat, lng: p.lng, acc: p.akurasi, t: p.waktu || sekarang_(), src: 'Status', no: o.no_order, bat: p.baterai }], o.id_armada, ctx.u.s);
  return { ok: true, order: orderRingkas_(o), geofence: cek };
}

/* ---------- GPS (F-GPS-01..05). Tidak memakai lock global: posisi per armada di cache. */
function gpsKirim_(ctx) {
  var titik = (ctx.p.titik || []).filter(function (t) { return koordinatValid_(t.lat, t.lng); }).slice(-200);
  var aktif = DB.cari('Order', function (o) { return o.id_sopir === ctx.u.s && ST_AKTIF_GPS.indexOf(o.status) >= 0; });
  var o = aktif[0], idA = o ? o.id_armada : ((DB.get('Sopir', ctx.u.s) || {}).id_armada_default || '');
  if (titik.length && idA) {
    titik.forEach(function (t) { if (!t.no && o) t.no = o.no_order; });
    catatTitik_(titik, idA, ctx.u.s);
    if (o) geofenceCek_(ctx, o, titik[titik.length - 1]);
  }
  return { aktif: !!o, no_order: o ? o.no_order : '', interval_menit: Number(set_('interval_gps_menit', '30')), diterima: titik.length };
}
function catatTitik_(titik, idA, idS) {
  var now = sekarang_(), akhir = titik[titik.length - 1];
  var rows = titik.map(function (t) { return [now, t.t || now, idA, t.no || '', Number(t.lat), Number(t.lng), Math.round(Number(t.acc) || 0), Math.round(Number(t.spd) || 0), t.src || 'Interval', t.bat === undefined || t.bat === null ? '' : Math.round(Number(t.bat))]; });
  var perBulan = {}; rows.forEach(function (r) { var b = fmt_(new Date(r[1]), 'yyyy_MM'); (perBulan[b] = perBulan[b] || []).push(r); });
  Object.keys(perBulan).forEach(function (b) { lembarTambah_('LogGPS_' + b, perBulan[b]); });
  var pos = { id_armada: idA, id_sopir: idS, no_order: akhir.no || '', lat: Number(akhir.lat), lng: Number(akhir.lng), akurasi_m: Math.round(Number(akhir.acc) || 0),
    kecepatan_kmh: Math.round(Number(akhir.spd) || 0), waktu_kirim: akhir.t || now, baterai_pct: akhir.bat === undefined ? null : Math.round(Number(akhir.bat)) };
  var c = CacheService.getScriptCache(), lama = c.get('pos_' + idA);
  if (lama) { try { if (JSON.parse(lama).waktu_kirim > pos.waktu_kirim) return; } catch (e) { } }
  c.put('pos_' + idA, JSON.stringify(pos), 21600);
  try { AT.upsert('PosisiTerkini', [pos], ['id_armada']); } catch (e) { console.warn('PosisiTerkini: ' + e.message); }
}
function posisiArmada_(idA) {
  if (!idA) return null;
  var c = CacheService.getScriptCache(), v = c.get('pos_' + idA);
  if (v) return JSON.parse(v);
  return semuaPosisi_()[idA] || null;          // cache kosong (mis. > 6 jam) → isi dari PosisiTerkini
}
function semuaPosisi_() {
  var ids = DB.all('Armada').map(function (a) { return a.id_armada; }), c = CacheService.getScriptCache();
  var m = c.getAll(ids.map(function (i) { return 'pos_' + i; })), out = {}, kurang = [];
  ids.forEach(function (i) { var v = m['pos_' + i]; if (v) out[i] = JSON.parse(v); else kurang.push(i); });
  if (kurang.length && AT.siap() && !c.get('pos_muat')) { // cache kosong (mis. setelah 6 jam) → isi dari Airtable sekali
    c.put('pos_muat', '1', 600);
    try { AT.list('PosisiTerkini', {}).forEach(function (p) { if (!out[p.id_armada]) { delete p._id; out[p.id_armada] = p; c.put('pos_' + p.id_armada, JSON.stringify(p), 21600); } }); } catch (e) { }
  }
  return out;
}
function geofenceCek_(ctx, o, t) {
  var r = Number(o.radius_geofence_m || 300), c = CacheService.getScriptCache(), k = 'gf_' + o.no_order, st = JSON.parse(c.get(k) || '{}'), ev = [];
  ['muat', 'bongkar'].forEach(function (x) {
    var la = Number(o['lat_' + x]), ln = Number(o['lng_' + x]); if (!la || !ln) return;
    var jarak = Math.round(haversine_(Number(t.lat), Number(t.lng), la, ln)), dalam = jarak <= r;
    if (dalam && !st[x]) ev.push(['Masuk ' + (x === 'muat' ? 'Muat' : 'Bongkar'), jarak]);
    if (!dalam && st[x] && x === 'muat') ev.push(['Keluar Muat', jarak]);
    st[x] = dalam;
  });
  c.put(k, JSON.stringify(st), 21600);
  if (!ev.length) return;
  lembarTambah_('GeofenceEvent', ev.map(function (e) { return [sekarang_(), o.no_order, o.id_armada, e[0], e[1]]; }));
  var masukBongkar = ev.some(function (e) { return e[0] === 'Masuk Bongkar'; });
  if (masukBongkar && o.status === 'Dalam Perjalanan' && set_('geofence_auto', 'on') === 'on') {
    kunci_(function () { var segar = DB.ambil('Order', o.no_order); if (segar.status === 'Dalam Perjalanan') ubahStatus_(ctx, segar, 'Tiba/Bongkar', { lat: t.lat, lng: t.lng, sumber: 'Geofence', waktu: t.t }); });
  }
}

/* ---------- Dokumen & POD (F-DRV-04/05, F-DOC-01) */
function dokUnggah_(ctx) {
  var p = ctx.p, o = ctx.u.r === 'Sopir' ? orderMilikSopir_(ctx, p.no) : DB.ambil('Order', p.no);
  if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  if (JENIS_DOK.indexOf(p.jenis) < 0 || p.jenis === 'POD PDF' || p.jenis === 'SJ Sistem') throw galat_('VALIDATION', 'Jenis dokumen tidak valid.');
  if (!p.data) throw galat_('VALIDATION', 'Berkas kosong.');
  if (p.jenis === 'TTD Penerima' && !bersih_(p.nama_penerima)) throw galat_('VALIDATION', 'Nama penerima wajib.', { nama_penerima: 'Wajib' });
  var publik = ['Foto Bongkar', 'TTD Penerima'].indexOf(p.jenis) >= 0;
  var f = simpanBerkas_('FOLDER_DOKUMEN', jalurBulan_(o.no_order), o.no_order + '_' + p.jenis.replace(/\W+/g, '-') + '_' + fmt_(new Date(), 'HHmmss'), p.data, publik);
  var row = { id_dok: 'DOK-' + uuid_().slice(0, 10), no_order: o.no_order, jenis: p.jenis, url_drive: f.url, id_file_drive: f.id, nama_penerima: bersih_(p.nama_penerima, 80),
    waktu: p.waktu || sekarang_(), lat: p.lat || null, lng: p.lng || null, id_pengunggah: ctx.u.id, publik: publik };
  return kunci_(function () {
    DB.insert('Dokumen', [row]);
    var segar = DB.ambil('Order', o.no_order), ada = String(segar.dok_ada || '').split(',').filter(String);
    if (ada.indexOf(p.jenis) < 0) ada.push(p.jenis);
    var lengkap = DOK_WAJIB.every(function (j) { return ada.indexOf(j) >= 0; }) ? 'Ya' : 'Tidak';
    DB.update('Order', segar, { dok_ada: ada.join(','), dokumen_lengkap: lengkap });
    if (p.lat && p.lng && ctx.u.r === 'Sopir') catatTitik_([{ lat: p.lat, lng: p.lng, t: row.waktu, src: 'Status', no: o.no_order }], segar.id_armada, ctx.u.s);
    var out = bersihId_(row); out.dokumen_lengkap = lengkap; out.dok_ada = ada; return out;
  });
}

/* ---------- Biaya trip (F-DRV-06, F-BYA-02) */
function biayaCatat_(ctx) {
  var p = ctx.p, o = orderMilikSopir_(ctx, p.no);
  if (KATEGORI_BIAYA.indexOf(p.kategori) < 0) throw galat_('VALIDATION', 'Kategori tidak valid.', { kategori: 'Pilih kategori' });
  if (angka_(p.nominal) <= 0) throw galat_('VALIDATION', 'Nominal harus lebih dari 0.', { nominal: 'Harus > 0' });
  var f = p.data ? simpanBerkas_('FOLDER_STRUK', jalurBulan_(o.no_order), o.no_order + '_' + p.kategori + '_' + fmt_(new Date(), 'HHmmss'), p.data, false) : { url: '', id: '' };
  var row = { id_biaya: 'BYA-' + uuid_().slice(0, 10), no_order: o.no_order, id_sopir: ctx.u.s, kategori: p.kategori, nominal: Math.round(angka_(p.nominal)),
    url_struk: f.url, id_file_drive: f.id, waktu: p.waktu || sekarang_(), lat: p.lat || null, lng: p.lng || null, status: 'Menunggu', keterangan: bersih_(p.keterangan, 200) };
  return kunci_(function () {
    DB.insert('BiayaTrip', [row]);
    if (p.lat && p.lng) catatTitik_([{ lat: p.lat, lng: p.lng, t: row.waktu, src: 'Status', no: o.no_order }], o.id_armada, ctx.u.s);
    setProp_('BIAYA_BARU', String(Number(prop_('BIAYA_BARU', '0')) + 1));
    return bersihId_(row);
  });
}

/* ---------- Drive */
function jalurBulan_(no) { var d = new Date(); return [fmt_(d, 'yyyy'), fmt_(d, 'MM'), no].filter(String); }
function folderJalur_(akarProp, jalur) {
  var id = prop_(akarProp); if (!id) throw galat_('CONFIG', 'Folder Drive belum dibuat. Jalankan setupAppEnvironment.');
  var c = CacheService.getScriptCache(), kunciC = 'fld_' + akarProp + '_' + jalur.join('/'), hit = c.get(kunciC);
  if (hit) { try { return DriveApp.getFolderById(hit); } catch (e) { } }
  var f = DriveApp.getFolderById(id);
  jalur.forEach(function (nama) { var it = f.getFoldersByName(nama); f = it.hasNext() ? it.next() : f.createFolder(nama); });
  c.put(kunciC, f.getId(), 21600);
  return f;
}
function simpanBerkas_(akarProp, jalur, nama, dataUrl, publik) {
  if (_MODE_CONTOH && _BERKAS_CONTOH) return _BERKAS_CONTOH;   // data contoh: satu berkas foto dipakai bersama
  var m = String(dataUrl).match(/^data:([\w\/+.-]+);base64,(.+)$/), mime = m ? m[1] : 'image/jpeg', b64 = m ? m[2] : String(dataUrl);
  if (['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].indexOf(mime) < 0) throw galat_('VALIDATION', 'Format berkas harus JPG, PNG, atau PDF.');
  if (b64.length > 7 * 1024 * 1024) throw galat_('VALIDATION', 'Berkas terlalu besar (maks. ±5 MB).');
  var ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' }[mime];
  var file = folderJalur_(akarProp, jalur).createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, nama + ext));
  if (publik) { try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { console.warn('share: ' + e.message); } }
  var hasilB = { id: file.getId(), url: 'https://drive.google.com/file/d/' + file.getId() + '/view' };
  if (_MODE_CONTOH) _BERKAS_CONTOH = hasilB;
  return hasilB;
}
function urlGambar_(idFile, lebar) { return idFile ? 'https://drive.google.com/thumbnail?id=' + idFile + '&sz=w' + (lebar || 1000) : ''; }

/* ===== Keuangan.gs ===== */
/* ============================================================
 * Keuangan.gs — Uang jalan, verifikasi biaya trip, rekonsiliasi,
 *   buku kas/bank (saldo berjalan), transaksi manual & biaya armada,
 *   tutup buku bulanan.
 * Catatan akuntansi: kas bergerak saat uang jalan diberikan (keluar),
 * saat rekonsiliasi (sisa masuk / kekurangan keluar), pembayaran
 * pelanggan (masuk), dan transaksi manual. Biaya trip yang disetujui
 * menjadi beban order (laba), bukan kas keluar kedua kali.
 * ============================================================ */
function aksiKeuangan_() {
  var KO = ['Owner', 'Keuangan'], K = KANTOR;
  return {
    'uj.list': { peran: K, cache: 60, fn: ujList_ },
    'uj.beri': { peran: KO, tulis: true, fn: ujBeri_ },
    'uj.rekonsiliasi': { peran: KO, tulis: true, fn: ujRekonsiliasi_ },
    'biaya.list': { peran: K, cache: 60, fn: biayaList_ },
    'biaya.verifikasi': { peran: KO, tulis: true, fn: biayaVerifikasi_ },
    'kas.list': { peran: KO, cache: 60, fn: kasList_ },
    'kas.manual': { peran: KO, tulis: true, fn: kasManual_ },
    'kas.hapus': { peran: KO, tulis: true, fn: kasHapus_ },
    'kas.tutupBuku': { peran: KO, tulis: true, fn: function (ctx) { var p = periode_(ctx.p.periode); setProp_('TUTUP_' + p, '1'); audit_(ctx.u, 'tutup buku', 'Kas', p); return { periode: p, tutup: true }; } },
    'kas.bukaBuku': { peran: ['Owner'], tulis: true, fn: function (ctx) { var p = periode_(ctx.p.periode); delProp_('TUTUP_' + p); audit_(ctx.u, 'buka buku', 'Kas', p); return { periode: p, tutup: false }; } },
    'kas.statusBuku': { peran: KO, fn: function () { var o = {}; Object.keys(PROPS.getProperties()).forEach(function (k) { if (k.indexOf('TUTUP_') === 0) o[k.slice(6)] = true; }); return o; } }
  };
}
function periode_(p) { if (!/^\d{4}-\d{2}$/.test(String(p || ''))) throw galat_('VALIDATION', 'Periode harus yyyy-MM.'); return p; }
function cekTutup_(tgl) { var p = String(tgl || tgl_()).slice(0, 7); if (prop_('TUTUP_' + p) === '1') throw galat_('TUTUP_BUKU', 'Periode ' + p + ' sudah ditutup. Minta Owner membuka kembali.'); }

/* ---------- kas inti */
function catatKas_(ctx, k) {
  var tgl = String(k.tgl || tgl_()).slice(0, 10); cekTutup_(tgl);
  var akun = DB.get('Akun', k.kode_akun); if (!akun) throw galat_('VALIDATION', 'Akun kas/bank ' + k.kode_akun + ' tidak ditemukan.', { kode_akun: 'Tidak dikenal' });
  if (['Kas', 'Bank'].indexOf(akun.tipe) < 0) throw galat_('VALIDATION', 'Akun ' + akun.nama_akun + ' bukan akun kas/bank.');
  var nominal = Math.round(angka_(k.nominal)); if (nominal <= 0) throw galat_('VALIDATION', 'Nominal harus lebih dari 0.', { nominal: 'Harus > 0' });
  var row = { id_transaksi: 'KAS-' + fmt_(new Date(), 'yyMMdd') + '-' + uuid_().slice(0, 6).toUpperCase(), tgl: tgl, kode_akun: k.kode_akun, kode_akun_lawan: k.kode_akun_lawan || '',
    jenis: k.jenis, nominal: nominal, referensi_tipe: k.referensi_tipe || 'Manual', referensi_id: k.referensi_id || '', keterangan: bersih_(k.keterangan, 200), id_pencatat: ctx.u ? ctx.u.id : 'sistem', dihapus: false };
  DB.insert('Kas', [row]);
  DB.update('Akun', akun, { saldo_terkini: angka_(akun.saldo_terkini) + (k.jenis === 'Masuk' ? nominal : -nominal) });
  return row;
}

/* ---------- uang jalan (F-BYA-01) */
function ujList_(ctx) {
  var uj = DB.all('UangJalan').map(function (r) {
    var o = DB.get('Order', r.no_order) || {}, s = DB.get('Sopir', r.id_sopir) || {};
    var by = DB.cari('BiayaTrip', function (b) { return b.no_order === r.no_order; });
    var ver = jumlah_(by.filter(function (b) { return b.status === 'Disetujui'; }), 'nominal');
    return Object.assign(bersihId_(r), { sopir: s.nama || '', rute: (o.kota_asal || '') + ' → ' + (o.kota_tujuan || ''), status_order: o.status || '',
      biaya_terverifikasi: ver, biaya_menunggu: by.filter(function (b) { return b.status === 'Menunggu'; }).length, selisih_sementara: angka_(r.nominal_diberikan) - ver });
  }).sort(function (a, b) { return a.tgl_serah < b.tgl_serah ? 1 : -1; });
  var punya = {}; DB.all('UangJalan').forEach(function (r) { punya[r.no_order] = 1; });
  var perlu = DB.cari('Order', function (o) { return !punya[o.no_order] && ['Terkonfirmasi'].concat(ST_AKTIF_GPS).indexOf(o.status) >= 0; }).map(function (o) {
    var t = o.id_tarif ? DB.get('Tarif', o.id_tarif) : null;
    return Object.assign(orderRingkas_(o), { uang_jalan_standar: t ? angka_(t.uang_jalan_standar) : 0 });
  });
  return { daftar: uj, perlu: perlu };
}
function ujBeri_(ctx) {
  var p = ctx.p, o = DB.ambil('Order', p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  if (!o.id_sopir) throw galat_('VALIDATION', 'Order belum memiliki sopir.');
  if ([ST_BATAL, 'Draft'].indexOf(o.status) >= 0) throw galat_('VALIDATION', 'Order belum terkonfirmasi.');
  var t = o.id_tarif ? DB.get('Tarif', o.id_tarif) : null, std = t ? angka_(t.uang_jalan_standar) : 0, nominal = Math.round(angka_(p.nominal || std));
  if (nominal <= 0) throw galat_('VALIDATION', 'Nominal uang jalan harus > 0.', { nominal: 'Harus > 0' });
  if (std && nominal > std) { var pst = mintaSetuju_(ctx, 'Uang Jalan', o.no_order, nominal, 'Uang jalan ' + rp_(nominal) + ' di atas standar ' + rp_(std)); if (pst) return pst; }
  var akun = p.kode_akun || (p.metode === 'Transfer' ? '1-201' : '1-101');
  var row = { id_uj: 'UJ-' + o.no_order.slice(4) + '-' + (DB.cari('UangJalan', function (r) { return r.no_order === o.no_order; }).length + 1), no_order: o.no_order, id_sopir: o.id_sopir,
    nominal_diberikan: nominal, tgl_serah: p.tgl_serah || sekarang_(), metode: p.metode || 'Tunai', status: 'Diberikan', kode_akun: akun };
  catatKas_(ctx, { tgl: String(row.tgl_serah).slice(0, 10), kode_akun: akun, kode_akun_lawan: '1-102', jenis: 'Keluar', nominal: nominal, referensi_tipe: 'UangJalan', referensi_id: row.id_uj, keterangan: 'Uang jalan ' + o.no_order });
  DB.insert('UangJalan', [row]);
  perbaruiLaba_(o.no_order);
  audit_(ctx.u, 'beri uang jalan', 'UangJalan', row.id_uj, null, row);
  return bersihId_(row);
}
function ujRekonsiliasi_(ctx) {
  var uj = DB.get('UangJalan', ctx.p.id); if (!uj) throw galat_('NOT_FOUND', 'Uang jalan tidak ditemukan.');
  if (uj.status === 'Direkonsiliasi') throw galat_('VALIDATION', 'Sudah direkonsiliasi.');
  var o = DB.ambil('Order', uj.no_order) || {};
  if (STATUS.indexOf(o.status) < STATUS.indexOf('Tiba/Bongkar')) throw galat_('VALIDATION', 'Rekonsiliasi dilakukan setelah trip tiba/selesai.');
  var by = DB.cari('BiayaTrip', function (b) { return b.no_order === uj.no_order; });
  if (by.some(function (b) { return b.status === 'Menunggu'; })) throw galat_('VALIDATION', 'Masih ada biaya trip yang menunggu verifikasi.');
  var semuaUj = DB.cari('UangJalan', function (r) { return r.no_order === uj.no_order && r.status !== 'Direkonsiliasi'; });
  var diberikan = jumlah_(semuaUj, 'nominal_diberikan'), ver = jumlah_(by.filter(function (b) { return b.status === 'Disetujui'; }), 'nominal'), selisih = diberikan - ver;
  if (selisih !== 0) catatKas_(ctx, { kode_akun: uj.kode_akun || '1-101', kode_akun_lawan: '1-102', jenis: selisih > 0 ? 'Masuk' : 'Keluar', nominal: Math.abs(selisih),
    referensi_tipe: 'Rekonsiliasi', referensi_id: uj.id_uj, keterangan: (selisih > 0 ? 'Sisa uang jalan dikembalikan ' : 'Kekurangan uang jalan dibayar ') + uj.no_order });
  var waktu = sekarang_();
  DB.updateBanyak('UangJalan', semuaUj.map(function (r, i) { return { row: r, patch: { status: 'Direkonsiliasi', total_biaya_terverifikasi: i === 0 ? ver : 0, selisih: i === 0 ? selisih : 0, tgl_rekonsiliasi: waktu } }; }));
  perbaruiLaba_(uj.no_order);
  audit_(ctx.u, 'rekonsiliasi', 'UangJalan', uj.id_uj, null, { diberikan: diberikan, terverifikasi: ver, selisih: selisih });
  return { id_uj: uj.id_uj, diberikan: diberikan, terverifikasi: ver, selisih: selisih };
}

/* ---------- biaya trip (F-BYA-02) */
function biayaList_(ctx) {
  var st = ctx.p.status || 'Menunggu', q = String(ctx.p.q || '').toLowerCase();
  return DB.cari('BiayaTrip', function (b) { return st === 'Semua' || b.status === st; }).map(function (b) {
    var o = DB.get('Order', b.no_order) || {}, s = DB.get('Sopir', b.id_sopir) || {}, a = o.id_armada ? DB.get('Armada', o.id_armada) || {} : {};
    return Object.assign(bersihId_(b), { sopir: s.nama || '', nopol: a.nopol || '', jenis_armada: a.jenis || '', rute: (o.kota_asal || '') + ' → ' + (o.kota_tujuan || ''), thumb: urlGambar_(b.id_file_drive, 400) });
  }).filter(function (b) { return !q || (b.no_order + ' ' + b.sopir + ' ' + b.nopol).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
}
function biayaVerifikasi_(ctx) {
  var ids = ctx.p.ids || (ctx.p.id ? [ctx.p.id] : []), setuju = !!ctx.p.setuju;
  if (!setuju && !bersih_(ctx.p.alasan)) throw galat_('VALIDATION', 'Alasan penolakan wajib diisi.', { alasan: 'Wajib' });
  var rows = ids.map(function (id) { return DB.get('BiayaTrip', id); }).filter(function (r) { return r && r.status === 'Menunggu'; });
  if (!rows.length) throw galat_('VALIDATION', 'Tidak ada biaya yang menunggu verifikasi.');
  DB.updateBanyak('BiayaTrip', rows.map(function (r) { return { row: r, patch: { status: setuju ? 'Disetujui' : 'Ditolak', alasan_tolak: setuju ? '' : bersih_(ctx.p.alasan, 200), id_verifikator: ctx.u.id } }; }));
  var orders = {}; rows.forEach(function (r) { orders[r.no_order] = 1; });
  Object.keys(orders).forEach(perbaruiLaba_);
  audit_(ctx.u, setuju ? 'setujui biaya' : 'tolak biaya', 'BiayaTrip', ids.join(','));
  return { diproses: rows.length };
}

/* ---------- buku kas (F-BUK-01..05) */
function kasList_(ctx) {
  var p = ctx.p, dari = p.dari || fmt_(new Date(), 'yyyy-MM') + '-01', sampai = p.sampai || tgl_();
  var akunKas = DB.all('Akun').filter(function (a) { return ['Kas', 'Bank'].indexOf(a.tipe) >= 0 && a.aktif !== false; });
  var formula = "AND(NOT({dihapus}), IS_AFTER({tgl}, DATEADD(" + fq_(dari) + ", -1, 'days'))" + (p.kode_akun ? ', {kode_akun}=' + fq_(p.kode_akun) : '') + ')';
  var sejak = DB.query('Kas', formula, { sort: [{ field: 'tgl', direction: 'asc' }] });
  var ringkas = akunKas.map(function (a) {
    var milik = sejak.filter(function (k) { return k.kode_akun === a.kode_akun; });
    var net = milik.reduce(function (s, k) { return s + (k.jenis === 'Masuk' ? 1 : -1) * angka_(k.nominal); }, 0);
    var periode = milik.filter(function (k) { return String(k.tgl) <= sampai; });
    return { kode_akun: a.kode_akun, nama_akun: a.nama_akun, tipe: a.tipe, saldo_terkini: angka_(a.saldo_terkini), saldo_awal_periode: angka_(a.saldo_terkini) - net,
      masuk: jumlah_(periode.filter(function (k) { return k.jenis === 'Masuk'; }), 'nominal'), keluar: jumlah_(periode.filter(function (k) { return k.jenis === 'Keluar'; }), 'nominal') };
  }).filter(function (r) { return !p.kode_akun || r.kode_akun === p.kode_akun; });
  var saldo = {}; ringkas.forEach(function (r) { saldo[r.kode_akun] = r.saldo_awal_periode; });
  var akunNama = petakan_(DB.all('Akun'), 'kode_akun');
  var rows = sejak.filter(function (k) { return String(k.tgl) <= sampai; }).map(function (k) {
    saldo[k.kode_akun] = (saldo[k.kode_akun] || 0) + (k.jenis === 'Masuk' ? 1 : -1) * angka_(k.nominal);
    var x = bersihId_(k); x.saldo_berjalan = saldo[k.kode_akun]; x.nama_akun = (akunNama[k.kode_akun] || {}).nama_akun || k.kode_akun; x.nama_lawan = (akunNama[k.kode_akun_lawan] || {}).nama_akun || ''; return x;
  });
  return { dari: dari, sampai: sampai, akun: ringkas, transaksi: rows, tutup: prop_('TUTUP_' + dari.slice(0, 7)) === '1' };
}
function kasManual_(ctx) {
  var p = ctx.p;
  wajib_(p, ['tgl', 'kode_akun', 'jenis', 'nominal', 'keterangan']);
  if (['Masuk', 'Keluar'].indexOf(p.jenis) < 0) throw galat_('VALIDATION', 'Jenis harus Masuk/Keluar.');
  if (p.kode_akun_lawan && !DB.get('Akun', p.kode_akun_lawan)) throw galat_('VALIDATION', 'Akun kategori tidak dikenal.', { kode_akun_lawan: 'Tidak dikenal' });
  var tipe = p.id_armada ? 'Armada' : 'Manual';
  if (p.id_armada && !DB.get('Armada', p.id_armada)) throw galat_('VALIDATION', 'Armada tidak dikenal.');
  var row = catatKas_(ctx, { tgl: p.tgl, kode_akun: p.kode_akun, kode_akun_lawan: p.kode_akun_lawan, jenis: p.jenis, nominal: p.nominal, referensi_tipe: tipe, referensi_id: p.id_armada || '', keterangan: p.keterangan });
  audit_(ctx.u, 'kas manual', 'Kas', row.id_transaksi, null, row);
  return bersihId_(row);
}
function kasHapus_(ctx) {
  var h = DB.query('Kas', '{id_transaksi}=' + fq_(ctx.p.id), { maxRecords: 1 }), k = h[0];
  if (!k || k.dihapus) throw galat_('NOT_FOUND', 'Transaksi tidak ditemukan.');
  if (k.referensi_tipe !== 'Manual' && k.referensi_tipe !== 'Armada') throw galat_('VALIDATION', 'Transaksi otomatis tidak bisa dihapus. Batalkan sumbernya (invoice/uang jalan).');
  cekTutup_(k.tgl);
  var pst = mintaSetuju_(ctx, 'Hapus Kas', k.id_transaksi, k.nominal, ctx.p.alasan || k.keterangan); if (pst) return pst;
  DB.update('Kas', k, { dihapus: true });
  var akun = DB.get('Akun', k.kode_akun);
  if (akun) DB.update('Akun', akun, { saldo_terkini: angka_(akun.saldo_terkini) - (k.jenis === 'Masuk' ? 1 : -1) * angka_(k.nominal) });
  audit_(ctx.u, 'hapus kas', 'Kas', k.id_transaksi, bersihId_(k), null);
  return { ok: true };
}

/* ===== Invoice.gs ===== */
/* ============================================================
 * Invoice.gs — Penagihan & piutang: daftar siap ditagih, invoice
 *   multi-order (diskon & PPN opsional), kirim WA/Email 1 klik,
 *   pembayaran parsial/lunas + kwitansi ber-QR, batal (Owner).
 * ============================================================ */
function aksiInvoice_() {
  var KO = ['Owner', 'Keuangan'];
  return {
    'inv.siap': { peran: KO, cache: 60, fn: invSiap_ },
    'inv.list': { peran: KANTOR, cache: 60, fn: invList_ },
    'inv.get': { peran: KO, cache: 60, fn: invGet_ },
    'inv.buat': { peran: KO, tulis: true, fn: invBuat_ },
    'inv.kirim': { peran: KO, tulis: true, fn: invKirim_ },
    'inv.batal': { peran: ['Owner'], tulis: true, fn: invBatal_ },
    'inv.bayar': { peran: KO, tulis: true, kunci: false, fn: invBayar_ },
    'inv.pdf': { peran: KO, tulis: true, kunci: false, fn: function (ctx) { return { url: pastikanPdf_('INV', ctx.p.no, true) }; } }
  };
}

function invSiap_() {
  var grup = {};
  DB.cari('Order', function (o) { return o.status === 'Selesai (POD)' && !o.no_invoice; }).forEach(function (o) {
    var g = grup[o.id_pelanggan] = grup[o.id_pelanggan] || { id_pelanggan: o.id_pelanggan, pelanggan: namaPelanggan_(o.id_pelanggan), termin_hari: angka_((DB.get('Pelanggan', o.id_pelanggan) || {}).termin_hari), orders: [], total: 0 };
    g.orders.push(orderRingkas_(o)); g.total += angka_(o.tarif_sepakat);
  });
  return Object.keys(grup).map(function (k) { return grup[k]; }).sort(function (a, b) { return b.total - a.total; });
}
function invRingkas_(i) {
  var x = bersihId_(i); x.pelanggan = namaPelanggan_(i.id_pelanggan);
  x.orders = String(i.daftar_order || '').split(',').filter(String);
  x.lewat_hari = ['Lunas', 'Batal'].indexOf(i.status) < 0 && i.jatuh_tempo ? selisihHari_(new Date(), i.jatuh_tempo) : 0;
  x.link_verifikasi = linkVerifikasi_(i.no_invoice, i.kode_verifikasi);
  return x;
}
function invList_(ctx) {
  var p = ctx.p, q = String(p.q || '').toLowerCase();
  return DB.all('Invoice').map(invRingkas_).filter(function (i) {
    if (p.status && p.status !== 'Semua' && i.status !== p.status) return false;
    if (p.id_pelanggan && i.id_pelanggan !== p.id_pelanggan) return false;
    if (q && (i.no_invoice + ' ' + i.pelanggan).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) { return String(b.no_invoice).localeCompare(String(a.no_invoice)); });
}
function invGet_(ctx) {
  var i = DB.ambil('Invoice', ctx.p.no); if (!i) throw galat_('NOT_FOUND', 'Invoice tidak ditemukan.');
  var orders = String(i.daftar_order || '').split(',').filter(String).map(function (no) { var o = DB.ambil('Order', no); return o ? orderRingkas_(o) : { no_order: no }; });
  var bayar = DB.query('Pembayaran', '{no_invoice}=' + fq_(i.no_invoice), { sort: [{ field: 'tgl_bayar', direction: 'asc' }] }).map(function (b) { var x = bersihId_(b); x.link_verifikasi = linkVerifikasi_(b.no_kwitansi, b.kode_verifikasi); return x; });
  return { invoice: invRingkas_(i), orders: orders, pembayaran: bayar, pelanggan: bersihId_(DB.get('Pelanggan', i.id_pelanggan) || {}), rekening: set_('rekening_bank') };
}
function linkVerifikasi_(nomor, kode) { var b = set_('app_url'); return nomor && kode && b ? b.replace(/\/+$/, '') + '/#/verifikasi/' + encodeURIComponent(nomor + '.' + kode) : ''; }

function invBuat_(ctx) {
  var p = ctx.p, pel = DB.get('Pelanggan', p.id_pelanggan); if (!pel) throw galat_('VALIDATION', 'Pelanggan tidak dikenal.');
  var nos = (p.orders || []).filter(String); if (!nos.length) throw galat_('VALIDATION', 'Pilih minimal satu order.');
  var orders = nos.map(function (no) {
    var o = DB.ambil('Order', no);
    if (!o) throw galat_('VALIDATION', 'Order ' + no + ' tidak ditemukan.');
    if (o.id_pelanggan !== pel.id_pelanggan) throw galat_('VALIDATION', 'Order ' + no + ' bukan milik pelanggan ini.');
    if (o.status !== 'Selesai (POD)' || o.no_invoice) throw galat_('VALIDATION', 'Order ' + no + ' belum siap ditagih (harus Selesai (POD) & belum ber-invoice).');
    if (o.dokumen_lengkap !== 'Ya') throw galat_('VALIDATION', 'POD order ' + no + ' belum lengkap.');
    return o;
  });
  var subtotal = jumlah_(orders, 'tarif_sepakat'), diskon = Math.round(angka_(p.diskon)), ppnPct = angka_(p.ppn_pct === undefined ? set_('ppn_default_pct', '0') : p.ppn_pct);
  if (diskon < 0 || diskon > subtotal) throw galat_('VALIDATION', 'Diskon tidak valid.', { diskon: '0 s.d. subtotal' });
  var dasar = subtotal - diskon, ppn = Math.round(dasar * ppnPct / 100), total = dasar + ppn, hari = tgl_(), tempo = tgl_(tambahHari_(new Date(), angka_(pel.termin_hari)));
  if (p.jatuh_tempo) { if (String(p.jatuh_tempo) < hari) throw galat_('VALIDATION', 'Jatuh tempo ≥ tanggal terbit.', { jatuh_tempo: 'Tidak boleh sebelum hari ini' }); tempo = String(p.jatuh_tempo).slice(0, 10); }
  var no = nomorBaru_('INV');
  var inv = { no_invoice: no, id_pelanggan: pel.id_pelanggan, daftar_order: nos.join(','), tgl_terbit: hari, jatuh_tempo: tempo, subtotal: subtotal, diskon: diskon, ppn_pct: ppnPct, ppn: ppn,
    total: total, total_dibayar: 0, sisa: total, status: p.kirim ? 'Terkirim' : 'Belum Ditagih', kode_verifikasi: kodeVerifikasi_(no), dibuat_oleh: ctx.u.id, catatan: bersih_(p.catatan, 500) };
  DB.insert('Invoice', [inv]);
  DB.updateBanyak('Order', orders.map(function (o) { return { row: o, patch: { status: 'Ditagih', no_invoice: no, jejak: JSON.stringify(jejak_(o).concat([{ s: 'Ditagih', t: sekarang_(), src: 'Sistem', oleh: ctx.u.n, cat: no }])) } }; }));
  if (p.kirim) antreInvoice_(inv, pel); else antreJob_('INV_PDF', no);
  audit_(ctx.u, 'buat invoice', 'Invoice', no, null, { orders: nos, total: total });
  return invRingkas_(inv);
}
function antreInvoice_(inv, pel) {
  antreKe_('INVOICE_TERBIT', [orangPelanggan_(pel)], { no_invoice: inv.no_invoice, total: rp_(inv.total), jatuh_tempo: tglId_(inv.jatuh_tempo), rekening: set_('rekening_bank'),
    nama: pel.nama_kontak || pel.nama_perusahaan, link_pdf: '{PDF:INV:' + inv.no_invoice + '}' }, inv.no_invoice, { lampiran: 'INV:' + inv.no_invoice });
}
function invKirim_(ctx) {
  var i = DB.ambil('Invoice', ctx.p.no); if (!i) throw galat_('NOT_FOUND', 'Invoice tidak ditemukan.');
  if (i.status === 'Batal' || i.status === 'Lunas') throw galat_('VALIDATION', 'Invoice ' + i.status + '.');
  if (i.status === 'Belum Ditagih') DB.update('Invoice', i, { status: 'Terkirim' });
  antreInvoice_(i, DB.get('Pelanggan', i.id_pelanggan));
  audit_(ctx.u, 'kirim invoice', 'Invoice', i.no_invoice);
  return invRingkas_(i);
}
function invBatal_(ctx) {
  var i = DB.ambil('Invoice', ctx.p.no); if (!i) throw galat_('NOT_FOUND', 'Invoice tidak ditemukan.');
  if (i.status === 'Batal') return invRingkas_(i);
  if (angka_(i.total_dibayar) > 0) throw galat_('VALIDATION', 'Invoice sudah menerima pembayaran, tidak bisa dibatalkan.');
  wajib_(ctx.p, ['alasan']);
  DB.update('Invoice', i, { status: 'Batal', catatan: [i.catatan, 'Batal: ' + ctx.p.alasan].filter(String).join(' · ') });
  var daftar = String(i.daftar_order || '').split(',').filter(String).map(function (no) { return DB.ambil('Order', no); }).filter(Boolean);
  DB.updateBanyak('Order', daftar.map(function (o) { return { row: o, patch: { status: 'Selesai (POD)', no_invoice: '' } }; }));
  audit_(ctx.u, 'batal invoice', 'Invoice', i.no_invoice, null, { alasan: ctx.p.alasan });
  return invRingkas_(i);
}
function invBayar_(ctx) {
  var p = ctx.p;
  wajib_(p, ['no', 'nominal', 'tgl', 'metode']);
  var bukti = p.bukti ? simpanBerkas_('FOLDER_BUKTI', [fmt_(new Date(), 'yyyy'), fmt_(new Date(), 'MM')], 'Bukti_' + p.no + '_' + fmt_(new Date(), 'HHmmss'), p.bukti, false) : { url: '' };
  return kunci_(function () {
    var i = DB.ambil('Invoice', p.no); if (!i) throw galat_('NOT_FOUND', 'Invoice tidak ditemukan.');
    if (['Batal', 'Lunas'].indexOf(i.status) >= 0) throw galat_('VALIDATION', 'Invoice ' + i.status + '.');
    var nominal = Math.round(angka_(p.nominal)), sisa = angka_(i.sisa);
    if (nominal <= 0) throw galat_('VALIDATION', 'Nominal harus > 0.', { nominal: 'Harus > 0' });
    if (nominal > sisa) throw galat_('VALIDATION', 'Nominal melebihi sisa tagihan ' + rp_(sisa) + '.', { nominal: 'Maks. ' + rp_(sisa) });
    if (String(p.tgl) < String(i.tgl_terbit)) throw galat_('VALIDATION', 'Tanggal bayar sebelum tanggal invoice.', { tgl: 'Periksa tanggal' });
    var akun = p.kode_akun || (p.metode === 'Tunai' ? '1-101' : '1-201');
    var kw = nomorBaru_('KW'), id = 'BYR-' + uuid_().slice(0, 8).toUpperCase();
    var row = { id_bayar: id, no_invoice: i.no_invoice, id_pelanggan: i.id_pelanggan, tgl_bayar: String(p.tgl).slice(0, 10), nominal: nominal, metode: p.metode, kode_akun: akun,
      url_bukti: bukti.url, id_pencatat: ctx.u.id, no_kwitansi: kw, kode_verifikasi: kodeVerifikasi_(kw) };
    catatKas_(ctx, { tgl: row.tgl_bayar, kode_akun: akun, kode_akun_lawan: '1-301', jenis: 'Masuk', nominal: nominal, referensi_tipe: 'Pembayaran', referensi_id: kw, keterangan: 'Pembayaran ' + i.no_invoice + ' (' + namaPelanggan_(i.id_pelanggan) + ')' });
    DB.insert('Pembayaran', [row]);
    var dibayar = angka_(i.total_dibayar) + nominal, sisaBaru = angka_(i.total) - dibayar, status = sisaBaru <= 0 ? 'Lunas' : 'Sebagian';
    DB.update('Invoice', i, { total_dibayar: dibayar, sisa: sisaBaru, status: status });
    if (status === 'Lunas') {
      var daftar = String(i.daftar_order || '').split(',').filter(String).map(function (no) { return DB.ambil('Order', no); }).filter(Boolean);
      DB.updateBanyak('Order', daftar.map(function (o) { return { row: o, patch: { status: 'Lunas', jejak: JSON.stringify(jejak_(o).concat([{ s: 'Lunas', t: sekarang_(), src: 'Sistem', oleh: ctx.u.n, cat: kw }])) } }; }));
    }
    var pel = DB.get('Pelanggan', i.id_pelanggan);
    antreKe_('BAYAR_DITERIMA', [orangPelanggan_(pel)], { nominal: rp_(nominal), no_invoice: i.no_invoice, sisa: rp_(sisaBaru), no_kwitansi: kw, nama: pel ? (pel.nama_kontak || pel.nama_perusahaan) : '',
      link_kwitansi: '{PDF:KW:' + kw + '}' }, kw, { lampiran: 'KW:' + kw });
    audit_(ctx.u, 'catat pembayaran', 'Pembayaran', id, null, row);
    var out = bersihId_(row); out.status_invoice = status; out.sisa = sisaBaru; out.link_verifikasi = linkVerifikasi_(kw, row.kode_verifikasi);
    return out;
  });
}

/* ===== Dokumen.gs ===== */
/* ============================================================
 * Dokumen.gs — PDF otomatis dari template HTML: Surat Jalan, Bukti
 *   Serah Terima (POD), Invoice, Kwitansi — ber-QR verifikasi HMAC.
 *   Dibuat di antrean (bukan di jalur respons), disimpan di Drive.
 * ============================================================ */
function pastikanPdf_(jenis, nomor, paksa) {
  if (jenis === 'INV') {
    var i = DB.ambil('Invoice', nomor); if (!i) throw galat_('NOT_FOUND', 'Invoice ' + nomor + ' tidak ditemukan.');
    if (i.url_pdf && !paksa) return i.url_pdf;
    var f = buatPdf_(htmlInvoice_(i), 'FOLDER_INVOICE', [fmt_(new Date(), 'yyyy'), fmt_(new Date(), 'MM')], i.no_invoice, true);
    kunci_(function () { DB.update('Invoice', DB.ambil('Invoice', nomor), { url_pdf: f.url, id_file_pdf: f.id }); });
    return f.url;
  }
  if (jenis === 'KW') {
    var b = DB.query('Pembayaran', '{no_kwitansi}=' + fq_(nomor), { maxRecords: 1 })[0]; if (!b) throw galat_('NOT_FOUND', 'Kwitansi tidak ditemukan.');
    if (b.url_kwitansi_pdf && !paksa) return b.url_kwitansi_pdf;
    var fk = buatPdf_(htmlKwitansi_(b), 'FOLDER_KWITANSI', [fmt_(new Date(), 'yyyy'), fmt_(new Date(), 'MM')], nomor, true);
    kunci_(function () { DB.update('Pembayaran', b, { url_kwitansi_pdf: fk.url }); });
    return fk.url;
  }
  var o = DB.ambil('Order', nomor); if (!o) throw galat_('NOT_FOUND', 'Order ' + nomor + ' tidak ditemukan.');
  var jenisDok = jenis === 'POD' ? 'POD PDF' : 'SJ Sistem';
  var dok = DB.query('Dokumen', '{no_order}=' + fq_(nomor));
  var ada = dok.filter(function (d) { return d.jenis === jenisDok; })[0];
  if (ada && !paksa) return ada.url_drive;
  var html = jenis === 'POD' ? htmlPod_(o, dok) : htmlSuratJalan_(o);
  var fo = buatPdf_(html, 'FOLDER_DOKUMEN', [fmt_(new Date(o.tgl_order || new Date()), 'yyyy'), fmt_(new Date(o.tgl_order || new Date()), 'MM'), nomor], (jenis === 'POD' ? 'POD_' : 'SJ_') + nomor, jenis === 'POD');
  kunci_(function () {
    if (ada) DB.update('Dokumen', ada, { url_drive: fo.url, id_file_drive: fo.id, waktu: sekarang_() });
    else DB.insert('Dokumen', [{ id_dok: 'DOK-' + uuid_().slice(0, 10), no_order: nomor, jenis: jenisDok, url_drive: fo.url, id_file_drive: fo.id, waktu: sekarang_(), id_pengunggah: 'sistem', publik: jenis === 'POD' }]);
  });
  return fo.url;
}
function buatPdf_(html, akar, jalur, nama, publik) {
  var blob = Utilities.newBlob(html, 'text/html', nama + '.html').getAs('application/pdf').setName(nama + '.pdf');
  var file = folderJalur_(akar, jalur).createFile(blob);
  if (publik) { try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { } }
  return { id: file.getId(), url: 'https://drive.google.com/file/d/' + file.getId() + '/view' };
}

/* ---------- bagian bersama */
function esc_(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function qrDataUri_(teks) {
  if (!teks) return '';
  try {
    var r = UrlFetchApp.fetch('https://quickchart.io/qr?size=200&margin=1&ecLevel=M&text=' + encodeURIComponent(teks), { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) return 'data:image/png;base64,' + Utilities.base64Encode(r.getBlob().getBytes());
  } catch (e) { console.warn('QR: ' + e.message); }
  return '';
}
function gambarDrive_(idFile) {
  try { var b = DriveApp.getFileById(idFile).getBlob(); return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); } catch (e) { return ''; }
}
function cssDok_() {
  return '<style>body{font-family:Arial,Helvetica,sans-serif;color:#111827;font-size:11px;margin:28px}h1{font-size:20px;margin:0;color:#0A0F1C}' +
    '.kop{border-bottom:3px solid #FF7A1A;padding-bottom:10px;margin-bottom:14px}.kop table{width:100%}.pt{font-size:16px;font-weight:bold;color:#0A0F1C}' +
    '.mut{color:#64748B}.judul{text-align:right}.judul h1{color:#FF7A1A;letter-spacing:1px}table.d{width:100%;border-collapse:collapse;margin:8px 0}' +
    'table.d th{background:#0A0F1C;color:#fff;text-align:left;padding:6px;font-size:10px}table.d td{border-bottom:1px solid #E5E7EB;padding:6px;vertical-align:top}' +
    '.r{text-align:right}.tot td{font-weight:bold;border-top:2px solid #0A0F1C}.kotak{border:1px solid #E5E7EB;padding:8px;border-radius:6px}' +
    '.grid{width:100%}.grid td{width:50%;vertical-align:top;padding:4px 8px 4px 0}.ttd{height:70px}.qr td{vertical-align:middle}.cap{font-size:9px;color:#64748B}' +
    '.badge{display:inline-block;padding:2px 8px;border-radius:10px;background:#FFF1E6;color:#C2410C;font-weight:bold}</style>';
}
function kopDok_(judul, nomor, tanggal) {
  var s = pengaturan_(['nama_perusahaan', 'alamat', 'telepon', 'email_perusahaan', 'logo_url']);
  return '<div class="kop"><table><tr><td>' + (s.logo_url ? '<img src="' + esc_(s.logo_url) + '" height="40"><br>' : '') +
    '<span class="pt">' + esc_(s.nama_perusahaan) + '</span><br><span class="mut">' + esc_(s.alamat) + '<br>' + esc_(s.telepon) + (s.email_perusahaan ? ' · ' + esc_(s.email_perusahaan) : '') + '</span></td>' +
    '<td class="judul"><h1>' + esc_(judul) + '</h1><b>' + esc_(nomor) + '</b><br><span class="mut">' + esc_(tanggal || '') + '</span></td></tr></table></div>';
}
function qrDok_(nomor, kode) {
  var url = linkVerifikasi_(nomor, kode), img = qrDataUri_(url);
  return '<table class="qr" style="margin-top:16px"><tr>' + (img ? '<td><img src="' + img + '" width="90" height="90"></td>' : '') +
    '<td class="cap">Pindai QR untuk memeriksa keaslian dokumen.<br>Kode verifikasi: <b>' + esc_(kode) + '</b>' + (url ? '<br>' + esc_(url) : '') + '</td></tr></table>';
}
function infoOrder_(o) {
  var pel = DB.get('Pelanggan', o.id_pelanggan) || {}, a = o.id_armada ? DB.get('Armada', o.id_armada) || {} : {}, s = o.id_sopir ? DB.get('Sopir', o.id_sopir) || {} : {};
  return '<table class="grid"><tr><td><div class="kotak"><b>Pengirim / Pelanggan</b><br>' + esc_(pel.nama_perusahaan) + '<br>' + esc_(pel.nama_kontak || '') + ' · ' + esc_(pel.no_wa || '') +
    '<br><br><b>Lokasi Muat</b><br>' + esc_(o.alamat_muat || o.kota_asal) + '<br><span class="mut">' + esc_(o.kota_asal) + '</span></div></td>' +
    '<td><div class="kotak"><b>Armada & Sopir</b><br>' + esc_(a.nopol || '-') + ' · ' + esc_(a.jenis || o.jenis_armada || '') + '<br>Sopir: ' + esc_(s.nama || '-') +
    '<br><br><b>Lokasi Bongkar</b><br>' + esc_(o.alamat_bongkar || o.kota_tujuan) + '<br><span class="mut">' + esc_(o.kota_tujuan) + '</span></div></td></tr></table>' +
    '<table class="d"><tr><th>Jenis Muatan</th><th class="r">Berat (ton)</th><th class="r">Koli</th><th>Jadwal Muat</th><th>Catatan</th></tr>' +
    '<tr><td>' + esc_(o.jenis_muatan || '-') + '</td><td class="r">' + esc_(o.berat_ton || '-') + '</td><td class="r">' + esc_(o.koli || '-') + '</td><td>' + esc_(tglJamId_(o.jadwal_muat)) + '</td><td>' + esc_(o.catatan || '') + '</td></tr></table>';
}

/* ---------- templates */
function htmlSuratJalan_(o) {
  var kode = kodeVerifikasi_('SJ-' + o.no_order);
  return '<html><head><meta charset="utf-8">' + cssDok_() + '</head><body>' + kopDok_('SURAT JALAN', o.no_order, tglId_(o.tgl_order)) + infoOrder_(o) +
    '<table class="grid" style="margin-top:24px"><tr><td>Pengirim,<div class="ttd"></div>(__________________)</td><td>Sopir,<div class="ttd"></div>(__________________)</td><td>Penerima,<div class="ttd"></div>(__________________)</td></tr></table>' +
    '<p class="cap">Surat jalan ini wajib ditandatangani penerima dan difoto melalui aplikasi PT. Mega Corindo Asia saat serah terima.</p>' + qrDok_('SJ-' + o.no_order, kode) + '</body></html>';
}
function htmlPod_(o, dok) {
  var kode = kodeVerifikasi_('POD-' + o.no_order), ttd = dok.filter(function (d) { return d.jenis === 'TTD Penerima'; }).slice(-1)[0];
  var foto = dok.filter(function (d) { return d.jenis === 'Foto Bongkar' || d.jenis === 'Surat Jalan'; }).slice(-3);
  var jj = jejak_(o).filter(function (j) { return STATUS.indexOf(j.s) > 0; });
  var html = '<html><head><meta charset="utf-8">' + cssDok_() + '</head><body>' + kopDok_('BUKTI SERAH TERIMA', o.no_order, tglJamId_(o.waktu_selesai)) + infoOrder_(o) +
    '<table class="d"><tr><th>Waktu</th><th>Status</th><th>Koordinat</th></tr>' + jj.map(function (j) { return '<tr><td>' + esc_(tglJamId_(j.t)) + '</td><td>' + esc_(j.s) + '</td><td>' + (j.lat ? Number(j.lat).toFixed(5) + ', ' + Number(j.lng).toFixed(5) : '-') + '</td></tr>'; }).join('') + '</table>' +
    '<table class="grid"><tr><td><b>Diterima oleh</b><br>' + esc_(ttd ? ttd.nama_penerima : '-') + '<br><span class="mut">' + esc_(ttd ? tglJamId_(ttd.waktu) : '') + (ttd && ttd.lat ? ' · ' + Number(ttd.lat).toFixed(5) + ', ' + Number(ttd.lng).toFixed(5) : '') + '</span><br>' +
    (ttd ? '<img src="' + gambarDrive_(ttd.id_file_drive) + '" height="80">' : '') + '</td><td></td></tr></table>';
  if (foto.length) html += '<p><b>Foto</b></p><table><tr>' + foto.map(function (f) { return '<td style="padding-right:6px"><img src="' + gambarDrive_(f.id_file_drive) + '" width="170"><br><span class="cap">' + esc_(f.jenis) + ' · ' + esc_(tglJamId_(f.waktu)) + '</span></td>'; }).join('') + '</tr></table>';
  return html + qrDok_('POD-' + o.no_order, kode) + '</body></html>';
}
function htmlInvoice_(i) {
  var pel = DB.get('Pelanggan', i.id_pelanggan) || {}, rek = set_('rekening_bank');
  var orders = String(i.daftar_order || '').split(',').filter(String).map(function (no) { return DB.ambil('Order', no) || { no_order: no }; });
  var rows = orders.map(function (o, n) {
    var pod = ''; if (o.no_order) { var b = set_('app_url'); if (b && o.token_lacak) pod = b.replace(/\/+$/, '') + '/lacak.html?t=' + o.token_lacak; }
    return '<tr><td>' + (n + 1) + '</td><td><b>' + esc_(o.no_order) + '</b><br><span class="mut">' + esc_(tglId_(o.waktu_selesai || o.tgl_order)) + '</span></td><td>' + esc_((o.kota_asal || '') + ' → ' + (o.kota_tujuan || '')) +
      '<br><span class="mut">' + esc_(o.jenis_muatan || '') + (o.berat_ton ? ' · ' + o.berat_ton + ' ton' : '') + '</span>' + (pod ? '<br><span class="cap">POD: ' + esc_(pod) + '</span>' : '') + '</td><td class="r">' + rp_(o.tarif_sepakat) + '</td></tr>';
  }).join('');
  return '<html><head><meta charset="utf-8">' + cssDok_() + '</head><body>' + kopDok_('INVOICE', i.no_invoice, 'Terbit ' + tglId_(i.tgl_terbit)) +
    '<table class="grid"><tr><td><div class="kotak"><b>Ditagihkan kepada</b><br>' + esc_(pel.nama_perusahaan) + '<br>' + esc_(pel.alamat || '') + '<br>' + esc_(pel.nama_kontak || '') + '</div></td>' +
    '<td><div class="kotak"><b>Jatuh tempo</b><br><span class="badge">' + esc_(tglId_(i.jatuh_tempo)) + '</span><br><br><b>Pembayaran ke</b><br>' + esc_(rek) + '</div></td></tr></table>' +
    '<table class="d"><tr><th>#</th><th>No. Order</th><th>Rute / Muatan</th><th class="r">Tarif</th></tr>' + rows +
    '<tr><td colspan="3" class="r">Subtotal</td><td class="r">' + rp_(i.subtotal) + '</td></tr>' + (angka_(i.diskon) ? '<tr><td colspan="3" class="r">Diskon</td><td class="r">-' + rp_(i.diskon) + '</td></tr>' : '') +
    (angka_(i.ppn) ? '<tr><td colspan="3" class="r">PPN ' + i.ppn_pct + '%</td><td class="r">' + rp_(i.ppn) + '</td></tr>' : '') +
    '<tr class="tot"><td colspan="3" class="r">TOTAL</td><td class="r">' + rp_(i.total) + '</td></tr></table>' +
    (i.catatan ? '<p class="mut">' + esc_(i.catatan) + '</p>' : '') + qrDok_(i.no_invoice, i.kode_verifikasi) + '</body></html>';
}
function htmlKwitansi_(b) {
  var i = DB.ambil('Invoice', b.no_invoice) || {}, pel = DB.get('Pelanggan', b.id_pelanggan) || {};
  return '<html><head><meta charset="utf-8">' + cssDok_() + '</head><body>' + kopDok_('KWITANSI', b.no_kwitansi, tglId_(b.tgl_bayar)) +
    '<table class="d"><tr><td width="35%">Telah diterima dari</td><td><b>' + esc_(pel.nama_perusahaan) + '</b></td></tr><tr><td>Sejumlah</td><td><b style="font-size:16px">' + rp_(b.nominal) + '</b></td></tr>' +
    '<tr><td>Untuk pembayaran</td><td>Invoice ' + esc_(b.no_invoice) + ' (' + esc_(String(i.daftar_order || '').replace(/,/g, ', ')) + ')</td></tr><tr><td>Metode</td><td>' + esc_(b.metode) + '</td></tr>' +
    '<tr><td>Sisa tagihan</td><td>' + rp_(i.sisa) + (angka_(i.sisa) <= 0 ? ' <span class="badge">LUNAS</span>' : '') + '</td></tr></table>' +
    '<table class="grid" style="margin-top:20px"><tr><td></td><td>Penerima,<div class="ttd"></div>' + esc_(set_('nama_perusahaan')) + '</td></tr></table>' + qrDok_(b.no_kwitansi, b.kode_verifikasi) + '</body></html>';
}

/* ===== Laporan.gs ===== */
/* ============================================================
 * Laporan.gs — Dashboard (KPI, ringkasan armada, pengiriman hari ini,
 *   grafik), peta live & riwayat rute, dan 8 laporan berfilter
 *   (unduh Excel/PDF dibuat di browser, 0 kuota server).
 * ============================================================ */
function aksiLaporan_() {
  var K = KANTOR;
  return {
    'dash.data': { peran: K, cache: 120, fn: dashData_ },
    'peta.data': { peran: K.concat(['Sopir']), fn: petaData_ },
    'peta.rute': { peran: K.concat(['Sopir']), cache: 60, fn: petaRute_ },
    'lap.data': { peran: ['Owner', 'Keuangan'], cache: 300, fn: lapData_ }
  };
}

/* ---------- periode */
function rentang_(periode) {
  var now = new Date(), d = tgl_(now), y = +d.slice(0, 4), m = +d.slice(5, 7);
  if (/^\d{4}-\d{2}$/.test(periode || '')) { y = +periode.slice(0, 4); m = +periode.slice(5, 7); periode = 'bulan'; }
  if (periode === 'hari') return { dari: d, sampai: d, dariL: tgl_(tambahHari_(now, -1)), sampaiL: tgl_(tambahHari_(now, -1)), label: 'Hari Ini' };
  if (periode === 'minggu') return { dari: tgl_(tambahHari_(now, -6)), sampai: d, dariL: tgl_(tambahHari_(now, -13)), sampaiL: tgl_(tambahHari_(now, -7)), label: '7 Hari' };
  var awal = y + '-' + pad_(m, 2) + '-01', akhir = tgl_(new Date(y, m, 0)), py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
  return { dari: awal, sampai: akhir < d ? akhir : d, dariL: py + '-' + pad_(pm, 2) + '-01', sampaiL: tgl_(new Date(py, pm, 0)), label: 'Bulan Ini', bulan: y + '-' + pad_(m, 2) };
}
function ordersPeriode_(dari, sampai, kolom) {
  var batas = tgl_(tambahHari_(new Date(), -85));
  var rows = DB.cari('Order', function (o) { return o.status !== ST_BATAL && dalamPeriode_(o.waktu_selesai || o.tgl_order, dari, sampai); });
  if (dari < batas) {
    var f = "AND({status}!='Dibatalkan', OR(AND(IS_AFTER({waktu_selesai}, DATEADD(" + fq_(dari) + ", -1, 'days')), IS_BEFORE({waktu_selesai}, DATEADD(" + fq_(sampai) + ", 1, 'days'))), AND({waktu_selesai}='', IS_AFTER({tgl_order}, DATEADD(" + fq_(dari) + ", -1, 'days')), IS_BEFORE({tgl_order}, DATEADD(" + fq_(sampai) + ", 1, 'days')))))";
    var ada = petakan_(rows, 'no_order');
    DB.query('Order', f, { fields: kolom || kolomHot_('Order') }).forEach(function (o) { if (!ada[o.no_order]) rows.push(o); });
  }
  return rows;
}
function selesai_(o) { return ['Selesai (POD)', 'Ditagih', 'Lunas'].indexOf(o.status) >= 0; }
function agregat_(orders) {
  var s = orders.filter(selesai_), denganEta = s.filter(function (o) { return o.eta && o.waktu_tiba; });
  var tepat = denganEta.filter(function (o) { return new Date(o.waktu_tiba) <= new Date(new Date(o.eta).getTime() + 15 * 60000); }).length;
  var pend = jumlah_(s, 'tarif_sepakat'), laba = jumlah_(s, 'laba_kotor');
  return { order: orders.length, selesai: s.length, pendapatan: pend, biaya: pend - laba, laba: laba, margin: pend ? Math.round(laba / pend * 1000) / 10 : 0,
    tepat_waktu: denganEta.length ? Math.round(tepat / denganEta.length * 1000) / 10 : null };
}
/* Agregat bulan yang sudah lewat disimpan permanen agar grafik 6 bulan tidak membaca ulang Airtable */
function aggBulan_(ym) {
  var ini = fmt_(new Date(), 'yyyy-MM'), k = 'AGG_' + ym.replace('-', '');
  if (ym < ini) { var s = prop_(k); if (s) { try { return JSON.parse(s); } catch (e) { } } }
  var y = +ym.slice(0, 4), m = +ym.slice(5, 7), a = agregat_(ordersPeriode_(ym + '-01', tgl_(new Date(y, m, 0)), ['no_order', 'status', 'tgl_order', 'waktu_selesai', 'waktu_tiba', 'eta', 'tarif_sepakat', 'laba_kotor', 'id_armada']));
  if (ym < ini) { setProp_(k, JSON.stringify(a)); }
  return a;
}
function trenPct_(a, b) { if (a === null || b === null || b === undefined) return null; if (!b) return a ? 100 : 0; return Math.round((a - b) / Math.abs(b) * 1000) / 10; }

function dashData_(ctx) {
  var r = rentang_(ctx.p.periode || 'bulan'), uang = ['Owner', 'Keuangan'].indexOf(ctx.u.r) >= 0;
  var semua = DB.all('Order'), kini = semua.filter(function (o) { return o.status !== ST_BATAL && dalamPeriode_(o.waktu_selesai || o.tgl_order, r.dari, r.sampai); });
  var lalu = semua.filter(function (o) { return o.status !== ST_BATAL && dalamPeriode_(o.waktu_selesai || o.tgl_order, r.dariL, r.sampaiL); });
  var A = agregat_(kini), B = agregat_(lalu);
  var out = { periode: r, kpi: {
    tepat_waktu: { nilai: A.tepat_waktu, tren: trenPct_(A.tepat_waktu, B.tepat_waktu) },
    pengiriman: { nilai: A.selesai, tren: trenPct_(A.selesai, B.selesai) },
    pendapatan: uang ? { nilai: A.pendapatan, tren: trenPct_(A.pendapatan, B.pendapatan) } : null,
    margin: uang ? { nilai: A.margin, laba: A.laba, tren: A.margin - B.margin } : null
  } };
  var peta = petaData_(ctx); out.armada = peta.ringkas; out.posisi = peta.armada;
  var hari = tgl_();
  out.hari_ini = semua.filter(function (o) { return o.status !== ST_BATAL && (String(o.jadwal_muat || '').slice(0, 10) === hari || ST_AKTIF_GPS.indexOf(o.status) >= 0 || String(o.waktu_selesai || '').slice(0, 10) === hari); })
    .map(function (o) { var j = jejak_(o), akhir = j[j.length - 1] || {}; return { no_order: o.no_order, status: o.status, jam: jam_(akhir.t || o.jadwal_muat), kota: ST_AKTIF_GPS.indexOf(o.status) >= 2 || selesai_(o) ? o.kota_tujuan : o.kota_asal, rute: o.kota_asal + ' → ' + o.kota_tujuan, nopol: ((o.id_armada && DB.get('Armada', o.id_armada)) || {}).nopol || '' }; })
    .sort(function (a, b) { return a.jam < b.jam ? -1 : 1; }).slice(0, 12);
  var jenis = {}; DB.all('Armada').filter(function (a) { return a.status !== 'Nonaktif'; }).forEach(function (a) { var j = jenis[a.jenis] = jenis[a.jenis] || { jenis: a.jenis, unit: 0, tersedia: 0, foto_url: '', kapasitas: [] }; j.unit++; if (a.status === 'Tersedia') j.tersedia++; if (!j.foto_url && a.foto_url) j.foto_url = a.foto_url; if (a.kapasitas_ton) j.kapasitas.push(Number(a.kapasitas_ton)); });
  out.armada_jenis = Object.keys(jenis).map(function (k) { var j = jenis[k]; j.kap_min = j.kapasitas.length ? Math.min.apply(null, j.kapasitas) : 0; j.kap_maks = j.kapasitas.length ? Math.max.apply(null, j.kapasitas) : 0; delete j.kapasitas; return j; }).sort(function (a, b) { return b.unit - a.unit; });
  if (uang) {
    var bulan = []; for (var i = 5; i >= 0; i--) { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); bulan.push(fmt_(d, 'yyyy-MM')); }
    out.grafik = bulan.map(function (ym) { var a = aggBulan_(ym); return { bulan: BULAN_ID[+ym.slice(5) - 1], ym: ym, pendapatan: a.pendapatan, biaya: a.biaya, laba: a.laba }; });
    var perJenis = {}; kini.filter(selesai_).forEach(function (o) { var a = DB.get('Armada', o.id_armada) || {}, j = a.jenis || o.jenis_armada || 'Lainnya'; perJenis[j] = (perJenis[j] || 0) + angka_(o.laba_kotor); });
    out.laba_jenis = Object.keys(perJenis).map(function (k) { return { jenis: k, laba: perJenis[k] }; }).sort(function (a, b) { return b.laba - a.laba; });
    var aging = agingPiutang_(); out.piutang = aging.total;
    out.tempo = DB.all('Invoice').filter(function (i) { return ['Lunas', 'Batal'].indexOf(i.status) < 0; }).map(function (i) { return { no_invoice: i.no_invoice, pelanggan: namaPelanggan_(i.id_pelanggan), sisa: angka_(i.sisa), jatuh_tempo: i.jatuh_tempo, hari: selisihHari_(i.jatuh_tempo, new Date()) }; })
      .sort(function (a, b) { return a.hari - b.hari; }).slice(0, 5);
  }
  out.badge = hitungBadge_(ctx.u.r);
  return out;
}
function agingPiutang_() {
  var b = { belum: 0, d30: 0, d60: 0, d90: 0, lebih90: 0 }, per = {};
  DB.all('Invoice').filter(function (i) { return ['Lunas', 'Batal'].indexOf(i.status) < 0; }).forEach(function (i) {
    var lewat = selisihHari_(new Date(), i.jatuh_tempo), sisa = angka_(i.sisa), k = lewat <= 0 ? 'belum' : lewat <= 30 ? 'd30' : lewat <= 60 ? 'd60' : lewat <= 90 ? 'd90' : 'lebih90';
    b[k] += sisa;
    var p = per[i.id_pelanggan] = per[i.id_pelanggan] || { id_pelanggan: i.id_pelanggan, pelanggan: namaPelanggan_(i.id_pelanggan), belum: 0, d30: 0, d60: 0, d90: 0, lebih90: 0, total: 0, invoice: 0 };
    p[k] += sisa; p.total += sisa; p.invoice++;
  });
  b.total = b.belum + b.d30 + b.d60 + b.d90 + b.lebih90;
  return { total: b, per: Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, c) { return c.total - a.total; }) };
}

/* ---------- peta live (F-GPS-06/08) */
function petaData_(ctx) {
  var pos = semuaPosisi_(), batas = Number(set_('batas_tidak_lapor_menit', '45')), now = Date.now();
  var aktif = {}; DB.cari('Order', function (o) { return ST_AKTIF_GPS.indexOf(o.status) >= 0; }).forEach(function (o) { aktif[o.id_armada] = o; });
  var sopirMilik = ctx.u.r === 'Sopir' ? ctx.u.s : null;
  var armada = DB.all('Armada').filter(function (a) { return a.status !== 'Nonaktif'; }).map(function (a) {
    var p = pos[a.id_armada] || null, o = aktif[a.id_armada], menit = p ? Math.round((now - new Date(p.waktu_kirim).getTime()) / 60000) : null;
    var lapor = o ? (menit === null || menit > batas ? 'Terlambat' : 'Normal') : 'Normal';
    var eta = o && o.eta ? Math.round((new Date(o.eta).getTime() - now) / 60000) : null;
    return { id_armada: a.id_armada, nopol: a.nopol, jenis: a.jenis, status: a.status, foto_url: a.foto_url || '', posisi: p ? pilih_(p, ['lat', 'lng', 'akurasi_m', 'kecepatan_kmh', 'waktu_kirim', 'baterai_pct']) : null,
      menit: menit, lapor: lapor, order: o ? { no_order: o.no_order, status: o.status, rute: o.kota_asal + ' → ' + o.kota_tujuan, eta_menit: eta, sopir: ((DB.get('Sopir', o.id_sopir) || {}).nama || ''),
        lat_muat: o.lat_muat, lng_muat: o.lng_muat, lat_bongkar: o.lat_bongkar, lng_bongkar: o.lng_bongkar } : null };
  }).filter(function (a) { return !sopirMilik || (a.order && aktif[a.id_armada].id_sopir === sopirMilik); });
  var ringkas = { semua: armada.length, perjalanan: armada.filter(function (a) { return a.order; }).length, pool: armada.filter(function (a) { return !a.order && a.status !== 'Servis'; }).length,
    servis: armada.filter(function (a) { return a.status === 'Servis'; }).length, terlambat: armada.filter(function (a) { return a.lapor === 'Terlambat'; }).length };
  return { armada: armada, ringkas: ringkas, batas_menit: batas, waktu: sekarang_() };
}
function petaRute_(ctx) {
  var o = DB.ambil('Order', ctx.p.no); if (!o) throw galat_('NOT_FOUND', 'Order tidak ditemukan.');
  if (ctx.u.r === 'Sopir' && o.id_sopir !== ctx.u.s) throw galat_('FORBIDDEN', 'Bukan tugas Anda.');
  var pts = titikGpsOrder_(o);
  if (pts.length > 400) pts = padatkanRute_(pts, 0.0002);
  return { no_order: o.no_order, titik: pts, jejak: jejak_(o).filter(function (j) { return j.lat; }), muat: o.lat_muat ? [o.lat_muat, o.lng_muat] : null, bongkar: o.lat_bongkar ? [o.lat_bongkar, o.lng_bongkar] : null, jarak_km: panjangRuteKm_(pts) };
}

/* ============================================================
 * 8 LAPORAN (5.11) — kembalikan {judul, kolom, baris, ringkasan}
 * kolom: [k, label, tipe(rp|n|pct|tgl|teks)]
 * ============================================================ */
function lapData_(ctx) {
  var p = ctx.p, dari = p.dari || fmt_(new Date(), 'yyyy-MM') + '-01', sampai = p.sampai || tgl_(), j = p.jenis || 'order';
  var fPel = p.id_pelanggan, fArm = p.id_armada, fSop = p.id_sopir, fSt = p.status;
  function saring(o) { return (!fPel || o.id_pelanggan === fPel) && (!fArm || o.id_armada === fArm) && (!fSop || o.id_sopir === fSop) && (!fSt || fSt === 'Semua' || o.status === fSt) && (!p.rute || ((o.kota_asal + '→' + o.kota_tujuan).toLowerCase().indexOf(String(p.rute).toLowerCase()) >= 0)); }
  var namaA = function (id) { return ((DB.get('Armada', id) || {}).nopol) || id || '-'; }, namaS = function (id) { return ((DB.get('Sopir', id) || {}).nama) || id || '-'; };
  var out = { jenis: j, dari: dari, sampai: sampai };
  if (j === 'order') {
    var rows = ordersPeriode_(dari, sampai).filter(saring).map(orderRingkas_);
    out.judul = 'Laporan Order'; out.kolom = [['no_order', 'No. Order'], ['tgl_order', 'Tanggal', 'tgl'], ['pelanggan', 'Pelanggan'], ['rute', 'Rute'], ['nopol', 'Armada'], ['sopir', 'Sopir'], ['status', 'Status'], ['berat_ton', 'Ton', 'n'], ['tarif_sepakat', 'Tarif', 'rp'], ['laba_kotor', 'Laba', 'rp'], ['margin_pct', 'Margin', 'pct']];
    out.baris = rows.map(function (o) { o.rute = o.kota_asal + ' → ' + o.kota_tujuan; return o; });
    out.ringkasan = { 'Jumlah order': rows.length, 'Total tarif': rp_(jumlah_(rows, 'tarif_sepakat')), 'Total laba': rp_(jumlah_(rows, 'laba_kotor')) };
  } else if (j === 'biaya') {
    var batas = tgl_(tambahHari_(new Date(), -85));
    var by = DB.cari('BiayaTrip', function (b) { return dalamPeriode_(b.waktu, dari, sampai); });
    if (dari < batas) { var ada = petakan_(by, 'id_biaya'); DB.query('BiayaTrip', "AND(IS_AFTER({waktu}, DATEADD(" + fq_(dari) + ", -1, 'days')), IS_BEFORE({waktu}, DATEADD(" + fq_(sampai) + ", 1, 'days')))").forEach(function (b) { if (!ada[b.id_biaya]) by.push(b); }); }
    var ord = {}; by.forEach(function (b) { if (!ord[b.no_order]) ord[b.no_order] = DB.ambil('Order', b.no_order) || {}; });
    by = by.filter(function (b) { var o = ord[b.no_order]; return (!fArm || o.id_armada === fArm) && (!fSop || b.id_sopir === fSop) && (!p.kategori || b.kategori === p.kategori); });
    var grupBy = p.grup || 'sopir', grup = {};
    by.forEach(function (b) { var o = ord[b.no_order], k = grupBy === 'armada' ? namaA(o.id_armada) : grupBy === 'kategori' ? b.kategori : namaS(b.id_sopir); var g = grup[k] = grup[k] || { grup: k, jumlah: 0, disetujui: 0, ditolak: 0, menunggu: 0 }; g.jumlah++; g[b.status === 'Disetujui' ? 'disetujui' : b.status === 'Ditolak' ? 'ditolak' : 'menunggu'] += angka_(b.nominal); });
    var uj = DB.cari('UangJalan', function (u) { return dalamPeriode_(u.tgl_serah, dari, sampai); });
    out.judul = 'Rekap Uang Jalan & Biaya Trip (per ' + grupBy + ')';
    out.kolom = [['grup', grupBy.charAt(0).toUpperCase() + grupBy.slice(1)], ['jumlah', 'Jumlah struk', 'n'], ['disetujui', 'Disetujui', 'rp'], ['menunggu', 'Menunggu', 'rp'], ['ditolak', 'Ditolak', 'rp']];
    out.baris = Object.keys(grup).map(function (k) { return grup[k]; }).sort(function (a, b) { return b.disetujui - a.disetujui; });
    out.ringkasan = { 'Uang jalan diberikan': rp_(jumlah_(uj, 'nominal_diberikan')), 'Biaya disetujui': rp_(jumlah_(by.filter(function (b) { return b.status === 'Disetujui'; }), 'nominal')), 'Struk menunggu': by.filter(function (b) { return b.status === 'Menunggu'; }).length };
    out.detail = by.map(function (b) { return { waktu: b.waktu, no_order: b.no_order, sopir: namaS(b.id_sopir), kategori: b.kategori, nominal: b.nominal, status: b.status }; });
  } else if (j === 'aging') {
    var ag = agingPiutang_();
    out.judul = 'Umur Piutang'; out.kolom = [['pelanggan', 'Pelanggan'], ['invoice', 'Invoice', 'n'], ['belum', 'Belum jatuh tempo', 'rp'], ['d30', '1–30 hari', 'rp'], ['d60', '31–60 hari', 'rp'], ['d90', '61–90 hari', 'rp'], ['lebih90', '> 90 hari', 'rp'], ['total', 'Total', 'rp']];
    out.baris = ag.per.filter(function (r) { return !fPel || r.id_pelanggan === fPel; });
    out.ringkasan = { 'Total piutang': rp_(ag.total.total), 'Lewat jatuh tempo': rp_(ag.total.total - ag.total.belum) };
  } else if (j === 'kas') {
    var k = kasList_({ u: ctx.u, p: { dari: dari, sampai: sampai, kode_akun: p.kode_akun } });
    out.judul = 'Buku Kas/Bank'; out.kolom = [['tgl', 'Tanggal', 'tgl'], ['nama_akun', 'Akun'], ['keterangan', 'Keterangan'], ['nama_lawan', 'Kategori'], ['masuk', 'Masuk', 'rp'], ['keluar', 'Keluar', 'rp'], ['saldo_berjalan', 'Saldo', 'rp']];
    out.baris = k.transaksi.map(function (t) { t.masuk = t.jenis === 'Masuk' ? t.nominal : 0; t.keluar = t.jenis === 'Keluar' ? t.nominal : 0; return t; });
    out.ringkasan = {}; k.akun.forEach(function (a) { out.ringkasan[a.nama_akun] = rp_(a.saldo_awal_periode) + ' → ' + rp_(a.saldo_awal_periode + a.masuk - a.keluar); });
  } else if (j === 'laba') {
    var os = ordersPeriode_(dari, sampai).filter(selesai_).filter(saring), mode = p.grup || 'order';
    out.judul = 'Laba-Rugi per ' + mode;
    if (mode === 'order') {
      out.kolom = [['no_order', 'No. Order'], ['tgl', 'Selesai', 'tgl'], ['pelanggan', 'Pelanggan'], ['rute', 'Rute'], ['tarif_sepakat', 'Pendapatan', 'rp'], ['total_biaya_trip', 'Biaya trip', 'rp'], ['total_uang_jalan', 'Uang jalan', 'rp'], ['laba_kotor', 'Laba kotor', 'rp'], ['margin_pct', 'Margin', 'pct']];
      out.baris = os.map(function (o) { return { no_order: o.no_order, tgl: o.waktu_selesai, pelanggan: namaPelanggan_(o.id_pelanggan), rute: o.kota_asal + ' → ' + o.kota_tujuan, tarif_sepakat: o.tarif_sepakat, total_biaya_trip: o.total_biaya_trip, total_uang_jalan: o.total_uang_jalan, laba_kotor: o.laba_kotor, margin_pct: o.margin_pct }; });
    } else if (mode === 'bulanan') {
      var kasB = DB.query('Kas', "AND(NOT({dihapus}), {jenis}='Keluar', OR({referensi_tipe}='Manual', {referensi_tipe}='Armada'), IS_AFTER({tgl}, DATEADD(" + fq_(dari) + ", -1, 'days')), IS_BEFORE({tgl}, DATEADD(" + fq_(sampai) + ", 1, 'days')))");
      var bl = {}; os.forEach(function (o) { var b = String(o.waktu_selesai).slice(0, 7); var x = bl[b] = bl[b] || { bulan: b, pendapatan: 0, biaya_trip: 0, biaya_armada: 0, beban_umum: 0 }; x.pendapatan += angka_(o.tarif_sepakat); x.biaya_trip += angka_(o.tarif_sepakat) - angka_(o.laba_kotor); });
      kasB.forEach(function (kx) { var b = String(kx.tgl).slice(0, 7), x = bl[b] = bl[b] || { bulan: b, pendapatan: 0, biaya_trip: 0, biaya_armada: 0, beban_umum: 0 }; if (kx.referensi_tipe === 'Armada') x.biaya_armada += angka_(kx.nominal); else x.beban_umum += angka_(kx.nominal); });
      out.kolom = [['bulan', 'Bulan'], ['pendapatan', 'Pendapatan', 'rp'], ['biaya_trip', 'Biaya trip', 'rp'], ['laba_kotor', 'Laba kotor', 'rp'], ['biaya_armada', 'Biaya armada', 'rp'], ['beban_umum', 'Beban umum', 'rp'], ['laba_bersih', 'Laba bersih', 'rp']];
      out.baris = Object.keys(bl).sort().map(function (b) { var x = bl[b]; x.laba_kotor = x.pendapatan - x.biaya_trip; x.laba_bersih = x.laba_kotor - x.biaya_armada - x.beban_umum; return x; });
    } else {
      var kunciG = mode === 'armada' ? 'id_armada' : 'id_pelanggan', g = {};
      var kasA = mode === 'armada' ? DB.query('Kas', "AND(NOT({dihapus}), {referensi_tipe}='Armada', IS_AFTER({tgl}, DATEADD(" + fq_(dari) + ", -1, 'days')), IS_BEFORE({tgl}, DATEADD(" + fq_(sampai) + ", 1, 'days')))") : [];
      os.forEach(function (o) { var k = o[kunciG] || '-'; var x = g[k] = g[k] || { nama: mode === 'armada' ? namaA(k) : namaPelanggan_(k), order: 0, pendapatan: 0, laba_kotor: 0, biaya_armada: 0 }; x.order++; x.pendapatan += angka_(o.tarif_sepakat); x.laba_kotor += angka_(o.laba_kotor); });
      kasA.forEach(function (kx) { var x = g[kx.referensi_id] = g[kx.referensi_id] || { nama: namaA(kx.referensi_id), order: 0, pendapatan: 0, laba_kotor: 0, biaya_armada: 0 }; x.biaya_armada += (kx.jenis === 'Keluar' ? 1 : -1) * angka_(kx.nominal); });
      out.kolom = [['nama', mode === 'armada' ? 'Armada' : 'Pelanggan'], ['order', 'Order', 'n'], ['pendapatan', 'Pendapatan', 'rp'], ['laba_kotor', 'Laba kotor', 'rp']].concat(mode === 'armada' ? [['biaya_armada', 'Biaya armada', 'rp'], ['laba_bersih', 'Laba setelah biaya armada', 'rp']] : []).concat([['margin_pct', 'Margin', 'pct']]);
      out.baris = Object.keys(g).map(function (k) { var x = g[k]; x.laba_bersih = x.laba_kotor - x.biaya_armada; x.margin_pct = x.pendapatan ? Math.round(x.laba_kotor / x.pendapatan * 1000) / 10 : 0; return x; }).sort(function (a, b) { return b.pendapatan - a.pendapatan; });
    }
    var tp = jumlah_(out.baris, 'pendapatan') || jumlah_(out.baris, 'tarif_sepakat'), tl = jumlah_(out.baris, 'laba_kotor');
    out.ringkasan = { 'Pendapatan': rp_(tp), 'Laba kotor': rp_(tl), 'Margin': (tp ? Math.round(tl / tp * 1000) / 10 : 0) + '%' };
  } else if (j === 'sopir') {
    var oo = ordersPeriode_(dari, sampai).filter(selesai_).filter(saring), gs = {};
    oo.forEach(function (o) { var k = o.id_sopir || '-'; var x = gs[k] = gs[k] || { sopir: namaS(k), trip: 0, eta: 0, tepat: 0, dok: 0, jarak: 0 }; x.trip++; if (o.eta && o.waktu_tiba) { x.eta++; if (new Date(o.waktu_tiba) <= new Date(new Date(o.eta).getTime() + 15 * 60000)) x.tepat++; } if (o.dokumen_lengkap === 'Ya') x.dok++; x.jarak += angka_(o.jarak_tempuh_km); });
    out.judul = 'Kinerja Sopir'; out.kolom = [['sopir', 'Sopir'], ['trip', 'Jumlah trip', 'n'], ['tepat_pct', 'Tepat waktu', 'pct'], ['dok_pct', 'Dokumen lengkap', 'pct'], ['jarak', 'Jarak (km)', 'n']];
    out.baris = Object.keys(gs).map(function (k) { var x = gs[k]; x.tepat_pct = x.eta ? Math.round(x.tepat / x.eta * 1000) / 10 : null; x.dok_pct = x.trip ? Math.round(x.dok / x.trip * 1000) / 10 : 0; return x; }).sort(function (a, b) { return b.trip - a.trip; });
    out.ringkasan = { 'Total trip': oo.length };
  } else if (j === 'perjalanan') {
    var op = ordersPeriode_(dari, sampai).filter(selesai_).filter(saring);
    out.judul = 'Riwayat Perjalanan & Jarak Tempuh'; out.kolom = [['tgl', 'Selesai', 'tgl'], ['nopol', 'Armada'], ['no_order', 'No. Order'], ['rute', 'Rute'], ['sopir', 'Sopir'], ['jarak_tempuh_km', 'Jarak (km)', 'n'], ['durasi_jam', 'Durasi (jam)', 'n']];
    out.baris = op.map(function (o) { var jj = jejak_(o), mulai = jj.filter(function (x) { return x.s === 'Menuju Lokasi Muat'; })[0]; return { tgl: o.waktu_selesai, nopol: namaA(o.id_armada), no_order: o.no_order, rute: o.kota_asal + ' → ' + o.kota_tujuan, sopir: namaS(o.id_sopir), jarak_tempuh_km: o.jarak_tempuh_km || 0, durasi_jam: mulai ? Math.round((new Date(o.waktu_selesai) - new Date(mulai.t)) / 360000) / 10 : null }; })
      .sort(function (a, b) { return a.nopol < b.nopol ? -1 : a.nopol > b.nopol ? 1 : (a.tgl < b.tgl ? -1 : 1); });
    out.ringkasan = { 'Total perjalanan': op.length, 'Total jarak': Math.round(jumlah_(out.baris, 'jarak_tempuh_km')) + ' km' };
  } else if (j === 'dokumen') {
    var bar = [];
    DB.all('Armada').filter(function (a) { return a.status !== 'Nonaktif'; }).forEach(function (a) { [['STNK', a.exp_STNK], ['KIR', a.exp_KIR], ['Pajak', a.exp_pajak]].forEach(function (d) { bar.push({ subjek: a.nopol + ' (' + a.jenis + ')', dokumen: d[0], berlaku: d[1] || '', sisa_hari: d[1] ? selisihHari_(d[1], new Date()) : null }); }); });
    DB.all('Sopir').filter(function (s) { return s.status !== 'Nonaktif'; }).forEach(function (s) { bar.push({ subjek: s.nama, dokumen: 'SIM ' + (s.jenis_SIM || ''), berlaku: s.exp_SIM || '', sisa_hari: s.exp_SIM ? selisihHari_(s.exp_SIM, new Date()) : null }); });
    bar.forEach(function (r) { r.status = r.sisa_hari === null ? 'Belum diisi' : r.sisa_hari < 0 ? 'Kedaluwarsa' : r.sisa_hari <= 30 ? 'Segera' : 'Berlaku'; });
    out.judul = 'Status Dokumen Kendaraan & SIM'; out.kolom = [['subjek', 'Kendaraan / Sopir'], ['dokumen', 'Dokumen'], ['berlaku', 'Berlaku s.d.', 'tgl'], ['sisa_hari', 'Sisa hari', 'n'], ['status', 'Status']];
    out.baris = bar.sort(function (a, b) { return (a.sisa_hari === null ? 1e9 : a.sisa_hari) - (b.sisa_hari === null ? 1e9 : b.sisa_hari); });
    out.ringkasan = { 'Kedaluwarsa': bar.filter(function (r) { return r.status === 'Kedaluwarsa'; }).length, '≤ 30 hari': bar.filter(function (r) { return r.status === 'Segera'; }).length };
  } else throw galat_('VALIDATION', 'Jenis laporan tidak dikenal.');
  out.kolom = out.kolom.map(function (c) { return { k: c[0], l: c[1], t: c[2] || 'teks' }; });
  return out;
}

/* ===== Notifikasi.gs ===== */
/* ============================================================
 * Notifikasi.gs — Antrean non-blocking WhatsApp (Fonnte) & Email
 *   (MailApp) + pekerjaan PDF. Dua lapis saklar (kanal & matriks per
 *   kejadian), template dapat diedit Owner, retry 3×, laporan
 *   terjadwal (rekap harian, pengingat jatuh tempo, dokumen kedaluwarsa).
 * ============================================================ */
function aksiNotif_() {
  return {
    'notif.kuras': { peran: null, tulis: true, kunci: false, fn: function () { return prosesAntrean_(15, 20000); } },
    'notif.antrean': { peran: ['Owner'], fn: notifAntrean_ },
    'notif.ulang': { peran: ['Owner'], tulis: true, kunci: false, fn: notifUlang_ },
    'notif.uji': { peran: ['Owner'], tulis: true, kunci: false, fn: notifUji_ }
  };
}
function daftarEvent_() {
  var ev = notifEvents_(), m = matriks_(), s = pengaturan_(null, true);
  return Object.keys(ev).map(function (k) { return { kode: k, label: ev[k].label, ke: ev[k].ke, wa: m[k].wa, email: m[k].email, pesan: s['tpl_' + k] || ev[k].pesan, subjek: s['sbj_' + k] || ev[k].subjek, bawaan: ev[k].pesan }; });
}
function matriks_() {
  var ev = notifEvents_(), m = {}, kustom = {};
  try { kustom = JSON.parse(set_('notif_matriks', '{}') || '{}'); } catch (e) { }
  Object.keys(ev).forEach(function (k) { m[k] = { wa: kustom[k] && kustom[k].wa !== undefined ? !!kustom[k].wa : ev[k].wa, email: kustom[k] && kustom[k].email !== undefined ? !!kustom[k].email : ev[k].email }; });
  return m;
}
function isi_(tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (a, k) { return v[k] === undefined || v[k] === null ? '' : String(v[k]); }); }

/* Penerima peran → daftar orang */
function orangPeran_(peran) {
  var map = { admin: 'Admin', owner: 'Owner', keuangan: 'Keuangan' }, p = map[peran];
  if (!p || !AT.siap()) return [];
  return DB.cari('Pengguna', function (u) { return u.peran === p && u.status === 'Aktif'; }).map(function (u) { return { nama: u.nama, no_wa: u.no_wa, email: u.email }; });
}

/* Tambahkan notifikasi ke antrean (ditulis ke Sheets di akhir eksekusi) */
function antreKe_(event, ke, vars, ref, opsi) {
  if (_MODE_CONTOH) return 0;            // data contoh: jangan kirim WA/email
  try {
    opsi = opsi || {};
    var ev = notifEvents_()[event]; if (!ev) return 0;
    var m = matriks_()[event], waOn = set_('notif_wa_aktif', 'on') === 'on', emOn = set_('notif_email_aktif', 'on') === 'on';
    var tpl = set_('tpl_' + event, ev.pesan), sbj = set_('sbj_' + event, ev.subjek);
    var dasar = { perusahaan: set_('nama_perusahaan'), rekening: set_('rekening_bank'), app: set_('app_url') };
    var orang = []; (ke || []).forEach(function (x) { if (!x) return; if (typeof x === 'string') orang = orang.concat(orangPeran_(x)); else orang.push(x); });
    var sudah = {}, n = 0;
    orang.forEach(function (o) {
      var v = Object.assign({}, dasar, vars || {}); v.nama = o.nama || v.nama || 'Bapak/Ibu';
      var kanal = o.kanal || ['WA', 'Email'];
      if (waOn && m.wa && kanal.indexOf('WA') >= 0 && waValid_(o.no_wa) && !sudah['W' + wa62_(o.no_wa)]) {
        sudah['W' + wa62_(o.no_wa)] = 1; _ANTRE.push(barisAntre_({ kanal: 'WA', tujuan: wa62_(o.no_wa), nama: o.nama, pesan: isi_(tpl, v), event: event, ref: ref })); n++;
      }
      if (emOn && m.email && kanal.indexOf('Email') >= 0 && emailValid_(o.email) && !sudah['E' + o.email]) {
        sudah['E' + o.email] = 1; _ANTRE.push(barisAntre_({ kanal: 'EMAIL', tujuan: String(o.email).trim(), nama: o.nama, subjek: isi_(sbj, v), pesan: isi_(tpl, v), event: event, ref: ref, lampiran: opsi.lampiran })); n++;
      }
    });
    _NQ += n;
    return n;
  } catch (e) { console.error('antreKe_ ' + event + ': ' + e.message); return 0; }
}
function antreLangsung_(event, orang, vars, ref) { return antreKe_(event, [orang], vars, ref); }
function antreJob_(jenis, ref) { if (_MODE_CONTOH) return; _ANTRE.push(barisAntre_({ kanal: 'JOB', event: jenis, ref: ref })); _NQ++; }

/* ---------- pemroses antrean (pemicu menit & notif.kuras) */
function prosesAntrean_(maks, batasMs) {
  maks = maks || 40; batasMs = batasMs || 240000;
  if (prop_('ANTRIAN_ADA') !== '1') return { diproses: 0 };
  var c = CacheService.getScriptCache(); if (c.get('antre_jalan')) return { diproses: 0, sibuk: true };
  c.put('antre_jalan', '1', Math.ceil(batasMs / 1000) + 30);
  var t0 = Date.now(), n = 0, mulai = Number(prop_('ANTRIAN_MULAI', '2'));
  try {
    var L = bacaLembar_('AntreanNotif', mulai); if (!L.sh || !L.rows.length) { setProp_('ANTRIAN_ADA', '0'); flushProp_(); return { diproses: 0 }; }
    var H = {}; L.head.forEach(function (h, i) { H[h] = i; });
    var antri = []; L.rows.forEach(function (r, i) { if ((r[H.status] === 'Antri' || r[H.status] === 'Ulang') && Number(r[H.percobaan]) < 3) antri.push(i); });
    antri.sort(function (a, b) { return (L.rows[a][H.kanal] === 'JOB' ? 0 : 1) - (L.rows[b][H.kanal] === 'JOB' ? 0 : 1) || a - b; });
    var waBatch = [];
    antri.slice(0, maks).forEach(function (i) {
      if (Date.now() - t0 > batasMs) return;
      var r = L.rows[i], kanal = r[H.kanal];
      try {
        if (kanal === 'JOB') { var jenis = r[H.event], ref = r[H.ref]; pastikanPdf_(jenis === 'SJ_PDF' ? 'SJ' : jenis === 'POD_PDF' ? 'POD' : jenis === 'INV_PDF' ? 'INV' : 'KW', ref); tandai_(r, H, 'Terkirim', 'ok'); }
        else {
          r[H.pesan] = gantiPdf_(r[H.pesan]);
          if (kanal === 'WA') { waBatch.push(i); return; }
          if (kanal === 'EMAIL') { kirimEmail_(r[H.tujuan], r[H.subjek], r[H.pesan], r[H.lampiran]); tandai_(r, H, 'Terkirim', 'ok'); }
        }
      } catch (e) { tandai_(r, H, Number(r[H.percobaan]) >= 2 ? 'Gagal' : 'Ulang', String(e.message).slice(0, 200)); }
      n++;
    });
    if (waBatch.length) kirimWaBatch_(waBatch.map(function (i) { return L.rows[i]; }), H);
    /* tulis balik kolom status..dikirim untuk blok yang dibaca (1 setValues) */
    var c0 = H.status, lebar = H.dikirim - H.status + 1;
    L.sh.getRange(L.mulai, c0 + 1, L.rows.length, lebar).setValues(L.rows.map(function (r) { return r.slice(c0, c0 + lebar); }));
    L.sh.getRange(L.mulai, H.pesan + 1, L.rows.length, 1).setValues(L.rows.map(function (r) { return [r[H.pesan]]; }));
    /* majukan penunjuk melewati baris yang sudah final */
    var maju = 0; while (maju < L.rows.length && ['Terkirim', 'Gagal', 'Batal'].indexOf(L.rows[maju][H.status]) >= 0) maju++;
    if (maju) setProp_('ANTRIAN_MULAI', String(mulai + maju));
    var sisa = L.rows.some(function (r) { return (r[H.status] === 'Antri' || r[H.status] === 'Ulang'); });
    setProp_('ANTRIAN_ADA', sisa ? '1' : '0'); flushProp_();
  } finally { c.remove('antre_jalan'); }
  return { diproses: n };
}
function tandai_(r, H, status, respon) { r[H.status] = status; r[H.percobaan] = Number(r[H.percobaan] || 0) + 1; r[H.respon] = respon; if (status === 'Terkirim') r[H.dikirim] = sekarang_(); }
function gantiPdf_(teks) {
  return String(teks || '').replace(/\{PDF:(INV|KW|POD|SJ):([^}]+)\}/g, function (a, jenis, no) { try { return pastikanPdf_(jenis, no); } catch (e) { return '(tautan menyusul)'; } });
}
function kirimWaBatch_(rows, H) {
  var token = prop_('FONNTE_TOKEN');
  if (!token) { rows.forEach(function (r) { tandai_(r, H, 'Gagal', 'FONNTE_TOKEN belum diisi'); }); return; }
  potong_(rows, 10).forEach(function (grup) {
    var req = grup.map(function (r) { return { url: 'https://api.fonnte.com/send', method: 'post', muteHttpExceptions: true, headers: { Authorization: token }, payload: { target: String(r[H.tujuan]), message: String(r[H.pesan]), countryCode: '62' } }; });
    var res; try { res = UrlFetchApp.fetchAll(req); } catch (e) { grup.forEach(function (r) { tandai_(r, H, Number(r[H.percobaan]) >= 2 ? 'Gagal' : 'Ulang', e.message); }); return; }
    res.forEach(function (x, i) {
      var r = grup[i], j = {}; try { j = JSON.parse(x.getContentText()); } catch (e) { }
      if (x.getResponseCode() === 200 && j.status !== false) tandai_(r, H, 'Terkirim', (j.id && j.id.join ? j.id.join(',') : 'ok'));
      else tandai_(r, H, Number(r[H.percobaan]) >= 2 ? 'Gagal' : 'Ulang', String(j.reason || j.detail || x.getContentText()).slice(0, 200));
    });
    Utilities.sleep(Math.min(5, Number(set_('jeda_wa_detik', '2'))) * 300);
  });
}
function kirimEmail_(ke, subjek, teks, lampiran) {
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Kuota email harian habis');
  var opsi = { to: ke, subject: subjek || set_('nama_perusahaan'), name: set_('nama_perusahaan'), htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#111827">' + esc_(teks).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>') + '</div>', body: teks };
  if (lampiran) {
    var p = String(lampiran).split(':'), url = pastikanPdf_(p[0], p.slice(1).join(':')), m = String(url).match(/\/d\/([\w-]+)/);
    if (m) { try { opsi.attachments = [DriveApp.getFileById(m[1]).getBlob()]; } catch (e) { } }
  }
  MailApp.sendEmail(opsi);
}
function notifAntrean_(ctx) {
  var L = bacaLembar_('AntreanNotif', Math.max(2, (lembar_('AntreanNotif').getLastRow() || 2) - 150)), H = {};
  L.head.forEach(function (h, i) { H[h] = i; });
  var st = ctx.p.status;
  return { baris: L.rows.map(function (r, i) { var o = {}; L.head.forEach(function (h, j) { o[h] = r[j]; }); o.baris = L.mulai + i; o.pesan = String(o.pesan).slice(0, 300); return o; })
    .filter(function (o) { return !st || st === 'Semua' || o.status === st; }).reverse(), ada: prop_('ANTRIAN_ADA') === '1', fonnte: !!prop_('FONNTE_TOKEN'), kuota_email: MailApp.getRemainingDailyQuota(), events: daftarEvent_() };
}
function notifUlang_(ctx) {
  var sh = lembar_('AntreanNotif'), b = Number(ctx.p.baris); if (b < 2) throw galat_('VALIDATION', 'Baris tidak valid.');
  var H = HEADER_LEMBAR.AntreanNotif; sh.getRange(b, H.indexOf('status') + 1, 1, 2).setValues([['Antri', 0]]);
  if (b < Number(prop_('ANTRIAN_MULAI', '2'))) setProp_('ANTRIAN_MULAI', String(b));
  setProp_('ANTRIAN_ADA', '1'); flushProp_();
  return prosesAntrean_(5, 15000);
}
function notifUji_(ctx) {
  var p = ctx.p;
  if (p.kanal === 'WA') { if (!waValid_(p.tujuan)) throw galat_('VALIDATION', 'Nomor WA tidak valid.'); _ANTRE.push(barisAntre_({ kanal: 'WA', tujuan: wa62_(p.tujuan), nama: 'Uji', pesan: 'Tes notifikasi WhatsApp dari ' + set_('nama_perusahaan') + ' ✅', event: 'UJI' })); }
  else { if (!emailValid_(p.tujuan)) throw galat_('VALIDATION', 'Email tidak valid.'); _ANTRE.push(barisAntre_({ kanal: 'EMAIL', tujuan: p.tujuan, nama: 'Uji', subjek: 'Tes notifikasi PT. Mega Corindo Asia', pesan: 'Tes notifikasi email dari ' + set_('nama_perusahaan') + ' ✅', event: 'UJI' })); }
  lembarTambah_('AntreanNotif', _ANTRE); _ANTRE = []; setProp_('ANTRIAN_ADA', '1'); flushProp_();
  return prosesAntrean_(5, 20000);
}

/* ============================================================
 * TUGAS TERJADWAL
 * ============================================================ */
function cekTidakMelapor_() {
  var batas = Number(set_('batas_tidak_lapor_menit', '45')), c = CacheService.getScriptCache(), now = Date.now(), n = 0;
  DB.cari('Order', function (o) { return ST_AKTIF_GPS.indexOf(o.status) >= 0 && o.id_armada; }).forEach(function (o) {
    var p = posisiArmada_(o.id_armada), akhir = p ? new Date(p.waktu_kirim).getTime() : (jejak_(o).slice(-1)[0] ? new Date(jejak_(o).slice(-1)[0].t).getTime() : now);
    var menit = Math.round((now - akhir) / 60000);
    if (menit > batas && !c.get('tl_' + o.no_order)) {
      c.put('tl_' + o.no_order, '1', 3600);
      var a = DB.get('Armada', o.id_armada) || {};
      antreKe_('TIDAK_MELAPOR', ['admin'], { nopol: a.nopol, no_order: o.no_order, menit: menit, jam: p ? jam_(p.waktu_kirim) : '-' }, o.no_order); n++;
    }
  });
  return n;
}
function rekapBiayaMenunggu_() {
  var jam = Number(fmt_(new Date(), 'H')); if (jam < 7 || jam > 21) return;
  var c = CacheService.getScriptCache(); if (c.get('rekap_biaya')) return; c.put('rekap_biaya', '1', 7000);
  if (Number(prop_('BIAYA_BARU', '0')) === 0) return;
  var m = DB.cari('BiayaTrip', function (b) { return b.status === 'Menunggu'; });
  if (m.length) antreKe_('BIAYA_MENUNGGU', ['keuangan'], { jumlah: m.length, total: rp_(jumlah_(m, 'nominal')) }, 'rekap');
  setProp_('BIAYA_BARU', '0');
}
function pengingatHarian_() {
  var hari = tgl_(), ubah = [], pel = petakan_(DB.all('Pelanggan'), 'id_pelanggan');
  DB.all('Invoice').filter(function (i) { return ['Lunas', 'Batal', 'Belum Ditagih'].indexOf(i.status) < 0; }).forEach(function (i) {
    var h = selisihHari_(i.jatuh_tempo, hari);
    if (h < 0 && i.status === 'Terkirim') ubah.push({ row: i, patch: { status: 'Jatuh Tempo' } });
    var ket = h === 3 ? 'akan jatuh tempo dalam 3 hari' : h === 0 ? 'jatuh tempo hari ini' : h === -7 ? 'telah lewat jatuh tempo 7 hari' : '';
    if (ket) antreKe_('PENGINGAT_TEMPO', [orangPelanggan_(pel[i.id_pelanggan]), 'keuangan'], { no_invoice: i.no_invoice, sisa: rp_(i.sisa), jatuh_tempo: tglId_(i.jatuh_tempo), keterangan_tempo: ket,
      nama: pel[i.id_pelanggan] ? (pel[i.id_pelanggan].nama_kontak || pel[i.id_pelanggan].nama_perusahaan) : '', link_pdf: '{PDF:INV:' + i.no_invoice + '}' }, i.no_invoice);
  });
  if (ubah.length) DB.updateBanyak('Invoice', ubah);
  var daftar = [];
  DB.all('Armada').filter(function (a) { return a.status !== 'Nonaktif'; }).forEach(function (a) { [['STNK', a.exp_STNK], ['KIR', a.exp_KIR], ['Pajak', a.exp_pajak]].forEach(function (d) { if (!d[1]) return; var s = selisihHari_(d[1], hari); if (s === 30 || s === 7 || s === 0) daftar.push('• ' + d[0] + ' ' + a.nopol + ' — ' + tglId_(d[1]) + ' (' + s + ' hari)'); }); });
  DB.all('Sopir').filter(function (s) { return s.status !== 'Nonaktif' && s.exp_SIM; }).forEach(function (s) { var x = selisihHari_(s.exp_SIM, hari); if (x === 30 || x === 7 || x === 0) daftar.push('• SIM ' + s.nama + ' — ' + tglId_(s.exp_SIM) + ' (' + x + ' hari)'); });
  if (daftar.length) antreKe_('DOKUMEN_EXP', ['admin', 'owner'], { daftar: daftar.join('\n') }, 'exp-' + hari);
}
function rekapHarian_() {
  var h = tgl_(), o = DB.all('Order');
  var selesai = o.filter(function (x) { return String(x.waktu_selesai || '').slice(0, 10) === h; });
  var kas = []; try { kas = DB.query('Kas', "AND(NOT({dihapus}), {jenis}='Masuk', IS_SAME({tgl}, " + fq_(h) + ", 'day'))"); } catch (e) { }
  antreKe_('REKAP_HARIAN', ['owner'], { tanggal: tglId_(h), order_baru: o.filter(function (x) { return String(x.tgl_order).slice(0, 10) === h; }).length, order_selesai: selesai.length,
    pendapatan: rp_(jumlah_(selesai, 'tarif_sepakat')), biaya: rp_(jumlah_(selesai, 'tarif_sepakat') - jumlah_(selesai, 'laba_kotor')), kas_masuk: rp_(jumlah_(kas, 'nominal')), piutang: rp_(agingPiutang_().total.total) }, 'rekap-' + h);
}
function laporanBulanan_() {
  var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); var ym = fmt_(d, 'yyyy-MM'), a = aggBulan_(ym);
  antreKe_('LAPORAN_BULANAN', ['owner', 'keuangan'], { periode: BULAN_ID[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4), pendapatan: rp_(a.pendapatan), biaya: rp_(a.biaya), laba: rp_(a.laba), piutang: rp_(agingPiutang_().total.total) }, 'bulanan-' + ym);
}

/* ===== Publik.gs ===== */
/* ============================================================
 * Publik.gs — Halaman tanpa login: info beranda, tautan lacak
 *   pelanggan (token / no. order + 4 digit WA), verifikasi QR
 *   dokumen, dan formulir "Minta Penawaran" (masuk sebagai Draft).
 * Tidak pernah mengembalikan tarif, biaya, atau data order lain.
 * ============================================================ */
function aksiPublik_() {
  return {
    'pub.info': { publik: true, cache: 600, fn: pubInfo_ },
    'pub.lacak': { publik: true, cache: 45, fn: pubLacak_ },
    'pub.verifikasi': { publik: true, cache: 600, fn: pubVerifikasi_ },
    'pub.penawaran': { publik: true, tulis: true, fn: pubPenawaran_ }
  };
}

function pubInfo_() {
  var out = { set: pengaturan_(SETTING_PUBLIK), versi: APP_VERSION, db: AT.siap(), armada_jenis: [], aktif: 0, contoh: null };
  out.jenis_armada = jenisArmada_();
  if (!AT.siap()) return out;
  var jenis = {};
  DB.all('Armada').filter(function (a) { return a.status !== 'Nonaktif'; }).forEach(function (a) {
    var j = jenis[a.jenis] = jenis[a.jenis] || { jenis: a.jenis, unit: 0, tersedia: 0, foto_url: '', kap: [], area: '' };
    j.unit++; if (a.status === 'Tersedia') j.tersedia++; if (!j.foto_url && a.foto_url) j.foto_url = a.foto_url; if (a.kapasitas_ton) j.kap.push(Number(a.kapasitas_ton)); if (!j.area && a.area_operasi) j.area = a.area_operasi;
  });
  out.armada_jenis = Object.keys(jenis).map(function (k) { var j = jenis[k]; j.kap_min = j.kap.length ? Math.min.apply(null, j.kap) : 0; j.kap_maks = j.kap.length ? Math.max.apply(null, j.kap) : 0; delete j.kap; return j; }).sort(function (a, b) { return b.unit - a.unit; });
  var akt = DB.cari('Order', function (o) { return o.status === 'Dalam Perjalanan'; });
  out.aktif = akt.length;
  if (akt[0]) { var e = akt[0].eta ? Math.max(0, Math.round((new Date(akt[0].eta) - Date.now()) / 60000)) : null; out.contoh = { rute: akt[0].kota_asal + ' — ' + akt[0].kota_tujuan, eta_menit: e }; }
  return out;
}

function pubLacak_(ctx) {
  var p = ctx.p, o = null;
  if (p.t) { var t = String(p.t).replace(/[^\w]/g, '').slice(0, 40); o = DB.cari('Order', function (x) { return x.token_lacak && x.token_lacak === t; })[0]; if (!o && t.length === 24) o = DB.query('Order', '{token_lacak}=' + fq_(t), { maxRecords: 1, fields: kolomHot_('Order') })[0]; }
  else if (p.no && p.wa4) {
    var c = CacheService.getScriptCache(), k = 'lk_' + String(p.no).toUpperCase().slice(0, 20), n = Number(c.get(k) || 0);
    if (n >= 10) throw galat_('LOCKED', 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.');
    c.put(k, String(n + 1), 600);
    var no = String(p.no).toUpperCase().trim(), cand = DB.ambil('Order', no);
    if (cand) { var pel = DB.get('Pelanggan', cand.id_pelanggan) || {}; if (String(wa62_(pel.no_wa)).slice(-4) === String(p.wa4).replace(/\D/g, '').slice(-4) && cand.token_lacak) o = cand; }
  }
  if (!o || !o.token_lacak || o.status === 'Draft') throw galat_('NOT_FOUND', 'Kiriman tidak ditemukan. Periksa tautan atau nomor order Anda.');
  if (o.waktu_selesai && Date.now() - new Date(o.waktu_selesai).getTime() > 30 * 86400e3) throw galat_('EXPIRED', 'Tautan lacak sudah kedaluwarsa (30 hari setelah serah terima).');
  var a = o.id_armada ? DB.get('Armada', o.id_armada) || {} : {}, s = o.id_sopir ? DB.get('Sopir', o.id_sopir) || {} : {};
  var aktif = ST_AKTIF_GPS.indexOf(o.status) >= 0, pos = aktif ? posisiArmada_(o.id_armada) : null;
  var urutan = STATUS.slice(1, 7), jj = jejak_(o), waktu = {};
  jj.forEach(function (j) { waktu[j.s] = j; });
  var timeline = urutan.map(function (st) { var j = waktu[st]; return { status: st, waktu: j ? j.t : null, kota: st === 'Tiba/Bongkar' || st === 'Selesai (POD)' ? o.kota_tujuan : (st === 'Dalam Perjalanan' ? '' : o.kota_asal), selesai: !!j, aktif: o.status === st }; });
  var out = { no_order: o.no_order, kota_asal: o.kota_asal, kota_tujuan: o.kota_tujuan, status: o.status === 'Ditagih' || o.status === 'Lunas' ? 'Selesai (POD)' : o.status, dibatalkan: o.status === ST_BATAL,
    nopol: a.nopol || '', jenis_armada: a.jenis || o.jenis_armada || '', foto_armada: a.foto_url || '', sopir: s.nama ? String(s.nama).split(' ')[0] : '',
    eta: o.eta || null, timeline: timeline, posisi: pos ? { lat: pos.lat, lng: pos.lng, waktu: pos.waktu_kirim } : null,
    muat: o.lat_muat ? [o.lat_muat, o.lng_muat] : null, bongkar: o.lat_bongkar ? [o.lat_bongkar, o.lng_bongkar] : null, perusahaan: set_('nama_perusahaan'), pod: null, rute: [] };
  if (aktif || selesai_(o)) {
    var pts = []; try { pts = titikGpsOrder_(o); } catch (e) { }
    if (pts.length > 150) pts = padatkanRute_(pts, 0.0004);
    out.rute = pts.map(function (x) { return [Math.round(x.lat * 1e5) / 1e5, Math.round(x.lng * 1e5) / 1e5]; });
  }
  if (selesai_(o)) {
    var d = DB.query('Dokumen', 'AND({no_order}=' + fq_(o.no_order) + ", {jenis}='POD PDF')", { maxRecords: 1 })[0];
    out.pod = d ? d.url_drive : null;
    if (!d) out.pod_menyusul = true;
  }
  return out;
}

function pubVerifikasi_(ctx) {
  var raw = decodeURIComponent(String(ctx.p.kode || '')).trim(), i = raw.lastIndexOf('.');
  if (i < 0) throw galat_('VALIDATION', 'Kode verifikasi tidak lengkap.');
  var nomor = raw.slice(0, i), kode = raw.slice(i + 1).toUpperCase();
  var valid = samaAman_(kodeVerifikasi_(nomor), kode), out = { nomor: nomor, valid: valid, jenis: '', perusahaan: set_('nama_perusahaan') };
  if (!valid) return out;
  function samar(n) { return String(n || '').split(' ').map(function (w) { return w.length > 2 ? w.slice(0, 2) + '***' : w; }).join(' '); }
  if (nomor.indexOf('INV-') === 0) {
    var inv = DB.ambil('Invoice', nomor);
    if (!inv) return { nomor: nomor, valid: false };
    Object.assign(out, { jenis: 'Invoice', tanggal: inv.tgl_terbit, total: inv.total, status: inv.status, pelanggan: samar(namaPelanggan_(inv.id_pelanggan)), jatuh_tempo: inv.jatuh_tempo, jumlah_order: String(inv.daftar_order || '').split(',').filter(String).length });
  } else if (nomor.indexOf('KW-') === 0) {
    var b = DB.query('Pembayaran', '{no_kwitansi}=' + fq_(nomor), { maxRecords: 1 })[0];
    if (!b) return { nomor: nomor, valid: false };
    Object.assign(out, { jenis: 'Kwitansi', tanggal: b.tgl_bayar, total: b.nominal, status: 'Diterima', pelanggan: samar(namaPelanggan_(b.id_pelanggan)), referensi: b.no_invoice });
  } else if (nomor.indexOf('POD-') === 0 || nomor.indexOf('SJ-') === 0) {
    var no = nomor.replace(/^(POD|SJ)-/, ''), o = DB.ambil('Order', no);
    if (!o) return { nomor: nomor, valid: false };
    Object.assign(out, { jenis: nomor.indexOf('POD-') === 0 ? 'Bukti Serah Terima' : 'Surat Jalan', tanggal: o.waktu_selesai || o.tgl_order, status: o.status, rute: o.kota_asal + ' → ' + o.kota_tujuan, pelanggan: samar(namaPelanggan_(o.id_pelanggan)) });
  } else out.jenis = 'Dokumen';
  return out;
}

function pubPenawaran_(ctx) {
  var p = ctx.p;
  if (p.situs) return { ok: true };                     // honeypot: bot mengisi kolom tersembunyi
  wajib_(p, ['nama', 'wa', 'asal', 'tujuan']);
  if (!waValid_(p.wa)) throw galat_('VALIDATION', 'Nomor WhatsApp tidak valid.', { wa: 'Gunakan format 08xx / 62xx' });
  if (p.email && !emailValid_(p.email)) throw galat_('VALIDATION', 'Email tidak valid.', { email: 'Format email salah' });
  var c = CacheService.getScriptCache(), k = 'pnw_' + wa62_(p.wa), n = Number(c.get(k) || 0);
  if (n >= 3) throw galat_('LOCKED', 'Permintaan Anda sudah kami terima. Tim kami akan segera menghubungi.');
  c.put(k, String(n + 1), 3600);
  var wa = wa62_(p.wa), pel = DB.cari('Pelanggan', function (x) { return wa62_(x.no_wa) === wa; })[0];
  if (!pel) pel = DB.insert('Pelanggan', [{ id_pelanggan: idBaru_('Pelanggan'), nama_perusahaan: bersih_(p.perusahaan || p.nama, 100), nama_kontak: bersih_(p.nama, 80), no_wa: wa, email: bersih_(p.email, 100), termin_hari: 14, opsi_notif: ['WA'], status: 'Aktif' }])[0];
  var jadwal = p.tanggal && /^\d{4}-\d{2}-\d{2}/.test(p.tanggal) ? new Date(String(p.tanggal).slice(0, 10) + 'T08:00:00').toISOString() : new Date(Date.now() + 2 * 86400e3).toISOString();
  var t = cariTarif_(p.asal, p.tujuan, p.jenis_armada);
  var o = { no_order: nomorBaru_('ORD'), tgl_order: tgl_(), id_pelanggan: pel.id_pelanggan, kota_asal: bersih_(p.asal, 60), kota_tujuan: bersih_(p.tujuan, 60), jenis_armada: jenisBaku_(p.jenis_armada),
    jenis_muatan: bersih_(p.muatan, 60), berat_ton: angka_(p.berat), jadwal_muat: jadwal, status: 'Draft', sumber: 'Web', catatan: 'Permintaan web: ' + bersih_(p.catatan, 500), dokumen_lengkap: 'Tidak',
    id_tarif: t ? t.id_tarif : '', tarif_standar: t ? t.tarif_standar : null, tarif_sepakat: t ? t.tarif_standar : null, radius_geofence_m: Number(set_('radius_geofence_m', '300')),
    jejak: JSON.stringify([{ s: 'Draft', t: sekarang_(), src: 'Web', oleh: bersih_(p.nama, 60) }]), dibuat_oleh: 'web' };
  DB.insert('Order', [o]);
  lembarTambah_('Penawaran', [[sekarang_(), p.nama, wa, p.email || '', p.asal, p.tujuan, p.jenis_armada || '', p.tanggal || '', p.catatan || '', o.no_order]]);
  antreKe_('PENAWARAN_MASUK', ['admin'], { no_order: o.no_order, pemohon: p.nama, wa: wa, rute: o.kota_asal + ' → ' + o.kota_tujuan, jenis_armada: o.jenis_armada || '-', tanggal: tglId_(jadwal) }, o.no_order);
  return { ok: true, no_order: o.no_order };
}

/* ===== Sistem.gs ===== */
/* ============================================================
 * Sistem.gs — setupAppEnvironment (jalankan sekali dari editor),
 *   pembuatan tabel Airtable otomatis, pemicu terjadwal, hangatkan
 *   cache, arsip triwulanan, status sistem, audit log, data contoh.
 * ============================================================ */
function aksiSistem_() {
  return {
    'sys.status': { peran: ['Owner'], fn: sysStatus_ },
    'sys.siapkanAirtable': { peran: ['Owner'], tulis: true, kunci: false, fn: function () { return siapkanAirtable_(); } },
    'sys.segarkan': { peran: KANTOR, tulis: true, kunci: false, fn: function () { bersihkanCache(); return { ok: true }; } },
    'sys.dataContoh': { peran: ['Owner'], tulis: true, fn: dataContoh_ },
    'sys.pasangPemicu': { peran: ['Owner'], tulis: true, kunci: false, fn: function () { return { jumlah: pasangPemicu() }; } },
    'audit.list': { peran: ['Owner'], fn: auditList_ }
  };
}

/* ============================================================
 * SETUP — idempoten, aman dijalankan berulang
 * ============================================================ */
function setupAppEnvironment() {
  Logger.log('🚀 Memulai setup ' + APP_NAME + ' v' + APP_VERSION + ' …');
  setupRahasia_();
  /* folder Drive */
  var root = null;
  try { if (prop_('DRIVE_ROOT_ID')) root = DriveApp.getFolderById(prop_('DRIVE_ROOT_ID')); } catch (e) { root = null; }
  if (!root) { root = DriveApp.createFolder('PT. Mega Corindo Asia - Logistic and Transportation'); setProp_('DRIVE_ROOT_ID', root.getId()); Logger.log('📁 Folder Drive dibuat: ' + root.getUrl()); }
  var sub = { FOLDER_DOKUMEN: 'Dokumen', FOLDER_STRUK: 'Struk', FOLDER_INVOICE: 'Invoice', FOLDER_KWITANSI: 'Kwitansi', FOLDER_BUKTI: 'Bukti Bayar', FOLDER_ARSIP: 'Arsip' };
  Object.keys(sub).forEach(function (k) {
    var ok = false; try { if (prop_(k)) { DriveApp.getFolderById(prop_(k)); ok = true; } } catch (e) { }
    if (!ok) { var it = root.getFoldersByName(sub[k]); setProp_(k, (it.hasNext() ? it.next() : root.createFolder(sub[k])).getId()); }
  });
  flushProp_();
  /* spreadsheet data (antrean, audit, arsip, penawaran) */
  var ss = null; try { if (prop_('DATA_SHEET_ID')) ss = SpreadsheetApp.openById(prop_('DATA_SHEET_ID')); } catch (e) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create('PT. Mega Corindo Asia - Logistic and Transportation - Data'); DriveApp.getFileById(ss.getId()).moveTo(root);
    setProp_('DATA_SHEET_ID', ss.getId()); flushProp_();
    ss.getSheets()[0].setName('Info').getRange(1, 1, 3, 2).setValues([['Aplikasi', APP_NAME], ['Versi', APP_VERSION], ['Catatan', 'Jangan ubah nama tab. Data bisnis utama ada di Airtable.']]);
    Logger.log('🗃️ Spreadsheet data dibuat: ' + ss.getUrl());
  }
  _SS[ss.getId()] = ss;
  ['AntreanNotif', 'AuditLog', 'Penawaran'].forEach(function (n) { lembar_(n); });
  setProp_('GPS_SHEET_ID', ssGps_().getId()); flushProp_();
  if (!prop_('ANTRIAN_MULAI')) setProp_('ANTRIAN_MULAI', '2');
  flushProp_();
  pasangPemicu();
  if (AT.siap()) { try { var h = siapkanAirtable_(); Logger.log('🧩 Airtable: ' + JSON.stringify(h)); } catch (e) { Logger.log('⚠️ Airtable belum siap: ' + e.message); } }
  else Logger.log('ℹ️ Airtable belum dihubungkan. Setelah login darurat, isi token & Base ID di Pengaturan → Integrasi lalu tekan "Siapkan tabel Airtable".');
  Logger.log('✅ Setup selesai. Lanjutkan: Deploy → Aplikasi web.');
}

/* Buat tabel/field Airtable yang belum ada (butuh scope schema.bases:write sementara) */
function tipeAirtable_(t) {
  if (t === 't') return { type: 'singleLineText' };
  if (t === 'lt') return { type: 'multilineText' };
  if (t === 'n') return { type: 'number', options: { precision: 2 } };
  if (t === 'rp') return { type: 'currency', options: { precision: 0, symbol: 'Rp' } };
  if (t === 'd') return { type: 'date', options: { dateFormat: { name: 'iso' } } };
  if (t === 'dt') return { type: 'dateTime', options: { dateFormat: { name: 'iso' }, timeFormat: { name: '24hour' }, timeZone: 'Asia/Makassar' } };
  if (t === 'email') return { type: 'email' };
  if (t === 'url') return { type: 'url' };
  if (t === 'cb') return { type: 'checkbox', options: { icon: 'check', color: 'greenBright' } };
  if (Array.isArray(t)) return { type: 'singleSelect', options: { choices: t.map(function (n) { return { name: n }; }) } };
  if (t && t.m) return { type: 'multipleSelects', options: { choices: t.m.map(function (n) { return { name: n }; }) } };
  return { type: 'singleLineText' };
}
function siapkanAirtable_() {
  var ada = {}, hasil = { tabel_baru: [], field_baru: 0, akun: 0, pengaturan: 0 };
  (AT.meta('get', 'tables').tables || []).forEach(function (t) { ada[t.name] = t; });
  var S = SK_();
  Object.keys(S).forEach(function (nama) {
    var f = S[nama].f, kunci = Object.keys(f);
    if (!ada[nama]) {
      AT.meta('post', 'tables', { name: nama, fields: kunci.map(function (k) { var x = tipeAirtable_(f[k]); x.name = k; if (k === kunci[0]) { x.type = 'singleLineText'; delete x.options; } return x; }) });
      hasil.tabel_baru.push(nama);
    } else {
      var punya = {}; ada[nama].fields.forEach(function (x) { punya[x.name] = 1; });
      kunci.forEach(function (k) { if (!punya[k]) { var x = tipeAirtable_(f[k]); x.name = k; AT.meta('post', 'tables/' + ada[nama].id + '/fields', x); hasil.field_baru++; } });
    }
  });
  bersihkanCache();
  /* seed akun & pengaturan bila kosong */
  kunci_(function () {
    if (!DB.all('Akun').length) { DB.insert('Akun', akunBawaan_().map(function (a) { return { kode_akun: a[0], nama_akun: a[1], tipe: a[2], saldo_awal: 0, saldo_terkini: 0, aktif: true }; })); hasil.akun = akunBawaan_().length; }
    if (!DB.all('Pengaturan').length) { var b = pengaturanBawaan_(); DB.insert('Pengaturan', Object.keys(b).map(function (k) { return { kunci: k, nilai: b[k] }; })); hasil.pengaturan = Object.keys(b).length; }
  });
  return hasil;
}

/* ============================================================
 * PEMICU TERJADWAL (8.2)
 * ============================================================ */
function pasangPemicu() {
  var nama = ['pemicuMenit', 'pemicu15Menit', 'pemicuHarian', 'pemicuMalam', 'pemicuBulanan'];
  ScriptApp.getProjectTriggers().forEach(function (t) { if (nama.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('pemicuMenit').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('pemicu15Menit').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('pemicuHarian').timeBased().atHour(7).everyDays(1).create();
  ScriptApp.newTrigger('pemicuMalam').timeBased().atHour(20).nearMinute(0).everyDays(1).create();
  ScriptApp.newTrigger('pemicuBulanan').timeBased().onMonthDay(1).atHour(6).create();
  Logger.log('⏰ ' + nama.length + ' pemicu terpasang.');
  return nama.length;
}
function aman_(nama, fn) { try { fn(); } catch (e) { console.error(nama + ': ' + (e.stack || e.message)); } try { tutupEksekusi_(); } catch (e2) { console.error('tutup: ' + e2.message); } }
function pemicuMenit() {
  aman_('antrean', function () { prosesAntrean_(40, 200000); });
  aman_('pemakaian', simpanPemakaianAT_);
  var jam = Number(fmt_(new Date(), 'H'));
  if (jam >= 5 && jam <= 22 && prop_('KEEP_WARM', 'on') !== 'off') aman_('hangat', function () { hangatkan_('tick'); });
}
function pemicu15Menit() {
  if (!AT.siap()) return;
  aman_('tidak melapor', cekTidakMelapor_);
  aman_('rekap biaya', rekapBiayaMenunggu_);
}
function pemicuHarian() { if (AT.siap()) aman_('pengingat', function () { kunci_(pengingatHarian_); }); }
function pemicuMalam() { if (AT.siap()) aman_('rekap harian', rekapHarian_); }
function pemicuBulanan() {
  if (!AT.siap()) return;
  aman_('laporan bulanan', laporanBulanan_);
  var bln = Number(fmt_(new Date(), 'M'));
  if ([1, 4, 7, 10].indexOf(bln) >= 0) aman_('arsip', arsipTriwulan);
}
function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  if (!AT.siap()) return 'belum';
  ['Pengaturan', 'Pengguna', 'Armada', 'Sopir', 'Pelanggan', 'Tarif', 'Akun', 'Order', 'UangJalan', 'BiayaTrip', 'Invoice', 'Persetujuan'].forEach(function (t) { try { tb_(t); } catch (e) { } });
  return 'ok';
}

/* ============================================================
 * ARSIP TRIWULANAN (4.2) — StatusLog & Dokumen order Lunas > 3 bulan
 * dipindah ke spreadsheet arsip, lalu dihapus dari Airtable.
 * ============================================================ */
function arsipTriwulan() {
  var batas = tgl_(tambahHari_(new Date(), -92)), t0 = Date.now(), total = 0;
  var lunas = DB.query('Order', "AND({status}='Lunas', IS_BEFORE({waktu_selesai}, " + fq_(batas) + "))", { fields: ['no_order'] }).map(function (o) { return o.no_order; });
  var set = {}; lunas.forEach(function (n) { set[n] = 1; });
  ['StatusLog', 'Dokumen'].forEach(function (t) {
    if (Date.now() - t0 > 240000) return;
    var rows = DB.query(t, "IS_BEFORE({waktu}, " + fq_(batas) + ")").filter(function (r) { return set[r.no_order]; });
    if (!rows.length) return;
    var kolom = Object.keys(SK_(t).f);
    lembarTambah_('Arsip_' + t, rows.map(function (r) { return kolom.map(function (k) { return r[k] === undefined ? '' : r[k]; }); }));
    DB.hapus(t, rows); total += rows.length;
  });
  tutupEksekusi_();
  Logger.log('🗄️ Arsip selesai: ' + total + ' record dipindahkan.');
  return total;
}

/* ============================================================
 * STATUS & AUDIT
 * ============================================================ */
function sysStatus_() {
  var pem = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  var hitung = {};
  if (AT.siap()) ['Order', 'Pengguna', 'Armada', 'Sopir', 'Pelanggan', 'Invoice'].forEach(function (t) { try { hitung[t] = DB.all(t).length; } catch (e) { hitung[t] = 'galat'; } });
  return { versi: APP_VERSION, airtable: AT.siap(), pemakaian_api_bulan_ini: pemakaianAT_(), jatah_api: 100000, pemicu: pem, kuota_email: MailApp.getRemainingDailyQuota(),
    fonnte: !!prop_('FONNTE_TOKEN'), drive: !!prop_('DRIVE_ROOT_ID'), data_sheet: prop_('DATA_SHEET_ID') ? 'https://docs.google.com/spreadsheets/d/' + prop_('DATA_SHEET_ID') : '',
    gps_sheet: prop_('GPS_SHEET_ID') ? 'https://docs.google.com/spreadsheets/d/' + prop_('GPS_SHEET_ID') : '', antrean_ada: prop_('ANTRIAN_ADA') === '1', jumlah_record_panas: hitung, rahasia: setRahasia_() };
}
function auditList_(ctx) {
  var sh = lembar_('AuditLog'), last = sh.getLastRow(); if (last < 2) return [];
  var n = Math.min(300, last - 1), v = sh.getRange(last - n + 1, 1, n, 8).getValues(), q = String(ctx.p.q || '').toLowerCase();
  return v.reverse().map(function (r) { return { waktu: r[0], id_pengguna: r[1], nama: r[2], aksi: r[3], tabel: r[4], id_record: r[5], data_lama: r[6], data_baru: r[7] }; })
    .filter(function (r) { return !q || (r.nama + ' ' + r.aksi + ' ' + r.tabel + ' ' + r.id_record).toLowerCase().indexOf(q) >= 0; });
}


/* ===== Contoh.gs ===== */
/* ============================================================
 * Contoh.gs — Data contoh lengkap untuk mencoba aplikasi:
 *   data induk, pengguna tiap peran, order di semua status, GPS,
 *   uang jalan, biaya trip, invoice & pembayaran, kas, riwayat 5 bulan.
 * Selama pengisian: WA/email TIDAK dikirim, PDF tidak dibuat,
 * dan semua foto memakai satu berkas Drive "foto-contoh".
 * Hanya bisa dijalankan saat master masih kosong (Owner).
 * ============================================================ */
var _MODE_CONTOH = false, _BERKAS_CONTOH = null;
var FOTO_CONTOH = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADICAMAAACu2siZAAADAFBMVEULEiD5cxYeKTuUo7j///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAXawexAAACnklEQVR42u3d0XKbMBBAUarq/7+502nSAJJACSsM+Nyn2Jid9YmTmLx4miRJkiRJkiRJkiRJ+kH5s9nN1ZHKsfX5i1uzrz+/2Bk2v/fWgPUblWN1/vJWC7DUvDPggmP+zOdHy2MLo8pD5lo7wx4EWD7T5rHi+a4esg1YH3pvwIpb5ZlVT6g95N9P7jbTivjmvwOHAOZOwOqvWIDTWwAO/BH+ehk++Ud4JOD0ToDxf4WXb7Qf/1c4/n3g8pLj+e8Dy6uN9VXaN69EyiuS5gXkMwCL692S91vXwk3AB10LS5IkSZIkSZIkSZIkSZIkvWW/rhRAgAABAgQIECBAgAABAgQIECBAgAABAgQIEOAbAP7+YQABAgQIECBAgAABAgQIECBAgAABAgQIECBAgAABAgQIECBAgAABAgQIECBAgABvAvjx+XhhPrvzNow+zr0R4PxTaXOc3ua8Hb2m4RUBc44V7JrX41cTvB5gLovka83r4asRXg4w51jB3nmdfoXg1QBzjhXsntfrtxYE+CzArzXT3w4L9s/b8lude2HA5cqLtY/57c9r+5XnXh8wpWLrQ4Ad85qAlXMvD5hSufURwJ55LcDauZcFzBtL55gXYHNexwuw+hKcpmt9rnqx8/+tT54XvQtAgACfCZgC21z65HnRu7QaAZj37xw/L3qXUwDTxtKnz4ve5UzAHPVNPzIvepdTAfPGPWfNi97lFMDU/A/IC+ZF73IKYGr8D+4l86J3AXgHwBS985F5J/jFA6bonY/MG+83ALBY+6XzBvONAUzROx+ZN9hvDOCA9/zR1zOXB3ybAAIECBCgAAIECFAAAQIEKIAAAQIUQIAAAQogQIAABRAgQIACCBAgQAEECBCgAAIECFAAAQIECFBH+gOVPfNhBiV6AwAAAABJRU5ErkJggg==';
var KOTA_CONTOH = { Makassar: [-5.1263, 119.4083], Parepare: [-4.0135, 119.6255], Palopo: [-3.0016, 120.1955], Bulukumba: [-5.5571, 120.1949], Maros: [-5.0062, 119.5729], Pangkep: [-4.8306, 119.5500] };

function dataContoh_(ctx) {
  if (DB.all('Armada').length || DB.all('Pelanggan').length) throw galat_('VALIDATION', 'Data contoh hanya bisa dibuat saat data induk (Armada & Pelanggan) masih kosong.');
  _MODE_CONTOH = true; _BERKAS_CONTOH = null;
  mulaiPenyanggaAT_();                     // tampung semua tulis, kirim per 10 record di akhir (hemat kuota & waktu)
  try { var hasil = isiContoh_(ctx); selesaiPenyanggaAT_(); return hasil; }
  catch (e) { buangPenyanggaAT_(); throw e; }
  finally { _MODE_CONTOH = false; _BERKAS_CONTOH = null; _ATBUF = null; }
}

function isiContoh_(ctx) {
  var antre0 = _ANTRE.length;
  var tok = { owner: buatSesi_({ id_pengguna: ctx.u.id, peran: ctx.u.r, nama: ctx.u.n, darurat: ctx.u.d }) };
  var aksi = function (nama, payload, token) {
    var r = jalankan_({ action: nama, token: token || tok.owner, payload: payload || {} });
    if (!r.ok) throw galat_('SERVER', 'Data contoh gagal di langkah ' + nama + ': ' + ((r.error || {}).message || '?'));
    return r.data;
  };
  var baca = function (nama, payload, token) { payload = payload || {}; payload._fresh = true; return aksi(nama, payload, token); };
  var iso = function (menitLalu) { return new Date(Date.now() - menitLalu * 60000).toISOString(); };
  var j = function (jamLagi) { return new Date(Date.now() + jamLagi * 3600e3).toISOString(); };
  var tglLalu = function (hari) { return tgl_(tambahHari_(new Date(), -hari)); };
  var depan = tgl_(tambahHari_(new Date(), 300));

  /* 1. data induk */
  var pel = [['PT Sinar Semen Celebes', 'Andi Rahman', '081100000101', 30], ['CV Karya Logistik', 'Budi Hartono', '081100000102', 14],
    ['PT Agro Makmur Sulawesi', 'Citra Lestari', '081100000103', 21], ['PT Nabati Sejahtera', 'Dewi Anggraini', '081100000104', 30]];
  pel.forEach(function (p, i) { aksi('mst.simpan', { tabel: 'Pelanggan', data: { nama_perusahaan: p[0] + ' (Contoh)', nama_kontak: p[1], no_wa: p[2], email: 'pelanggan' + (i + 1) + '@example.com', termin_hari: p[3], opsi_notif: ['Email'], alamat: 'Makassar' } }); });
  var arm = [['DD 8123 XY', 'Tronton', 20], ['DD 8456 AB', 'Tronton', 20], ['DD 9012 KC', 'Fuso', 10], ['DD 7788 LM', 'Wingbox', 18], ['DD 1234 QR', 'CDD', 5], ['DD 5566 ST', 'CDD', 5], ['DD 3344 UV', 'Pikap', 1.5]];
  arm.forEach(function (a, i) { aksi('mst.simpan', { tabel: 'Armada', data: { nopol: a[0], jenis: a[1], kapasitas_ton: a[2], exp_STNK: depan, exp_KIR: tgl_(tambahHari_(new Date(), i === 0 ? 20 : 200)), exp_pajak: depan, area_operasi: 'Sulawesi Selatan' } }); });
  var armada = DB.all('Armada'), A = function (jenis, i) { return armada.filter(function (a) { return a.jenis === jenis; })[i || 0]; };
  var sop = [['Andi Saputra (Contoh)', '081100000201'], ['Rahmat Hidayat (Contoh)', '081100000202'], ['Dedi Kurniawan (Contoh)', '081100000203'], ['Hendra Wijaya (Contoh)', '081100000204']];
  sop.forEach(function (s, i) { aksi('mst.simpan', { tabel: 'Sopir', data: { nama: s[0], no_wa: s[1], jenis_SIM: 'B2 Umum', exp_SIM: depan, id_armada_default: [A('Tronton').id_armada, A('Tronton', 1).id_armada, A('Fuso').id_armada, A('Wingbox').id_armada][i], buat_akun: true, sandi: 'sopir12345' } }); });
  var tr = [['Makassar', 'Parepare', 'Tronton', 4500000, 1500000, 4, 155], ['Makassar', 'Parepare', 'CDD', 2200000, 800000, 3.5, 155], ['Makassar', 'Palopo', 'Tronton', 8500000, 2800000, 9, 360],
    ['Makassar', 'Bulukumba', 'Fuso', 3800000, 1200000, 4, 153], ['Maros', 'Pangkep', 'Wingbox', 2500000, 700000, 1.5, 30], ['Makassar', 'Kendari', 'Tronton', 15000000, 5000000, 20, 650], ['Makassar', 'Maros', 'Pikap', 650000, 200000, 1, 30]];
  tr.forEach(function (t) { aksi('mst.simpan', { tabel: 'Tarif', data: { kota_asal: t[0], kota_tujuan: t[1], jenis_armada: t[2], tarif_standar: t[3], uang_jalan_standar: t[4], estimasi_jam: t[5], jarak_km: t[6] } }); });
  aksi('mst.simpan', { tabel: 'Pengguna', data: { nama: 'Sari Dispatcher (Contoh)', peran: 'Admin', no_wa: '081100000301', sandi: 'admin12345' } });
  aksi('mst.simpan', { tabel: 'Pengguna', data: { nama: 'Rina Keuangan (Contoh)', peran: 'Keuangan', no_wa: '081100000302', email: 'keuangan@example.com', sandi: 'keu123456' } });

  var pengguna = DB.all('Pengguna'), sesi = function (wa) {
    var u = pengguna.filter(function (x) { return wa62_(x.no_wa) === wa62_(wa); })[0];
    var s = DB.cari('Sopir', function (x) { return x.id_pengguna === u.id_pengguna; })[0];
    return buatSesi_({ id_pengguna: u.id_pengguna, peran: u.peran, nama: u.nama, id_sopir: s ? s.id_sopir : '' });
  };
  tok.admin = sesi('081100000301'); tok.keu = sesi('081100000302');
  var pelanggan = DB.all('Pelanggan'), sopir = DB.all('Sopir'), tokS = sopir.map(function (s) { return sesi(s.no_wa); });

  /* 2. alur order */
  var titik = function (asal, tujuan) { return { lat_muat: KOTA_CONTOH[asal][0], lng_muat: KOTA_CONTOH[asal][1], lat_bongkar: KOTA_CONTOH[tujuan][0], lng_bongkar: KOTA_CONTOH[tujuan][1], alamat_muat: 'Gudang ' + asal, alamat_bongkar: 'Gudang Penerima ' + tujuan }; };
  var buat = function (d) { if (d.jadwal_muat && new Date(d.jadwal_muat) < new Date()) d.tgl_order = tgl_(new Date(d.jadwal_muat)); return aksi('order.simpan', { data: d }, tok.admin).no_order; };
  var jalur = function (a, b, n, sampai) { var out = []; for (var i = 0; i <= n; i++) { var f = i / n * sampai, bel = Math.sin(f * Math.PI) * 0.06; out.push([a[0] + (b[0] - a[0]) * f + bel * 0.4, a[1] + (b[1] - a[1]) * f - bel]); } return out; };
  var jalan = function (no, iS, tahap, persen) {
    var st = tokS[iS], o = DB.cari('Order', function (x) { return x.no_order === no; })[0], a = [Number(o.lat_muat), Number(o.lng_muat)], b = [Number(o.lat_bongkar), Number(o.lng_bongkar)];
    ['Menuju Lokasi Muat', 'Proses Muat', 'Dalam Perjalanan', 'Tiba/Bongkar'].slice(0, tahap).forEach(function (s, k) {
      var pos = s === 'Menuju Lokasi Muat' ? [a[0] - 0.03, a[1] + 0.02] : (s === 'Tiba/Bongkar' ? b : a);
      aksi('sopir.status', { no: no, status: s, lat: pos[0], lng: pos[1], waktu: iso((tahap - k) * 70) }, st);
    });
    if (tahap >= 3) aksi('gps.kirim', { titik: jalur(a, b, 14, persen || 1).map(function (p, i, arr) { return { lat: p[0], lng: p[1], acc: 12, spd: 45 + (i % 4) * 5, bat: 90 - i * 2, t: iso((arr.length - i) * 12), src: 'Interval' }; }) }, st);
    return st;
  };
  var pod = function (no, st, penerima, tujuan) {
    ['Surat Jalan', 'Foto Bongkar'].forEach(function (x) { aksi('dok.unggah', { no: no, jenis: x, data: FOTO_CONTOH }, st); });
    aksi('dok.unggah', { no: no, jenis: 'TTD Penerima', data: FOTO_CONTOH, nama_penerima: penerima }, st);
    aksi('sopir.status', { no: no, status: 'Selesai (POD)', lat: KOTA_CONTOH[tujuan][0], lng: KOTA_CONTOH[tujuan][1], penerima: penerima }, st);
  };
  var tutupTrip = function (no) {
    var ids = baca('biaya.list', { status: 'Menunggu' }, tok.keu).filter(function (b) { return b.no_order === no; }).map(function (b) { return b.id_biaya; });
    if (ids.length) aksi('biaya.verifikasi', { ids: ids, setuju: true }, tok.keu);
    var uj = baca('uj.list', {}, tok.keu).daftar.filter(function (u) { return u.no_order === no; })[0];
    if (uj) aksi('uj.rekonsiliasi', { id: uj.id_uj }, tok.keu);
  };

  /* order aktif hari ini */
  var o1 = buat(Object.assign({ id_pelanggan: pelanggan[0].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Parepare', jenis_armada: 'Tronton', jadwal_muat: j(-5), berat_ton: 24, jenis_muatan: 'Semen Curah', id_armada: A('Tronton').id_armada, id_sopir: sopir[0].id_sopir, konfirmasi: true }, titik('Makassar', 'Parepare')));
  aksi('uj.beri', { no: o1, metode: 'Tunai' }, tok.keu);
  var s0 = jalan(o1, 0, 3, 0.62);
  aksi('biaya.catat', { no: o1, kategori: 'BBM', nominal: 450000, keterangan: 'SPBU Maros', data: FOTO_CONTOH }, s0);
  aksi('biaya.catat', { no: o1, kategori: 'Tol', nominal: 185000, keterangan: 'Tol Seksi 4', data: FOTO_CONTOH }, s0);
  var o2 = buat(Object.assign({ id_pelanggan: pelanggan[1].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Palopo', jenis_armada: 'Tronton', jadwal_muat: j(-1), berat_ton: 18, jenis_muatan: 'Sembako', id_armada: A('Tronton', 1).id_armada, id_sopir: sopir[1].id_sopir, konfirmasi: true }, titik('Makassar', 'Palopo')));
  aksi('uj.beri', { no: o2, metode: 'Transfer', kode_akun: '1-201' }, tok.keu);
  jalan(o2, 1, 1);
  var o3 = buat(Object.assign({ id_pelanggan: pelanggan[3].id_pelanggan, kota_asal: 'Maros', kota_tujuan: 'Pangkep', jenis_armada: 'Wingbox', jadwal_muat: j(-4), berat_ton: 12, jenis_muatan: 'Minyak Goreng', id_armada: A('Wingbox').id_armada, id_sopir: sopir[3].id_sopir, konfirmasi: true }, titik('Maros', 'Pangkep')));
  aksi('uj.beri', { no: o3, metode: 'Tunai' }, tok.keu);
  var s3 = jalan(o3, 3, 4, 1);
  aksi('dok.unggah', { no: o3, jenis: 'Foto Bongkar', data: FOTO_CONTOH }, s3);
  aksi('biaya.catat', { no: o3, kategori: 'Bongkar-Muat', nominal: 250000, keterangan: 'Kuli bongkar', data: FOTO_CONTOH }, s3);
  var o4 = buat(Object.assign({ id_pelanggan: pelanggan[2].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Bulukumba', jenis_armada: 'Fuso', jadwal_muat: j(-9), berat_ton: 8, jenis_muatan: 'Pupuk', id_armada: A('Fuso').id_armada, id_sopir: sopir[2].id_sopir, konfirmasi: true }, titik('Makassar', 'Bulukumba')));
  aksi('uj.beri', { no: o4, metode: 'Tunai' }, tok.keu);
  var s2 = jalan(o4, 2, 4, 1);
  aksi('biaya.catat', { no: o4, kategori: 'BBM', nominal: 600000, data: FOTO_CONTOH }, s2);
  pod(o4, s2, 'Pak Yusuf', 'Bulukumba');
  tutupTrip(o4);
  /* order terjadwal, draft, penawaran publik, dan diskon menunggu persetujuan Owner */
  buat(Object.assign({ id_pelanggan: pelanggan[0].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Parepare', jenis_armada: 'CDD', jadwal_muat: j(5), berat_ton: 4.2, jenis_muatan: 'Kemasan', id_armada: A('CDD').id_armada, konfirmasi: true }, titik('Makassar', 'Parepare')));
  buat(Object.assign({ id_pelanggan: pelanggan[2].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Bulukumba', jenis_armada: 'Fuso', jadwal_muat: j(20), berat_ton: 6, jenis_muatan: 'Gabah' }, titik('Makassar', 'Bulukumba')));
  var oD = buat(Object.assign({ id_pelanggan: pelanggan[1].id_pelanggan, kota_asal: 'Makassar', kota_tujuan: 'Palopo', jenis_armada: 'Tronton', jadwal_muat: j(28), tarif_sepakat: 7000000, berat_ton: 20 }, titik('Makassar', 'Palopo')));
  aksi('order.konfirmasi', { no: oD }, tok.admin);
  aksi('pub.penawaran', { nama: 'Ibu Sari (Contoh)', perusahaan: 'UD Sumber Rezeki', wa: '081100000401', asal: 'Makassar', tujuan: 'Parepare', jenis_armada: 'CDD', tanggal: tgl_(tambahHari_(new Date(), 3)), muatan: 'Air mineral', berat: 4 }, '');

  /* order selesai → invoice (lunas, bayar sebagian, lewat tempo) */
  var selesaiLalu = function (iPel, asal, tujuan, jenis, iS, tarif) {
    var no = buat(Object.assign({ id_pelanggan: pelanggan[iPel].id_pelanggan, kota_asal: asal, kota_tujuan: tujuan, jenis_armada: jenis, jadwal_muat: j(-30), id_armada: A(jenis).id_armada, id_sopir: sopir[iS].id_sopir, konfirmasi: true, tarif_sepakat: tarif }, titik(asal, tujuan)));
    aksi('uj.beri', { no: no, metode: 'Tunai' }, tok.keu);
    var st = jalan(no, iS, 4, 1);
    aksi('biaya.catat', { no: no, kategori: 'BBM', nominal: Math.round(tarif * 0.12 / 1000) * 1000, data: FOTO_CONTOH }, st);
    pod(no, st, 'Penerima Gudang', tujuan);
    tutupTrip(no);
    return no;
  };
  var x1 = selesaiLalu(0, 'Makassar', 'Parepare', 'Tronton', 1, 4500000), x2 = selesaiLalu(0, 'Maros', 'Pangkep', 'Wingbox', 3, 2500000),
    x3 = selesaiLalu(1, 'Makassar', 'Parepare', 'CDD', 2, 2200000), x4 = selesaiLalu(2, 'Makassar', 'Bulukumba', 'Fuso', 2, 3800000);
  var i1 = aksi('inv.buat', { id_pelanggan: pelanggan[0].id_pelanggan, orders: [x1, x2], kirim: true }, tok.keu);
  aksi('inv.bayar', { no: i1.no_invoice, nominal: 3000000, tgl: tgl_(), metode: 'Transfer' }, tok.keu);
  var i2 = aksi('inv.buat', { id_pelanggan: pelanggan[1].id_pelanggan, orders: [x3], kirim: true }, tok.keu);
  aksi('inv.bayar', { no: i2.no_invoice, nominal: 2200000, tgl: tgl_(), metode: 'Transfer' }, tok.keu);
  var i3 = aksi('inv.buat', { id_pelanggan: pelanggan[2].id_pelanggan, orders: [x4], kirim: true }, tok.keu);
  aksi('kas.manual', { tgl: tgl_(), kode_akun: '1-201', kode_akun_lawan: '4-101', jenis: 'Masuk', nominal: 50000000, keterangan: 'Setoran modal kerja (contoh)' }, tok.owner);
  aksi('kas.manual', { tgl: tgl_(), kode_akun: '1-201', kode_akun_lawan: '6-102', jenis: 'Keluar', nominal: 3500000, keterangan: 'Sewa kantor bulan ini (contoh)' }, tok.keu);
  aksi('kas.manual', { tgl: tgl_(), kode_akun: '1-201', kode_akun_lawan: '5-102', jenis: 'Keluar', nominal: 1750000, keterangan: 'Ganti 2 ban (contoh)', id_armada: A('Tronton').id_armada }, tok.keu);

  /* 3. mundurkan tanggal: order selesai 9–12 hari lalu, invoice ke-3 lewat jatuh tempo */
  [x1, x2, x3, x4].forEach(function (no, k) {
    var r = DB.cari('Order', function (x) { return x.no_order === no; })[0], h = 12 - k;
    DB.update('Order', r, { tgl_order: tglLalu(h + 1), jadwal_muat: iso((h + 1) * 1440), waktu_tiba: iso(h * 1440 + 60), waktu_selesai: iso(h * 1440), eta: iso(h * 1440 + (k === 2 ? 120 : -30)) });
  });
  var inv3 = DB.cari('Invoice', function (x) { return x.no_invoice === i3.no_invoice; })[0];
  DB.update('Invoice', inv3, { tgl_terbit: tglLalu(40), jatuh_tempo: tglLalu(19), status: 'Jatuh Tempo' });

  /* 4. riwayat 5 bulan (order lunas) untuk grafik & laporan */
  var rute = [['Makassar', 'Parepare', 'Tronton', 4500000], ['Makassar', 'Palopo', 'Tronton', 8500000], ['Makassar', 'Bulukumba', 'Fuso', 3800000], ['Maros', 'Pangkep', 'Wingbox', 2500000], ['Makassar', 'Parepare', 'CDD', 2200000]];
  var riwayat = [], seq = 900;
  for (var b = 5; b >= 1; b--) {
    var n = 14 + b * 2 + (b % 2) * 5;
    for (var q = 0; q < n; q++) {
      var rr = rute[(q + b) % rute.length], ar = A(rr[2]) || armada[0], d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - b); d.setDate(1 + (q * 2) % 27); d.setHours(8, 0, 0, 0);
      var t = Math.round(rr[3] * (1 + ((q % 5) - 2) * 0.03)), biaya = Math.round(t * (0.55 + (q % 7) * 0.025)), selesai = new Date(d.getTime() + 8 * 3600e3);
      riwayat.push({ no_order: 'ORD-' + fmt_(d, 'yyMM') + '-' + (seq++), tgl_order: tgl_(d), id_pelanggan: pelanggan[q % pelanggan.length].id_pelanggan, kota_asal: rr[0], kota_tujuan: rr[1], jenis_armada: rr[2],
        id_armada: ar.id_armada, id_sopir: sopir[q % sopir.length].id_sopir, status: 'Lunas', tarif_sepakat: t, total_uang_jalan: biaya, total_biaya_trip: biaya, laba_kotor: t - biaya,
        margin_pct: Math.round((t - biaya) / t * 1000) / 10, jadwal_muat: d.toISOString(), waktu_tiba: new Date(selesai.getTime() - 3600e3).toISOString(), waktu_selesai: selesai.toISOString(),
        eta: new Date(selesai.getTime() - (q % 9 === 0 ? 2 : 0.5) * 3600e3).toISOString(), dokumen_lengkap: 'Ya', jarak_tempuh_km: 150 + q * 3, catatan: 'Riwayat contoh', token_lacak: acak_(20) });
    }
  }
  DB.insert('Order', riwayat);

  _ANTRE.splice(antre0);   // jangan kirim WA/email/PDF untuk data contoh
  audit_(ctx.u, 'data-contoh', 'Sistem', '', null, { pelanggan: pel.length, armada: arm.length, sopir: sop.length, order: 13 + riwayat.length });
  return {
    pelanggan: pel.length, armada: arm.length, sopir: sop.length, tarif: tr.length, order: 13 + riwayat.length, invoice: 3,
    akun: [{ peran: 'Admin', masuk: '081100000301', sandi: 'admin12345' }, { peran: 'Keuangan', masuk: '081100000302', sandi: 'keu123456' }].concat(sop.map(function (s) { return { peran: 'Sopir', masuk: s[1], sandi: 'sopir12345' }; })),
    catatan: 'Akun contoh: Admin 081100000301 / admin12345 · Keuangan 081100000302 / keu123456 · Sopir 0811000002xx / sopir12345. Nonaktifkan akun contoh sebelum dipakai sungguhan.'
  };
}

/* ===== Migrasi.gs ===== */
/* ============================================================
 * Migrasi.gs — Impor master (Excel/CSV dari browser atau spreadsheet
 *   lama) ke Airtable: cocok berbasis nama kolom, upsert idempoten
 *   dengan kunci alami, mode pindai (dry-run), kolom yang boleh
 *   diperbarui dibatasi. Spreadsheet sumber hanya dibaca.
 * ============================================================ */
function aksiMigrasi_() {
  return { 'mst.impor': { peran: ['Owner', 'Admin'], tulis: true, fn: function (ctx) { return imporMaster_(ctx, ctx.p.tabel, ctx.p.rows || [], !!ctx.p.dryRun); } } };
}

/* Rencana per tabel: kunci alami & kolom yang boleh diperbarui */
function rencanaImpor_(t) {
  var norm = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
  return {
    Pelanggan: { kunci: function (r) { return r.no_wa ? 'wa:' + wa62_(r.no_wa) : 'nm:' + norm(r.nama_perusahaan); }, boleh: ['nama_perusahaan', 'nama_kontak', 'email', 'alamat', 'termin_hari', 'batas_kredit'] },
    Armada: { kunci: function (r) { return norm(String(r.nopol || '').replace(/\s+/g, '')); }, boleh: ['jenis', 'kapasitas_ton', 'foto_url', 'area_operasi', 'exp_STNK', 'exp_KIR', 'exp_pajak'] },
    Sopir: { kunci: function (r) { return r.no_wa ? 'wa:' + wa62_(r.no_wa) : 'nm:' + norm(r.nama); }, boleh: ['nama', 'no_SIM', 'jenis_SIM', 'exp_SIM'] },
    Tarif: { kunci: function (r) { return [norm(r.kota_asal), norm(r.kota_tujuan), norm(r.jenis_armada), norm(r.jenis_muatan)].join('|'); }, boleh: ['tarif_standar', 'uang_jalan_standar', 'estimasi_jam', 'jarak_km'] }
  }[t];
}
/* Sinonim judul kolom Excel → nama field */
var SINONIM_KOLOM = { 'nama perusahaan': 'nama_perusahaan', perusahaan: 'nama_perusahaan', pelanggan: 'nama_perusahaan', kontak: 'nama_kontak', 'nama kontak': 'nama_kontak', wa: 'no_wa', 'no wa': 'no_wa', hp: 'no_wa', 'no hp': 'no_wa', telepon: 'no_wa',
  termin: 'termin_hari', 'plat': 'nopol', 'no polisi': 'nopol', 'nomor polisi': 'nopol', kapasitas: 'kapasitas_ton', stnk: 'exp_STNK', kir: 'exp_KIR', pajak: 'exp_pajak', sim: 'no_SIM', 'jenis sim': 'jenis_SIM', 'exp sim': 'exp_SIM',
  asal: 'kota_asal', 'kota asal': 'kota_asal', tujuan: 'kota_tujuan', 'kota tujuan': 'kota_tujuan', 'jenis armada': 'jenis_armada', armada: 'jenis_armada', muatan: 'jenis_muatan', tarif: 'tarif_standar', 'uang jalan': 'uang_jalan_standar', jam: 'estimasi_jam', jarak: 'jarak_km' };
function normalBaris_(t, r) {
  var f = SK_(t).f, o = {};
  Object.keys(r).forEach(function (k) {
    var kk = String(k).trim(), low = kk.toLowerCase().replace(/[_.]+/g, ' ').trim(), nama = f[kk] ? kk : (f[low.replace(/ /g, '_')] ? low.replace(/ /g, '_') : SINONIM_KOLOM[low]);
    if (!nama || f[nama] === undefined) return;
    var v = r[k]; if (v instanceof Date) v = tgl_(v);
    if (typeof v === 'string') v = v.trim();
    if (['exp_STNK', 'exp_KIR', 'exp_pajak', 'exp_SIM'].indexOf(nama) >= 0 && v) { var d = new Date(v); if (!isNaN(d)) v = tgl_(d); }
    if (nama === 'no_wa' && v) v = wa62_(v);
    if (nama === 'nopol' && v) v = String(v).toUpperCase().replace(/\s+/g, ' ');
    if (['tarif_standar', 'uang_jalan_standar', 'termin_hari', 'kapasitas_ton', 'batas_kredit', 'estimasi_jam', 'jarak_km'].indexOf(nama) >= 0) v = angka_(v);
    o[nama] = v;
  });
  return o;
}
function imporMaster_(ctx, t, rows, dry) {
  var plan = rencanaImpor_(t); if (!plan) throw galat_('VALIDATION', 'Impor hanya untuk Pelanggan, Armada, Sopir, Tarif.');
  if (rows.length > 500) throw galat_('VALIDATION', 'Maksimal 500 baris per impor.');
  var pk = SK_(t).pk, indeks = {};
  DB.all(t).forEach(function (r) { indeks[plan.kunci(r)] = r; });
  var hasil = { tambah: 0, ubah: 0, lewat: 0, galat: [], contoh: [] }, baru = [], ubah = [], dilihat = {}, jenisBaruImpor = [];
  rows.forEach(function (raw, i) {
    var r = normalBaris_(t, raw), k = plan.kunci(r);
    var wajib = { Pelanggan: ['nama_perusahaan'], Armada: ['nopol', 'jenis'], Sopir: ['nama'], Tarif: ['kota_asal', 'kota_tujuan', 'jenis_armada', 'tarif_standar'] }[t];
    var kosong = wajib.filter(function (x) { return !r[x]; });
    if (kosong.length) { hasil.galat.push({ baris: i + 2, masalah: 'Kosong: ' + kosong.join(', ') }); return; }
    if (t === 'Armada' && !nopolValid_(r.nopol)) { hasil.galat.push({ baris: i + 2, masalah: 'Nopol tidak valid: ' + r.nopol }); return; }
    if (t === 'Armada' && r.jenis) { var jb = jenisBaku_(r.jenis); if (jb) r.jenis = jb; else { r.jenis = String(r.jenis).replace(/\s+/g, ' ').trim(); if (jenisBaruImpor.indexOf(r.jenis) < 0) jenisBaruImpor.push(r.jenis); } }
    if (t === 'Tarif' && r.jenis_armada) { var jt = jenisBaku_(r.jenis_armada) || (jenisBaruImpor.indexOf(r.jenis_armada) >= 0 ? r.jenis_armada : ''); if (!jt) { hasil.galat.push({ baris: i + 2, masalah: 'Jenis armada tidak dikenal: ' + r.jenis_armada + ' (tambahkan dulu lewat Master Armada)' }); return; } r.jenis_armada = jt; }
    if (dilihat[k]) { hasil.lewat++; return; } dilihat[k] = 1;
    var lama = indeks[k];
    if (lama) {
      var patch = {}; plan.boleh.forEach(function (f) { if (r[f] !== undefined && r[f] !== '' && String(lama[f] === undefined ? '' : lama[f]) !== String(r[f])) patch[f] = r[f]; });
      if (Object.keys(patch).length) { ubah.push({ row: lama, patch: patch }); hasil.ubah++; } else hasil.lewat++;
    } else {
      if (t === 'Tarif') r.aktif = true; if (t === 'Armada') r.status = 'Tersedia'; if (t === 'Pelanggan' || t === 'Sopir') r.status = 'Aktif';
      baru.push(r); hasil.tambah++;
    }
    if (hasil.contoh.length < 5) hasil.contoh.push({ baris: i + 2, aksi: lama ? 'ubah' : 'tambah', data: r });
  });
  if (jenisBaruImpor.length) hasil.jenis_baru = jenisBaruImpor;
  if (!dry) {
    jenisBaruImpor.forEach(function (j) { tambahJenisArmada_(j); });
    baru.forEach(function (r) { r[pk] = idBaru_(t); });
    if (baru.length) DB.insert(t, baru);
    if (ubah.length) DB.updateBanyak(t, ubah);
    audit_(ctx.u, 'impor', t, '', null, { tambah: hasil.tambah, ubah: hasil.ubah });
  }
  hasil.dryRun = dry;
  return hasil;
}

/* Jalankan dari editor: impor dari spreadsheet lama (tab Pelanggan/Armada/Sopir/Tarif).
 * Contoh: migrasiDariSpreadsheet('https://docs.google.com/spreadsheets/d/XXXX/edit', true) → pindai dulu. */
function migrasiDariSpreadsheet(idAtauUrl, dryRun) {
  if (dryRun === undefined) dryRun = true;
  var m = String(idAtauUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/), id = m ? m[1] : String(idAtauUrl || '').trim();
  if (!id) throw new Error('Isi ID/URL spreadsheet lama.');
  if (id === prop_('DATA_SHEET_ID')) throw new Error('Itu spreadsheet data aplikasi ini. Masukkan spreadsheet LAMA.');
  var ss = SpreadsheetApp.openById(id), u = { id: 'migrasi', n: 'Migrasi', r: 'Owner' };
  ['Pelanggan', 'Armada', 'Sopir', 'Tarif'].forEach(function (t) {
    var sh = ss.getSheetByName(t); if (!sh) { Logger.log('— tab ' + t + ' tidak ada, dilewati'); return; }
    var v = sh.getDataRange().getValues(); if (v.length < 2) return;
    var h = v[0].map(String), rows = v.slice(1).filter(function (r) { return r.join('') !== ''; }).map(function (r) { var o = {}; h.forEach(function (k, i) { if (k) o[k] = r[i]; }); return o; });
    var hasil = kunci_(function () { return imporMaster_({ u: u }, t, rows, dryRun); });
    Logger.log((dryRun ? '🔎 PINDAI ' : '✅ IMPOR ') + t + ': tambah ' + hasil.tambah + ', ubah ' + hasil.ubah + ', lewat ' + hasil.lewat + ', galat ' + hasil.galat.length);
    hasil.galat.slice(0, 10).forEach(function (g) { Logger.log('   baris ' + g.baris + ': ' + g.masalah); });
  });
  tutupEksekusi_();
  if (dryRun) Logger.log('Ini hanya pemindaian. Jalankan migrasiDariSpreadsheet(url, false) untuk menulis data.');
}

    return {
      reset: function () { _NQ=0;_ANTRE=[];_AUDIT=[];_UBAH={};_DALAM_KUNCI=false;_PROP=null;_PROP_UBAH={};_VERS=null;_TB={};_TB_SEGAR=false;_AT_N=0;_AT_LAST=0;_SET=null;_SS={}; },
      doPost: function (body) { _NQ=0;_ANTRE=[];_AUDIT=[];_UBAH={};_DALAM_KUNCI=false;_PROP=null;_PROP_UBAH={};_VERS=null;_TB={};_TB_SEGAR=false;_AT_N=0;_AT_LAST=0;_SET=null;_SS={}; return JSON.parse(doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).getContent()); },
      doGet: function (param) { _NQ=0;_ANTRE=[];_AUDIT=[];_UBAH={};_DALAM_KUNCI=false;_PROP=null;_PROP_UBAH={};_VERS=null;_TB={};_TB_SEGAR=false;_AT_N=0;_AT_LAST=0;_SET=null;_SS={}; return JSON.parse(doGet({ parameter: param || {} }).getContent()); },
      jalankan: function (nama) { _NQ=0;_ANTRE=[];_AUDIT=[];_UBAH={};_DALAM_KUNCI=false;_PROP=null;_PROP_UBAH={};_VERS=null;_TB={};_TB_SEGAR=false;_AT_N=0;_AT_LAST=0;_SET=null;_SS={}; var f = eval(nama); var r = f.apply(null, Array.prototype.slice.call(arguments, 1)); try { tutupEksekusi_(); } catch (e) {} return r; },
      ambil: function (nama) { return eval(nama); }
    };
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
