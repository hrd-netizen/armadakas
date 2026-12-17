/* ============================================================
 * grafik.js — Grafik SVG buatan sendiri (tanpa pustaka): area/garis,
 *   batang, donat; tema gelap, tooltip, hormati reduced-motion.
 * peta.js bagian bawah — Leaflet dimuat malas + peta dasar gelap CARTO.
 * ============================================================ */
var Grafik = {
  skala: function (maks) { if (maks <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(maks))), n = maks / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; },
  tip: function (el) {
    var t = null;
    el.addEventListener('mousemove', function (e) { var g = e.target.closest('[data-tip]'); if (!g) { if (t) t.hidden = true; return; } if (!t) { t = document.createElement('div'); t.className = 'tip-grafik'; document.body.appendChild(t); } t.hidden = false; t.innerHTML = g.dataset.tip; t.style.left = Math.min(window.innerWidth - 200, e.clientX + 12) + 'px'; t.style.top = (e.clientY - 40) + 'px'; });
    el.addEventListener('mouseleave', function () { if (t) t.hidden = true; });
    return function () { if (t) t.remove(); };
  },
  /* seri: [{nama, warna, nilai:[..], garis:'putus'}] */
  area: function (label, seri, o) {
    o = o || {}; var W = 520, H = o.tinggi || 220, kiri = 8, bawah = 26, atas = 10, n = label.length;
    var maks = this.skala(Math.max.apply(null, seri.reduce(function (a, s) { return a.concat(s.nilai); }, [1])));
    var x = function (i) { return kiri + (n === 1 ? (W - kiri * 2) / 2 : i * (W - kiri * 2) / (n - 1)); }, y = function (v) { return atas + (H - atas - bawah) * (1 - Math.max(0, v) / maks); };
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.aria || 'Grafik') + '"><defs>';
    seri.forEach(function (sr, k) { s += '<linearGradient id="gA' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sr.warna + '" stop-opacity=".45"/><stop offset="1" stop-color="' + sr.warna + '" stop-opacity="0"/></linearGradient>'; });
    s += '</defs>';
    for (var g = 0; g <= 4; g++) { var yy = atas + (H - atas - bawah) * g / 4; s += '<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="#1F2A3D" stroke-width="1"/>'; }
    seri.forEach(function (sr, k) {
      var d = sr.nilai.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      if (!sr.garis) s += '<path d="' + d + ' L' + x(n - 1) + ' ' + (H - bawah) + ' L' + x(0) + ' ' + (H - bawah) + ' Z" fill="url(#gA' + k + ')"/>';
      s += '<path d="' + d + '" fill="none" stroke="' + sr.warna + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"' + (sr.garis === 'putus' ? ' stroke-dasharray="7 6"' : '') + ' vector-effect="non-scaling-stroke"/>';
    });
    label.forEach(function (l, i) {
      var tip = '<b>' + esc(l) + '</b><br>' + seri.map(function (sr) { return '<span style="color:' + sr.warna + '">●</span> ' + esc(sr.nama) + ': ' + (o.format || rpSingkat)(sr.nilai[i]); }).join('<br>');
      s += '<rect data-tip="' + esc(tip) + '" x="' + (x(i) - (W / n) / 2) + '" y="0" width="' + (W / n) + '" height="' + (H - bawah) + '" fill="transparent"/>';
    });
    s += '</svg><div class="baris antara mini mut" style="margin-top:6px">' + label.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div>';
    return s;
  },
  batang: function (data, o) {
    o = o || {}; var W = 360, H = o.tinggi || 210, bawah = 0, n = Math.max(1, data.length), lebar = Math.min(64, (W - 20) / n - 16);
    var maks = Math.max.apply(null, data.map(function (d) { return Math.abs(d.nilai); }).concat([1]));
    var warna = o.warna || ['#FF7A1A', '#0566D9', '#AE8DFF', '#303443', '#22C55E', '#F59E0B'];
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.aria || 'Grafik batang') + '">';
    data.forEach(function (d, i) {
      var h = Math.max(4, (H - 10 - bawah) * Math.abs(d.nilai) / maks), xx = 10 + i * ((W - 20) / n) + ((W - 20) / n - lebar) / 2;
      s += '<rect data-tip="' + esc('<b>' + esc(d.label) + '</b><br>' + (o.format || rpSingkat)(d.nilai)) + '" x="' + xx + '" y="' + (H - bawah - h) + '" width="' + lebar + '" height="' + h + '" rx="8" fill="' + (d.nilai < 0 ? '#EF4444' : warna[i % warna.length]) + '"/>';
    });
    s += '</svg><div class="baris mini mut" style="justify-content:space-around;margin-top:8px">' + data.map(function (d) { return '<span class="potong" style="max-width:' + (100 / n) + '%">' + esc(d.label) + '</span>'; }).join('') + '</div>';
    return s;
  },
  donat: function (bagian, tengah, o) {
    o = o || {}; var r = 52, c = 2 * Math.PI * r, total = bagian.reduce(function (a, b) { return a + Math.max(0, b.nilai); }, 0) || 1, off = 0;
    var s = '<svg class="grafik" viewBox="0 0 140 140" style="max-width:' + (o.ukuran || 150) + 'px;margin:0 auto" role="img" aria-label="Donat"><circle cx="70" cy="70" r="' + r + '" fill="none" stroke="#1F2A3D" stroke-width="14"/>';
    bagian.forEach(function (b) { var p = Math.max(0, b.nilai) / total * c; if (p > 0) s += '<circle data-tip="' + esc(esc(b.label) + ': ' + rpSingkat(b.nilai)) + '" cx="70" cy="70" r="' + r + '" fill="none" stroke="' + b.warna + '" stroke-width="14" stroke-dasharray="' + Math.max(0, p - 3) + ' ' + (c - p + 3) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)" stroke-linecap="round"/>'; off += p; });
    s += '<text x="70" y="68" text-anchor="middle" style="fill:#F8FAFC;font-size:15px;font-weight:700">' + esc(tengah[0]) + '</text><text x="70" y="86" text-anchor="middle" style="font-size:11px">' + esc(tengah[1] || '') + '</text></svg>';
    return s;
  }
};

