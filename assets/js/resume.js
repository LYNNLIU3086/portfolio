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
    var data = new URLSearchParams(new FormData(form)).toString();
    send.disabled = true;
    status.textContent = zh ? "发送中…" : "Sending…";
    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: data
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      var who = form.elements.email.value;
      form.hidden = true;
      btn.disabled = true; btn.setAttribute("aria-expanded", "false");
      done.textContent = zh ? "谢谢！简历会马上发到 " + who + "。" : "Thanks. My résumé is on its way to " + who + ".";
      done.hidden = false;
    }).catch(function () {
      send.disabled = false;
      var link = "<a href=\"mailto:" + EMAIL + "?subject=R%C3%A9sum%C3%A9%20request\">" + EMAIL + "</a>";
      status.innerHTML = zh ? "没有发送成功，你也可以直接发邮件到 " + link + "。" : "That didn't go through. You can email me at " + link + " instead.";
    });
  });
})();
