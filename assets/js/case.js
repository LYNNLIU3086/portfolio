(function () {
  var box = document.querySelector(".lightbox");
  if (!box) return;
  var img = box.querySelector("img"), closeBtn = box.querySelector(".lb-close"), last = null;
  function open(a) {
    var src = a.querySelector("img");
    img.src = a.getAttribute("href");
    img.alt = src ? src.alt : "";
    last = a; box.hidden = false; document.body.style.overflow = "hidden"; closeBtn.focus();
  }
  function close() {
    box.hidden = true; img.removeAttribute("src"); document.body.style.overflow = "";
    if (last) last.focus();
  }
  document.querySelectorAll(".cs-main a.zoom").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); open(a); });
  });
  box.addEventListener("click", function (e) { if (e.target !== img) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });

  // highlight the chapter in view
  var links = Array.prototype.slice.call(document.querySelectorAll(".cs-toc a"));
  if (links.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    links.forEach(function (l) { var t = document.querySelector(l.getAttribute("href")); if (t) io.observe(t); });
  }
})();
