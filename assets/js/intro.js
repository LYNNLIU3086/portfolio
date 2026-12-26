// Headline reveal: words (characters in Chinese) rise into place one after another.
// Highlighted phrases (.hk) rise as one piece so the home page wheel can point at them.
(function () {
  var h = document.querySelector(".intro-line");
  if (!h) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var zh = /^zh/.test(document.documentElement.lang);
  var step = zh ? 22 : 45, i = 0;
  h.setAttribute("aria-label", h.textContent);
  function delay(el) { el.style.animationDelay = (120 + i * step) + "ms"; i++; }
  if (!reduce) {
    Array.prototype.slice.call(h.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        (zh ? Array.from(node.textContent) : node.textContent.split(/(\s+)/)).forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          var s = document.createElement("span"); s.className = "w"; s.setAttribute("aria-hidden", "true");
          s.textContent = p; delay(s); frag.appendChild(s);
        });
        h.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        // a highlighted phrase stays inline so lines break normally; its words rise one by one inside it
        node.setAttribute("aria-hidden", "true");
        var words = zh ? Array.from(node.textContent) : node.textContent.split(/(\s+)/);
        node.textContent = "";
        words.forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { node.appendChild(document.createTextNode(p)); return; }
          var s = document.createElement("span"); s.className = "w"; s.textContent = p; delay(s); node.appendChild(s);
        });
      }
    });
    h.classList.add("reveal");
  }
  var after = reduce ? 0 : 120 + i * step + 150;
  document.querySelectorAll(".after-intro").forEach(function (el, k) {
    if (reduce) return;
    el.style.animationDelay = (after + k * 90) + "ms";
    el.classList.add("rise");
  });
  document.documentElement.style.setProperty("--intro-done", after + "ms");
  window.__introDone = after;
})();
