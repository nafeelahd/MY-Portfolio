/* ==========================================================================
   Film: one set of shapes builds a monogram, a pattern, code and a web page.
   Every pixel is drawn on a 2D canvas; there are no images or libraries.

   draw(t, live) depends only on its arguments, so scrolling can play it in
   either direction. t is the position in the film in seconds; live is a free
   running clock for small idle movement.
   ========================================================================== */
(function () {
  var LENGTH = 16.4;
  var TAU = Math.PI * 2;

  var C = {
    paper: [238, 241, 238], ink: [24, 37, 35], spruce: [22, 48, 45], teal: [44, 107, 102],
    mint: [184, 221, 212], saffron: [227, 161, 58], cream: [243, 241, 234], rust: [180, 85, 45],
    mist: [205, 214, 209]
  };

  /* --------------------------------------------------------------- helpers */
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function mix(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  function span(t, from, to) { return clamp((t - from) / (to - from)); }
  function out(k) { return 1 - Math.pow(1 - k, 4); }
  function inOut(k) { return k < 0.5 ? 8 * k * k * k * k : 1 - Math.pow(-2 * k + 2, 4) / 2; }
  function back(k) { var c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
  function hash(i) { var v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }
  function css(c, a) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a === undefined ? 1 : a) + ")"; }

  /* ------------------------------------------------------------- the shapes
     Every shape is a box with four corner radii, as fractions of its shorter
     side. That is enough for a square, circle, quarter, half and leaf, and
     lets any of them become a line of code or a button.                    */
  var SQUARE = [0, 0, 0, 0], CIRCLE = [0.5, 0.5, 0.5, 0.5];
  var MOTIFS = [[1, 0, 0, 0], CIRCLE, [0, 1, 0, 1], [0.5, 0.5, 0, 0], [0, 1, 0, 0], CIRCLE, [1, 0, 1, 0]];

  /* The N on a 5 by 7 grid: column, row, corner radii */
  var CELLS = [];
  (function () {
    for (var r = 6; r >= 0; r--) CELLS.push([0, r, SQUARE]);
    CELLS.push([1, 1, [0, 1, 0, 0]], [1, 2, SQUARE], [2, 2, [0, 1, 0, 0]], [2, 3, SQUARE], [2, 4, [0, 0, 0, 1]], [3, 4, SQUARE], [3, 5, [0, 0, 0, 1]]);
    for (r = 6; r >= 0; r--) CELLS.push([4, r, SQUARE]);
  })();
  var CELL_COLORS = [C.spruce, C.spruce, C.teal, C.spruce, C.teal, C.spruce, C.spruce,
    C.saffron, C.saffron, C.saffron, C.rust, C.saffron, C.saffron, C.saffron,
    C.spruce, C.teal, C.spruce, C.spruce, C.teal, C.spruce, C.spruce];

  /* Its outline, clockwise from bottom left; 1 marks a rounded corner */
  var OUTLINE = [[0, 7], [0, 0], [1, 0], [1, 1], [2, 1, 1], [2, 2], [3, 2, 1], [3, 4], [4, 4], [4, 0], [5, 0], [5, 7], [4, 7], [4, 6], [3, 6, 1], [3, 5], [2, 5, 1], [2, 3], [1, 3], [1, 7]];

  /* Code tokens: text, colour. Leading spaces are the indent. */
  var K = C.saffron, F = C.mint, V = C.cream, P = [131, 164, 157];
  var CODE_WIDE = [
    [["function", K], [" build", F], ["(", P], ["idea", V], [")", P], [" {", P]],
    [["  const", K], [" shape", V], [" =", P], [" sketch", F], ["(", P], ["idea", V], [");", P]],
    [["  const", K], [" page", V], [" =", P], [" shape", V], [".map", F], ["(", P], ["toCode", V], [");", P]],
    [["  return", K], [" page", V], [".makeUseful", F], ["();", P]],
    [["}", P]]
  ];
  var CODE_TALL = [
    [["build", F], ["(", P], ["idea", V], [")", P], [" {", P]],
    [["  sketch", F], ["(", P], ["idea", V], [")", P]],
    [["    .map", F], ["(", P], ["toCode", V], [")", P]],
    [["    .test", F], ["()", P]],
    [["    .ship", F], ["();", P]],
    [["}", P]]
  ];

  /* Web page blocks: x, y, w, h, radii, colour, height above the page */
  var ROUND = [0.5, 0.5, 0.5, 0.5], CARD = [0.14, 0.14, 0.14, 0.14], SOFT = [0.2, 0.2, 0.2, 0.2];
  var PAGE_WIDE = { w: 160, h: 100, button: 10, blocks: [
    [96, 17, 56, 56, CIRCLE, C.mint, 1], [8, 82, 46, 13, CARD, C.spruce, 1], [57, 82, 46, 13, CARD, C.rust, 1.3], [106, 82, 46, 13, CARD, C.teal, 1.6],
    [8, 7, 6, 6, CIRCLE, C.ink, 1.6], [98, 9, 9, 2.2, ROUND, C.mist, 1.4], [111, 9, 9, 2.2, ROUND, C.mist, 1.5], [124, 9, 9, 2.2, ROUND, C.mist, 1.6],
    [8, 24, 66, 9.5, SOFT, C.ink, 2.4], [8, 36.5, 48, 9.5, SOFT, C.ink, 2.7], [8, 64, 26, 9, ROUND, C.saffron, 3.4], [37, 64, 20, 9, ROUND, C.mist, 2.9],
    [8, 51, 52, 2.4, ROUND, C.mist, 2], [8, 55.5, 44, 2.4, ROUND, C.mist, 2.1], [139, 6.5, 13, 7, ROUND, C.ink, 2],
    [108, 29, 11, 32, SQUARE, C.spruce, 2.6], [119, 29, 11, 16, [0, 1, 0, 0], C.saffron, 3.2], [119, 45, 11, 16, [0, 0, 0, 1], C.saffron, 3.2], [130, 29, 11, 32, SQUARE, C.spruce, 2.9],
    [12, 87, 14, 3, ROUND, C.mint, 2], [61, 87, 18, 3, ROUND, C.cream, 2.2], [110, 87, 12, 3, ROUND, C.mint, 2.4]
  ] };
  var PAGE_TALL = { w: 62, h: 118, button: 7, blocks: [
    [9, 50, 44, 44, CIRCLE, C.mint, 1], [5, 100, 25, 13, CARD, C.spruce, 1], [32, 100, 25, 13, CARD, C.rust, 1.3],
    [5, 6, 5, 5, CIRCLE, C.ink, 1.6], [48, 6, 9, 5, ROUND, C.ink, 2], [5, 17, 50, 6.5, SOFT, C.ink, 2.4], [5, 25.5, 36, 6.5, SOFT, C.ink, 2.7],
    [5, 41, 24, 6.5, ROUND, C.saffron, 3.4], [31, 41, 17, 6.5, ROUND, C.mist, 2.9], [5, 35.5, 42, 1.9, ROUND, C.mist, 2],
    [18, 59, 8.6, 26, SQUARE, C.spruce, 2.6], [26.6, 59, 8.6, 13, [0, 1, 0, 0], C.saffron, 3.2], [26.6, 72, 8.6, 13, [0, 0, 0, 1], C.saffron, 3.2], [35.2, 59, 8.6, 26, SQUARE, C.spruce, 2.9],
    [8, 104, 10, 2.4, ROUND, C.mint, 2], [35, 104, 12, 2.4, ROUND, C.cream, 2.2]
  ] };

  var GRID_COLORS = [[C.spruce, C.saffron], [C.mint, C.teal], [C.saffron, C.spruce], [C.cream, C.rust], [C.teal, C.mint], [C.spruce, C.mint], [C.cream, C.teal], [C.saffron, C.cream], [C.teal, C.saffron], [C.mint, C.spruce], [C.rust, C.cream]];

  var DISPLAY = '"Bricolage Grotesque", "Arial Narrow", system-ui, sans-serif';
  var MONO = 'ui-monospace, "Cascadia Code", SFMono-Regular, Menlo, Consolas, "DejaVu Sans Mono", monospace';

  function Film(canvas, options) {
    var ctx = canvas.getContext("2d");
    var outro = options && options.outro;
    var W = 0, H = 0, D = 1, L = null;

    /* ------------------------------------------------------------- layout */
    function font(size) { return "750 condensed " + size.toFixed(1) + "px " + DISPLAY; }

    function layout() {
      var wide = W > H * 1.05;
      var gutter = Math.max(20, Math.min(W * 0.05, 96));
      L = { wide: wide, gutter: gutter };

      /* Monogram */
      var c = wide ? Math.min(H * 0.78 / 7, W * 0.44 / 5) : Math.min((W - gutter * 2) / 5, H * 0.56 / 7);
      L.cell = c;
      L.nx = W - gutter - c * 5 - (wide ? W * 0.03 : 0);
      L.ny = wide ? (H - c * 7) / 2 : H * 0.1;
      L.cells = CELLS.map(function (cell) { return { x: L.nx + (cell[0] + 0.5) * c, y: L.ny + (cell[1] + 0.5) * c }; });

      L.path = [];
      OUTLINE.forEach(function (v, i) {
        var x = L.nx + v[0] * c, y = L.ny + v[1] * c;
        if (!v[2]) { L.path.push([x, y, 1]); return; }
        var a = OUTLINE[i - 1], b = OUTLINE[(i + 1) % OUTLINE.length];
        var ax = Math.sign(a[0] - v[0]), ay = Math.sign(a[1] - v[1]), bx = Math.sign(b[0] - v[0]), by = Math.sign(b[1] - v[1]);
        for (var s = 0; s <= 12; s++) {
          var q = s / 12 * Math.PI / 2;
          L.path.push([x + c * (ax * (1 - Math.sin(q)) + bx * (1 - Math.cos(q))), y + c * (ay * (1 - Math.sin(q)) + by * (1 - Math.cos(q))), 0]);
        }
      });
      L.path.push([L.nx, L.ny + 7 * c, 0]);
      L.lengths = [0];
      for (var i = 1; i < L.path.length; i++) L.lengths.push(L.lengths[i - 1] + Math.hypot(L.path[i][0] - L.path[i - 1][0], L.path[i][1] - L.path[i - 1][1]));

      /* Pattern: square tiles that cover the frame */
      var cols = wide ? 9 : 5, size = W / cols, rows = Math.ceil(H / size);
      if (wide && rows > 7) rows = 7;
      size = Math.max(size, H / rows);
      L.tile = size;
      var tiles = [];
      for (var r = 0; r < rows; r++) for (var q = 0; q < cols; q++) {
        tiles.push({ x: (W - cols * size) / 2 + (q + 0.5) * size, y: (H - rows * size) / 2 + (r + 0.5) * size, q: q, r: r });
      }
      /* Each cell of the N takes the nearest free tile, the rest split off it */
      var count = Math.max(tiles.length, CELLS.length);
      L.pieces = [];
      var free = tiles.slice();
      for (i = 0; i < count; i++) {
        var tile, from;
        if (i < CELLS.length) {
          from = i;
          free.sort(function (m, n) { return dist(m, L.cells[from]) - dist(n, L.cells[from]); });
          tile = free.shift() || tiles[i % tiles.length];
        } else {
          tile = free.shift();
          from = 0;
          L.cells.forEach(function (cell, k) { if (dist(cell, tile) < dist(L.cells[from], tile)) from = k; });
        }
        var seed = tile.q * 7 + tile.r * 13;
        L.pieces.push({ tile: tile, from: from, extra: i >= CELLS.length,
          colors: GRID_COLORS[(tile.q * 4 + tile.r * 7) % GRID_COLORS.length],
          motif: MOTIFS[Math.floor(hash(seed) * MOTIFS.length)], turn: Math.floor(hash(seed + 5) * 4), far: dist(tile, { x: L.nx + 2.5 * c, y: L.ny + 3.5 * c }) / Math.hypot(W, H) });
      }

      /* Code */
      var code = wide ? CODE_WIDE : CODE_TALL;
      var longest = Math.max.apply(null, code.map(function (l) { return l.map(function (k) { return k[0]; }).join("").length; }));
      ctx.font = "600 100px " + MONO;
      var unit = ctx.measureText("0").width / 100;
      var fs = Math.min((W - gutter * 2) / longest / unit, H * (wide ? 0.56 : 0.44) / code.length / 1.36);
      L.fs = fs; L.tokens = [];
      var top = wide ? H * 0.1 : H * 0.13;
      code.forEach(function (line, row) {
        var col = 0;
        line.forEach(function (token) {
          var text = token[0].replace(/^ +/, "");
          col += token[0].length - text.length;
          L.tokens.push({ text: text, color: token[1], x: gutter + col * unit * fs, y: top + (row + 0.5) * fs * 1.36, w: text.length * unit * fs, col: col, row: row });
          col += text.length;
        });
      });

      /* Web page */
      L.page = wide ? PAGE_WIDE : PAGE_TALL;
      L.scale = wide ? Math.min(W * 0.56 / 160, H * 0.7 / 100) : Math.min(W * 0.66 / 62, H * 0.53 / 118);

      /* Which token and block each piece becomes. Large blocks sit behind. */
      L.pieces.forEach(function (p, k) { p.token = k % L.tokens.length; p.block = k % L.page.blocks.length; p.late = hash(k + 40); });
      L.order = L.pieces.slice().sort(function (m, n) { return m.block - n.block; });

      L.type = wide ? Math.min(W * 0.132, H * 0.26) : Math.min(W * 0.2, H * 0.12);
    }
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

    /* ------------------------------------------------------------ drawing */
    function box(w, h, r) {
      var m = Math.min(w, h), x = -w / 2, y = -h / 2, k = 0.5523;
      var a = r[0] * m, b = r[1] * m, c = r[2] * m, d = r[3] * m;
      ctx.beginPath();
      ctx.moveTo(x + a, y);
      ctx.lineTo(x + w - b, y); ctx.bezierCurveTo(x + w - b + b * k, y, x + w, y + b - b * k, x + w, y + b);
      ctx.lineTo(x + w, y + h - c); ctx.bezierCurveTo(x + w, y + h - c + c * k, x + w - c + c * k, y + h, x + w - c, y + h);
      ctx.lineTo(x + d, y + h); ctx.bezierCurveTo(x + d - d * k, y + h, x, y + h - d + d * k, x, y + h - d);
      ctx.lineTo(x, y + a); ctx.bezierCurveTo(x, y + a - a * k, x + a - a * k, y, x + a, y);
      ctx.closePath();
    }
    function shape(x, y, w, h, r, color, alpha, m) {
      if (w <= 0.2 || h <= 0.2 || alpha <= 0) return;
      ctx.save();
      ctx.translate(x, y);
      if (m) ctx.transform(m[0], m[1], m[2], m[3], 0, 0);
      box(w, h, r);
      ctx.fillStyle = css(color, alpha);
      ctx.fill();
      ctx.restore();
    }
    function turn(a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c]; }

    /* A line of display type that rises out of a mask and leaves upward */
    function line(text, x, y, size, color, enter, leave) {
      if (enter <= 0 || leave >= 1) return;
      ctx.save();
      ctx.font = font(size);
      if ("letterSpacing" in ctx) ctx.letterSpacing = (-size * 0.018).toFixed(2) + "px";
      ctx.beginPath();
      ctx.rect(x - size, y - size * 0.84, W * 2, size * 1.08);
      ctx.clip();
      ctx.fillStyle = css(color);
      ctx.fillText(text, x - size * 0.04, y + (1 - out(enter)) * size * 1.15 - inOut(leave) * size * 1.15);
      ctx.restore();
    }
    function lines(rows, x, y, size, color, t, a, b) {
      rows.forEach(function (row, i) {
        line(row, x, y + i * size * 0.92, size, color, span(t, a + i * 0.14, a + 0.9 + i * 0.14), span(t, b + i * 0.08, b + 0.5 + i * 0.08));
      });
    }

    /* ------------------------------------------------- 1. the monogram */
    function sketch(t) {
      var c = L.cell, fade = 1 - span(t, 4.7, 5.2);
      if (fade <= 0) return;
      /* Construction grid */
      ctx.lineWidth = 1;
      ctx.strokeStyle = css(C.teal, 0.38 * fade);
      for (var i = 0; i <= 5; i++) {
        var k = inOut(span(t, 0.1 + i * 0.09, 1.2 + i * 0.09)), x = L.nx + i * c;
        if (k > 0) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H * k); ctx.stroke(); }
      }
      for (i = 0; i <= 7; i++) {
        k = inOut(span(t, 0.2 + i * 0.07, 1.4 + i * 0.07));
        var y = L.ny + i * c;
        if (k > 0) { ctx.beginPath(); ctx.moveTo(W, y); ctx.lineTo(W - W * k, y); ctx.stroke(); }
      }
    }
    function pen(t) {
      var c = L.cell, fade = 1 - span(t, 4.4, 4.9);
      if (fade <= 0) return;
      var total = L.lengths[L.lengths.length - 1];
      var drawn = total * inOut(span(t, 0.85, 2.9));
      var tip = L.path[0], i, k;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, c * 0.035);
      ctx.strokeStyle = css(C.ink, fade);
      ctx.beginPath();
      ctx.moveTo(L.path[0][0], L.path[0][1]);
      for (i = 1; i < L.path.length; i++) {
        var a = L.path[i - 1], b = L.path[i];
        if (L.lengths[i] <= drawn) { ctx.lineTo(b[0], b[1]); tip = b; }
        else { k = (drawn - L.lengths[i - 1]) / (L.lengths[i] - L.lengths[i - 1]); tip = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; ctx.lineTo(tip[0], tip[1]); break; }
      }
      if (drawn > 0) ctx.stroke();

      /* Bezier handles on the round corners, anchors on the square ones */
      var s = Math.max(6, c * 0.1);
      OUTLINE.forEach(function (v) {
        if (!v[2]) return;
        var right = v[0] === 2 && v[1] === 1 || v[0] === 3 && v[1] === 2;
        var x = L.nx + v[0] * c, y = L.ny + v[1] * c, sx = right ? -1 : 1, sy = right ? 1 : -1;
        var at = 0;
        for (var j = 0; j < L.path.length; j++) if (Math.hypot(L.path[j][0] - x - sx * c, L.path[j][1] - y) < 1 || Math.hypot(L.path[j][0] - x, L.path[j][1] - y - sy * c) < 1) { at = L.lengths[j]; break; }
        var g = back(span(drawn, at, at + c * 2.4)) * (drawn > at ? 1 : 0);
        if (g <= 0) return;
        ctx.strokeStyle = css(C.rust, fade); ctx.fillStyle = css(C.rust, fade); ctx.lineWidth = Math.max(1.5, c * 0.02);
        [[sx, 0, 0, 0], [0, sy, 0, 0]].forEach(function (h) {
          var hx = x + h[0] * c, hy = y + h[1] * c, ex = lerp(hx, x - h[0] * c * 0.35, g), ey = lerp(hy, y - h[1] * c * 0.35, g);
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.beginPath(); ctx.arc(ex, ey, s * 0.55, 0, TAU); ctx.fill();
        });
      });
      for (i = 0; i < L.path.length; i++) {
        if (!L.path[i][2]) continue;
        k = back(span(drawn, L.lengths[i], L.lengths[i] + c * 1.5));
        if (drawn <= L.lengths[i] || k <= 0) continue;
        ctx.fillStyle = css([255, 255, 255], fade); ctx.strokeStyle = css(C.ink, fade); ctx.lineWidth = Math.max(1.5, c * 0.02);
        ctx.beginPath(); ctx.rect(L.path[i][0] - s * k / 2, L.path[i][1] - s * k / 2, s * k, s * k); ctx.fill(); ctx.stroke();
      }

      /* The dot falls in, then becomes the pen */
      var fall = span(t, 0, 0.8), hop = Math.abs(Math.cos(fall * fall * Math.PI * 1.5)) * (1 - fall);
      var r = c * lerp(0.42, 0.17, inOut(span(t, 0.6, 1.0))) * (1 - inOut(span(t, 2.8, 3.1)));
      if (r > 0.2) { ctx.fillStyle = css(C.saffron); ctx.beginPath(); ctx.arc(tip[0], tip[1] - hop * (tip[1] + c) - (fall < 1 ? r : r * (1 - span(t, 0.8, 0.95))), r, 0, TAU); ctx.fill(); }
    }

    /* ---------------------------------------------------- 4. page matrix */
    function pageView(t, live) {
      var flat = inOut(span(t, 13.9, 14.9)), zoom = Math.pow(span(t, 15.35, LENGTH), 3);
      var k = 1 - flat;
      var float = Math.sin(live * 1.3) * 0.4 * k;
      var full = Math.max(W / L.page.w, H / L.page.h) * 5;
      var s = L.scale * lerp(1, L.wide ? 1.12 : 1.2, flat);
      s = s * Math.pow(full / s, zoom);
      /* The zoom heads for the empty paper beside the intro text */
      var fx = L.wide ? 4 : 0, fy = L.wide ? 19 : -26.5;
      var cx = lerp(L.wide ? W * 0.675 : W * 0.5, W * 0.5, flat), cy = lerp(L.wide ? H * 0.55 : H * 0.62, H * 0.5, flat);
      var shift = 1 - Math.pow(1 - zoom, 2);
      return { s: s, k: k, zoom: zoom, lift: ((L.wide ? 4.2 : 2.6) + float) * k,
        x: cx - fx * s * shift, y: cy - fy * s * shift,
        m: [lerp(1, 0.86, k), lerp(0, -0.3, k), lerp(0, 0.42, k), lerp(1, 0.68, k)] };
    }
    function place(view, u, v, z) {
      u -= L.page.w / 2; v -= L.page.h / 2;
      return [view.x + (u * view.m[0] + v * view.m[2]) * view.s, view.y + (u * view.m[1] + v * view.m[3]) * view.s - z * view.lift * view.s];
    }

    /* ----------------------------------------------------------- the frame */
    function draw(t, live) {
      ctx.setTransform(D, 0, 0, D, 0, 0);
      ctx.globalAlpha = 1;
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = css(C.paper);
      ctx.fillRect(0, 0, W, H);
      var i, p, k;

      var toPattern = t > 4.7, codeAt = 8.1, pageAt = 11.7;
      if (t < 5.4) sketch(t);

      /* Pattern tiles, then they turn dark one diagonal at a time */
      if (toPattern && t < 10) {
        L.pieces.forEach(function (p) {
          var g = back(span(t, 4.9 + p.far * 1.5, 5.6 + p.far * 1.5)); if (t < 4.9 + p.far * 1.5) return;
          var dark = inOut(span(t, codeAt + (p.tile.x / W + p.tile.y / H) * 0.32, codeAt + 0.45 + (p.tile.x / W + p.tile.y / H) * 0.32));
          var size = Math.min(L.tile * g, L.tile) + (g >= 1 ? 1 : 0);
          shape(p.tile.x, p.tile.y, size, size, SQUARE, mix(p.colors[0], C.spruce, dark), 1);
        });
      }
      if (t >= 10) { ctx.fillStyle = css(C.spruce); ctx.fillRect(0, 0, W, H); }

      /* The run button floods the screen saffron, starting at the last brace */
      var flood = inOut(span(t, 11.55, 12.75));
      if (flood > 0) {
        var o = L.tokens[L.tokens.length - 1];
        ctx.fillStyle = css(C.saffron);
        ctx.beginPath(); ctx.arc(o.x + o.w / 2, o.y, flood * Math.hypot(W, H) * 1.05, 0, TAU); ctx.fill();
      }

      /* The sheet the page is built on */
      var view = t > 11.6 ? pageView(t, live) : null;
      if (view) {
        k = out(span(t, 11.9, 12.9));
        if (k > 0) {
          var drop = (1 - k) * H * 0.9, mid = place(view, L.page.w / 2, L.page.h / 2, 0), pw = L.page.w * view.s, ph = L.page.h * view.s;
          var corner = [0.035, 0.035, 0.035, 0.035];
          for (i = 5; i > 0 && view.zoom < 0.5; i--) shape(mid[0] + i * view.s * 0.35, mid[1] + drop + i * view.s * (0.7 + view.k * 0.5), pw, ph, corner, C.rust, 0.13, view.m);
          shape(mid[0], mid[1] + drop, pw, ph, corner, C.paper, 1, view.m);
        }
      }

      /* Pieces */
      var list = t > 12.4 ? L.order : L.pieces;
      var clickPress = span(t, 15.0, 15.12) * (1 - span(t, 15.12, 15.3));
      var pieceFade = view ? 1 - span(view.zoom, 0.12, 0.6) : 1;
      if (view && view.k > 0.01 && t > 12.6) L.page.blocks.forEach(function (b) {
        var at = place(view, b[0] + b[2] / 2, b[1] + b[3] / 2, 0);
        shape(at[0], at[1], b[2] * view.s, b[3] * view.s, b[4], C.ink, 0.1 * view.k * span(t, 12.7, 13.2), view.m);
      });
      

      list.forEach(function (p) {
        var cell = L.cells[p.from], c = L.cell, idx = p.from;
        var x, y, w, h, r, color, rot = 0, m = null, alpha = 1;

        /* N */
        var built = back(span(t, 2.3 + idx * 0.055, 2.8 + idx * 0.055));
        if (t < 2.3 + idx * 0.055 || (p.extra && t < 4.7)) return;
        x = cell.x; y = cell.y; w = h = (c + 0.6) * built; r = CELLS[idx][2]; color = CELL_COLORS[idx];
        rot = (1 - built) * -Math.PI / 2;

        /* Pattern */
        var a = inOut(span(t, 4.7 + p.far * 0.9, 5.7 + p.far * 1.3));
        if (a > 0) {
          var beat = Math.floor(live / 1.6), step = inOut(span(live / 1.6 - beat, 0.55, 1));
          var turns = function (n) { return Math.floor((n + (p.tile.q + p.tile.r) % 3) / 3); };
          var scroll = inOut(span(t, 6.5 + p.late * 0.6, 7.3 + p.late * 0.6));
          var spin = (p.turn + scroll + lerp(turns(beat), turns(beat + 1), step)) * Math.PI / 2;
          var arc = Math.sin(a * Math.PI) * L.tile * 0.5 * (p.late - 0.5);
          x = lerp(x, p.tile.x, a) + arc; y = lerp(y, p.tile.y, a) - arc;
          w = h = lerp(w, L.tile * (p.motif === CIRCLE ? 0.72 : 1), a) + (p.motif !== CIRCLE && a === 1 ? 0.6 : 0);
          r = r.map(function (v, j) { return lerp(v, p.motif[j], a); });
          color = mix(color, p.colors[1], a); rot = spin * a;
        }

        /* Code */
        var token = L.tokens[p.token], when = codeAt + 0.1 + (token.row * 0.09 + p.late * 0.35);
        var b = inOut(span(t, when, when + 1.0));
        if (b > 0) {
          var typed = inOut(span(t, 9.45 + token.row * 0.13 + token.col * 0.012, 9.95 + token.row * 0.13 + token.col * 0.012));
          var erased = inOut(span(t, 11.2 + token.row * 0.04, 11.6 + token.row * 0.04));
          var cover = Math.max(1 - typed, erased), bar = token.w * (b === 1 ? cover : 1);
          x = lerp(x, erased > 0 ? token.x + bar / 2 : token.x + token.w - bar / 2, b); y = lerp(y, token.y, b);
          w = lerp(w, bar, b); h = lerp(h, L.fs * 0.74, b);
          r = r.map(function (v) { return lerp(v, 0.22, b); });
          color = mix(color, token.color, b); rot = rot * (1 - b);
        }

        /* Page */
        if (view) {
          var block = L.page.blocks[p.block], start = pageAt + p.block * 0.02 + p.late * 0.3;
          var e = inOut(span(t, start, start + 1.15));
          if (e > 0) {
            var size = p.block === L.page.button ? 1 - clickPress * 0.12 : 1;
            var spread = 1 + 1.6 * Math.sin(Math.PI * span(t, 12.4, 14.2)) * 0.25;
            var at = place(view, block[0] + block[2] / 2, block[1] + block[3] / 2, block[6] * 1.5 * spread);
            var bow = Math.sin(e * Math.PI) * H * 0.12 * (p.late - 0.2);
            x = lerp(x, at[0], e); y = lerp(y, at[1], e) - bow;
            w = lerp(w, block[2] * view.s * size, e); h = lerp(h, block[3] * view.s * size, e);
            r = r.map(function (v, j) { return lerp(v, block[4][j], e); });
            color = mix(color, block[5], e);
            m = [lerp(1, view.m[0], e), view.m[1] * e, view.m[2] * e, lerp(1, view.m[3], e)];
            alpha = pieceFade;
          }
        }
        shape(x, y, w, h, r, color, alpha, m || (rot ? turn(rot) : null));
      });

      if (t < 5) pen(t);

      /* Typed code, revealed behind the moving bars */
      if (t > 9.4 && t < 11.8) {
        ctx.font = "600 " + L.fs.toFixed(2) + "px " + MONO;
        ctx.textBaseline = "middle";
        L.tokens.forEach(function (k) {
          var typed = inOut(span(t, 9.45 + k.row * 0.13 + k.col * 0.012, 9.95 + k.row * 0.13 + k.col * 0.012));
          var erased = inOut(span(t, 11.2 + k.row * 0.04, 11.6 + k.row * 0.04));
          if (typed <= 0 || erased >= 1) return;
          ctx.save();
          ctx.beginPath(); ctx.rect(k.x + k.w * erased, k.y - L.fs, k.w * Math.max(0, typed - erased), L.fs * 2); ctx.clip();
          ctx.fillStyle = css(k.color); ctx.fillText(k.text, k.x, k.y);
          ctx.restore();
        });
        ctx.textBaseline = "alphabetic";
        var end = L.tokens[L.tokens.length - 1];
        if (t > 10.3 && t < 11.3 && (live * 1.8) % 1 < 0.6) { ctx.fillStyle = css(C.saffron); ctx.fillRect(end.x + end.w + L.fs * 0.14, end.y - L.fs * 0.48, L.fs * 0.5, L.fs * 0.96); }
      }

      /* Words */
      var size = L.type, g = L.gutter;
      if (t < 6) lines(["I think", "in shapes."], g, L.wide ? H * 0.5 - size * 0.02 : H * 0.92 - g - size * 0.92, size, C.ink, t, 2.7, 4.45);
      if (t > 9 && t < 13) lines(L.wide ? ["I write in code."] : ["I write", "in code."], g, L.wide ? H * 0.9 : H * 0.92 - g - size * 0.92, size, C.cream, t, 9.7, 11.15);
      if (t > 12 && t < 15) lines(L.wide ? ["I build", "for", "people."] : ["I build", "for people."], g, L.wide ? H * 0.5 - size * 0.5 : H * 0.07 + size * 0.8, size, C.ink, t, 12.55, 13.75);

      if (view) click(t, view);
      if (outro && t > LENGTH - 0.05) signOff(t);
    }

    /* A pointer arrives and presses the button, which opens the page */
    function click(t, view) {
      var k = out(span(t, 14.1, 14.95)); if (k <= 0) return;
      var b = L.page.blocks[L.page.button], at = place(view, b[0] + b[2] * 0.62, b[1] + b[3] * 0.62, 0);
      var gone = 1 - span(view.zoom, 0.05, 0.3), s = view.s * (L.wide ? 6 : 5) * (1 - 0.14 * span(t, 15.0, 15.12) * (1 - span(t, 15.12, 15.3)));
      var ring = span(t, 15.08, 15.6);
      if (ring > 0 && ring < 1) { ctx.strokeStyle = css(C.ink, (1 - ring) * 0.8); ctx.lineWidth = view.s * 0.7; ctx.beginPath(); ctx.arc(at[0], at[1], out(ring) * view.s * 15, 0, TAU); ctx.stroke(); }
      ctx.save();
      ctx.translate(lerp(W * 0.86, at[0], k), lerp(H * 1.08, at[1], k)); ctx.scale(s / 20, s / 20);
      ctx.beginPath();
      [[0, 0], [0, 21], [5, 16.4], [8.4, 24], [12.2, 22.3], [8.9, 15], [15.6, 14.6]].forEach(function (q, i) { ctx[i ? "lineTo" : "moveTo"](q[0], q[1]); });
      ctx.closePath();
      ctx.lineJoin = "round"; ctx.lineWidth = 2.6; ctx.strokeStyle = css([255, 255, 255], gone); ctx.stroke();
      ctx.fillStyle = css(C.ink, gone); ctx.fill();
      ctx.restore();
    }

    /* Closing card, only in the stand-alone film */
    function signOff(t) {
      var s = LENGTH, c = H * 0.056, x0 = W / 2 - c * 2.5, y0 = H * 0.17;
      CELLS.forEach(function (cell, i) {
        var k = back(span(t, s + 0.05 + i * 0.03, s + 0.5 + i * 0.03));
        if (t > s + 0.05 + i * 0.03) shape(x0 + (cell[0] + 0.5) * c, y0 + (cell[1] + 0.5) * c, (c + 0.5) * k, (c + 0.5) * k, cell[2], CELL_COLORS[i], 1, turn((k - 1) * Math.PI / 2));
      });
      ctx.font = font(H * 0.17);
      var size = Math.min(H * 0.2, H * 0.17 * W * 0.7 / ctx.measureText("Nafeel Ahamed").width);
      ctx.font = font(size);
      if ("letterSpacing" in ctx) ctx.letterSpacing = (-size * 0.018).toFixed(2) + "px";
      var w = ctx.measureText("Nafeel Ahamed").width;
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
      line("Nafeel Ahamed", (W - w) / 2, H * 0.79, size, C.ink, span(t, s + 0.6, s + 1.5), 0);
      ctx.font = '500 ' + (H * 0.034).toFixed(1) + 'px "Instrument Sans", system-ui, sans-serif';
      ctx.textAlign = "center"; ctx.fillStyle = css(C.teal, span(t, s + 1.2, s + 1.8));
      ctx.fillText("Software engineer with a designer’s eye", W / 2, H * 0.875); ctx.textAlign = "left";
    }

    return {
      draw: draw,
      resize: function (w, h, dpr) {
        W = w; H = h; D = dpr;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        layout();
      }
    };
  }
  Film.LENGTH = LENGTH;
  window.PortfolioFilm = Film;

  /* --------------------------------------------------------------------------
     On the page: the canvas stays pinned while scrolling moves through the film
     -------------------------------------------------------------------------- */
  var section = document.querySelector(".film");
  if (!section || !("IntersectionObserver" in window)) return;
  var canvas = section.querySelector("canvas");
  if (!canvas.getContext || !canvas.getContext("2d")) { section.hidden = true; return; }

  var film = Film(canvas);
  var root = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STILL = 4.2;
  var visible = false, frame = 0, last = 0, live = 0, now = -1, width = 0, height = 0;

  /* Scroll position to film time. Slower stretches give each line time to be read. */
  var PACE = [[0, 0], [0.16, 3.6], [0.25, 4.4], [0.36, 6.6], [0.43, 7.9], [0.54, 10.25], [0.65, 11.1], [0.76, 13.2], [0.85, 13.7], [0.93, 15.1], [1, LENGTH]];
  function pace(p) {
    for (var i = 1; i < PACE.length - 1 && p > PACE[i][0]; i++);
    return lerp(PACE[i - 1][1], PACE[i][1], span(p, PACE[i - 1][0], PACE[i][0]));
  }

  function target() {
    var r = section.getBoundingClientRect(), vh = window.innerHeight;
    /* Starts as the section comes into view, ends as it lets go */
    var lead = vh * 0.45;
    return pace(clamp((lead - r.top) / (r.height - canvas.clientHeight + lead)));
  }
  function tick(time) {
    var dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
    last = time;
    var goal = target();
    if (!root.classList.contains("motion-paused")) live += dt;
    now = now < 0 || Math.abs(goal - now) > 6 ? goal : now + (goal - now) * (1 - Math.exp(-dt * 9));
    film.draw(now, live);
    frame = visible && !document.hidden ? window.requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!reduced && !frame && visible && !document.hidden) { last = 0; frame = window.requestAnimationFrame(tick); } }
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w; height = h;
    film.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
    film.draw(reduced ? STILL : Math.max(0, now), live);
  }
  if (reduced) section.classList.add("is-still");
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(function (entries) { visible = entries[entries.length - 1].isIntersecting; wake(); }).observe(section);
  document.addEventListener("visibilitychange", wake);

  /* Canvas text needs the web font to be loaded before it is measured */
  if (document.fonts && document.fonts.load) {
    document.fonts.load('750 condensed 100px "Bricolage Grotesque"').then(function () { width = 0; resize(); }, function () { /* fallback font */ });
  }
})();
