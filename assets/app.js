// Filter (Träger, Raum, Art, Sprache – kombinierbar, als Link teilbar), abgelaufene Karten ausblenden, Einbettung.
(function () {
  var params = new URLSearchParams(location.search);
  var embed = params.get("embed") === "1";
  if (embed) document.querySelectorAll("a.karte").forEach(function (a) { a.target = "_top"; });

  var datenEl = document.getElementById("filterdaten");
  if (!datenEl) return;
  var d = JSON.parse(datenEl.textContent);
  var jetzt = new Date();
  var karten = Array.prototype.slice.call(document.querySelectorAll("#kommend .karte")).filter(function (k) {
    if (new Date(k.dataset.ende) < jetzt) { k.remove(); return false; }
    return true;
  });
  var KEYS = ["org", "raum", "typ", "sprache"];
  var MEHRFACH = { raum: true, sprache: true };
  function werteVon(k, key) { var s = k.dataset[key] || ""; return MEHRFACH[key] ? s.split("|").filter(Boolean) : (s ? [s] : []); }
  var auswahl = {}, werte = {};
  KEYS.forEach(function (key) {
    auswahl[key] = params.get(key) || "";
    werte[key] = Array.from(new Set(karten.flatMap(function (k) { return werteVon(k, key); }))).sort(function (a, b) { return a.localeCompare(b, "de"); });
  });

  var box = document.getElementById("filter");
  function zeichnen() {
    box.innerHTML = "";
    var sichtbar = false;
    KEYS.forEach(function (key) {
      if (werte[key].length < 2 && !auswahl[key]) return;
      sichtbar = true;
      var g = document.createElement("div"); g.className = "gruppe";
      var b = document.createElement("b"); b.textContent = d.t[key]; g.appendChild(b);
      [""].concat(werte[key]).forEach(function (v) {
        var c = document.createElement("button");
        c.type = "button"; c.className = "chip"; c.textContent = v || d.t.alle;
        c.setAttribute("aria-pressed", String(auswahl[key] === v));
        c.onclick = function () { auswahl[key] = v; urlSetzen(); zeichnen(); };
        g.appendChild(c);
      });
      box.appendChild(g);
    });
    box.hidden = !sichtbar;
    var n = 0;
    karten.forEach(function (k) {
      var ok = KEYS.every(function (key) { return !auswahl[key] || werteVon(k, key).indexOf(auswahl[key]) >= 0; });
      k.hidden = !ok; if (ok) n++;
    });
    document.getElementById("leer").hidden = n > 0;
  }
  function urlSetzen() {
    var q = new URLSearchParams();
    if (embed) q.set("embed", "1");
    KEYS.forEach(function (k) { if (auswahl[k]) q.set(k, auswahl[k]); });
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
  }
  zeichnen();
})();
