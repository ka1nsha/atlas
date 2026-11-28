/* çekirdek/atlas — sidebar mini-graph (Obsidian tarzı küçük önizleme).
   atlas-data.js (MODULES / ATLAS_ORDER / ATLAS_LINKS / atlasColor) verisini kullanır.
   graph.html ile aynı yerleşim/fizik; kompakt, etiketsiz, hover + döndürme + tıkla-git. */
(function () {
  "use strict";
  window.AtlasMiniGraph = function (canvas, opts) {
    opts = opts || {};
    if (!canvas || typeof MODULES === "undefined") return null;
    var ctx = canvas.getContext("2d");
    var order = ATLAS_ORDER;

    function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888"; }
    var COL = {};
    function colors() { COL.bg = cssVar("--bg"); COL.fg = cssVar("--fg"); COL.line = cssVar("--line"); COL.surface = cssVar("--surface"); COL.muted = cssVar("--muted"); }
    colors();

    // ---- düğüm + kenarlar ----
    var nodes = [], byId = {}, tn = {};
    order.forEach(function (k) { tn[k] = []; });
    order.forEach(function (key) {
      MODULES[key].items.forEach(function (m) {
        var href = m[3] || null;
        var id = href ? href.replace(/^.*\//, "").replace(/\.html$/, "") : (key + "-soon-" + m[0]);
        var nd = { id: id, track: key, title: m[1], href: href, done: !!href, color: atlasColor(key), x: 0, y: 0, vx: 0, vy: 0, neighbors: [] };
        nodes.push(nd); byId[id] = nd; tn[key].push(nd);
      });
    });
    var edges = [];
    function addE(a, b, kind) { if (!a || !b || a === b) return; a.neighbors.push(b); b.neighbors.push(a); edges.push({ a: a, b: b, kind: kind, len: kind === "ref" ? 70 : 30 }); }
    order.forEach(function (key) { var arr = tn[key]; for (var i = 0; i < arr.length - 1; i++) addE(arr[i], arr[i + 1], "seq"); });
    (typeof ATLAS_LINKS !== "undefined" ? ATLAS_LINKS : []).forEach(function (p) { addE(byId[p[0]], byId[p[1]], "ref"); });

    // ---- başlangıç halkası ----
    var R0 = 420;
    order.forEach(function (key, ti) {
      var ang = (ti / order.length) * Math.PI * 2 - Math.PI / 2, cx = Math.cos(ang) * R0, cy = Math.sin(ang) * R0;
      tn[key].forEach(function (n, i) {
        var a = (i / Math.max(1, tn[key].length)) * Math.PI * 2;
        n.x = cx + Math.cos(a) * 55 + (Math.random() - .5) * 20;
        n.y = cy + Math.sin(a) * 55 + (Math.random() - .5) * 20;
      });
    });

    // ---- fizik (graph.html ile aynı katsayılar) ----
    var alpha = 1;
    function centroids() { var c = {}; order.forEach(function (k) { var arr = tn[k], sx = 0, sy = 0; arr.forEach(function (n) { sx += n.x; sy += n.y; }); c[k] = { x: sx / arr.length, y: sy / arr.length }; }); return c; }
    function tick() {
      var n = nodes.length, i, j, cen = centroids();
      for (i = 0; i < n; i++) {
        var a = nodes[i];
        for (j = i + 1; j < n; j++) {
          var b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy || .01;
          if (d2 > 420000) continue;
          var f = 3200 / d2, d = Math.sqrt(d2), ux = dx / d, uy = dy / d;
          a.vx += ux * f * alpha; a.vy += uy * f * alpha; b.vx -= ux * f * alpha; b.vy -= uy * f * alpha;
        }
      }
      edges.forEach(function (e) {
        var dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.sqrt(dx * dx + dy * dy) || .01, f = (d - e.len) * (e.kind === "ref" ? .005 : .035) * alpha, ux = dx / d, uy = dy / d;
        e.a.vx += ux * f; e.a.vy += uy * f; e.b.vx -= ux * f; e.b.vy -= uy * f;
      });
      nodes.forEach(function (nd) { var c = cen[nd.track]; nd.vx += (c.x - nd.x) * .022 * alpha; nd.vy += (c.y - nd.y) * .022 * alpha; nd.vx += (0 - nd.x) * .0022 * alpha; nd.vy += (0 - nd.y) * .0022 * alpha; });
      nodes.forEach(function (nd) { nd.vx *= .86; nd.vy *= .86; nd.x += nd.vx; nd.y += nd.vy; });
      alpha *= .985; if (alpha < .02) alpha = .02;
    }
    for (var s = 0; s < 440; s++) tick();

    // ---- görünüm ----
    var W = 0, H = 0, dpr = 1, view = { x: 0, y: 0, k: 1 };
    function fit() {
      if (W < 8 || H < 8) return;
      var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      nodes.forEach(function (n) { minX = Math.min(minX, n.x); minY = Math.min(minY, n.y); maxX = Math.max(maxX, n.x); maxY = Math.max(maxY, n.y); });
      var pad = 16, gw = (maxX - minX) || 1, gh = (maxY - minY) || 1;
      view.k = Math.min((W - pad * 2) / gw, (H - pad * 2) / gh);
      view.x = W / 2 - (minX + maxX) / 2 * view.k;
      view.y = H / 2 - (minY + maxY) / 2 * view.k;
    }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var r = canvas.getBoundingClientRect();
      W = Math.round(r.width) || canvas.clientWidth || 240;
      H = Math.round(r.height) || canvas.clientHeight || 150;
      if (!W || !H) return;
      canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
      fit(); draw();
    }
    function toWorld(cx, cy) { var r = canvas.getBoundingClientRect(); return { x: ((cx - r.left) - view.x) / view.k, y: ((cy - r.top) - view.y) / view.k }; }

    var hover = null;
    function draw() {
      if (!W || !H || !(view.k > 0)) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.k, view.k);
      var hs = null; if (hover) { hs = {}; hs[hover.id] = 1; hover.neighbors.forEach(function (m) { hs[m.id] = 1; }); }
      edges.forEach(function (e) {
        var act = hs && hs[e.a.id] && hs[e.b.id], ref = e.kind === "ref";
        ctx.globalAlpha = hover && !act ? 0.06 : (act ? 0.95 : (ref ? 0.42 : 0.16));
        ctx.strokeStyle = act ? e.a.color : (ref ? COL.muted : COL.line);
        ctx.lineWidth = (act ? 1.6 : (ref ? 1 : 0.8)) / view.k;
        ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke();
      });
      ctx.globalAlpha = 1;
      nodes.forEach(function (nd) {
        var isH = hs ? hs[nd.id] : false, dim = hover && !isH;
        var r = ((nd === hover) ? 4.4 : 3) / view.k;
        ctx.globalAlpha = dim ? 0.3 : 1;
        ctx.beginPath(); ctx.arc(nd.x, nd.y, r, 0, Math.PI * 2);
        if (nd.done) { ctx.fillStyle = nd.color; ctx.fill(); }
        else { ctx.fillStyle = COL.bg; ctx.fill(); ctx.lineWidth = 1.2 / view.k; ctx.strokeStyle = nd.color; ctx.stroke(); }
      });
      if (hover) {
        ctx.globalAlpha = 1; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.font = "600 " + (11 / view.k) + "px 'JetBrains Mono',monospace";
        var lbl = hover.title.length > 26 ? hover.title.slice(0, 25) + "…" : hover.title;
        var tw = ctx.measureText(lbl).width, px = 4 / view.k;
        var lx = Math.min(Math.max(hover.x, (-view.x + tw / 2 + 4) / view.k), (W - view.x - tw / 2 - 4) / view.k);
        ctx.fillStyle = COL.surface; ctx.globalAlpha = 0.94;
        ctx.fillRect(lx - tw / 2 - px, hover.y - 20 / view.k, tw + px * 2, 15 / view.k);
        ctx.globalAlpha = 1; ctx.fillStyle = COL.fg;
        ctx.fillText(lbl, lx, hover.y - 7 / view.k);
      }
      ctx.restore();
    }

    // ---- açılış animasyonu (resize ile boyut kesinleştikten sonra başlatılır) ----
    function intro() { alpha = 0.16; requestAnimationFrame(function loop() { if (alpha > 0.03) { tick(); fit(); draw(); requestAnimationFrame(loop); } else { draw(); } }); }

    // ---- etkileşim ----
    function nodeAt(cx, cy) {
      var w = toWorld(cx, cy), best = null, bd = 9 / view.k;
      nodes.forEach(function (nd) { var dx = nd.x - w.x, dy = nd.y - w.y, d = Math.sqrt(dx * dx + dy * dy); if (d < bd) { bd = d; best = nd; } });
      return best;
    }
    function rotate(th) {
      var cos = Math.cos(th), sin = Math.sin(th);
      nodes.forEach(function (nd) { var x = nd.x, y = nd.y; nd.x = x * cos - y * sin; nd.y = x * sin + y * cos; });
    }
    var down = null, moved = 0;
    canvas.addEventListener("pointerdown", function (e) { down = { x: e.clientX, y: e.clientY }; moved = 0; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
    canvas.addEventListener("pointermove", function (e) {
      if (down) {
        var dx = e.clientX - down.x; moved += Math.abs(dx) + Math.abs(e.clientY - down.y);
        rotate(dx * 0.009); down = { x: e.clientX, y: e.clientY }; fit(); draw();
      } else {
        var nd = nodeAt(e.clientX, e.clientY);
        if (nd !== hover) { hover = nd; canvas.style.cursor = nd ? "pointer" : "grab"; draw(); }
      }
    });
    function up(e) {
      if (down && moved < 5 && opts.onClick) opts.onClick(nodeAt(e.clientX, e.clientY));
      down = null;
    }
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", function () { down = null; });
    canvas.addEventListener("pointerleave", function () { if (!down && hover) { hover = null; draw(); } });

    // ---- tema + yeniden boyut ----
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onc = function () { colors(); nodes.forEach(function (n) { n.color = atlasColor(n.track); }); draw(); };
      if (mq.addEventListener) mq.addEventListener("change", onc); else if (mq.addListener) mq.addListener(onc);
    }
    if (window.ResizeObserver) { try { new ResizeObserver(function () { resize(); }).observe(canvas); } catch (x) {} }
    window.addEventListener("resize", resize);
    canvas.style.cursor = "grab";
    resize();
    intro();
    return { resize: resize };
  };
})();
