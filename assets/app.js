// Filter nach Träger (als Link teilbar), abgelaufene Karten ausblenden, Einbettung,
// Info-Bildschirm (?kiosk=1, gilt für diesen Browser-Tab; ?kiosk=0 schaltet ab):
//   es werden so viele Termine gezeigt, wie auf den Bildschirm passen – mindestens alle des nächsten Tages;
//   „Weitere Termine anzeigen“ blendet den Rest ein. Nach 60 s ohne Berührung zurück zum Anfang.
(function () {
  var params = new URLSearchParams(location.search);
  var embed = params.get("embed") === "1";
  var kiosk = false;
  try {
    localStorage.removeItem("kiosk"); // alte Einstellung (galt dauerhaft für den ganzen Browser) entfernen
    if (params.get("kiosk") === "1") sessionStorage.setItem("kiosk", "1");
    if (params.get("kiosk") === "0") sessionStorage.removeItem("kiosk");
    kiosk = sessionStorage.getItem("kiosk") === "1";
  } catch (e) { kiosk = params.get("kiosk") === "1"; }
  if (kiosk) document.documentElement.classList.add("kiosk");
  if (embed) document.querySelectorAll("a.karte").forEach(function (a) { a.target = "_top"; });

  function ruhe(ms, fn) {
    var t;
    var neu = function () { clearTimeout(t); t = setTimeout(fn, ms); };
    ["pointerdown", "scroll", "keydown"].forEach(function (ev) { addEventListener(ev, neu, { passive: true }); });
    neu();
  }
  // Terminseite im Info-Bildschirm: nach 60 s ohne Berührung zurück
  if (kiosk && document.querySelector(".veranstaltung")) ruhe(60000, function () { location.href = "/"; });

  var datenEl = document.getElementById("filterdaten");
  if (!datenEl) return;
  var d = JSON.parse(datenEl.textContent);
  var jetzt = new Date();
  var karten = Array.prototype.slice.call(document.querySelectorAll("#kommend .karte")).filter(function (k) {
    if (new Date(k.dataset.ende) < jetzt) { k.remove(); return false; }
    return true;
  });
  var orgs = Array.from(new Set(karten.map(function (k) { return k.dataset.org; }).filter(Boolean)))
    .sort(function (a, b) { return a.localeCompare(b, "de"); });
  var auswahl = params.get("org") || "";
  var offen = false; // Info-Bildschirm: alle Termine eingeblendet?

  var box = document.getElementById("filter");
  var mehr = document.getElementById("mehr");
  function zeichnen() {
    box.innerHTML = "";
    var g = document.createElement("div"); g.className = "gruppe";
    var b = document.createElement("b"); b.textContent = d.t.org; g.appendChild(b);
    [""].concat(orgs).forEach(function (v) {
      var c = document.createElement("button");
      c.type = "button"; c.className = "chip"; c.textContent = v || d.t.alle;
      c.setAttribute("aria-pressed", String(auswahl === v));
      c.onclick = function () { auswahl = v; offen = false; urlSetzen(); zeichnen(); };
      g.appendChild(c);
    });
    box.appendChild(g);
    box.hidden = orgs.length < 1;
    var passend = karten.filter(function (k) { return !auswahl || k.dataset.org === auswahl; });
    karten.forEach(function (k) { k.hidden = passend.indexOf(k) < 0; });
    document.getElementById("leer").hidden = passend.length > 0;
    if (kiosk) begrenzen(passend);
  }
  function urlSetzen() {
    var q = new URLSearchParams();
    if (embed) q.set("embed", "1");
    if (auswahl) q.set("org", auswahl);
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
  }

  // Info-Bildschirm: nur so viele Karten, wie bis zum unteren Rand passen (mindestens der erste Tag)
  function begrenzen(passend) {
    mehr.hidden = true;
    if (offen || !passend.length) return;
    var ersterTag = passend[0].dataset.tag;
    var ersteZeile = passend[0].offsetTop;
    var unten = innerHeight - 110; // Platz für den Knopf
    var n = 0;
    passend.forEach(function (k, i) {
      var r = k.getBoundingClientRect();
      // passt auf den Bildschirm, gehört zum nächsten Tag oder steht in der ersten Reihe
      var passt = r.bottom + (scrollY || 0) <= unten || k.dataset.tag === ersterTag || k.offsetTop === ersteZeile;
      if (passt && n === i) n++;
    });
    n = Math.max(n, 1);
    passend.forEach(function (k, i) { k.hidden = i >= n; });
    if (n < passend.length) {
      mehr.hidden = false;
      mehr.textContent = "Weitere Termine anzeigen (" + (passend.length - n) + ")";
    }
  }
  mehr.onclick = function () { offen = true; zeichnen(); };
  zeichnen();
  if (kiosk) {
    ruhe(60000, function () { if (offen || auswahl || scrollY > 0) { offen = false; auswahl = ""; urlSetzen(); scrollTo(0, 0); zeichnen(); } });
    var rt; addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(zeichnen, 200); });
    setTimeout(function () { location.reload(); }, 3600000); // stündlich neue Termine laden
  }
})();
