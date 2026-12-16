// Filter (Träger, Raum, Art, Sprache – kombinierbar, als Link teilbar), abgelaufene Karten ausblenden, Einbettung,
// Info-Bildschirm (?kiosk=1, wird im Browser gemerkt; ?kiosk=0 schaltet ab):
//   Schrift und Karten wachsen mit dem Bildschirm, es werden genau so viele Termine gezeigt, wie auf den
//   Bildschirm passen; weitere Seiten wechseln automatisch oder per Wischen/Pfeil. Ohne Berührung geht eine
//   Terminseite nach 60 Sekunden zurück zur Übersicht.
(function () {
  var params = new URLSearchParams(location.search);
  var embed = params.get("embed") === "1";
  var kiosk = false;
  try {
    if (params.get("kiosk") === "1") localStorage.setItem("kiosk", "1");
    if (params.get("kiosk") === "0") localStorage.removeItem("kiosk");
    kiosk = localStorage.getItem("kiosk") === "1";
  } catch (e) { kiosk = params.get("kiosk") === "1"; }
  var root = document.documentElement;
  if (embed) document.querySelectorAll("a.karte").forEach(function (a) { a.target = "_top"; });

  function zoomSetzen() {
    if (!kiosk) return 1;
    // Hochformat (Touch-Bildschirm im Eingang): zwei große Spalten; Querformat: Raster wie am Rechner, nur größer
    var hoch = innerHeight > innerWidth;
    var z = Math.max(1, Math.min(3, hoch ? innerWidth / 820 : Math.min(innerWidth / 1200, innerHeight / 800)));
    root.style.zoom = z;
    return z;
  }
  if (kiosk) { root.classList.add("kiosk"); zoomSetzen(); }

  // Terminseite im Info-Bildschirm: nach 60 s ohne Berührung zurück
  if (kiosk && document.querySelector(".veranstaltung")) {
    var t;
    var neu = function () { clearTimeout(t); t = setTimeout(function () { location.href = "/"; }, 60000); };
    ["pointerdown", "scroll", "keydown"].forEach(function (ev) { addEventListener(ev, neu, { passive: true }); });
    neu();
  }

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
  var passend = karten;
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
    passend = karten.filter(function (k) {
      return KEYS.every(function (key) { return !auswahl[key] || werteVon(k, key).indexOf(auswahl[key]) >= 0; });
    });
    karten.forEach(function (k) { k.hidden = passend.indexOf(k) < 0; });
    document.getElementById("leer").hidden = passend.length > 0;
    if (kiosk) { seite = 0; blaettern(); }
  }
  function urlSetzen() {
    var q = new URLSearchParams();
    if (embed) q.set("embed", "1");
    KEYS.forEach(function (k) { if (auswahl[k]) q.set(k, auswahl[k]); });
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
  }

  // ---------- Info-Bildschirm: so viele Karten, wie auf den Bildschirm passen ----------
  var seite = 0, proSeite = passend.length, timer;
  var nav = document.getElementById("seiten"), punkte = document.getElementById("punkte");
  function berechnen() {
    var z = zoomSetzen();
    passend.forEach(function (k) { k.hidden = false; });
    var raster = document.getElementById("kommend");
    if (!passend.length) return 1;
    var spalten = 0, top0 = passend[0].offsetTop;
    for (var i = 0; i < passend.length && passend[i].offsetTop === top0; i++) spalten++;
    // alles in Bildschirm-Pixeln (getBoundingClientRect berücksichtigt den Zoom)
    var gap = (parseFloat(getComputedStyle(raster).rowGap) || 0) * z;
    var hoehe = passend[0].getBoundingClientRect().height;
    var oben = raster.getBoundingClientRect().top + (scrollY || 0);
    var frei = innerHeight - oben - 100 * z; // Platz für Seitenpfeile
    var zeilen = Math.max(1, Math.floor((frei + gap) / (hoehe + gap)));
    return Math.max(1, spalten * zeilen);
  }
  function blaettern() {
    proSeite = berechnen();
    var seiten = Math.max(1, Math.ceil(passend.length / proSeite));
    if (seite >= seiten) seite = 0;
    if (seite < 0) seite = seiten - 1;
    passend.forEach(function (k, i) { k.hidden = Math.floor(i / proSeite) !== seite; });
    nav.hidden = seiten < 2;
    punkte.innerHTML = "";
    for (var p = 0; p < seiten; p++) { var i = document.createElement("i"); if (p === seite) i.className = "an"; punkte.appendChild(i); }
    clearTimeout(timer);
    if (seiten > 1) timer = setTimeout(function () { seite++; blaettern(); }, 15000);
  }
  zeichnen();
  if (kiosk) {
    document.getElementById("weiterSeite").onclick = function () { seite++; blaettern(); };
    document.getElementById("zurueckSeite").onclick = function () { seite--; blaettern(); };
    var x0 = null;
    addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    addEventListener("pointerup", function (e) {
      if (x0 === null) return; var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 80) { seite += dx < 0 ? 1 : -1; blaettern(); }
    });
    var rt; addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(blaettern, 200); });
    // Seite stündlich neu laden, damit neue Termine erscheinen
    setTimeout(function () { location.reload(); }, 3600000);
  }
})();
