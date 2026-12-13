// KEKI.-Webseite: Sprache, Zettel-Tisch, Uhr, Wischen, Farbe. Alles bleibt im Browser, nichts wird gesendet.
(function () {
  const root = document.documentElement;
  const merken = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* egal */ } return null; };
  let lang = merken('keki-lang');
  if (window.SPRACHEN.indexOf(lang) < 0) {
    const geraet = (navigator.language || '').slice(0, 2).toLowerCase();
    lang = window.SPRACHEN.indexOf(geraet) >= 0 ? geraet : 'en';
  }
  function setzeSprache(l) { lang = l; root.dataset.lang = root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr'; }
  setzeSprache(lang);
  // Text in der gewählten Sprache; der deutsche Satz ist der Schlüssel.
  const T = function (de, n) {
    const zeile = window.TEXTE[de];
    return (zeile ? zeile[window.SPRACHEN.indexOf(lang)] : de).replace('{n}', n);
  };

  addEventListener('keydown', function (e) { if (e.key === 'Tab') root.dataset.tasten = ''; });
  addEventListener('pointerdown', function () { delete root.dataset.tasten; });

  document.addEventListener('DOMContentLoaded', function () {
    const q = function (s) { return document.querySelector(s); };
    const all = function (s) { return Array.from(document.querySelectorAll(s)); };
    const nachSprache = [];
    function sprache() {
      all('input[data-ph]').forEach(function (i) { i.placeholder = T(i.dataset.ph); i.setAttribute('aria-label', i.placeholder); });
      nachSprache.forEach(function (f) { f(); });
    }
    q('#sprache').value = lang;
    q('#sprache').addEventListener('change', function (e) { setzeSprache(e.target.value); merken('keki-lang', lang); sprache(); });

    if (q('#tisch')) { tisch(); uhr(); wischen(); farben(); laufwort(); }
    sprache();

    /* ---------- 1) Zettel-Tisch ---------- */
    function tisch() {
      const feld = q('#tisch'), ordnen = q('#ordnen'), stand = q('#stand');
      let sortiert = false, ebene = 1;
      // [Stapel, Text, Lage x 0..1, Lage y 0..1, Drehung]
      const zettel = [
        [0, 'Angebot abschicken', .04, .05, -7], [1, 'Mama zurückrufen', .62, .12, 6],
        [2, 'Rechnung 14 bezahlen', .31, .30, 4], [3, 'Logo aussuchen', .83, .46, -5],
        [1, 'Milch, Eier, Kaffee', .10, .55, 8], [2, 'Kunde Müller anrufen', .52, .66, -4],
        [0, 'Zahnarzt 16:30', .74, .86, 7], [3, 'Video schneiden', .28, .84, -9],
        [1, 'Geschenk für Lea', .93, .02, 3], [0, 'Müll raus', .01, .97, -3]
      ].map(function (z) { return neu(z[0], z[1], z[2], z[3], z[4]); });

      function neu(stapel, wort, x, y, r) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'zettel k' + stapel;
        const kreis = document.createElement('b'), text = document.createElement('span');
        text.dir = 'auto';
        el.append(kreis, text);
        feld.append(el);
        const z = { el: el, text: text, stapel: stapel, wort: wort, x: x, y: y, r: r, ab: false };
        ziehen(z);
        return z;
      }

      function legen() {
        const b = feld.clientWidth, h = feld.clientHeight, schmal = b < 700;
        const spalten = schmal ? 2 : 4, breite = Math.min(220, (b - 16 * (spalten + 1)) / spalten);
        feld.style.setProperty('--zb', breite + 'px');
        const rand = (b - spalten * breite) / (spalten + 1);
        const tiefe = [0, 0, 0, 0];
        const jeStapel = [0, 1, 2, 3].map(function (s) { return zettel.filter(function (z) { return z.stapel === s; }).length; });
        const zeile = schmal ? h / 2 : h;
        all('.fach').forEach(function (f) {
          const s = Number(f.dataset.f);
          f.style.left = (rand + (s % spalten) * (breite + rand)) + 'px';
          f.style.top = (18 + Math.floor(s / spalten) * zeile) + 'px';
        });
        zettel.forEach(function (z) {
          let x, y, r = 0;
          if (sortiert) {
            const s = z.stapel, i = tiefe[s]++;
            const abstand = Math.min(78, (zeile - 160) / Math.max(1, jeStapel[s] - 1));
            x = rand + (s % spalten) * (breite + rand);
            y = 62 + Math.floor(s / spalten) * zeile + i * abstand;
            z.el.style.zIndex = i + 1;
          } else {
            x = 12 + z.x * (b - breite - 24);
            y = 16 + z.y * (h - 106);
            r = z.r;
          }
          z.el.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg)';
        });
      }

      function zeigen() {
        zettel.forEach(function (z) {
          z.text.textContent = T(z.wort);
          z.el.classList.toggle('ab', z.ab);
          z.el.setAttribute('aria-pressed', String(z.ab));
        });
        const offen = zettel.filter(function (z) { return !z.ab; }).length;
        q('#fertig').hidden = offen > 0;
        ordnen.textContent = T(sortiert ? 'Wieder Chaos' : 'Aufräumen');
        stand.textContent = offen === 0 ? T('Alles erledigt. So fühlt sich das an.')
          : T(sortiert ? 'Aufgeräumt. Jetzt abhaken: tipp auf einen Zettel. Noch {n} offen.' : '{n} Dinge gleichzeitig im Kopf.', offen);
        feld.classList.toggle('sortiert', sortiert);
        legen();
      }

      function ziehen(z) {
        let start = null, bewegt = false;
        z.el.addEventListener('pointerdown', function (e) {
          const m = new DOMMatrix(getComputedStyle(z.el).transform);
          start = { px: e.clientX, py: e.clientY, x: m.m41, y: m.m42 };
          bewegt = false;
          z.el.setPointerCapture(e.pointerId);
        });
        z.el.addEventListener('pointermove', function (e) {
          if (!start || sortiert) return;
          const dx = e.clientX - start.px, dy = e.clientY - start.py;
          if (!bewegt && Math.hypot(dx, dy) < 6) return;
          bewegt = true;
          z.el.classList.add('zieht');
          const maxX = feld.clientWidth - z.el.offsetWidth, maxY = feld.clientHeight - z.el.offsetHeight;
          const x = Math.max(0, Math.min(maxX, start.x + dx)), y = Math.max(0, Math.min(maxY, start.y + dy));
          z.el.style.transform = 'translate(' + x + 'px,' + y + 'px)';
          z.x = Math.max(0, Math.min(1, (x - 12) / (maxX - 24)));
          z.y = Math.max(0, Math.min(1, (y - 16) / (feld.clientHeight - 106)));
          z.r = 0;
          z.el.style.zIndex = ++ebene + 20;
        });
        const los = function () { start = null; z.el.classList.remove('zieht'); };
        z.el.addEventListener('pointerup', los);
        z.el.addEventListener('pointercancel', los);
        z.el.addEventListener('click', function () {
          if (bewegt) { bewegt = false; return; }
          z.ab = !z.ab;
          zeigen();
        });
      }

      ordnen.addEventListener('click', function () { sortiert = !sortiert; zeigen(); });
      q('#neu').addEventListener('submit', function (e) {
        e.preventDefault();
        const i = q('#eingabe'), wort = i.value.trim();
        if (!wort) { i.focus(); return; }
        if (zettel.length >= 16) zettel.splice(10, 1)[0].el.remove();
        const z = neu(0, wort, .42, .4, -2);
        z.el.style.zIndex = ++ebene + 20;
        zettel.push(z);
        i.value = '';
        zeigen();
      });
      window.addEventListener('resize', legen);
      nachSprache.push(zeigen);
    }

    /* ---------- 2) Uhr ---------- */
    function uhr() {
      const regler = q('#regler'), karten = all('.meldung');
      const zwei = function (n) { return String(n).padStart(2, '0'); };
      function zeigen() {
        const t = Number(regler.value);
        q('#zeit').textContent = zwei(Math.floor(t / 60)) + ':' + zwei(t % 60);
        karten.forEach(function (k) { k.classList.toggle('da', t >= Number(k.dataset.zeit)); k.inert = t < Number(k.dataset.zeit); });
      }
      regler.addEventListener('input', zeigen);
      karten.forEach(function (k) {
        k.addEventListener('click', function (e) {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.tat === 'ok') { k.classList.toggle('weg'); return; }
          // „10 Min.“: die Meldung kommt später wieder.
          k.dataset.zeit = String(Math.min(1320, Number(regler.value) + 10));
          zeigen();
        });
      });
      zeigen();
    }

    /* ---------- 3) Wischen wie in der App: rechts verschieben, links löschen (rot) ---------- */
    function wischen() {
      const bahn = q('#bahn'), karte = q('#karte'), wann = q('#wann'), zurueck = q('#zurueck'), wohin = q('#wohin');
      let lage = 'heute', ziel = '', start = null, dx = 0; // lage: heute, wahl, verschoben, weg
      function zeigen() {
        karte.style.transform = '';
        karte.style.opacity = lage === 'weg' ? '0.35' : '';
        bahn.classList.remove('r', 'l');
        wohin.hidden = lage !== 'wahl';
        zurueck.hidden = lage === 'heute';
        all('[data-wisch]').forEach(function (b) { b.hidden = lage !== 'heute'; });
        wann.textContent = lage === 'weg' ? T('Gelöscht') : lage === 'verschoben' ? T('Liegt jetzt in: {n}', T(ziel)) : T('Heute');
      }
      function wisch(richtung) { lage = richtung > 0 ? 'wahl' : 'weg'; zeigen(); }
      karte.addEventListener('pointerdown', function (e) { start = e.clientX; dx = 0; karte.setPointerCapture(e.pointerId); karte.classList.add('zieht'); });
      karte.addEventListener('pointermove', function (e) {
        if (start === null) return;
        dx = Math.max(-220, Math.min(220, e.clientX - start));
        karte.style.transform = 'translateX(' + dx + 'px)';
        bahn.classList.toggle('r', dx > 8);
        bahn.classList.toggle('l', dx < -8);
      });
      const los = function () {
        if (start === null) return;
        start = null;
        karte.classList.remove('zieht');
        if (dx > 100) wisch(1); else if (dx < -100) wisch(-1); else zeigen();
      };
      karte.addEventListener('pointerup', los);
      karte.addEventListener('pointercancel', los);
      all('[data-wisch]').forEach(function (b) { b.addEventListener('click', function () { wisch(Number(b.dataset.wisch)); }); });
      all('[data-ziel]').forEach(function (b) { b.addEventListener('click', function () { ziel = b.dataset.ziel; lage = 'verschoben'; zeigen(); }); });
      zurueck.addEventListener('click', function () { lage = 'heute'; zeigen(); });
      nachSprache.push(zeigen);
    }

    /* ---------- 4) Farbe: färbt nur die eigene Kachel ---------- */
    function farben() {
      const liste = ['#ff3d5a', '#ff6a2b', '#ffc828', '#c8f04a', '#1fbf6a', '#12c2b5', '#4cc3ff', '#2f6bff', '#7b5cff', '#b44dff', '#ff7ac6', '#e8d6b0'];
      const hell = ['#ffc828', '#c8f04a', '#1fbf6a', '#12c2b5', '#4cc3ff', '#ff7ac6', '#e8d6b0', '#ff6a2b'];
      const namen = ['Rot', 'Orange', 'Gelb', 'Limette', 'Grün', 'Türkis', 'Himmel', 'Blau', 'Violett', 'Lila', 'Pink', 'Sand'];
      liste.forEach(function (f, i) {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.background = f;
        b.setAttribute('aria-label', namen[i]);
        b.setAttribute('aria-pressed', String(f === '#c8f04a'));
        b.addEventListener('click', function () {
          q('.eigen').style.setProperty('--eigen', f);
          q('.eigen').style.setProperty('--eigenink', hell.indexOf(f) >= 0 ? '#1c1c1c' : '#ffffff');
          all('#farben button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        });
        q('#farben').append(b);
      });
    }

    /* ---------- Der Spruch läuft oben und unten durch alle neun Sprachen ---------- */
    function laufwort() {
      const worte = ['Done. Simply.', 'Erledigt. Einfach.', 'Hecho. Sin más.', 'Fait. Simplement.', 'Fatto. Semplice.', '完了。シンプルに。', '完成。就这么简单。', 'تم. ببساطة.', 'Готово. Просто.'];
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let i = 0;
      setInterval(function () {
        i = (i + 1) % worte.length;
        all('.wort').forEach(function (w) { w.textContent = worte[i]; });
      }, 1600);
    }
  });
})();
