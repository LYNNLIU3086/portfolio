(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 02 · Street view: the photo tilts with the pointer and drifts slowly; the tree pins pulse. */
  document.querySelectorAll('.street-widget').forEach(function (box) {
    var stage = box.querySelector('.sw-stage');
    var tx = 0, ty = 0, cx = 0, cy = 0, t0 = performance.now(), visible = false;
    box.addEventListener('pointermove', function (e) {
      var r = box.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    box.addEventListener('pointerleave', function () { tx = 0; ty = 0; });
    function frame(now) {
      if (!visible) return;
      var k = (now - t0) / 1000;
      var dx = reduce ? 0 : Math.sin(k * 0.25) * 0.35, dy = reduce ? 0 : Math.cos(k * 0.2) * 0.25;
      cx += ((tx + dx) - cx) * 0.06; cy += ((ty + dy) - cy) * 0.06;
      stage.style.transform = 'perspective(1100px) rotateX(' + (-cy * 5 + 6) + 'deg) rotateY(' + (cx * 7) + 'deg) scale(1.06)';
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (en) {
      var was = visible; visible = en[0].isIntersecting; if (visible && !was) requestAnimationFrame(frame);
    }, { threshold: 0.1 }).observe(box);
  });

  /* 03 · Detection: a scan line sweeps the street, boxes lock on, the table fills in. */
  document.querySelectorAll('.detect-widget').forEach(function (box) {
    var objs = [].slice.call(box.querySelectorAll('.dt-obj'));
    var rows = [].slice.call(box.querySelectorAll('.dt-row[data-k]'));
    var holds = [].slice.call(box.querySelectorAll('.dt-hold b'));
    var scan = box.querySelector('.dt-scan'), total = box.querySelector('.dt-total');
    var visible = false, start = null, DUR = 2600, HOLD = 3600;
    function setCounts(p) {
      var counts = {}, n = 0;
      objs.forEach(function (o) {
        var on = p >= +o.getAttribute('data-x');
        o.classList.toggle('on', on);
        if (on) { counts[o.getAttribute('data-k')] = (counts[o.getAttribute('data-k')] || 0) + 1; n++; }
      });
      rows.forEach(function (r) {
        var c = counts[r.getAttribute('data-k')] || 0;
        r.querySelector('.dt-c').textContent = c; r.classList.toggle('on', c > 0);
      });
      total.textContent = n;
      var big = counts.large > 0;
      holds.forEach(function (b) {
        var lo = +b.getAttribute('data-lo'), hi = +b.getAttribute('data-hi'), dec = +b.getAttribute('data-d');
        b.textContent = big ? (lo.toFixed(dec) + '–' + hi.toFixed(dec) + ' kg') : '–';
        b.parentNode.classList.toggle('on', big);
      });
    }
    function frame(now) {
      if (!visible) return;
      if (start === null) start = now;
      var e = now - start, p;
      if (reduce) p = 1.2; else if (e < DUR) p = e / DUR * 1.05; else if (e < DUR + HOLD) p = 1.2; else { start = now; p = 0; }
      scan.style.left = Math.min(100, p * 100) + '%';
      scan.style.opacity = p > 0 && p < 1.04 ? 1 : 0;
      setCounts(p);
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (en) {
      var was = visible; visible = en[0].isIntersecting;
      if (visible && !was) { start = null; requestAnimationFrame(frame); }
    }, { threshold: 0.35 }).observe(box);
    setCounts(reduce ? 1.2 : 0);
  });
})();
