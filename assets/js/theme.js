// Remember whether the lights are off (home and project pages), applied before the page paints.
(function () {
  try { if (localStorage.getItem("lynn-lights") === "off") document.documentElement.classList.add("dark"); } catch (e) {}
})();
