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
    var company = f.company.value.trim(), role = f.role.value.trim();
    var lines = ["Hi Lynn,", "", "I'd like to see your résumé.", "", "Name: " + who, "Email: " + mail];
    if (company) lines.push("Company or studio: " + company);
    if (role) lines.push("Role: " + role);
    var mailto = "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Résumé request from " + who) +
      "&body=" + encodeURIComponent(lines.join("\n"));
    send.disabled = true;
    status.textContent = zh ? "发送中…" : "Sending…";
    var ctl = window.AbortController ? new AbortController() : null;
    if (ctl) setTimeout(function () { ctl.abort(); }, 10000);
    fetch("https://api.web3forms.com/submit", {
      method: "POST", signal: ctl ? ctl.signal : undefined,
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "58f6e95a-5868-42f7-b70b-07e9645c5e63",
        subject: "Résumé request from " + who,
        from_name: "Lynn Liu portfolio",
        replyto: mail,
        name: who, email: mail, company: company || "-", role: role || "-"
      })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (String(res.success) !== "true") throw new Error(res.message || "failed");
      form.hidden = true;
      btn.disabled = true; btn.setAttribute("aria-expanded", "false");
      done.textContent = zh
        ? "谢谢！我收到了你的请求，会尽快把简历发到 " + mail + "。"
        : "Thanks! I've got your request and will send my résumé to " + mail + " soon.";
      done.hidden = false;
    }).catch(function () {
      send.disabled = false;
      var link = "<a href=\"" + mailto + "\">" + EMAIL + "</a>";
      status.innerHTML = zh
        ? "没有发送成功，你也可以直接发邮件到 " + link + "。"
        : "That didn't go through. You can email me at " + link + " instead.";
    });
  });
})();
