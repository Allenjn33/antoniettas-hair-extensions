// Seiten für Leute aus der Werbung (alles unter /extensions/): Angebote nach Datum, freie Tage, Buchung auf derselben Seite.
// Lädt nichts von fremden Anbietern, setzt keine Cookies und speichert nichts im Browser.
(function () {
  'use strict';
  var SHOP = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:3000' : 'https://shop.antonietta-hairextensions.de';
  var heute = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date()); // Ortszeit Saulheim
  var DATUM = /^\d{4}-\d{2}-\d{2}$/;

  // Abgelaufene Angebote führen zur normalen Buchung
  function behandlung(art) {
    if (art === 'weihnachtsangebot' && heute > '2026-12-31') return 'extensions';
    if (art === 'best-friends' && heute > '2027-01-10') return 'extensions';
    return art || '';
  }

  // ---- Buchung auf derselben Seite: So bleibt die Kundin hier, und „Zurück“ führt nicht zu Google
  var teil = document.getElementById('buchen');
  var rahmen = teil && teil.querySelector('.wb-rahmen');
  var stoerung = teil && teil.querySelector('.wb-stoerung');
  var geladen = null, warten = 0;

  function laden(art, tag) {
    var q = new URLSearchParams();
    if (art) q.set('behandlung', art);
    if (art && DATUM.test(tag || '')) q.set('tag', tag);
    if (window.ausAnzeige) q.set('von', 'anzeige'); // nur „über eine Anzeige“, keine Kennung
    var f = document.createElement('iframe');
    f.title = 'Termin online buchen';
    f.src = SHOP + '/termin/einbetten' + (q.toString() ? '?' + q : '');
    var alt = rahmen.querySelector('iframe');
    if (alt) alt.remove();
    rahmen.appendChild(f);
    geladen = { art: art, tag: tag || '' };
    if (stoerung) stoerung.hidden = true;
    clearTimeout(warten);
    warten = setTimeout(function () { if (stoerung) stoerung.hidden = false; }, 12000); // Kalender meldet sich nicht: Telefon und WhatsApp zeigen
  }
  function zeigen() {
    var ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    teil.scrollIntoView({ block: 'start', behavior: ruhig ? 'auto' : 'smooth' });
    var titel = teil.querySelector('h2');
    if (titel) titel.focus({ preventScroll: true });
  }
  function oeffnen(art, tag, still) {
    teil.hidden = false;
    // Nur neu laden, wenn wirklich etwas anderes gewählt wurde. Sonst bleibt die angefangene Buchung stehen.
    if (!geladen || (art && (art !== geladen.art || (tag && tag !== geladen.tag)))) laden(art || behandlung(teil.dataset.behandlung), tag);
    if (!still) zeigen();
  }

  if (teil && rahmen) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="#buchen"]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (location.hash !== '#buchen') history.pushState(null, '', '#buchen');
      oeffnen(behandlung(a.dataset.behandlung), a.dataset.tag);
    }, true);
    window.addEventListener('message', function (e) {
      if (e.origin !== SHOP || !e.data) return;
      var f = rahmen.querySelector('iframe');
      if (!f || e.source !== f.contentWindow) return;
      if (e.data.type === 'antonietta-termin-hoehe') {
        clearTimeout(warten);
        if (stoerung) stoerung.hidden = true;
        rahmen.classList.add('bereit');
        f.style.height = Math.max(400, Number(e.data.height) + 8 || 640) + 'px';
      }
      if (e.data.type === 'antonietta-termin-fertig') rahmen.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    var p = new URLSearchParams(location.search);
    var gewuenscht = /^[\w-]{1,40}$/.test(p.get('behandlung') || '') ? behandlung(p.get('behandlung')) : '';
    if (teil.hasAttribute('data-sofort')) oeffnen(gewuenscht, p.get('tag'), true);
    else if (location.hash === '#buchen') oeffnen(gewuenscht, p.get('tag'));
  }

  // ---- Die nächsten freien Tage live aus dem Kalender, ein Tipp führt direkt zu den Uhrzeiten (ohne Cookies)
  var box = document.getElementById('freieTage');
  if (!box || !window.fetch) return;
  var art = behandlung(box.dataset.behandlung || 'weihnachtsangebot');
  fetch(SHOP + '/api/termine/frei?service=' + encodeURIComponent(art) + '&days=28', { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) {
    var frei = (d && Array.isArray(d.days) ? d.days : []).filter(function (x) { return x.free && DATUM.test(x.date); }).slice(0, 4);
    if (!frei.length) return;
    var ziel = box.querySelector('.wb-tage');
    frei.forEach(function (x) {
      var tag = new Date(x.date + 'T12:00:00Z'), a = document.createElement('a'), w = document.createElement('small'), b = document.createElement('b');
      w.textContent = tag.toLocaleDateString('de-DE', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
      b.textContent = tag.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
      a.href = '#buchen';
      a.dataset.behandlung = art;
      a.dataset.tag = x.date;
      a.setAttribute('aria-label', 'Termin buchen am ' + tag.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));
      a.append(w, b);
      ziel.appendChild(a);
    });
    box.hidden = false;
  }).catch(function () { /* Kalender gerade nicht erreichbar: Bereich bleibt weg */ });
})();
