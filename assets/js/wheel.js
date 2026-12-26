// Home: a slow wheel of what I do. The item in the middle lights up its phrase in the headline.
(function () {
  var list = document.querySelector(".wheel-list");
  if (!list) return;
  var items = Array.prototype.slice.call(list.querySelectorAll(".wi"));
  var marks = Array.prototype.slice.call(document.querySelectorAll(".intro-line .hk"));
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var n = items.length, cur = 0, timer = null, hold = false;

  function render() {
    var step = list.clientHeight / 7;
    items.forEach(function (it, i) {
      var d = i - cur;
      if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      var a = Math.abs(d);
      it.style.transform = "translate(" + (-Math.pow(a, 1.35) * 14).toFixed(1) + "px," + (d * step).toFixed(1) + "px) scale(" + (1 - a * 0.05).toFixed(3) + ")";
      it.style.opacity = a > 3.2 ? 0 : [1, 0.5, 0.26, 0.1][Math.round(a)] || 0;
      it.style.filter = a ? "blur(" + (a * 0.45).toFixed(2) + "px)" : "none";
      it.classList.toggle("on", d === 0);
      it.setAttribute("aria-current", d === 0 ? "true" : "false");
    });
    marks.forEach(function (m) { m.classList.toggle("on", +m.getAttribute("data-k") === cur); });
  }
  function go(i) { cur = (i + n) % n; render(); }
  function start() {
    if (reduce) return;
    clearInterval(timer);
    timer = setInterval(function () { if (!hold && !document.hidden) go(cur + 1); }, 2400);
  }

  items.forEach(function (it, i) {
    it.addEventListener("click", function () { go(i); start(); });
  });
  list.addEventListener("mouseenter", function () { hold = true; });
  list.addEventListener("mouseleave", function () { hold = false; });
  marks.forEach(function (m) {
    m.addEventListener("mouseenter", function () { hold = true; go(+m.getAttribute("data-k")); });
    m.addEventListener("mouseleave", function () { hold = false; });
  });
  window.addEventListener("resize", render);
  render();
  setTimeout(start, (window.__introDone || 0) + 400);
})();
