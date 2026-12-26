// About and Playground: phrases in the headline take turns lighting up,
// and each one moves the picture beside it (the globe, or the orbit map).
(function () {
  var marks = Array.prototype.slice.call(document.querySelectorAll(".intro-line .hk"));
  if (!marks.length) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cap = document.querySelector(".globe-cap");
  var cur = -1, hold = false, timer = null;

  function show(i) {
    cur = i;
    marks.forEach(function (m, j) { m.classList.toggle("on", j === i); });
    var m = marks[i];
    var ll = m.getAttribute("data-ll");
    if (ll && window.__globe) {
      if (ll === "world") window.__globe.free();
      else { var p = ll.split(","); window.__globe.flyTo(parseFloat(p[0]), parseFloat(p[1])); }
      if (cap) cap.textContent = m.getAttribute("data-cap");
    }
    var words = m.getAttribute("data-words");
    if (words && window.__orbit) window.__orbit.lightWords(words.split("|"));
  }
  function next() { if (!hold && !document.hidden) show((cur + 1) % marks.length); }

  marks.forEach(function (m, i) {
    m.addEventListener("mouseenter", function () { hold = true; show(i); });
    m.addEventListener("mouseleave", function () { hold = false; });
  });
  if (reduce) return;
  setTimeout(function () {
    show(0);
    timer = setInterval(next, 3400);
  }, (window.__introDone || 1500) + 500);
})();
