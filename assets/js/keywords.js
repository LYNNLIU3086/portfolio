// Playground: what I keep coming back to, drawn as slow orbits around a soft glowing core.
// Inner ring: themes. Outer ring: the topics each theme leads to. Hover a word to trace its branch.
(function () {
  var svg = document.getElementById("kw-map");
  if (!svg) return;
  var NS = "http://www.w3.org/2000/svg";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ZH = /^zh/.test(document.documentElement.lang) ? {
    "Body": "身体", "Culture": "文化", "Space": "空间", "Hormones": "激素", "Organs": "器官", "Dance": "舞蹈",
    "Social media": "社交媒体", "City walks": "城市漫步", "Spatial interfaces": "空间界面",
    "Atmosphere & color": "氛围与色彩", "Curiosity": "好奇心", "City": "城市", "Maps": "地图", "Hidden layers": "隐藏的层", "Urban heat": "城市热岛"} : null;
  function L(w) { return ZH ? ZH[w] : w; }

  var W = 600, C = W / 2, R1 = 104, R2 = 182;
  svg.setAttribute("viewBox", "0 0 " + W + " " + W);
  var tree = [
    { w: "Body", a: -90, kids: [["Hormones", -126], ["Organs", -90], ["Dance", -54]] },
    { w: "Culture", a: 0, kids: [["Social media", -20], ["City walks", 20]] },
    { w: "City", a: 90, kids: [["Maps", 60], ["Hidden layers", 90], ["Urban heat", 120]] },
    { w: "Space", a: 180, kids: [["Spatial interfaces", 160], ["Atmosphere & color", 200]] }
  ];
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(n); return n;
  }

  // soft core: a few blurred colour blobs that slowly turn
  var defs = el("defs", {});
  var f = el("filter", { id: "kw-blur", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
  el("feGaussianBlur", { stdDeviation: "14" }, f);
  var clip = el("clipPath", { id: "kw-clip" }, defs); el("circle", { cx: C, cy: C, r: 58 }, clip);
  var core = el("g", { "clip-path": "url(#kw-clip)", class: "core" });
  el("circle", { cx: C, cy: C, r: 58, fill: "#c6cae2" }, core);
  var blobs = el("g", { filter: "url(#kw-blur)", class: "blobs" }, core);
  [[-16, -18, 30, "#ffffff"], [18, 20, 30, "#7f86bd"], [6, 0, 18, "#aab0d8"], [-20, 22, 16, "#d9dcef"], [26, -16, 12, "#eef0f8"]]
    .forEach(function (b) { el("circle", { cx: C + b[0], cy: C + b[1], r: b[2], fill: b[3] }, blobs); });
  el("circle", { cx: C, cy: C, r: 58, class: "core-edge" });
  // a soft highlight, like light on glass
  var hl = el("radialGradient", { id: "kw-hl", cx: "35%", cy: "28%", r: "60%" }, defs);
  el("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": ".45" }, hl);
  el("stop", { offset: "1", "stop-color": "#fff", "stop-opacity": "0" }, hl);
  el("circle", { cx: C, cy: C, r: 58, fill: "url(#kw-hl)", "pointer-events": "none" });
  var coreLabel = el("text", { x: C, y: C + 4, "text-anchor": "middle", class: "core-label" });
  coreLabel.textContent = L("Curiosity");

  el("circle", { cx: C, cy: C, r: R1, class: "ring" });
  el("circle", { cx: C, cy: C, r: R2, class: "ring outer" });
  var gLinks = el("g", {}), gNodes = el("g", {});

  var nodes = [];
  function addNode(word, r, deg, cls, branch, parent) {
    var g = el("g", { class: "kn " + cls, "data-b": branch, tabindex: "0" }, gNodes);
    el("circle", { r: cls === "t" ? 4.5 : 3 }, g);
    var t = el("text", {}, g); t.textContent = L(word);
    var n = { g: g, t: t, r: r, a: deg, branch: branch, parent: parent, word: word };
    if (parent) n.line = el("line", { class: "kl", "data-b": branch }, gLinks);
    else n.line = el("line", { class: "kl core-l", "data-b": branch }, gLinks);
    nodes.push(n); return n;
  }
  tree.forEach(function (t, bi) {
    var p = addNode(t.w, R1, t.a, "t", bi, null);
    t.kids.forEach(function (k) { addNode(k[0], R2, k[1], "k", bi, p); });
  });

  var spin1 = 0, spin2 = 0, paused = false;
  function xy(n) {
    var a = (n.a + (n.parent ? spin2 : spin1)) * Math.PI / 180;
    return [C + n.r * Math.cos(a), C + n.r * Math.sin(a), Math.cos(a), Math.sin(a)];
  }
  function draw() {
    nodes.forEach(function (n) {
      var p = xy(n); n.p = p;
      n.g.setAttribute("transform", "translate(" + p[0].toFixed(2) + " " + p[1].toFixed(2) + ")");
      // label sits just outside the dot, on the side facing away from the centre
      var right = p[2] > 0.25, left = p[2] < -0.25;
      n.t.setAttribute("text-anchor", right ? "start" : left ? "end" : "middle");
      n.t.setAttribute("x", (right ? (n.parent ? 11 : 13) : left ? (n.parent ? -11 : -13) : 0));
      n.t.setAttribute("y", (!right && !left ? (p[3] > 0 ? (n.parent ? 24 : 30) : (n.parent ? -14 : -16)) : (n.parent ? 6 : 8)));
      var from = n.parent ? n.parent.p || xy(n.parent) : [C + 58 * p[2], C + 58 * p[3]];
      n.line.setAttribute("x1", from[0].toFixed(2)); n.line.setAttribute("y1", from[1].toFixed(2));
      n.line.setAttribute("x2", p[0].toFixed(2)); n.line.setAttribute("y2", p[1].toFixed(2));
    });
  }
  draw();

  function light(b) {
    svg.classList.toggle("focus", b !== null);
    svg.querySelectorAll("[data-b]").forEach(function (n) { n.classList.toggle("on", b !== null && n.getAttribute("data-b") === String(b)); });
  }
  nodes.forEach(function (n) {
    n.g.addEventListener("mouseenter", function () { paused = true; light(n.branch); });
    n.g.addEventListener("mouseleave", function () { paused = false; light(null); });
    n.g.addEventListener("focus", function () { paused = true; light(n.branch); });
    n.g.addEventListener("blur", function () { paused = false; light(null); });
  });

  // other scripts can light up a set of words (by their English names), or clear it with null
  window.__orbit = {
    lightWords: function (names) {
      paused = !!names;
      svg.classList.toggle("focus", !!names);
      nodes.forEach(function (n) {
        var on = !!names && names.indexOf(n.word) !== -1;
        n.g.classList.toggle("on", on);
        n.line.classList.toggle("on", on);
      });
    }
  };

  if (reduce) return;
  var visible = true, last = 0;
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(svg);
  function tick(t) {
    var dt = last ? Math.min(50, t - last) : 16; last = t;
    if (visible && !paused) { spin1 += dt * 0.004; spin2 -= dt * 0.0025; draw(); }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
