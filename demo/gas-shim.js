/* ============================================================
 * gas-shim.js — Tiruan layanan Google Apps Script + Airtable Web API
 * untuk (1) uji backend di Node dan (2) mode demo di browser.
 * Menghitung panggilan Airtable, getValues/setValues Sheets, dan
 * menolak hal yang juga ditolak aslinya (field tak dikenal, >10 record,
 * nilai cache > 100 KB).
 * ============================================================ */
(function (root) {
  'use strict';
  /* ---------- UTF-8 & SHA-256 murni JS (sinkron) */
  function utf8(s) { var out = [], i, c; s = String(s); for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); } if (c < 0x80) out.push(c); else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63); else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63); else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63); } return out; }
  function deutf8(b) { var s = '', i = 0, c; while (i < b.length) { c = b[i++] & 255; if (c < 128) s += String.fromCharCode(c); else if (c < 224) s += String.fromCharCode((c & 31) << 6 | b[i++] & 63); else if (c < 240) s += String.fromCharCode((c & 15) << 12 | (b[i++] & 63) << 6 | b[i++] & 63); else { var cp = (c & 7) << 18 | (b[i++] & 63) << 12 | (b[i++] & 63) << 6 | b[i++] & 63; cp -= 0x10000; s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023)); } } return s; }
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(bytes) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], m = bytes.map(function (x) { return x & 255; }), l = m.length * 8, W = new Array(64), i, j;
    m.push(0x80); while (m.length % 64 !== 56) m.push(0);
    for (i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
    for (i = 0; i < m.length; i += 64) {
      for (j = 0; j < 16; j++) W[j] = m[i + j * 4] << 24 | m[i + j * 4 + 1] << 16 | m[i + j * 4 + 2] << 8 | m[i + j * 4 + 3];
      for (j = 16; j < 64; j++) { var s0 = (W[j - 15] >>> 7 | W[j - 15] << 25) ^ (W[j - 15] >>> 18 | W[j - 15] << 14) ^ W[j - 15] >>> 3, s1 = (W[j - 2] >>> 17 | W[j - 2] << 15) ^ (W[j - 2] >>> 19 | W[j - 2] << 13) ^ W[j - 2] >>> 10; W[j] = W[j - 16] + s0 + W[j - 7] + s1 | 0; }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        var S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7), ch = e & f ^ ~e & g, t1 = h + S1 + ch + K[j] + W[j] | 0;
        var S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10), mj = a & b ^ a & c ^ b & c, t2 = S0 + mj | 0;
        h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
      }
      H[0] = H[0] + a | 0; H[1] = H[1] + b | 0; H[2] = H[2] + c | 0; H[3] = H[3] + d | 0; H[4] = H[4] + e | 0; H[5] = H[5] + f | 0; H[6] = H[6] + g | 0; H[7] = H[7] + h | 0;
    }
    var out = []; H.forEach(function (x) { out.push(x >>> 24 & 255, x >>> 16 & 255, x >>> 8 & 255, x & 255); }); return out;
  }
  function hmac(msg, key) {
    var k = key.slice(); if (k.length > 64) k = sha256(k); while (k.length < 64) k.push(0);
    var o = k.map(function (x) { return x ^ 0x5c; }), i = k.map(function (x) { return x ^ 0x36; });
    return sha256(o.concat(sha256(i.concat(msg))));
  }
  function bytesOf(v) { return typeof v === 'string' ? utf8(v) : Array.prototype.slice.call(v).map(function (x) { return x & 255; }); }
  function signed(b) { return b.map(function (x) { return x > 127 ? x - 256 : x; }); }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(bytes) { var s = '', i; bytes = bytesOf(bytes); for (i = 0; i < bytes.length; i += 3) { var n = bytes[i] << 16 | (bytes[i + 1] || 0) << 8 | (bytes[i + 2] || 0); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < bytes.length ? B64[n >> 6 & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '='); } return s; }
  function unb64(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, ''); var out = [], i, buf = 0, bits = 0; for (i = 0; i < s.length; i++) { buf = buf << 6 | B64.indexOf(s[i]); bits += 6; if (bits >= 8) { bits -= 8; out.push(buf >> bits & 255); } } return out; }

  /* ---------- tanggal & zona waktu */
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function bagian(d, tz) {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    var o = {}; f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; }); if (o.hour === '24') o.hour = '00'; return o;
  }
  function formatDate(d, tz, pola) {
    var p = bagian(new Date(d), tz);
    return pola.replace(/yyyy|yy|MMM|MM|M|dd|d|HH|H|mm|ss/g, function (t) {
      return { yyyy: p.year, yy: p.year.slice(2), MMM: BLN[+p.month - 1], MM: p.month, M: String(+p.month), dd: p.day, d: String(+p.day), HH: p.hour, H: String(+p.hour), mm: p.minute, ss: p.second }[t];
    });
  }

  /* ---------- evaluator formula Airtable (subset yang dipakai backend) */
  function tokenize(s) {
    var t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '{') { var j = s.indexOf('}', i); t.push({ k: 'f', v: s.slice(i + 1, j) }); i = j + 1; continue; }
      if (c === '"' || c === "'") { var q = c, v = ''; i++; while (i < s.length && s[i] !== q) { if (s[i] === '\\') { i++; } v += s[i++]; } i++; t.push({ k: 's', v: v }); continue; }
      if (/[0-9.]/.test(c)) { var n = ''; while (i < s.length && /[0-9.]/.test(s[i])) n += s[i++]; t.push({ k: 'n', v: Number(n) }); continue; }
      if (/[A-Za-z_]/.test(c)) { var id = ''; while (i < s.length && /[A-Za-z_0-9]/.test(s[i])) id += s[i++]; t.push({ k: 'id', v: id.toUpperCase() }); continue; }
      var dua = s.substr(i, 2);
      if (['!=', '>=', '<='].indexOf(dua) >= 0) { t.push({ k: 'op', v: dua }); i += 2; continue; }
      if ('=<>&+-(),'.indexOf(c) >= 0) { t.push({ k: c === '(' || c === ')' || c === ',' ? c : 'op', v: c }); i++; continue; }
      throw new Error('Formula: karakter tak dikenal "' + c + '" di ' + s);
    }
    return t;
  }
  function blank(v) { return v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length); }
  function tanggal(v) { if (blank(v)) return null; var d = new Date(v); return isNaN(d) ? null : d; }
  function evalFormula(src, fields, schema) {
    var t = tokenize(src), p = 0;
    function lihat() { return t[p]; } function ambil(k) { var x = t[p++]; if (k && (!x || x.k !== k)) throw new Error('Formula: diharapkan ' + k + ' di ' + src); return x; }
    function expr() { var a = add(); var x = lihat(); if (x && x.k === 'op' && ['=', '!=', '>', '<', '>=', '<='].indexOf(x.v) >= 0) { p++; var b = add(); return cmp(x.v, a, b); } return a; }
    function cmp(op, a, b) {
      if (blank(a) && typeof b === 'string' && b === '') a = ''; if (a === undefined || a === null) a = ''; if (b === undefined || b === null) b = '';
      if (typeof a === 'number' || typeof b === 'number') { a = Number(a) || 0; b = Number(b) || 0; }
      else { a = String(a); b = String(b); }
      return { '=': a === b, '!=': a !== b, '>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b }[op];
    }
    function add() { var a = prim(); while (lihat() && lihat().k === 'op' && '&+-'.indexOf(lihat().v) >= 0) { var o = ambil().v, b = prim(); a = o === '&' ? String(a === undefined ? '' : a) + String(b === undefined ? '' : b) : o === '+' ? Number(a) + Number(b) : Number(a) - Number(b); } return a; }
    function prim() {
      var x = ambil();
      if (x.k === 's' || x.k === 'n') return x.v;
      if (x.k === 'f') { if (schema && !(x.v in schema)) throw new Error('UNKNOWN_FIELD_NAME ' + x.v + ' dalam formula'); var v = fields[x.v]; return v === undefined ? '' : v; }
      if (x.k === '(') { var e = expr(); ambil(')'); return e; }
      if (x.k === 'op' && x.v === '-') return -prim();
      if (x.k === 'id') {
        if (x.v === 'TRUE') return true; if (x.v === 'FALSE') return false;
        ambil('('); var args = []; if (lihat().k !== ')') { args.push(expr()); while (lihat().k === ',') { p++; args.push(expr()); } } ambil(')');
        return fn(x.v, args);
      }
      throw new Error('Formula tidak valid: ' + src);
    }
    function fn(n, a) {
      switch (n) {
        case 'AND': return a.every(function (v) { return !blank(v) && v !== 0; });
        case 'OR': return a.some(function (v) { return !blank(v) && v !== 0; });
        case 'NOT': return blank(a[0]) || a[0] === 0;
        case 'TODAY': return formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
        case 'NOW': return new Date().toISOString();
        case 'DATEADD': { var d = tanggal(a[0]); if (!d) return ''; var u = String(a[2] || 'days').toLowerCase(), n2 = Number(a[1]); var ms = { days: 864e5, day: 864e5, hours: 36e5, minutes: 6e4 }[u] || 864e5; return new Date(d.getTime() + n2 * ms).toISOString(); }
        case 'IS_AFTER': { var x1 = tanggal(a[0]), y1 = tanggal(a[1]); return !!(x1 && y1 && x1 > y1); }
        case 'IS_BEFORE': { var x2 = tanggal(a[0]), y2 = tanggal(a[1]); return !!(x2 && y2 && x2 < y2); }
        case 'IS_SAME': { var x3 = tanggal(a[0]), y3 = tanggal(a[1]); return !!(x3 && y3 && x3.toISOString().slice(0, 10) === y3.toISOString().slice(0, 10)); }
        case 'LOWER': return String(a[0] || '').toLowerCase();
        case 'FIND': return String(a[1] || '').indexOf(String(a[0])) + 1;
        case 'BLANK': return '';
        default: throw new Error('Fungsi formula belum didukung simulator: ' + n);
      }
    }
    var hasil = expr(); if (p < t.length) throw new Error('Formula: sisa token di ' + src);
    return !blank(hasil) && hasil !== 0;
  }

  /* ---------- pabrik lingkungan */
  function buatGAS(opsi) {
    opsi = opsi || {};
    var stat = { at: 0, atJenis: {}, baca: 0, tulis: 0, urlFetch: 0, email: [], wa: [], sleep: 0 };
    var simpan = opsi.simpan || null;      // {muat(), simpan(state)} untuk persistensi demo
    var S = (simpan && simpan.muat()) || { props: {}, at: { tables: {}, seq: 1 }, sheets: {}, drive: {}, seqDrive: 1 };
    function persist() { if (simpan) simpan.simpan(S); }
    var cache = {};                         // { k: {v, exp} } tidak dipersistensi (seperti CacheService)
    var now = function () { return Date.now(); };

    var PropertiesService = { getScriptProperties: function () { return {
      getProperties: function () { return JSON.parse(JSON.stringify(S.props)); },
      getProperty: function (k) { return S.props[k] === undefined ? null : S.props[k]; },
      setProperty: function (k, v) { S.props[k] = String(v); persist(); return this; },
      setProperties: function (o) { Object.keys(o).forEach(function (k) { S.props[k] = String(o[k]); }); persist(); return this; },
      deleteProperty: function (k) { delete S.props[k]; persist(); return this; }
    }; } };
    function cGet(k) { var e = cache[k]; if (!e) return null; if (e.exp < now()) { delete cache[k]; return null; } return e.v; }
    var cacheObj = {
      get: cGet,
      getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = cGet(k); if (v !== null) o[k] = v; }); return o; },
      put: function (k, v, ttl) { v = String(v); if (v.length > 100 * 1024) throw new Error('Argument too large: value'); if (ttl > 21600) ttl = 21600; cache[k] = { v: v, exp: now() + (ttl || 600) * 1000 }; },
      putAll: function (o, ttl) { Object.keys(o).forEach(function (k) { cacheObj.put(k, o[k], ttl); }); },
      remove: function (k) { delete cache[k]; }, removeAll: function (ks) { ks.forEach(function (k) { delete cache[k]; }); }
    };
    var CacheService = { getScriptCache: function () { return cacheObj; } };
    var LockService = { getScriptLock: function () { return { tryLock: function () { return true; }, waitLock: function () { }, releaseLock: function () { }, hasLock: function () { return true; } }; } };

    function Blob(bytes, mime, name) { this._b = bytes; this._m = mime || 'application/octet-stream'; this._n = name || ''; }
    Blob.prototype = { getBytes: function () { return signed(this._b); }, getDataAsString: function () { return deutf8(this._b); }, getContentType: function () { return this._m; },
      getName: function () { return this._n; }, setName: function (n) { this._n = n; return this; }, getAs: function (m) { return new Blob(this._b, m, this._n.replace(/\.\w+$/, '') + '.pdf'); }, copyBlob: function () { return new Blob(this._b.slice(), this._m, this._n); } };
    var uuidN = 0;
    var Utilities = {
      DigestAlgorithm: { SHA_256: 'SHA_256', MD5: 'MD5' }, Charset: { UTF_8: 'UTF_8' },
      computeDigest: function (alg, v) { return signed(sha256(bytesOf(v))); },
      computeHmacSha256Signature: function (v, k) { return signed(hmac(bytesOf(v), bytesOf(k))); },
      base64Encode: function (v) { return b64(v); },
      base64EncodeWebSafe: function (v) { return b64(v).replace(/\+/g, '-').replace(/\//g, '_'); },
      base64Decode: function (s) { return signed(unb64(s)); }, base64DecodeWebSafe: function (s) { return signed(unb64(s)); },
      getUuid: function () { uuidN++; var h = ''; for (var i = 0; i < 32; i++) h += Math.floor(Math.random() * 16).toString(16); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32); },
      newBlob: function (d, mime, name) { return new Blob(typeof d === 'string' ? utf8(d) : bytesOf(d), mime, name); },
      formatDate: formatDate, sleep: function (ms) { stat.sleep += ms; }
    };
    var ContentService = { MimeType: { JSON: 'JSON', TEXT: 'TEXT' }, createTextOutput: function (s) { return { _s: s, setMimeType: function () { return this; }, getContent: function () { return this._s; } }; } };
    var Session = { getScriptTimeZone: function () { return 'Asia/Makassar'; }, getActiveUser: function () { return { getEmail: function () { return 'pemilik@contoh.com'; } }; } };
    var Logger = { _log: [], log: function (m) { Logger._log.push(String(m)); if (opsi.cetak) console.log('[Logger] ' + m); } };

    /* ---------- Airtable tiruan */
    function atRes(code, obj) { return { getResponseCode: function () { return code; }, getContentText: function () { return JSON.stringify(obj); }, getBlob: function () { return new Blob(utf8('PNG'), 'image/png'); } }; }
    function tbl(nama) { return S.at.tables[nama]; }
    function bersihkanFields(f) { var o = {}; Object.keys(f).forEach(function (k) { var v = f[k]; if (v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && !v.length)) return; o[k] = v; }); return o; }
    function cekFields(t, fields, typecast) {
      Object.keys(fields).forEach(function (k) {
        var def = t.fields[k]; if (!def) throw { code: 422, err: { type: 'UNKNOWN_FIELD_NAME', message: 'Unknown field name: "' + k + '"' } };
        var v = fields[k]; if (v === null) return;
        if ((def.type === 'number' || def.type === 'currency') && typeof v !== 'number') throw { code: 422, err: { type: 'INVALID_VALUE_FOR_COLUMN', message: 'Field "' + k + '" cannot accept value ' + JSON.stringify(v) } };
        if (def.type === 'checkbox' && typeof v !== 'boolean') throw { code: 422, err: { type: 'INVALID_VALUE_FOR_COLUMN', message: 'Field "' + k + '" checkbox' } };
        if (def.type === 'singleSelect' && def.choices.indexOf(v) < 0) { if (typecast) def.choices.push(v); else throw { code: 422, err: { type: 'INVALID_MULTIPLE_CHOICE_OPTIONS', message: k + ': ' + v } }; }
        if ((def.type === 'singleLineText' || def.type === 'multilineText') && typeof v !== 'string') throw { code: 422, err: { type: 'INVALID_VALUE_FOR_COLUMN', message: 'Field "' + k + '" text' } };
        if (def.type === 'multilineText' && v.length > 100000) throw { code: 422, err: { type: 'INVALID_VALUE_FOR_COLUMN', message: k + ' terlalu panjang' } };
        if ((def.type === 'date') && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw { code: 422, err: { type: 'INVALID_VALUE_FOR_COLUMN', message: 'Field "' + k + '" date ' + v } };
      });
    }
    function rec(r, fieldsPilih) { var f = bersihkanFields(r.fields); if (fieldsPilih && fieldsPilih.length) { var o = {}; fieldsPilih.forEach(function (k) { if (f[k] !== undefined) o[k] = f[k]; }); f = o; } return { id: r.id, createdTime: r.createdTime, fields: f }; }
    function parseQuery(q) { var o = { fields: [], sort: [] }; if (!q) return o; q.split('&').forEach(function (kv) { var i = kv.indexOf('='), k = decodeURIComponent(kv.slice(0, i)), v = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); if (k === 'fields[]') o.fields.push(v); else if (/^sort\[(\d+)\]\[(\w+)\]$/.test(k)) { var m = k.match(/^sort\[(\d+)\]\[(\w+)\]$/); o.sort[+m[1]] = o.sort[+m[1]] || {}; o.sort[+m[1]][m[2]] = v; } else if (k === 'records[]') { (o.records = o.records || []).push(v); } else o[k] = v; }); return o; }
    function airtable(method, url, body) {
      stat.at++;
      var m = url.match(/^https:\/\/api\.airtable\.com\/v0\/(.+?)(\?(.*))?$/), path = m[1].split('/').map(decodeURIComponent), q = parseQuery(m[3] || '');
      stat.atJenis[method + ' ' + (path[0] === 'meta' ? 'meta' : path[1])] = (stat.atJenis[method + ' ' + (path[0] === 'meta' ? 'meta' : path[1])] || 0) + 1;
      try {
        if (opsi.tokenAirtable && body !== undefined && false) { }
        if (path[0] === 'meta') {
          if (method === 'get') return atRes(200, { tables: Object.keys(S.at.tables).map(function (n) { var t = S.at.tables[n]; return { id: t.id, name: n, fields: Object.keys(t.fields).map(function (f) { return { name: f, type: t.fields[f].type }; }) }; }) });
          if (method === 'post' && path[3] === 'tables' && path.length === 4) {
            if (S.at.tables[body.name]) throw { code: 422, err: { type: 'DUPLICATE_TABLE_NAME', message: body.name } };
            var t = { id: 'tbl' + (S.at.seq++), fields: {}, rows: [] }; body.fields.forEach(function (f) { t.fields[f.name] = { type: f.type, choices: f.options && f.options.choices ? f.options.choices.map(function (c) { return c.name; }) : [] }; });
            S.at.tables[body.name] = t; persist(); return atRes(200, { id: t.id, name: body.name });
          }
          if (method === 'post' && path[5] === 'fields') { var tn = Object.keys(S.at.tables).filter(function (n) { return S.at.tables[n].id === path[4]; })[0]; S.at.tables[tn].fields[body.name] = { type: body.type, choices: body.options && body.options.choices ? body.options.choices.map(function (c) { return c.name; }) : [] }; persist(); return atRes(200, { id: 'fld' + S.at.seq++ }); }
        }
        var t2 = tbl(path[1]); if (!t2) throw { code: 404, err: { type: 'TABLE_NOT_FOUND', message: 'Could not find table ' + path[1] } };
        if (method === 'get' && path[2]) { var r0 = t2.rows.filter(function (r) { return r.id === path[2]; })[0]; if (!r0) throw { code: 404, err: { type: 'NOT_FOUND' } }; return atRes(200, rec(r0)); }
        if (method === 'get') {
          (q.fields || []).forEach(function (f) { if (!t2.fields[f]) throw { code: 422, err: { type: 'UNKNOWN_FIELD_NAME', message: 'Unknown field name: "' + f + '"' } }; });
          var rows = t2.rows.filter(function (r) { return !q.filterByFormula || evalFormula(q.filterByFormula, r.fields, t2.fields); });
          (q.sort || []).slice().reverse().forEach(function (s) { rows.sort(function (a, b) { var x = a.fields[s.field], y = b.fields[s.field]; x = x === undefined ? '' : x; y = y === undefined ? '' : y; var c = x < y ? -1 : x > y ? 1 : 0; return s.direction === 'desc' ? -c : c; }); });
          if (q.maxRecords) rows = rows.slice(0, +q.maxRecords);
          var off = +(q.offset || 0), size = Math.min(100, +(q.pageSize || 100)), page = rows.slice(off, off + size);
          var out = { records: page.map(function (r) { return rec(r, q.fields); }) }; if (off + size < rows.length) out.offset = String(off + size);
          return atRes(200, out);
        }
        if (method === 'post') {
          if (!body.records || body.records.length > 10) throw { code: 422, err: { type: 'INVALID_RECORDS', message: 'Maksimal 10 record' } };
          var made = body.records.map(function (r) { cekFields(t2, r.fields, body.typecast); var x = { id: 'rec' + (S.at.seq++).toString(36).padStart(14, '0'), createdTime: new Date().toISOString(), fields: JSON.parse(JSON.stringify(r.fields)) }; t2.rows.push(x); return x; });
          persist(); return atRes(200, { records: made.map(function (r) { return rec(r); }) });
        }
        if (method === 'patch') {
          if (!body.records || body.records.length > 10) throw { code: 422, err: { type: 'INVALID_RECORDS', message: 'Maksimal 10 record' } };
          var hasil = body.records.map(function (r) {
            cekFields(t2, r.fields, body.typecast);
            var x;
            if (body.performUpsert) { var mk = body.performUpsert.fieldsToMergeOn; x = t2.rows.filter(function (y) { return mk.every(function (k) { return y.fields[k] === r.fields[k]; }); })[0]; if (!x) { x = { id: 'rec' + (S.at.seq++).toString(36).padStart(14, '0'), createdTime: new Date().toISOString(), fields: {} }; t2.rows.push(x); } }
            else { x = t2.rows.filter(function (y) { return y.id === r.id; })[0]; if (!x) throw { code: 404, err: { type: 'ROW_DOES_NOT_EXIST', message: r.id } }; }
            Object.keys(r.fields).forEach(function (k) { x.fields[k] = r.fields[k]; }); return x;
          });
          persist(); return atRes(200, { records: hasil.map(function (r) { return rec(r); }) });
        }
        if (method === 'delete') { var ids = q.records || []; if (ids.length > 10) throw { code: 422, err: { type: 'INVALID_RECORDS' } }; t2.rows = t2.rows.filter(function (r) { return ids.indexOf(r.id) < 0; }); persist(); return atRes(200, { records: ids.map(function (i) { return { id: i, deleted: true }; }) }); }
        throw { code: 404, err: { type: 'NOT_FOUND' } };
      } catch (e) {
        if (e && e.code) return atRes(e.code, { error: e.err });
        return atRes(422, { error: { type: 'INVALID_FILTER_BY_FORMULA', message: String(e.message || e) } });
      }
    }
    var UrlFetchApp = {
      fetch: function (url, o) {
        stat.urlFetch++; o = o || {};
        if (url.indexOf('https://api.airtable.com/') === 0) {
          if (!o.headers || !/Bearer pat/.test(o.headers.Authorization || '')) return atRes(401, { error: { type: 'AUTHENTICATION_REQUIRED' } });
          return airtable(String(o.method || 'get').toLowerCase(), url, o.payload ? JSON.parse(o.payload) : undefined);
        }
        if (url.indexOf('https://api.fonnte.com/') === 0) { stat.wa.push(o.payload); return atRes(200, { status: true, id: ['wa' + stat.wa.length] }); }
        if (url.indexOf('https://quickchart.io/') === 0) return atRes(200, {});
        return atRes(404, { error: 'tidak tersedia di simulator' });
      },
      fetchAll: function (reqs) { return reqs.map(function (r) { return UrlFetchApp.fetch(r.url, r); }); }
    };

    /* ---------- Sheets tiruan */
    function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
    Range.prototype = {
      getValues: function () { stat.baca++; var o = []; for (var i = 0; i < this.nr; i++) { var row = this.sh.d[this.r - 1 + i] || []; var x = []; for (var j = 0; j < this.nc; j++) x.push(row[this.c - 1 + j] === undefined ? '' : row[this.c - 1 + j]); o.push(x); } return o; },
      setValues: function (v) {
        stat.tulis++; if (v.length !== this.nr || (v[0] && v[0].length !== this.nc)) throw new Error('Ukuran data (' + v.length + 'x' + (v[0] || []).length + ') tidak sama dengan rentang (' + this.nr + 'x' + this.nc + ')');
        for (var i = 0; i < this.nr; i++) { var row = this.sh.d[this.r - 1 + i] = this.sh.d[this.r - 1 + i] || []; for (var j = 0; j < this.nc; j++) row[this.c - 1 + j] = v[i][j]; } persist(); return this;
      },
      setFontWeight: function () { return this; }, setNumberFormat: function () { return this; }, getValue: function () { return this.getValues()[0][0]; }, setValue: function (v) { return this.setValues([[v]]); }
    };
    function Sheet(ss, nama) { this.ss = ss; this.nama = nama; if (!S.sheets[ss][nama]) S.sheets[ss][nama] = { d: [], max: 1000 }; this.o = S.sheets[ss][nama]; this.d = this.o.d; }
    Sheet.prototype = {
      getName: function () { return this.nama; }, setName: function (n) { S.sheets[this.ss][n] = this.o; delete S.sheets[this.ss][this.nama]; this.nama = n; persist(); return this; },
      getLastRow: function () { for (var i = this.d.length - 1; i >= 0; i--) { if (this.d[i] && this.d[i].some(function (x) { return x !== '' && x !== undefined && x !== null; })) return i + 1; } return 0; },
      getLastColumn: function () { var m = 0; this.d.forEach(function (r) { if (r) m = Math.max(m, r.length); }); return m; },
      getMaxRows: function () { return Math.max(this.o.max, this.d.length); }, insertRowsAfter: function (a, n) { this.o.max = this.getMaxRows() + n; return this; },
      getRange: function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); },
      getDataRange: function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      setFrozenRows: function () { return this; }
    };
    function Spreadsheet(id) { this.id = id; }
    Spreadsheet.prototype = {
      getId: function () { return this.id; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + this.id; },
      getSheetByName: function (n) { return S.sheets[this.id][n] ? new Sheet(this.id, n) : null; },
      insertSheet: function (n) { S.sheets[this.id][n] = { d: [], max: 1000 }; persist(); return new Sheet(this.id, n); },
      getSheets: function () { var id = this.id; return Object.keys(S.sheets[id]).map(function (n) { return new Sheet(id, n); }); }
    };
    var SpreadsheetApp = {
      create: function (nama) { var id = 'ss' + (S.seqDrive++) + 'X'.repeat(30); S.sheets[id] = { Sheet1: { d: [], max: 1000 } }; S.drive[id] = { nama: nama, jenis: 'file' }; persist(); return new Spreadsheet(id); },
      openById: function (id) { if (!S.sheets[id]) throw new Error('Spreadsheet tidak ditemukan: ' + id); return new Spreadsheet(id); }
    };

    /* ---------- Drive tiruan */
    function Folder(id) { this.id = id; }
    Folder.prototype = {
      getId: function () { return this.id; }, getUrl: function () { return 'https://drive.google.com/drive/folders/' + this.id; }, getName: function () { return S.drive[this.id].nama; },
      createFolder: function (n) { var id = 'fld' + (S.seqDrive++) + 'Y'.repeat(25); S.drive[id] = { nama: n, jenis: 'folder', induk: this.id }; persist(); return new Folder(id); },
      getFoldersByName: function (n) { var self = this, hasil = Object.keys(S.drive).filter(function (k) { return S.drive[k].jenis === 'folder' && S.drive[k].induk === self.id && S.drive[k].nama === n; }), i = 0; return { hasNext: function () { return i < hasil.length; }, next: function () { return new Folder(hasil[i++]); } }; },
      createFile: function (blob) { var id = 'file' + (S.seqDrive++) + 'Z'.repeat(25); S.drive[id] = { nama: blob.getName(), jenis: 'file', induk: this.id, mime: blob.getContentType(), ukuran: blob._b.length }; stat.berkas = (stat.berkas || 0) + 1; if (opsi.simpanIsiBerkas) S.drive[id].b64 = b64(blob._b); persist(); return new File(id); }
    };
    function File(id) { this.id = id; }
    File.prototype = { getId: function () { return this.id; }, setSharing: function () { S.drive[this.id].publik = true; return this; }, moveTo: function (f) { S.drive[this.id].induk = f.getId(); return this; },
      getBlob: function () { var d = S.drive[this.id]; return new Blob(d.b64 ? unb64(d.b64) : utf8('x'), d.mime || 'image/jpeg', d.nama); }, getUrl: function () { return 'https://drive.google.com/file/d/' + this.id + '/view'; } };
    var DriveApp = {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
      createFolder: function (n) { var id = 'fld' + (S.seqDrive++) + 'Y'.repeat(25); S.drive[id] = { nama: n, jenis: 'folder', induk: 'root' }; persist(); return new Folder(id); },
      getFolderById: function (id) { if (!S.drive[id] || S.drive[id].jenis !== 'folder') throw new Error('Folder tidak ditemukan'); return new Folder(id); },
      getFileById: function (id) { if (!S.drive[id]) throw new Error('Berkas tidak ditemukan'); return new File(id); }
    };
    var MailApp = { getRemainingDailyQuota: function () { return 100 - stat.email.length; }, sendEmail: function (o) { stat.email.push({ to: o.to, subject: o.subject, lampiran: (o.attachments || []).length }); } };
    var pemicu = [];
    var ScriptApp = {
      getProjectTriggers: function () { return pemicu.map(function (n) { return { getHandlerFunction: function () { return n; } }; }); },
      deleteTrigger: function (t) { var i = pemicu.indexOf(t.getHandlerFunction()); if (i >= 0) pemicu.splice(i, 1); },
      newTrigger: function (n) { var c = { timeBased: function () { return c; }, everyMinutes: function () { return c; }, atHour: function () { return c; }, everyDays: function () { return c; }, nearMinute: function () { return c; }, onMonthDay: function () { return c; }, create: function () { pemicu.push(n); } }; return c; }
    };
    var HtmlService = { createHtmlOutput: function (h) { return { getAs: function () { return new Blob(utf8(h), 'application/pdf', 'x.pdf'); } }; } };
    return { globals: { PropertiesService: PropertiesService, CacheService: CacheService, LockService: LockService, Utilities: Utilities, ContentService: ContentService, Session: Session, Logger: Logger,
      UrlFetchApp: UrlFetchApp, SpreadsheetApp: SpreadsheetApp, DriveApp: DriveApp, MailApp: MailApp, ScriptApp: ScriptApp, HtmlService: HtmlService },
      stat: stat, state: S, cache: cache, kosongkanCache: function () { Object.keys(cache).forEach(function (k) { delete cache[k]; }); }, evalFormula: evalFormula };
  }
  root.buatGAS = buatGAS;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
