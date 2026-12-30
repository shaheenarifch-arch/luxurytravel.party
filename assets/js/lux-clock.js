/* LUX hero clock: drag through the day, the sea changes and the button opens matching boats on Sailo.
   Sailo's web address accepts these boat types only: motor, sailboat, catamaran (checked Dec 30, 2026).
   Awin link help: https://help.awin.com/ */
(function () {
  var dial = document.getElementById('lx-dial');
  if (!dial) return;
  var AWIN = 'https://www.awin1.com/cread.php?awinmid=92667&awinaffid=3075433&clickref=';
  var STOPS = [
    { h: 6, type: 'motor', name: 'motor boats', say: 'First light and flat water. Leave early to fish, or to have a cove to yourselves before breakfast.' },
    { h: 10, type: 'motor', name: 'motor boats', say: 'Sun up, swim ladder down. A motor boat gets you to the good swimming spots before lunch.' },
    { h: 14, type: 'catamaran', name: 'catamarans', say: 'The hot part of the day. A catamaran has shade, wide decks and room for the whole group.' },
    { h: 18, type: 'sailboat', name: 'sailboats', say: 'Engine off, sails up. If you book one sail all year, book it for this light.' },
    { h: 22, type: '', name: 'boats', say: 'Shore lights and warm air. For a night on the water, book a captain and check the finish time.' }
  ];
  var imgs = STOPS.map(function (s) { return document.querySelector('.lx-sky img[data-h="' + s.h + '"]'); });
  var time = document.getElementById('lx-time'), say = document.getElementById('lx-say');
  var go = document.getElementById('lx-go'), dest = document.getElementById('dest');
  var ticks = [].slice.call(document.querySelectorAll('.lx-ticks button'));

  function clock(v) {
    var h = Math.floor(v), m = v % 1 ? '30' : '00';
    return { t: (h % 12 || 12) + ':' + m, p: h < 12 ? 'am' : 'pm' };
  }
  function nearest(v) {
    var b = 0;
    STOPS.forEach(function (s, i) { if (Math.abs(s.h - v) < Math.abs(STOPS[b].h - v)) b = i; });
    return b;
  }
  function link() {
    var s = STOPS[nearest(+dial.value)], o = dest.options[dest.selectedIndex];
    var to = 'https://www.sailo.com/boat-rentals/' + o.value + (s.type ? '?boat_type[]=' + s.type : '');
    go.href = AWIN + 'clock_' + o.dataset.ref + '_' + (s.type || 'any') + '&ued=' + encodeURIComponent(to);
    go.textContent = 'See ' + s.name + ' in ' + o.textContent;
  }
  /* One clear photo at a time: only the new photo fades, over the one already showing.
     The first photo appears with no fade. A photo still loading waits; its load event calls draw again. */
  var shown = -1;
  function show(n) {
    var im = imgs[n];
    if (n === shown || !im.complete || !im.naturalWidth) return;
    imgs.forEach(function (x, i) {
      x.style.transition = 'none';
      x.style.opacity = i === shown ? 1 : 0;
      x.style.zIndex = i === n ? 1 : 0;
    });
    if (shown >= 0) { void im.offsetWidth; im.style.transition = ''; }
    im.style.opacity = 1;
    shown = n;
  }
  function draw() {
    var v = +dial.value, c = clock(v), n = nearest(v);
    time.innerHTML = c.t + '<small>' + c.p + '</small>';
    dial.setAttribute('aria-valuetext', c.t + ' ' + c.p + ', ' + STOPS[n].name);
    if (say.textContent !== STOPS[n].say) say.textContent = STOPS[n].say;
    ticks.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === n)); });
    show(n);
    link();
  }
  function load(im) {
    if (!im.dataset.src) return;
    im.addEventListener('load', draw);
    im.srcset = im.dataset.srcset; im.src = im.dataset.src;
    im.removeAttribute('data-src');
  }
  dial.addEventListener('input', draw);
  dest.addEventListener('change', link);
  ticks.forEach(function (b, i) { b.addEventListener('click', function () { dial.value = STOPS[i].h; draw(); }); });

  /* Open at the visitor's own hour, inside the 6 am to 10 pm day. */
  var now = new Date(), v = Math.round((now.getHours() + now.getMinutes() / 60) * 2) / 2;
  dial.value = v < 6 ? 6 : v > 22 ? 22 : v;
  draw();
  /* The photo for this hour first, the other four once the page has settled or the dial is touched. */
  load(imgs[nearest(+dial.value)]);
  function rest() { imgs.forEach(load); }
  dial.addEventListener('pointerdown', rest, { once: true });
  if (document.readyState === 'complete') rest(); else window.addEventListener('load', rest);
})();