/* ============================================================
 * PETA (Leaflet + CARTO Dark Matter) — dimuat hanya di halaman peta
 * ============================================================ */
var Peta = {
  siap: function () {
    muatCss('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css');
    return muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js');
  },
  buat: function (el, o) {
    o = o || {};
    return this.siap().then(function () {
      var m = L.map(el, { zoomControl: o.zoom !== false, attributionControl: true, scrollWheelZoom: o.gulir !== false, preferCanvas: false }).setView(o.pusat || [-4.6, 119.6], o.zum || 8);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>' }).addTo(m);
      if (o.zoom !== false) m.zoomControl.setPosition('topright');
      setTimeout(function () { m.invalidateSize(); }, 60);
      return m;
    }).catch(function () { el.innerHTML = '<div class="peta-tanpa">' + ik('wifiMati', 'xl') + '<div>Peta tidak dapat dimuat (perlu koneksi internet).</div></div>'; return null; });
  },
  ikonTruk: function (kls) { return L.divIcon({ className: '', html: '<div class="mk-truk ' + (kls || '') + '">' + ik('truk') + '</div>', iconSize: [44, 44], iconAnchor: [22, 22] }); },
  ikonTitik: function (kls) { return L.divIcon({ className: '', html: '<div class="mk-titik ' + (kls || '') + '"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }); },
  rute: function (m, titik, o) {
    o = o || {}; if (!titik || titik.length < 2) return null;
    var g = L.layerGroup().addTo(m);
    L.polyline(titik, { color: '#FF7A1A', weight: 14, opacity: .18, lineCap: 'round', lineJoin: 'round' }).addTo(g);
    L.polyline(titik, { color: '#FF7A1A', weight: 4, opacity: .95, lineCap: 'round', lineJoin: 'round', dashArray: o.putus ? '8 8' : null }).addTo(g);
    return g;
  },
  geofence: function (m, titik, radius, label, hijau) {
    if (!titik || !titik[0]) return;
    L.circle(titik, { radius: radius || 300, color: hijau ? '#22C55E' : '#FF7A1A', weight: 2, dashArray: '6 6', fillColor: hijau ? '#22C55E' : '#FF7A1A', fillOpacity: .08 }).addTo(m);
    L.marker(titik, { icon: this.ikonTitik(hijau ? 'hijau' : '') }).addTo(m).bindTooltip(label || '', { direction: 'top', offset: [0, -8] });
  },
  dekode: function (s) {
    var i = 0, lat = 0, lng = 0, out = [];
    while (i < s.length) { var b, sh = 0, r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lat += r & 1 ? ~(r >> 1) : r >> 1; sh = 0; r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lng += r & 1 ? ~(r >> 1) : r >> 1; out.push([lat / 1e5, lng / 1e5]); }
    return out;
  }
};
