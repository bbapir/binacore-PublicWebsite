// The documentation pages: the search, the folding contents on a phone, a picture shown larger, "On this page".
// Everything runs in the reader's browser. The search's file is asked for only when somebody searches.
(function () {
  'use strict';
  var doc = document;

  // ---- the contents fold away on a phone ----
  var side = doc.querySelector('.doc-side'), fold = doc.querySelector('.doc-fold');
  if (side && fold) fold.addEventListener('click', function () {
    var open = side.classList.toggle('is-open');
    fold.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  var here = doc.querySelector('.doc-nav a[aria-current="page"]'), nav = doc.querySelector('.doc-nav');
  if (here && nav && nav.scrollHeight > nav.clientHeight) {      // the present page is in sight in the contents, without moving them more than needed
    var below = here.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom + 48;
    if (below > 0) nav.scrollTop = below;
  }

  // ---- "On this page": the section being read ----
  var tocLinks = [].slice.call(doc.querySelectorAll('.doc-toc a'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var heads = tocLinks.map(function (a) { return doc.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); }).filter(Boolean);
    // The section being read is the last one whose heading has reached the place where a click on its line puts it.
    // A line just clicked stays marked until the reader scrolls: the last sections of a page cannot come up that far.
    var chosen = null, rem = function () { return parseFloat(getComputedStyle(doc.documentElement).fontSize) || 16; };
    var mark = function () {
      var top = (parseFloat(getComputedStyle(doc.documentElement).scrollPaddingTop) || 5 * rem()) + 1.5 * rem(), at = heads[0];
      heads.forEach(function (h) { if (h.getBoundingClientRect().top - top <= 0) at = h; });
      if (window.innerHeight + window.pageYOffset >= doc.documentElement.scrollHeight - 2) at = heads[heads.length - 1];
      if (chosen) at = chosen;
      tocLinks.forEach(function (a) { a.classList.toggle('is-on', !!at && a.getAttribute('href') === '#' + at.id); });
    };
    var choose = function (id) { chosen = heads.filter(function (h) { return h.id === id; })[0] || null; mark(); };
    tocLinks.forEach(function (a) { a.addEventListener('click', function () { choose(decodeURIComponent(a.getAttribute('href').slice(1))); }); });
    window.addEventListener('hashchange', function () { choose(decodeURIComponent(location.hash.slice(1))); });
    if (location.hash) choose(decodeURIComponent(location.hash.slice(1)));
    ['wheel', 'touchmove', 'mousedown', 'keydown'].forEach(function (what) { window.addEventListener(what, function (e) { if (!(e.target && e.target.closest && e.target.closest('.doc-toc'))) chosen = null; }, { passive: true }); });
    var waiting = false;
    window.addEventListener('scroll', function () { if (!waiting) { waiting = true; requestAnimationFrame(function () { waiting = false; mark(); }); } }, { passive: true });
    window.addEventListener('resize', mark);
    mark();
  }
  // a folded "On this page" closes when one of its lines is chosen
  [].forEach.call(doc.querySelectorAll('.doc-onpage a'), function (a) { a.addEventListener('click', function () { a.closest('details').removeAttribute('open'); }); });

  // ---- a picture, larger ----
  var light = null, back = null;
  function closeLight() { if (!light) return; light.remove(); light = null; doc.documentElement.style.overflow = ''; if (back) back.focus(); }
  [].forEach.call(doc.querySelectorAll('.doc-fig__zoom'), function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      back = a;
      var img = a.querySelector('img');
      light = doc.createElement('div');
      light.className = 'doc-light'; light.setAttribute('role', 'dialog'); light.setAttribute('aria-modal', 'true'); light.setAttribute('aria-label', img.alt || 'Picture');
      var big = doc.createElement('img');
      big.src = a.getAttribute('href'); big.alt = img.alt; big.width = +a.dataset.w; big.height = +a.dataset.h;
      var close = doc.createElement('button');
      close.type = 'button'; close.setAttribute('aria-label', 'Close'); close.textContent = '\u00d7';
      light.appendChild(big); light.appendChild(close);
      light.addEventListener('click', closeLight);
      doc.body.appendChild(light);
      doc.documentElement.style.overflow = 'hidden';
      close.focus();
    });
  });

  // a print shows every picture, also the ones not reached yet
  window.addEventListener('beforeprint', function () { [].forEach.call(doc.querySelectorAll('.doc-page img[loading="lazy"]'), function (i) { i.loading = 'eager'; }); });

  // ---- the search ----
  var box = doc.querySelector('.doc-search');
  if (!box) { doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLight(); }); return; }
  var q = box.querySelector('input'), found = box.querySelector('.doc-found'), data = null, asked = false, hits = [], on = -1, timer = 0;
  var LIMIT = 12, PER_PAGE = 3;
  function words(s) { return s.toLowerCase().split(/[^0-9a-z\u03b1-\u03c9_]+/).filter(Boolean); }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function load(then) {
    if (data) return then();
    if (asked) return;
    asked = true;
    var s = doc.createElement('script');
    s.src = box.getAttribute('data-index');
    s.onload = function () {
      data = (window.BinaDocs || []).map(function (p, order) {
        var name = p.l.replace(/^\S*\d\S* /, '');
        return { p: p, order: order, title: (p.l + ' ' + p.u.replace('.html', '')).toLowerCase(), name: name.toLowerCase(),
          units: p.x.map(function (x, k) { return { name: x[0], anchor: x[1], own: (x[0] + ' ' + x[3]).toLowerCase(), text: ((k ? '' : p.s + '\n') + x[2]), low: ((k ? '' : p.s + '\n') + x[2]).toLowerCase() }; }) };
      });
      then();
    };
    s.onerror = function () { asked = false; found.hidden = false; found.innerHTML = '<p class="doc-none">The search could not be loaded.</p>'; };
    doc.head.appendChild(s);
  }
  function count(hay, w) { var n = 0, i = -1; while ((i = hay.indexOf(w, i + 1)) >= 0) n++; return n; }
  function snippet(text, ws) {
    var best = '', most = 0;
    text.split('\n').forEach(function (line) { var low = line.toLowerCase(), n = 0; ws.forEach(function (w) { if (low.indexOf(w) >= 0) n++; }); if (n > most) { most = n; best = line; } });
    if (!best) return '';
    var low = best.toLowerCase(), first = Math.min.apply(null, ws.map(function (w) { var i = low.indexOf(w); return i < 0 ? 1e9 : i; }));
    var from = Math.max(0, first - 50); if (from) from = best.indexOf(' ', from) + 1 || from;
    var cut = best.slice(from, from + 150);
    return (from ? '\u2026 ' : '') + cut + (from + 150 < best.length ? ' \u2026' : '');
  }
  function marked(text, ws) {
    var out = esc(text);
    ws.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
      if (w.length < 2) return;
      out = out.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![^<]*>)', 'gi'), '<mark>$1</mark>');
    });
    return out;
  }
  // little words that say nothing about the subject: left out in a second try when the exact words find little
  var LITTLE = ' a an and are as at be by did do does for from how i in is it my not of on or that the this to was what when where why with ';
  function search(text) {
    var ws = words(text), out = find(text, ws, {}, []);
    var rest = ws.filter(function (w) { return LITTLE.indexOf(' ' + w + ' ') < 0; });
    if (out.length < LIMIT && rest.length && rest.length < ws.length) {
      var seen = {}; out.forEach(function (h) { seen[h.href] = 1; });
      find(rest.join(' '), rest, seen, out);
    }
    return out;
  }
  function find(text, ws, seen, out) {
    var phrase = text.trim().toLowerCase().replace(/\s+/g, ' '), rows = [];
    if (!ws.length) return out;
    data.forEach(function (d) {
      var inTitle = ws.every(function (w) { return d.title.indexOf(w) >= 0; });
      d.units.forEach(function (u, k) {
        var self = ws.every(function (w) { return u.own.indexOf(w) >= 0 || u.low.indexOf(w) >= 0; });
        if (!(inTitle && k === 0) && !self && !ws.every(function (w) { return d.title.indexOf(w) >= 0 || u.own.indexOf(w) >= 0 || u.low.indexOf(w) >= 0; })) return;
        if (inTitle && k > 0 && !self) return;      // the page is found by its title: once, at its top
        var rank = inTitle && k === 0 ? 0 : ws.every(function (w) { return d.title.indexOf(w) >= 0 || u.own.indexOf(w) >= 0; }) ? 1 : 2;
        var exact = d.name === phrase && k === 0 ? 0 : d.name.indexOf(phrase) === 0 && k === 0 ? 1 : u.name.toLowerCase() === phrase ? 1 : u.own.indexOf(phrase) >= 0 ? 2 : u.low.indexOf(phrase) >= 0 ? 3 : 4;
        var n = 0; ws.forEach(function (w) { n += count(u.low, w); });
        rows.push({ d: d, u: u, k: k, key: [rank, exact, d.order, -n, k] });
      });
    });
    rows.sort(function (a, b) { for (var i = 0; i < 5; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i]; return 0; });
    var per = {};
    out.forEach(function (h) { var id = h.href.split('#')[0]; per[id] = (per[id] || 0) + 1; });
    for (var i = 0; i < rows.length && out.length < LIMIT; i++) {
      var r = rows[i], id = r.d.p.u, href = id + (r.k && r.u.anchor ? '#' + r.u.anchor : '');
      if (seen[href]) continue;
      per[id] = (per[id] || 0) + 1;
      if (per[id] <= PER_PAGE) out.push({ href: href, title: r.d.p.l, section: r.k ? r.u.name : '', where: r.d.p.w, text: snippet(r.u.text, ws) || r.d.p.s, ws: ws });
    }
    return out;
  }
  function show() {
    var text = q.value;
    if (!text.trim()) { close(); return; }
    hits = search(text); on = -1;
    found.innerHTML = hits.length ? hits.map(function (h, i) {
      return '<a class="doc-hit" role="option" id="doc-hit-' + i + '" href="' + h.href + '"><span class="doc-hit__t">' + marked(h.title, h.ws) + (h.section ? '<span> \u203a ' + marked(h.section, h.ws) + '</span>' : '') +
        '</span><span class="doc-hit__w">' + esc(h.where) + '</span><span class="doc-hit__s">' + marked(h.text, h.ws) + '</span></a>';
    }).join('') : '<p class="doc-none">Nothing found for \u201c' + esc(text.trim()) + '\u201d.</p>';
    found.hidden = false; q.setAttribute('aria-expanded', 'true'); found.scrollTop = 0;
  }
  function close() { found.hidden = true; found.innerHTML = ''; hits = []; on = -1; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); }
  function move(to) {
    var items = found.querySelectorAll('.doc-hit');
    if (!items.length) return;
    if (on >= 0 && items[on]) { items[on].classList.remove('is-on'); items[on].removeAttribute('aria-selected'); }
    on = (to + items.length) % items.length;
    items[on].classList.add('is-on'); items[on].setAttribute('aria-selected', 'true'); q.setAttribute('aria-activedescendant', items[on].id);
    items[on].scrollIntoView({ block: 'nearest' });
  }
  q.addEventListener('focus', function () { load(function () { if (q.value.trim()) show(); }); });
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { timer = 0; load(show); }, 70); });
  q.addEventListener('keydown', function (e) {
    if (timer && data && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter')) { clearTimeout(timer); timer = 0; show(); }      // the keys act on what is typed now
    if (e.key === 'ArrowDown') { e.preventDefault(); if (found.hidden) load(show); else move(on + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(on < 0 ? -1 : on - 1); }
    else if (e.key === 'Enter') { var items = found.querySelectorAll('.doc-hit'), go = items[on >= 0 ? on : 0]; if (go) { e.preventDefault(); location.href = go.href; if (go.getAttribute('href').split('#')[0] === location.pathname.split('/').pop()) close(); } }
    else if (e.key === 'Escape') { if (!found.hidden) { e.preventDefault(); close(); } else q.blur(); }
  });
  doc.addEventListener('click', function (e) { if (!box.contains(e.target)) close(); });
  found.addEventListener('click', function (e) { if (e.target.closest('.doc-hit')) setTimeout(close, 0); });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && light) { closeLight(); return; }
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); q.focus(); q.select(); }
  });
})();
