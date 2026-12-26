(function () {
  var btn = document.querySelector(".cv-btn");
  var form = document.getElementById("cv-form");
  if (!btn || !form) return;
  var status = form.querySelector(".cv-status");
  var done = document.querySelector(".cv-done");
  var send = form.querySelector(".cv-send");
  var EMAIL = "lynn1881073@gmail.com";
  var zh = /^zh/.test(document.documentElement.lang);

  btn.addEventListener("click", function () {
    var open = form.hidden;
    form.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) form.querySelector('input[name="name"]').focus();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;
    var f = form.elements;
    if (f["company-site"] && f["company-site"].value) return;
    var who = f.name.value.trim(), mail = f.email.value.trim();
    var lines = ["Hi Lynn,", "", "I'd like to see your résumé.", "",
      "Name: " + who, "Email: " + mail];
    if (f.company.value.trim()) lines.push("Company or studio: " + f.company.value.trim());
    if (f.role.value.trim()) lines.push("Role: " + f.role.value.trim());
    var href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Résumé request from " + who) +
      "&body=" + encodeURIComponent(lines.join("\n"));
    window.location.href = href;
    status.innerHTML = zh
      ? "你的邮件应用会打开一封写好的请求，点发送就行。没有打开的话，直接发邮件到 <a href=\"" + href + "\">" + EMAIL + "</a>。"
      : "Your email app should open with the request ready. Just press send. If it didn't open, email <a href=\"" + href + "\">" + EMAIL + "</a>.";
  });
})();
