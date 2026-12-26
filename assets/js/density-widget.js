(function () {
  document.querySelectorAll('.dens-widget').forEach(function (box) {
    var cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
    var input = box.querySelector('input'), lab = box.querySelector('.dw-level'), sub = box.querySelector('.dw-sub');
    var levels = JSON.parse(box.getAttribute('data-levels'));
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var cols = ['#2f7d45', '#4fa063', '#8cc48a', '#9aa1a3', '#cfe0f3'];
    var N = 3200, pts = [];
    for (var i = 0; i < N; i++) {
      // even spread over the sphere (Fibonacci), with a little jitter
      var y = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), th = i * 2.39996 + rnd() * 0.3;
      var rank = rnd(), kind = rank < 0.15 ? 0 : rank < 0.5 ? 1 : 2;
      var big = kind === 2 && rnd() < 0.08;
      pts.push({
        x: Math.cos(th) * rr, y: y, z: Math.sin(th) * rr, rank: rank,
        s: kind === 0 ? 1.4 + rnd() : kind === 1 ? 1.6 + rnd() * 1.8 : (big ? 4 + rnd() * 4 : 1.3 + rnd() * 2),
        lift: kind === 2 ? rnd() * (big ? 0.22 : 0.08) : 0,   // high-density points rise off the surface
        c: kind === 0 ? cols[rnd() < 0.6 ? 0 : 3] : kind === 1 ? cols[Math.floor(rnd() * 4)] : cols[Math.floor(rnd() * 5)]
      });
    }
    var rot = 0.6, tilt = 0.42, buf = [];
    function draw() {
      var w = cv.clientWidth, h = cv.clientHeight, d = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      var v = input.value / 100, t = 0.03 + Math.pow(v, 1.5) * 0.97;
      var D = 3.4, lr = Math.min(w * 0.44, (h - 4) / 1.24), f = lr * Math.sqrt(D * D - 1), R = f / (D - 1), cx = w / 2, cy = h - 4;
      var cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
      ctx.strokeStyle = 'rgba(61,139,79,.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, lr, Math.PI, 2 * Math.PI); ctx.stroke();
      buf.length = 0;
      for (var i = 0; i < N; i++) {
        var p = pts[i]; if (p.rank > t) continue;
        var k = 1 + p.lift * v;
        var x = (p.x * cr - p.z * sr) * k, z0 = (p.x * sr + p.z * cr) * k, y0 = p.y * k;
        var y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;     // tip the globe toward the viewer
        if (z < -0.05) continue;                                // back side hidden
        var s = f / (D - z), sx = cx + x * s, sy = cy - y * s;
        if (sy > h + 10) continue;
        buf.push([z, sx, sy, p.s * (s / R) * (R / 210) * (0.75 + v * 0.5), p.c, Math.min(1, (t - p.rank) / 0.03)]);
      }
      buf.sort(function (a, b) { return a[0] - b[0]; });
      for (var j = 0; j < buf.length; j++) {
        var q = buf[j];
        ctx.globalAlpha = q[5] * (0.45 + 0.5 * Math.max(0, q[0]));
        ctx.fillStyle = q[4]; ctx.beginPath(); ctx.arc(q[1], q[2], q[3], 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      var lv = v < 0.34 ? 0 : v < 0.67 ? 1 : 2;
      lab.textContent = levels[lv][0]; sub.textContent = levels[lv][1];
      box.style.setProperty('--v', (v * 100) + '%');
    }
    var visible = false;
    function loop() { if (!visible) return; if (!reduce) rot += 0.0016; draw(); requestAnimationFrame(loop); }
    input.addEventListener('input', function () { box.dataset.touched = 1; draw(); });
    window.addEventListener('resize', draw);
    draw();
    if ('IntersectionObserver' in window) {
      var swept = false;
      new IntersectionObserver(function (en) {
        var was = visible; visible = en[0].isIntersecting;
        if (visible && !was) requestAnimationFrame(loop);
        if (visible && !swept && !reduce) {
          swept = true; var start = null, from = +input.value;
          (function step(ts) {
            if (box.dataset.touched) return;
            if (!start) start = ts; var q = Math.min(1, (ts - start) / 2200);
            input.value = from + (88 - from) * (1 - Math.pow(1 - q, 3));
            if (q < 1) requestAnimationFrame(step);
          })(performance.now());
        }
      }, { threshold: 0.3 }).observe(box);
    }
  });
})();
