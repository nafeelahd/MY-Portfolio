/* ==========================================================================
   Motion graphics
   - Terrain: drifting contour lines behind the hero and contact panel (WebGL2)
   - Disc: the portrait disc as a live vector shape with real bezier handles
   - Name: letters thin out and lift near the pointer (variable font)
   - Scroll: About statement lights up word by word, Journey rail fills in

   One clock drives every ambient piece. It stops when nothing animated is on
   screen, when the tab is hidden, and when the visitor pauses motion. With
   reduced motion each graphic is drawn once and stays still.
   ========================================================================== */
(function () {
  var TAU = Math.PI * 2;
  var root = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var hero = document.querySelector(".hero");

  /* ---------------------------------------------------------------------
     Shared clock
     --------------------------------------------------------------------- */
  var pieces = [];
  var paused = reduced;
  var clock = 0, last = 0, frameId = 0;

  function shouldRun() {
    return !paused && !document.hidden && pieces.some(function (p) { return p.visible; });
  }
  function tick(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    pieces.forEach(function (p) { if (p.visible) p.draw(clock, dt); });
    frameId = shouldRun() ? window.requestAnimationFrame(tick) : 0;
  }
  function wake() {
    if (!frameId && shouldRun()) { last = 0; frameId = window.requestAnimationFrame(tick); }
  }
  function add(el, draw) {
    var piece = { visible: false, draw: draw };
    pieces.push(piece);
    draw(clock, 0);
    new IntersectionObserver(function (entries) {
      piece.visible = entries[entries.length - 1].isIntersecting;
      wake();
    }).observe(el);
  }
  document.addEventListener("visibilitychange", wake);

  /* Pointer in viewport pixels, shared by every piece that reacts to it */
  var pointer = { x: 0, y: 0, active: false };
  if (finePointer) {
    window.addEventListener("pointermove", function (event) {
      pointer.x = event.clientX; pointer.y = event.clientY; pointer.active = true;
    }, { passive: true });
    root.addEventListener("pointerleave", function () { pointer.active = false; });
  }
  function ease(dt, speed) { return 1 - Math.exp(-dt * speed); }

  /* ---------------------------------------------------------------------
     Terrain: contour lines of a slowly shifting landscape. The noise is
     sampled along a closed circle, so the loop has no seam. The ground
     rises into a small hill under the pointer.
     --------------------------------------------------------------------- */
  var TERRAIN_LOOP = 48;
  var VERTEX = "#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }";
  var FRAGMENT = [
    "#version 300 es",
    "precision highp float;",
    "uniform float uPhase, uDpr, uPull, uAlpha, uWash;",
    "uniform vec2 uMouse;",
    "uniform vec3 uLine, uHot, uTint;",
    "out vec4 color;",
    "vec2 grad(vec2 p){",
    "  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33);",
    "  float a = 6.28318 * fract((q.x + q.y) * q.z); return vec2(cos(a), sin(a)); }",
    "float noise(vec2 p){",
    "  vec2 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.);",
    "  return mix(mix(dot(grad(i), f), dot(grad(i+vec2(1,0)), f-vec2(1,0)), u.x),",
    "             mix(dot(grad(i+vec2(0,1)), f-vec2(0,1)), dot(grad(i+vec2(1,1)), f-vec2(1,1)), u.x), u.y); }",
    "void main(){",
    "  vec2 p = gl_FragCoord.xy / (uDpr * 440.);",
    "  vec2 flow = vec2(cos(uPhase), sin(uPhase)) * .5;",
    "  float h = noise(p + flow + 20.) + .38 * noise(p * 2.1 - flow.yx + 60.);",
    "  vec2 m = p - uMouse / (uDpr * 440.);",
    "  h += uPull * .34 * exp(-dot(m, m) * 7.);",
    "  float v = h * 13. + 40.;",
    "  float px = abs(fract(v) - .5) / max(fwidth(v), 1e-4);",
    "  float line = 1. - smoothstep(.35 * uDpr, .35 * uDpr + 1., px);",
    /* a warm pulse climbs from the valleys to the peaks, twice per loop */
    "  float climb = fract(floor(v) / 14. - uPhase / 6.28318 * 2.) - .5;",
    "  float hot = exp(-climb * climb * 140.);",
    "  float a = line * uAlpha * (1. + hot * 1.6);",
    "  float wash = uWash * smoothstep(-.35, .6, h);",
    "  wash += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.;",
    "  wash = max(wash, 0.);",
    "  color = vec4(mix(uLine, uHot, hot) * a + uTint * wash * (1. - a), a + wash * (1. - a));",
    "}"
  ].join("\n");

  function terrain(canvas, look) {
    var gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) { canvas.hidden = true; return; }

    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(function (s) {
      var shader = gl.createShader(s[0]);
      gl.shaderSource(shader, s[1]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.hidden = true; return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    function uniform(name) { return gl.getUniformLocation(program, name); }
    var uPhase = uniform("uPhase"), uMouse = uniform("uMouse"), uPull = uniform("uPull");
    gl.uniform3fv(uniform("uLine"), look.line);
    gl.uniform3fv(uniform("uHot"), look.hot);
    gl.uniform3fv(uniform("uTint"), look.tint);
    gl.uniform1f(uniform("uAlpha"), look.alpha);
    gl.uniform1f(uniform("uWash"), look.wash);

    var dpr = 1, lost = false, sinceDraw = 1;
    var mx = 0, my = 0, pull = 0;

    function render(t) {
      if (lost) return;
      gl.uniform1f(uPhase, (t % TERRAIN_LOOP) / TERRAIN_LOOP * TAU);
      gl.uniform2f(uMouse, mx * dpr, canvas.height - my * dpr);
      gl.uniform1f(uPull, pull);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function resize() {
      if (lost) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uniform("uDpr"), dpr);
      render(clock);
    }
    canvas.addEventListener("webglcontextlost", function () { lost = true; canvas.hidden = true; });
    resize();
    new ResizeObserver(resize).observe(canvas);

    add(canvas, function (t, dt) {
      /* The drift is slow, so about 30 frames a second is plenty */
      sinceDraw += dt;
      if (sinceDraw < 0.03) return;
      var r = canvas.getBoundingClientRect();
      var x = pointer.x - r.left, y = pointer.y - r.top;
      var inside = pointer.active && x > 0 && y > 0 && x < r.width && y < r.height;
      if (inside) {
        var k = pull < 0.02 ? 1 : ease(sinceDraw, 5);
        mx += (x - mx) * k; my += (y - my) * k;
      }
      pull += ((inside ? 1 : 0) - pull) * ease(sinceDraw, 2.5);
      sinceDraw = 0;
      render(t);
    });
    canvas.classList.add("is-ready");
  }

  /* ---------------------------------------------------------------------
     Disc: four anchors and eight handles that really do shape the curve,
     drawn the way a pen tool shows them.
     --------------------------------------------------------------------- */
  function disc(el) {
    var NS = "http://www.w3.org/2000/svg";
    function make(tag, className, parent) {
      var node = document.createElementNS(NS, tag);
      node.setAttribute("class", className);
      parent.appendChild(node);
      return node;
    }
    function set(node, attrs) { for (var key in attrs) node.setAttribute(key, attrs[key]); }

    var svg = make("svg", "disc-vector", el);
    set(svg, { viewBox: "-100 -100 200 200" });
    var defs = make("defs", "", svg);
    defs.innerHTML = '<radialGradient id="disc-fill" gradientUnits="userSpaceOnUse" cx="-30" cy="-40" r="150"><stop offset="0" stop-color="#d5ece6"/><stop offset=".75" stop-color="#b8ddd4"/></radialGradient>';
    var shape = make("path", "disc-shape", svg);
    var outline = make("path", "disc-outline", svg);
    var anchors = [0, 1, 2, 3].map(function (i) {
      var group = make("g", "disc-anchor", svg);
      group.style.setProperty("--i", i);
      return {
        base: -Math.PI / 4 + i * Math.PI / 2, dx: 0, dy: 0,
        bar: make("line", "disc-bar", group),
        a: make("circle", "disc-grip", group),
        b: make("circle", "disc-grip", group),
        box: make("rect", "disc-box", group)
      };
    });
    anchors.forEach(function (n) {
      set(n.a, { r: 1.5 }); set(n.b, { r: 1.5 }); set(n.box, { width: 4.4, height: 4.4 });
    });
    el.classList.add("is-vector");

    add(el, function (t, dt) {
      var phase = (t % 24) / 24 * TAU;
      var r = pointer.active ? svg.getBoundingClientRect() : null;
      var px = r ? ((pointer.x - r.left) / r.width - 0.5) * 200 : 0;
      var py = r ? ((pointer.y - r.top) / r.height - 0.5) * 200 : 0;

      var pts = anchors.map(function (n, i) {
        var angle = n.base + Math.sin(phase + i * 1.9) * 0.07;
        var radius = 98 + Math.sin(phase * 2 + i * 2.3) * 4;
        var x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
        /* The nearest anchor leans toward the pointer */
        var gx = 0, gy = 0;
        if (r) {
          var ox = px - x, oy = py - y;
          var near = Math.exp(-(ox * ox + oy * oy) / 3600);
          gx = ox * near * 0.45; gy = oy * near * 0.45;
        }
        n.dx += (gx - n.dx) * ease(dt, 5); n.dy += (gy - n.dy) * ease(dt, 5);
        x += n.dx; y += n.dy;
        var tilt = angle + Math.PI / 2 + Math.sin(phase + i * 2.7 + 1) * 0.16;
        var inLen = 54 + Math.sin(phase * 2 + i) * 6, outLen = 54 + Math.cos(phase + i * 1.4) * 6;
        var c = Math.cos(tilt), s = Math.sin(tilt);
        return { x: x, y: y, ax: x - c * inLen, ay: y - s * inLen, bx: x + c * outLen, by: y + s * outLen };
      });

      function f(v) { return v.toFixed(2); }
      var d = "M" + f(pts[0].x) + " " + f(pts[0].y);
      for (var i = 0; i < 4; i++) {
        var p = pts[i], q = pts[(i + 1) % 4];
        d += "C" + [p.bx, p.by, q.ax, q.ay, q.x, q.y].map(f).join(" ");
      }
      shape.setAttribute("d", d + "Z");
      outline.setAttribute("d", d + "Z");
      pts.forEach(function (p, i) {
        var n = anchors[i];
        n.bar.parentNode.style.transformOrigin = f(p.x) + "px " + f(p.y) + "px";
        set(n.bar, { x1: f(p.ax), y1: f(p.ay), x2: f(p.bx), y2: f(p.by) });
        set(n.a, { cx: f(p.ax), cy: f(p.ay) });
        set(n.b, { cx: f(p.bx), cy: f(p.by) });
        set(n.box, { x: f(p.x - 2.2), y: f(p.y - 2.2) });
      });
    });
  }

  /* ---------------------------------------------------------------------
     Name: each letter's weight and height answer to pointer distance
     --------------------------------------------------------------------- */
  function kineticName() {
    var letters = Array.prototype.map.call(document.querySelectorAll(".hero-name .ch"), function (el) {
      return { el: el, w: 0 };
    });
    if (!letters.length) return;
    add(hero, function (t, dt) {
      var moving = pointer.active || letters.some(function (l) { return l.w > 0.002; });
      if (!moving) return;
      var rects = letters.map(function (l) { return l.el.getBoundingClientRect(); });
      letters.forEach(function (l, i) {
        var r = rects[i], reach = r.height * 0.55, goal = 0;
        if (pointer.active) {
          var dx = pointer.x - (r.left + r.width / 2);
          var dy = Math.max(0, Math.abs(pointer.y - (r.top + r.height / 2)) - r.height * 0.4);
          goal = Math.exp(-(dx * dx + dy * dy * 4) / (2 * reach * reach));
        }
        var next = l.w + (goal - l.w) * ease(dt, 7);
        if (Math.abs(next - l.w) < 0.0005) return;
        l.w = next;
        l.el.style.setProperty("--w", next.toFixed(3));
      });
    });
  }

  /* ---------------------------------------------------------------------
     Code: the Zoviq artwork writes itself in behind the mark. Each number
     is a token width; the first is the indent.
     --------------------------------------------------------------------- */
  function code(el) {
    var rows = [[0, 9, 14, 5], [4, 7, 20], [4, 12, 6, 16], [8, 18, 9], [8, 10, 24, 6], [8, 14], [4, 5], [4, 9, 13, 8], [8, 22, 7], [4, 5], [0, 4]];
    var order = 0;
    rows.forEach(function (row) {
      var line = document.createElement("span");
      line.style.marginLeft = row[0] + "%";
      row.slice(1).forEach(function (width) {
        var token = document.createElement("i");
        token.style.width = width + "%";
        token.style.setProperty("--i", order++);
        line.appendChild(token);
      });
      el.appendChild(line);
    });
  }

  /* ---------------------------------------------------------------------
     Scroll-linked: About statement and Journey rail
     --------------------------------------------------------------------- */
  function scrollLinked() {
    var intro = document.querySelector(".about-intro");
    var timeline = document.querySelector(".timeline");
    var steps = Array.prototype.slice.call(timeline.children);

    var words = intro.textContent.trim().split(/\s+/).map(function (text) {
      var span = document.createElement("span");
      span.textContent = text;
      return span;
    });
    intro.textContent = "";
    words.forEach(function (span, i) {
      if (i) intro.appendChild(document.createTextNode(" "));
      intro.appendChild(span);
    });
    intro.classList.add("is-split");

    var queued = false;
    function update() {
      queued = false;
      var vh = window.innerHeight;
      var r = intro.getBoundingClientRect();
      if (r.bottom > -vh && r.top < vh * 2) {
        /* Starts as the text enters and is fully lit by mid-screen */
        var p = (vh * 0.88 - r.top) / (vh * 0.42);
        words.forEach(function (span, i) {
          var lit = Math.min(1, Math.max(0, p * (words.length + 3) - i) / 3);
          span.style.opacity = (0.2 + 0.8 * lit).toFixed(3);
        });
      }
      var tr = timeline.getBoundingClientRect();
      if (tr.bottom > -vh && tr.top < vh * 2) {
        var filled = Math.min(tr.height, Math.max(0, vh * 0.68 - tr.top));
        timeline.style.setProperty("--rail", (filled / tr.height).toFixed(4));
        steps.forEach(function (li) { li.classList.toggle("is-passed", li.offsetTop + 36 <= filled); });
      }
    }
    function queue() { if (!queued) { queued = true; window.requestAnimationFrame(update); } }
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    update();
  }

  /* ---------------------------------------------------------------------
     Pause control in the footer, remembered between visits
     --------------------------------------------------------------------- */
  function pauseControl(button) {
    function store(value) { try { localStorage.setItem("motion-paused", value); } catch (e) { /* private mode */ } }
    function apply(value) {
      paused = value;
      root.classList.toggle("motion-paused", paused);
      button.textContent = paused ? "Play motion" : "Pause motion";
      wake();
    }
    var saved = null;
    try { saved = localStorage.getItem("motion-paused"); } catch (e) { /* private mode */ }
    button.hidden = false;
    button.addEventListener("click", function () { apply(!paused); store(paused ? "1" : "0"); });
    apply(saved === "1");
  }

  if (!("IntersectionObserver" in window) || !("ResizeObserver" in window)) return;

  code(document.querySelector(".zoviq-code"));
  if (!reduced) {
    pauseControl(document.querySelector(".motion-toggle"));
    scrollLinked();
    if (finePointer) kineticName();
  }
  disc(document.querySelector(".portrait-disc"));

  /* Shaders compile after the page has loaded, so they never delay the hero */
  function startTerrain() {
    terrain(document.querySelector(".terrain-hero"), {
      line: [0.17, 0.42, 0.40], hot: [0.80, 0.52, 0.12], tint: [0.72, 0.87, 0.83], alpha: 0.17, wash: 0.42
    });
    terrain(document.querySelector(".terrain-contact"), {
      line: [0.72, 0.87, 0.83], hot: [0.89, 0.63, 0.23], tint: [0.17, 0.42, 0.40], alpha: 0.17, wash: 0.3
    });
  }
  if (document.readyState === "complete") startTerrain();
  else window.addEventListener("load", startTerrain);
})();
