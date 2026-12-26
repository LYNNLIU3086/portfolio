(function () {
  var grid = document.getElementById("grid");
  var feature = document.getElementById("feature");
  if (feature) feature.hidden = true;
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
    var filter = "all", lastW = 0;
    var GAP = 24;

    function matches(card) {
      if (filter === "all") return true;
      return (card.getAttribute("data-tags") || "").split(" ").indexOf(filter) !== -1;
    }
    function ar(card) { return parseFloat(card.getAttribute("data-ar")) || 1.333; }

    // Split the cards into rows that each fill the full width, keeping reading order,
    // with row heights as close as possible to the target height.
    function partition(items, W, T) {
      var n = items.length, best = [0], cut = [0], MAXK = 3;
      for (var j = 1; j <= n; j++) {
        best[j] = Infinity;
        var sum = 0;
        for (var k = 1; k <= MAXK && j - k >= 0; k++) {
          sum += ar(items[j - k]);
          var h = (W - GAP * (k - 1)) / sum;
          var c = best[j - k] + Math.pow((h - T) / T, 2) + (k === 1 && n > 1 ? 2 : 0);
          if (c < best[j]) { best[j] = c; cut[j] = j - k; }
        }
      }
      var rows = [], j2 = n;
      while (j2 > 0) { rows.unshift(items.slice(cut[j2], j2)); j2 = cut[j2]; }
      return rows;
    }

    function layout(force) {
      var W = grid.clientWidth;
      if (!force && Math.abs(W - lastW) < 2) return;
      lastW = W;
      var shown = cards.filter(function (c) { c.hidden = !matches(c); return !c.hidden; });
      grid.innerHTML = "";
      grid.classList.add("rows");
      var phone = W < 560;
      var T = phone ? W : Math.max(260, Math.min(460, W * 0.36));
      var rows = phone ? shown.map(function (c) { return [c]; }) : partition(shown, W, T);
      rows.forEach(function (row, ri) {
        var el = document.createElement("div");
        el.className = "row";
        var sum = row.reduce(function (s, c) { return s + ar(c); }, 0);
        var h = phone ? null : (W - GAP * (row.length - 1)) / sum;
        row.forEach(function (c) {
          c.style.width = phone ? "100%" : (ar(c) * h).toFixed(2) + "px";
          c.style.setProperty("--ar", phone ? Math.max(ar(c), 1.1) : ar(c));
          el.appendChild(c);
        });
        grid.appendChild(el);
      });
      cards.forEach(function (c) { if (c.hidden) grid.appendChild(c); });
      var empty = document.querySelector(".empty");
      if (empty) empty.hidden = shown.length > 0;
    }

    var buttons = document.querySelectorAll(".filters button");
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        filter = b.getAttribute("data-filter");
        buttons.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        layout(true);
      });
    });
    layout(true);
    window.addEventListener("resize", function () { layout(false); });
  }

  // lights on / off
  var lamp = document.querySelector(".lamp");
  if (lamp) {
    var root = document.documentElement;
    function sync() {
      var off = root.classList.contains("dark");
      lamp.setAttribute("aria-pressed", off ? "true" : "false");
      lamp.setAttribute("aria-label", lamp.getAttribute(off ? "data-on" : "data-off"));
      lamp.title = lamp.getAttribute("aria-label");
    }
    sync();
    lamp.addEventListener("click", function () {
      root.classList.add("theme-fade");
      root.classList.toggle("dark");
      try { localStorage.setItem("lynn-lights", root.classList.contains("dark") ? "off" : "on"); } catch (e) {}
      sync();
      setTimeout(function () { root.classList.remove("theme-fade"); }, 600);
    });
  }

  // covers lean a few degrees toward the pointer
  var fine = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (fine && !still) {
    document.querySelectorAll(".card a").forEach(function (a) {
      var m = a.querySelector(".card-media");
      if (!m) return;
      a.addEventListener("pointermove", function (e) {
        var r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        m.style.transform = "rotateX(" + ((0.5 - y) * 6).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * 8).toFixed(2) + "deg) translateY(-4px)";
        m.style.setProperty("--gx", (x * 100).toFixed(1) + "%"); m.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      });
      a.addEventListener("pointerleave", function () { m.style.transform = ""; });
    });
  }

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll("video.loop").forEach(function (v) { v.removeAttribute("autoplay"); v.pause(); v.controls = true; });
  }
})();

/* Email links: small menu (copy / Gmail / Outlook / mail app) instead of jumping straight to the Mail app */
(function () {
  var zh = /^zh/.test(document.documentElement.lang);
  var L = zh ? { copy: "复制邮箱", copied: "已复制", gmail: "用 Gmail 写信", outlook: "用 Outlook 写信", app: "用邮件应用" }
             : { copy: "Copy address", copied: "Copied", gmail: "Write in Gmail", outlook: "Write in Outlook", app: "Open mail app" };
  var menu = null;
  function close() { if (menu) { menu.remove(); menu = null; } }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || a.closest(".mail-menu") || a.closest(".cv-status")) { if (menu && !(e.target.closest && e.target.closest(".mail-menu"))) close(); return; }
    e.preventDefault(); close();
    var addr = a.getAttribute("href").slice(7).split("?")[0];
    menu = document.createElement("div"); menu.className = "mail-menu"; menu.setAttribute("role", "menu");
    menu.innerHTML =
      '<p class="mm-addr">' + addr + '</p>' +
      '<button type="button" class="mm-copy">' + L.copy + '</button>' +
      '<a href="https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(addr) + '" target="_blank" rel="noopener">' + L.gmail + '</a>' +
      '<a href="https://outlook.office.com/mail/deeplink/compose?to=' + encodeURIComponent(addr) + '" target="_blank" rel="noopener">' + L.outlook + '</a>' +
      '<a href="mailto:' + addr + '" class="mm-app">' + L.app + '</a>';
    document.body.appendChild(menu);
    var r = a.getBoundingClientRect(), w = menu.offsetWidth;
    var left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    var top = r.bottom + 8; if (top + menu.offsetHeight > window.innerHeight - 8) top = r.top - menu.offsetHeight - 8;
    menu.style.left = left + "px"; menu.style.top = top + "px";
    menu.querySelector(".mm-copy").addEventListener("click", function () {
      var b = this;
      (navigator.clipboard ? navigator.clipboard.writeText(addr) : Promise.reject()).catch(function () {
        var t = document.createElement("textarea"); t.value = addr; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (x) {} t.remove();
      }).then(function () { b.textContent = L.copied + " ✓"; setTimeout(close, 900); });
    });
    menu.querySelectorAll("a").forEach(function (x) { x.addEventListener("click", function () { setTimeout(close, 50); }); });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  window.addEventListener("scroll", close, { passive: true });
})();
