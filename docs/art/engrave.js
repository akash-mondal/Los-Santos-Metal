// Engraved artwork for the README (banknote style): helpers shared by the pages in docs/art.
// Everything is drawn here (no images): tapered burin lines, guilloché, ribbons, medallions.
window.Engrave = function (svg) {
  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#0a0c0b', WHITE = '#ffffff', SHADOW = '#9aa1a8', GREEN = '#86b566', NET = '#22481b', GOLD = '#f4d96c';
  const el = (t, a = {}, p = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
  const defs = el('defs');
  let uid = 0;
  const id = (p) => p + (++uid);
  const P = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('');
  const taper = (pts, w, parent = svg, color = INK, ends = [0.18, 0.18]) => {
    const L = [], R = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const t = n > 1 ? i / (n - 1) : 0, f = Math.min(1, Math.min(t / ends[0], (1 - t) / ends[1]));
      const ww = w * (0.08 + 0.92 * Math.sin(Math.PI / 2 * Math.max(0, f))) / 2;
      L.push([pts[i][0] - dy * ww, pts[i][1] + dx * ww]); R.push([pts[i][0] + dy * ww, pts[i][1] - dx * ww]);
    }
    return el('path', {d:P(L) + P(R.reverse()).replace('M', 'L') + 'Z', fill:color}, parent);
  };
  const seg = (a, b, k = 40) => { const o = []; for (let i = 0; i <= k; i++) o.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]); return o; };
  const bez = (a, b, c, d, k = 60) => { const o = []; for (let i = 0; i <= k; i++) { const t = i / k, u = 1 - t;
    o.push([u*u*u*a[0] + 3*u*u*t*b[0] + 3*u*t*t*c[0] + t*t*t*d[0], u*u*u*a[1] + 3*u*u*t*b[1] + 3*u*t*t*c[1] + t*t*t*d[1]]); } return o; };

  // A ribbon along a cubic, swallowtail ends tucked behind, words in heavy engraved roman.
  const ribbon = (A, B1, B2, B, H, text, fsize, spacing) => {
    const rid = id('r');
    const pt = (t) => { const u = 1 - t; return [u*u*u*A[0] + 3*u*u*t*B1[0] + 3*u*t*t*B2[0] + t*t*t*B[0], u*u*u*A[1] + 3*u*u*t*B1[1] + 3*u*t*t*B2[1] + t*t*t*B[1]]; };
    const tan = (t) => { const a = pt(Math.max(0, t - 0.001)), b = pt(Math.min(1, t + 0.001)); const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const nrm = (t) => { const d = tan(t); return [d[1], -d[0]]; };
    const off = (t, o) => { const p = pt(t), n = nrm(t); return [p[0] + n[0] * o, p[1] + n[1] * o]; };
    const line = (o, k = 120) => { const r = []; for (let i = 0; i <= k; i++) r.push(off(i / k, o)); return r; };
    const band = P(line(H)) + P(line(-H).reverse()).replace('M', 'L') + 'Z';
    for (const side of [-1, 1]) {
      const s0 = side < 0 ? 0 : 1, d = tan(s0), out = [d[0] * side, d[1] * side], pe = pt(s0), nu = nrm(s0);
      let dt = [out[0] * 0.45 + side * 0.55, out[1] * 0.45 + 0.18]; { const l = Math.hypot(dt[0], dt[1]); dt = [dt[0] / l, dt[1] / l]; }
      let m = [-dt[1], dt[0]]; if (m[1] > 0) m = [-m[0], -m[1]];
      const hw = H * 0.92, len = H * 2.7;
      const c0 = [pe[0] - out[0] * H * 0.7 - nu[0] * H * 0.3, pe[1] - out[1] * H * 0.7 - nu[1] * H * 0.3 + H * 0.38];
      const c1 = [c0[0] + dt[0] * len, c0[1] + dt[1] * len];
      const bt = [c0[0] + m[0] * hw, c0[1] + m[1] * hw], bb = [c0[0] - m[0] * hw, c0[1] - m[1] * hw];
      const tt = [c1[0] + m[0] * hw, c1[1] + m[1] * hw], tb = [c1[0] - m[0] * hw, c1[1] - m[1] * hw];
      const notch = [c1[0] - dt[0] * H, c1[1] - dt[1] * H];
      const shape = [bt, tt, notch, tb, bb];
      el('path', {d:P(shape) + 'Z', fill:SHADOW, transform:`translate(${H * 0.16} ${H * 0.16})`});
      el('path', {d:P(shape) + 'Z', fill:WHITE, stroke:INK, 'stroke-width':H * 0.17, 'stroke-linejoin':'miter', 'stroke-miterlimit':10});
      const fid = id('f'); const fc = el('clipPath', {id:fid}, defs); el('path', {d:P(shape) + 'Z'}, fc);
      const fh = el('g', {'clip-path':`url(#${fid})`});
      for (let k = 1; k < 18; k++) { const f = k / 18, o = hw - 2 * hw * f;
        taper([[c0[0] + m[0] * o, c0[1] + m[1] * o], [c1[0] + m[0] * o + dt[0] * 10, c1[1] + m[1] * o + dt[1] * 10]], (0.7 + 2.0 * f) * H / 60, fh, INK, [0.02, 0.5]); }
      for (let k = 0; k < 12; k++) { const t = k / 11 * 0.4, a2 = [bt[0] + (tt[0] - bt[0]) * t, bt[1] + (tt[1] - bt[1]) * t], b2 = [bb[0] + (tb[0] - bb[0]) * t, bb[1] + (tb[1] - bb[1]) * t];
        taper([a2, b2], (3.0 - k * 0.2) * H / 60, fh); }
    }
    el('path', {d:band, fill:SHADOW, transform:`translate(${H * 0.17} ${H * 0.17})`});
    el('path', {d:band, fill:WHITE, stroke:INK, 'stroke-width':H * 0.2, 'stroke-linejoin':'round'});
    const bid = id('b'); const bc = el('clipPath', {id:bid}, defs); el('path', {d:band}, bc);
    const bh = el('g', {'clip-path':`url(#${bid})`});
    const k = H / 60;
    for (const [o, w] of [[-H + 6*k, 3.2], [-H + 11*k, 2.4], [-H + 15.5*k, 1.8], [-H + 19.5*k, 1.3], [-H + 23*k, 0.9], [-H + 26*k, 0.6], [H - 7*k, 2.4], [H - 12*k, 1.1]])
      taper(line(o, 160), w * k, bh, INK, [0.04, 0.04]);
    const mid = line(-fsize * 0.36, 160); const mid_id = id('m');
    el('path', {id:mid_id, d:P(mid), fill:'none'}, defs);
    const words = (attrs, parent = svg) => { const t = el('text', Object.assign({'font-family':'Playfair Display', 'font-weight':900, 'font-size':fsize, 'letter-spacing':spacing}, attrs), parent);
      const tp = el('textPath', {href:'#' + mid_id, startOffset:'50%', 'text-anchor':'middle'}, t); tp.textContent = text; return t; };
    words({fill:INK, stroke:INK, 'stroke-width':fsize / 34});
    const lid = id('l'); const lc = el('clipPath', {id:lid}, defs); words({}, lc);
    const hl = el('g', {'clip-path':`url(#${lid})`});
    words({fill:'none', stroke:WHITE, 'stroke-width':fsize / 36, transform:`translate(${-fsize / 30} ${-fsize / 30})`}, hl);
  };

  // A coin: steel rim with beads, a guilloché face of rosette bands, a centre for a glyph or number.
  const medallion = (cx, cy, r, opts = {}) => {
    el('circle', {cx:cx + r * 0.06, cy:cy + r * 0.06, r:r + r * 0.12, fill:SHADOW});
    el('circle', {cx, cy, r:r + r * 0.12, fill:WHITE});
    el('circle', {cx, cy, r:r + r * 0.07, fill:INK});
    // steel rim, burnished
    const rid = id('rim'); const rm = el('mask', {id:rid, maskUnits:'userSpaceOnUse', x:cx - r * 2, y:cy - r * 2, width:r * 4, height:r * 4}, defs);
    el('circle', {cx, cy, r:r, fill:'#fff'}, rm); el('circle', {cx, cy, r:r * 0.82, fill:'#000'}, rm);
    const rimg = el('g', {mask:`url(#${rid})`});
    const tones = ['#f4f6f8', '#d5dade', '#b9c0c6', '#eef1f3', '#a3aab1', '#e4e8eb'];
    for (let i = 0; i < 24; i++) el('rect', {x:cx - r, y:cy - r + i * r / 12, width:r * 2, height:r / 12 + 1, fill:tones[i % tones.length]}, rimg);
    for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; el('circle', {cx:cx + r * 0.91 * Math.cos(a), cy:cy + r * 0.91 * Math.sin(a), r:r * 0.028, fill:INK}, rimg); }
    el('circle', {cx, cy, r:r * 0.82, fill:INK});
    const face = id('face'); const fc = el('clipPath', {id:face}, defs); el('circle', {cx, cy, r:r * 0.78}, fc);
    const g = el('g', {'clip-path':`url(#${face})`, fill:'none'});
    el('circle', {cx, cy, r:r * 0.78, fill:opts.ground || GREEN}, g);
    const band = (r0, A, k, copies, color, w) => { for (let i = 0; i < copies; i++) { const ph = i / copies * Math.PI * 2; const pts = [];
      for (let s = 0; s <= 360; s++) { const t = s / 360 * Math.PI * 2, rr = r0 + A * Math.sin(k * t + ph); pts.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]); }
      el('path', {d:P(pts) + 'Z', stroke:color, 'stroke-width':w}, g); } };
    band(r * 0.62, r * 0.12, opts.lobes || 14, 18, NET, Math.max(0.8, r / 110));
    band(r * 0.38, r * 0.09, (opts.lobes || 14) - 4, 14, NET, Math.max(0.7, r / 130));
    el('circle', {cx, cy, r:r * 0.5, fill:'none', stroke:INK, 'stroke-width':r * 0.03}, g);
    if (opts.text) {
      el('circle', {cx, cy, r:r * 0.46, fill:WHITE, stroke:INK, 'stroke-width':r * 0.04});
      const fs = opts.size || r * 0.5;
      const t = el('text', {x:cx, y:cy + fs * 0.36, 'text-anchor':'middle', 'font-family':'Alfa Slab One', 'font-size':fs, fill:INK,
                            'letter-spacing':opts.spacing || 0});
      t.textContent = opts.text;
      // (fit inside the white centre)
      const room = r * 0.64, wdt = t.getComputedTextLength();
      if (wdt > room) { const f = fs * room / wdt; t.setAttribute('font-size', f); t.setAttribute('y', cy + f * 0.36); }
    } else {
      el('circle', {cx, cy, r:r * 0.2, fill:GOLD, stroke:INK, 'stroke-width':r * 0.04});
    }
  };

  // A steel rod between two points (the joins in a strip of medallions).
  const rod = (a, b, h) => {
    el('rect', {x:Math.min(a[0], b[0]), y:a[1] - h / 2 - 4, width:Math.abs(b[0] - a[0]), height:h + 8, fill:INK});
    const tones = ['#f4f6f8', '#c3c9cf', '#e4e8eb', '#9ea6ae'];
    for (let i = 0; i < 4; i++) el('rect', {x:Math.min(a[0], b[0]), y:a[1] - h / 2 + i * h / 4, width:Math.abs(b[0] - a[0]), height:h / 4, fill:tones[i]});
  };


  // Fit a text element into a width (font size scaled down, never up).
  const fit = (t, room) => { const w = t.getComputedTextLength(); if (w > room) t.setAttribute('font-size', parseFloat(t.getAttribute('font-size')) * room / w); return t; };
  const steelFill = (g, x, y, w, h, step) => {
    const tones = ['#f4f6f8', '#d5dade', '#b9c0c6', '#eef1f3', '#a3aab1', '#e4e8eb'];
    for (let i = 0; i * step < h + step; i++) el('rect', {x, y:y + i * step, width:w, height:step + 1, fill:tones[i % tones.length]}, g);
  };
  const ellipseRing = (g, cx, cy, rx, ry, k, copies, A, color, w) => {
    for (let i = 0; i < copies; i++) { const ph = i / copies * Math.PI * 2, pts = [];
      for (let s = 0; s <= 480; s++) { const t = s / 480 * Math.PI * 2, d = 1 + A * Math.sin(k * t + ph); pts.push([cx + rx * d * Math.cos(t), cy + ry * d * Math.sin(t)]); }
      el('path', {d:P(pts) + 'Z', stroke:color, 'stroke-width':w, fill:'none'}, g); }
  };

  // Cartouche: an oval frame as around a banknote's denomination: steel rim with beads, a guilloché
  // band, a white centre holding a title (slab) and a line under it (engraved roman).
  const cartouche = (cx, cy, rx, ry, title, sub, opts = {}) => {
    const u = ry / 100;
    el('ellipse', {cx:cx + 6 * u, cy:cy + 6 * u, rx:rx + 12 * u, ry:ry + 12 * u, fill:SHADOW});
    el('ellipse', {cx, cy, rx:rx + 12 * u, ry:ry + 12 * u, fill:WHITE});
    el('ellipse', {cx, cy, rx:rx + 7 * u, ry:ry + 7 * u, fill:INK});
    const mid = id('cm'); const m = el('mask', {id:mid, maskUnits:'userSpaceOnUse', x:cx - rx - 40, y:cy - ry - 40, width:2 * rx + 80, height:2 * ry + 80}, defs);
    el('ellipse', {cx, cy, rx, ry, fill:'#fff'}, m); el('ellipse', {cx, cy, rx:rx - 16 * u, ry:ry - 16 * u, fill:'#000'}, m);
    const rim = el('g', {mask:`url(#${mid})`}); steelFill(rim, cx - rx, cy - ry, 2 * rx, 2 * ry, 8 * u);
    const nb = Math.round((rx + ry) / 9);
    for (let i = 0; i < nb; i++) { const t = i / nb * Math.PI * 2; el('circle', {cx:cx + (rx - 8 * u) * Math.cos(t), cy:cy + (ry - 8 * u) * Math.sin(t), r:2.6 * u, fill:INK}, rim); }
    el('ellipse', {cx, cy, rx:rx - 16 * u, ry:ry - 16 * u, fill:INK});
    el('ellipse', {cx, cy, rx:rx - 19 * u, ry:ry - 19 * u, fill:opts.ground || GREEN});
    const bid = id('cb'); const bc = el('clipPath', {id:bid}, defs); el('ellipse', {cx, cy, rx:rx - 19 * u, ry:ry - 19 * u}, bc);
    const band = el('g', {'clip-path':`url(#${bid})`});
    ellipseRing(band, cx, cy, rx - 26 * u, ry - 26 * u, opts.lobes || 26, 14, 0.035, NET, 1.0 * u + 0.3);
    el('ellipse', {cx, cy, rx:rx - 34 * u, ry:ry - 34 * u, fill:INK});
    el('ellipse', {cx, cy, rx:rx - 37 * u, ry:ry - 37 * u, fill:WHITE});
    el('ellipse', {cx, cy, rx:rx - 43 * u, ry:ry - 43 * u, fill:'none', stroke:INK, 'stroke-width':1.2 * u});
    const room = (rx - 46 * u) * 1.42;
    const ts = opts.titleSize || 52 * u;
    const t = el('text', {x:cx, y:cy + (sub ? 4 * u : ts * 0.36), 'text-anchor':'middle', 'font-family':'Alfa Slab One', 'font-size':ts, fill:INK, 'letter-spacing':opts.spacing || 1});
    t.textContent = title; fit(t, room);
    if (sub) { const s2 = el('text', {x:cx, y:cy + 34 * u, 'text-anchor':'middle', 'font-family':'Playfair Display', 'font-weight':900, 'font-size':opts.subSize || 19 * u, fill:INK, 'letter-spacing':2 * u});
      s2.textContent = sub; fit(s2, room * 0.86); }
  };

  // Plate: a steel tablet with clipped corners, corner rosettes and a white engraved panel.
  const plate = (cx, cy, w, h, text, opts = {}) => {
    const c = h * 0.28, x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
    const shape = (k) => [[x0 + c - k * 0.4, y0 - k], [x1 - c + k * 0.4, y0 - k], [x1 + k, y0 + c - k * 0.4], [x1 + k, y1 - c + k * 0.4],
                          [x1 - c + k * 0.4, y1 + k], [x0 + c - k * 0.4, y1 + k], [x0 - k, y1 - c + k * 0.4], [x0 - k, y0 + c - k * 0.4]];
    el('path', {d:P(shape(12)) + 'Z', fill:SHADOW, transform:'translate(7 7)'});
    el('path', {d:P(shape(12)) + 'Z', fill:WHITE});
    el('path', {d:P(shape(7)) + 'Z', fill:INK});
    const sid = id('ps'); const sc = el('clipPath', {id:sid}, defs); el('path', {d:P(shape(0)) + 'Z'}, sc);
    const st = el('g', {'clip-path':`url(#${sid})`}); steelFill(st, x0, y0, w, h, 6);
    for (let y = y0 + 2; y < y1; y += 4) taper([[x0, y], [cx, y + 1.5], [x1, y]], 1.1, st, '#ffffff', [0.05, 0.05]);
    const ix = 22, iy = 14;
    const inner = [[x0 + c, y0 + iy], [x1 - c, y0 + iy], [x1 - ix, y0 + c], [x1 - ix, y1 - c], [x1 - c, y1 - iy], [x0 + c, y1 - iy], [x0 + ix, y1 - c], [x0 + ix, y0 + c]];
    el('path', {d:P(inner) + 'Z', fill:WHITE, stroke:INK, 'stroke-width':4, 'stroke-linejoin':'miter'});
    const in2 = inner.map(([x, y]) => [cx + (x - cx) * 0.985 - 0, cy + (y - cy) * 0.84]);
    el('path', {d:P(in2) + 'Z', fill:'none', stroke:INK, 'stroke-width':1.2});
    for (const [rx2, ry2] of [[x0 + c * 0.55, y0 + c * 0.55], [x1 - c * 0.55, y0 + c * 0.55], [x0 + c * 0.55, y1 - c * 0.55], [x1 - c * 0.55, y1 - c * 0.55]]) {
      el('circle', {cx:rx2, cy:ry2, r:h * 0.085, fill:INK}); el('circle', {cx:rx2, cy:ry2, r:h * 0.06, fill:GOLD}); el('circle', {cx:rx2, cy:ry2, r:h * 0.02, fill:INK}); }
    const fs = opts.size || h * 0.44;
    const t = el('text', {x:cx, y:cy + fs * 0.35, 'text-anchor':'middle', 'font-family':'Playfair Display', 'font-weight':900, 'font-size':fs, fill:INK, 'letter-spacing':fs * 0.1});
    t.textContent = text; fit(t, w - c * 2 - 30);
  };

  // Rule: a title between two engraved bars that taper into diamonds, a medallion at each end.
  const rule = (cx, cy, w, text, opts = {}) => {
    const fs = opts.size || 54;
    const t = el('text', {x:cx, y:cy + fs * 0.35, 'text-anchor':'middle', 'font-family':'Playfair Display', 'font-weight':900, 'font-size':fs, fill:INK, 'letter-spacing':fs * 0.1,
                          stroke:WHITE, 'stroke-width':6, 'paint-order':'stroke'});
    t.textContent = text; fit(t, w * 0.62);
    const tw = t.getComputedTextLength();
    const lid = id('rl'); const lc = el('clipPath', {id:lid}, defs); const t2 = el('text', {x:cx, y:cy + fs * 0.35, 'text-anchor':'middle', 'font-family':'Playfair Display', 'font-weight':900,
      'font-size':t.getAttribute('font-size'), 'letter-spacing':fs * 0.1}, lc); t2.textContent = text;
    const hl = el('g', {'clip-path':`url(#${lid})`});
    for (let k = 0; k < 10; k++) taper([[cx - tw, cy + fs * 0.05 + k * 3.2], [cx + tw, cy + fs * 0.05 + k * 3.2]], 0.9, hl, WHITE, [0.01, 0.01]);
    for (const side of [-1, 1]) {
      const a = cx + side * (tw / 2 + 26), b = cx + side * (w / 2 - 40);
      el('path', {d:P([[a, cy], [a + side * 18, cy - 9], [b, cy - 4], [b + side * 14, cy], [b, cy + 4], [a + side * 18, cy + 9]]) + 'Z', fill:INK, stroke:WHITE, 'stroke-width':4, 'paint-order':'stroke'});
      for (let k = -2; k <= 2; k++) if (k) taper([[a + side * 30, cy + k * 7], [b - side * 10, cy + k * 7 * 0.5]], 1.4 - Math.abs(k) * 0.3, svg, INK, [0.1, 0.4]);
      el('path', {d:P([[a, cy], [a + side * 10, cy - 9], [a + side * 20, cy], [a + side * 10, cy + 9]]) + 'Z', fill:GOLD, stroke:INK, 'stroke-width':3});
      medallion(b + side * 34, cy, 26, {lobes:10});
    }
  };

  // Tablet: a small steel name plate (labels under medallions).
  const tablet = (cx, cy, w, h, text) => {
    el('rect', {x:cx - w / 2 + 4, y:cy - h / 2 + 4, width:w, height:h, rx:h / 2, fill:SHADOW});
    el('rect', {x:cx - w / 2 - 4, y:cy - h / 2 - 4, width:w + 8, height:h + 8, rx:h / 2 + 4, fill:WHITE});
    el('rect', {x:cx - w / 2, y:cy - h / 2, width:w, height:h, rx:h / 2, fill:INK});
    el('rect', {x:cx - w / 2 + 5, y:cy - h / 2 + 5, width:w - 10, height:h - 10, rx:h / 2 - 5, fill:WHITE});
    const fs = h * 0.42;
    const t = el('text', {x:cx, y:cy + fs * 0.36, 'text-anchor':'middle', 'font-family':'Playfair Display', 'font-weight':900, 'font-size':fs, fill:INK, 'letter-spacing':fs * 0.08});
    t.textContent = text; fit(t, w - h * 0.9);
  };

  return {el, defs, taper, seg, bez, ribbon, medallion, rod, cartouche, plate, rule, tablet, fit, P, INK, WHITE, SHADOW, GREEN, NET, GOLD};
};
