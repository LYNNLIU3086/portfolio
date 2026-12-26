// Small dotted globe for the About page: spins slowly, drag to turn it,
// hover a blue dot to see the place name.
(function () {
  var box = document.getElementById("globe");
  if (!box || !window.THREE || !window.GLOBE_LAND) return;
  var T = window.THREE;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (err) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  box.insertBefore(renderer.domElement, box.firstChild);
  var tip = box.querySelector(".globe-tip");

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0, 4.4);

  function dotTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d"); g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
    var t = new T.CanvasTexture(c); return t;
  }
  var tex = dotTexture();
  function glowTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d"), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.35, "rgba(255,255,255,.45)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  }
  var glow = glowTexture();
  function toXYZ(lat, lon, r) {
    var a = lat * Math.PI / 180, b = lon * Math.PI / 180;
    return [r * Math.cos(a) * Math.sin(b), r * Math.sin(a), r * Math.cos(a) * Math.cos(b)];
  }

  var world = new T.Group();
  scene.add(world);

  // invisible body: writes depth only, so the far side is hidden and the gradient shows through
  var body = new T.Mesh(new T.SphereGeometry(0.985, 48, 48), new T.MeshBasicMaterial({ colorWrite: false }));
  body.renderOrder = -1; world.add(body);

  var L = window.GLOBE_LAND, pos = [];
  for (var i = 0; i < L.length; i += 2) pos.push.apply(pos, toXYZ(L[i], L[i + 1], 1));
  var land = new T.BufferGeometry();
  land.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  var landGlow = new T.PointsMaterial({ size: 0.13, color: 0xffffff, map: glow, transparent: true, opacity: 0.22,
    depthWrite: false, blending: T.AdditiveBlending });
  var landDot = new T.PointsMaterial({ size: 0.032, color: 0xffffff, map: tex, transparent: true, alphaTest: 0.5 });
  world.add(new T.Points(land, landGlow));
  world.add(new T.Points(land, landDot));

  var P = window.GLOBE_PINS || [], bigPos = [], smallPos = [], bigNames = [], smallNames = [];
  var ZH = /^zh/.test(document.documentElement.lang) ? {"Copenhagen": "哥本哈根", "Berlin": "柏林", "New York": "纽约", "Chicago": "芝加哥", "San Francisco": "旧金山", "Las Vegas": "拉斯维加斯", "Los Angeles": "洛杉矶", "Tokyo": "东京", "Osaka": "大阪", "Manila": "马尼拉", "Hong Kong": "香港", "Beijing": "北京", "Qingdao": "青岛", "Jinan": "济南", "Harbin": "哈尔滨", "Suihua": "绥化", "Datong": "大同", "Shanghai": "上海", "Nanjing": "南京", "Hangzhou": "杭州", "Guangzhou": "广州", "Shenzhen": "深圳", "Macau": "澳门", "Hainan": "海南", "Chongqing": "重庆", "Kunming": "昆明", "Dali": "大理", "Lijiang": "丽江", "Xining": "西宁", "Qinghai Lake": "青海湖", "Lhasa": "拉萨", "Shigatse": "日喀则", "Nyingchi": "林芝"} : null;
  function nm(n) { return ZH && ZH[n] ? ZH[n] : n; }
  P.forEach(function (p) {
    var xyz = toXYZ(p[1], p[2], 1.005);
    if (p[3]) { bigPos.push.apply(bigPos, xyz); bigNames.push(nm(p[0])); }
    else { smallPos.push.apply(smallPos, xyz); smallNames.push(nm(p[0])); }
  });
  function pinLayer(arr, size, color) {
    var g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(arr, 3));
    var pts = new T.Points(g, new T.PointsMaterial({ size: size, color: color, map: tex, transparent: true, alphaTest: 0.5 }));
    world.add(pts); return pts;
  }
  var halo = pinLayer(bigPos.concat(smallPos), 0.26, 0xffd2a6);
  halo.material.map = glow; halo.material.opacity = 0.75; halo.material.alphaTest = 0; halo.material.depthWrite = false;
  halo.material.blending = T.AdditiveBlending;
  var small = pinLayer(smallPos, 0.06, 0xfff3e6);
  var big = pinLayer(bigPos, 0.085, 0xffffff);

  // colours follow the lights: glowing white on a dark page, blue ink on a light page
  function applyTheme() {
    var dark = document.documentElement.classList.contains("dark");
    landGlow.color.setHex(dark ? 0xffffff : 0x2b4ae8); landGlow.opacity = dark ? 0.22 : 0.07;
    landGlow.blending = dark ? T.AdditiveBlending : T.NormalBlending; landGlow.needsUpdate = true;
    landDot.color.setHex(dark ? 0xffffff : 0x3a55e6);
    halo.material.color.setHex(dark ? 0xffd2a6 : 0xff8a3d); halo.material.opacity = dark ? 0.75 : 0.35;
    halo.material.blending = dark ? T.AdditiveBlending : T.NormalBlending; halo.material.needsUpdate = true;
    small.material.color.setHex(dark ? 0xfff3e6 : 0xf07a2e);
    big.material.color.setHex(dark ? 0xffffff : 0xe2601c);
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  // labels with leader lines, for a few places
  var LABELLED = ["Qingdao", "Beijing", "Hong Kong", "Tokyo", "Lhasa", "Los Angeles", "San Francisco", "Chicago", "New York", "Berlin", "Copenhagen", "Manila"];
  var LEN = { "Qingdao": 30, "Beijing": 64, "Hong Kong": 40, "Tokyo": 52, "Lhasa": 44, "Los Angeles": 30, "San Francisco": 74, "Chicago": 96,
    "New York": 34, "Berlin": 36, "Copenhagen": 64, "Manila": 30 };
  var layer = document.createElement("div"); layer.className = "globe-labels"; layer.setAttribute("aria-hidden", "true");
  box.appendChild(layer);
  var labels = [];
  P.forEach(function (p) {
    if (LABELLED.indexOf(p[0]) < 0) return;
    var d = document.createElement("div"); d.className = "gl";
    d.innerHTML = "<span></span><i></i>"; d.firstChild.textContent = nm(p[0]);
    d.lastChild.style.height = LEN[p[0]] + "px";
    d.style.setProperty("--h", (LEN[p[0]] + 4) + "px");
    layer.appendChild(d);
    var v = toXYZ(p[1], p[2], 1.005);
    labels.push({ el: d, v: new T.Vector3(v[0], v[1], v[2]) });
  });
  var tmp = new T.Vector3();
  function placeLabels() {
    var w = box.clientWidth;
    labels.forEach(function (l) {
      tmp.copy(l.v).applyMatrix4(world.matrixWorld);
      var facing = tmp.z > 0.35;
      l.el.style.opacity = facing ? Math.min(1, (tmp.z - 0.35) * 4) : 0;
      if (!facing) return;
      tmp.project(camera);
      l.el.style.transform = "translate(" + ((tmp.x + 1) / 2 * w).toFixed(1) + "px," + ((1 - tmp.y) / 2 * w).toFixed(1) + "px)";
    });
  }

  // start facing East Asia, tilted to show the north
  world.rotation.y = -115 * Math.PI / 180;
  world.rotation.x = 0.42;

  function size() {
    var w = box.clientWidth;
    renderer.setSize(w, w, false);
    renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = w + "px";
  }
  size();
  if (window.ResizeObserver) new ResizeObserver(size).observe(box);

  // drag to rotate
  var dragging = false, lastX = 0, lastY = 0, idleUntil = 0;
  var el = renderer.domElement;
  el.addEventListener("pointerdown", function (e) { hover(e); target = null; dragging = true; lastX = e.clientX; lastY = e.clientY; el.setPointerCapture(e.pointerId); box.classList.add("grabbing"); });
  el.addEventListener("pointermove", function (e) {
    if (dragging) {
      world.rotation.y += (e.clientX - lastX) * 0.008;
      world.rotation.x = Math.max(-1.1, Math.min(1.1, world.rotation.x + (e.clientY - lastY) * 0.006));
      lastX = e.clientX; lastY = e.clientY; idleUntil = performance.now() + 2500;
    }
    hover(e);
  });
  function up() { dragging = false; box.classList.remove("grabbing"); }
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("pointerleave", function () { if (tip) tip.hidden = true; });

  // hover names
  var ray = new T.Raycaster(); ray.params.Points.threshold = 0.05;
  var mouse = new T.Vector2();
  function hover(e) {
    if (!tip) return;
    var r = el.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    var hit = ray.intersectObjects([big, small])[0];
    if (hit && hit.point.z > 0.15) {
      var names = hit.object === big ? bigNames : smallNames;
      tip.textContent = names[hit.index];
      tip.style.left = (e.clientX - r.left) + "px"; tip.style.top = (e.clientY - r.top) + "px";
      tip.hidden = false;
    } else { tip.hidden = true; }
  }

  // other scripts can send the globe to a place (lat, lon) or let it spin freely again
  var target = null;
  window.__globe = {
    flyTo: function (lat, lon) {
      var ty = -lon * Math.PI / 180, tx = Math.max(-1.1, Math.min(1.1, lat * Math.PI / 180));
      var cy = world.rotation.y, d = ((ty - cy) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
      target = { y: cy + d, x: tx };
    },
    free: function () { target = null; }
  };

  var visible = true;
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(box);
  function frame(t) {
    if (visible) {
      if (target && !dragging) {
        var k = reduce ? 1 : 0.06;
        world.rotation.y += (target.y - world.rotation.y) * k;
        world.rotation.x += (target.x - world.rotation.x) * k;
      } else if (!reduce && !dragging && t > idleUntil) world.rotation.y += 0.0018;
      world.updateMatrixWorld();
      renderer.render(scene, camera);
      placeLabels();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
