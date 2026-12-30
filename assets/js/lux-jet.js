/* LUX private jet page: drag through the hours in the air to see where you could land and which jet size fits.
   Times are estimates: straight-line distance at a usual cruise speed for the jet size, plus 20 minutes for climb and approach. */
(function () {
  var dial = document.getElementById('jt-dial');
  if (!dial) return;
  var AIR = {
    boston: ['Boston', 42.47, -71.29], nantucket: ['Nantucket', 41.25, -70.06], new_york: ['New York', 40.85, -74.06],
    washington: ['Washington', 38.95, -77.46], chicago: ['Chicago', 42.11, -87.90], miami: ['Miami', 25.91, -80.28],
    nassau: ['Nassau', 25.04, -77.47], aspen: ['Aspen', 39.22, -106.87], st_thomas: ['St. Thomas', 18.34, -64.97],
    las_vegas: ['Las Vegas', 36.08, -115.15], los_angeles: ['Los Angeles', 34.21, -118.49], london: ['London', 51.87, -0.37]
  };
  var JET = [
    { upTo: 1000, knots: 400, form: 'Light jet', say: 'Short enough for a light jet, with room for four to seven people.' },
    { upTo: 2600, knots: 440, form: 'Midsize / super-midsize', say: 'A midsize or super-midsize jet suits this one, with more space for bags.' },
    { upTo: 1e9, knots: 480, form: 'Heavy jet', say: 'Take a heavy jet: a cabin you can stand up in and the range for a long leg.' }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var from = $('jt-from'), time = $('jt-time'), place = $('jt-place'), say = $('jt-say'), go = $('jt-go');
  var near = $('jt-near'), far = $('jt-far'), form = $('pj-form');
  var imgs = [].slice.call(document.querySelectorAll('.lx-sky img'));
  var trips = [], shown = -1;

  function miles(a, b) {
    var r = Math.PI / 180, p = a[1] * r, q = b[1] * r, d = (b[2] - a[2]) * r;
    return 3440.1 * Math.acos(Math.min(1, Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(d)));
  }
  function plan() {
    var a = AIR[from.value];
    trips = Object.keys(AIR).filter(function (k) { return k !== from.value; }).map(function (k) {
      var nm = miles(a, AIR[k]), j = 0;
      while (nm > JET[j].upTo) j++;
      return { to: AIR[k][0], nm: nm, jet: j, min: Math.round((nm / JET[j].knots * 60 + 20) / 5) * 5 };
    }).sort(function (x, y) { return x.min - y.min || x.nm - y.nm; });
    dial.max = trips.length - 1;
    near.textContent = trips[0].to;
    far.textContent = trips[trips.length - 1].to;
  }
  /* One photo at a time: only the new one fades in, over the one already showing. */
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
    var t = trips[+dial.value], h = Math.floor(t.min / 60), m = t.min % 60;
    time.innerHTML = h + ':' + (m < 10 ? '0' : '') + m + '<small>hours</small>';
    place.textContent = AIR[from.value][0] + ' to ' + t.to;
    say.textContent = JET[t.jet].say;
    go.textContent = 'Get a quote to ' + t.to;
    dial.setAttribute('aria-valuetext', t.to + ', about ' + (h ? h + ' hours ' : '') + m + ' minutes');
    show(t.jet);
  }
  function load(im) {
    if (!im.dataset.src) return;
    im.addEventListener('load', draw);
    im.srcset = im.dataset.srcset; im.src = im.dataset.src;
    im.removeAttribute('data-src');
  }
  dial.addEventListener('input', draw);
  from.addEventListener('change', function () {
    var was = trips[+dial.value].to;
    plan();
    var i = trips.map(function (t) { return t.to; }).indexOf(was);
    dial.value = i < 0 ? 0 : i;
    draw();
  });
  go.addEventListener('click', function () {
    var t = trips[+dial.value];
    form.elements.from.value = AIR[from.value][0];
    form.elements.to.value = t.to;
    form.elements.aircraft.value = JET[t.jet].form;
  });

  plan();
  dial.value = trips.map(function (t) { return t.to; }).indexOf('Miami');
  draw();
  load(imgs[trips[+dial.value].jet]);
  function rest() { imgs.forEach(load); }
  dial.addEventListener('pointerdown', rest, { once: true });
  if (document.readyState === 'complete') rest(); else window.addEventListener('load', rest);

  /* Quote form */
  var trip = form.elements.trip_type, back = $('jt-return'), ret = form.elements.return_date, dep = form.elements.depart_date;
  var now = new Date(), today = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  dep.min = ret.min = today;
  function round() { var on = trip.value === 'Round trip'; back.hidden = !on; ret.required = on; if (!on) ret.value = ''; }
  trip.addEventListener('change', round);
  dep.addEventListener('change', function () { ret.min = dep.value || today; });
  round();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = form.querySelector('button'), msg = $('jt-msg');
    b.disabled = true; b.textContent = 'Sending your trip'; msg.textContent = '';
    fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.success) throw 0;
        var ok = document.createElement('div');
        ok.className = 'jt-done'; ok.tabIndex = -1; ok.setAttribute('role', 'status');
        ok.innerHTML = '<b>We have your trip.</b>We’ll email your quote soon. Leaving in a hurry? Call <a href="tel:+13137291534">313-729-1534</a>.';
        form.replaceWith(ok); ok.focus();
      })
      .catch(function () {
        b.disabled = false; b.textContent = 'Get my quote';
        msg.innerHTML = 'That did not send. Try again, email <a href="mailto:agents@getservices.ai">agents@getservices.ai</a> or call <a href="tel:+13137291534">313-729-1534</a>.';
      });
  });
})();
