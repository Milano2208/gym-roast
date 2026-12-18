'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const show = (id) => { for (const s of ['landing', 'loading', 'dash']) $(s).hidden = s !== id; };
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v; else el.setAttribute(k, v);
    }
    for (const k of kids) el.append(k);
    return el;
  };

  let data = null;
  let level = 'medium';

  function renderRoast() {
    const box = $('roasts');
    box.textContent = '';
    $('noRoast').hidden = data.roasts.length > 0;
    for (const r of data.roasts) {
      box.append(h('div', { class: 'roast' }, h('p', { class: 'line' }, r.lines[level]), h('p', { class: 'fact' }, r.fact)));
    }
    $('heatNum').textContent = String(data.heat);
    $('heatFill').style.width = data.heat + '%';
    $('heatLabel').textContent = data.heatLabel;
    $('respect').textContent = '';
    $('respect').append(h('strong', {}, 'The kind part: '), data.respect);
    const s = data.summary;
    $('fun').textContent = s.tonnageLabel
      ? `Fun fact: you have lifted about ${s.tonnage.toLocaleString()} kg in total, roughly ${s.tonnageLabel}.`
      : '';
    for (const b of document.querySelectorAll('.lvl')) b.classList.toggle('on', b.dataset.level === level);
  }

  function renderDating() {
    const d = data.dating;
    const p = $('p-dating');
    p.textContent = '';
    const list = (items) => h('ul', {}, ...items.map((t) => h('li', {}, t)));
    p.append(
      h('div', { class: 'profile' },
        h('h2', {}, d.name),
        h('p', { class: 'meta' }, d.age),
        h('p', {}, d.bio),
        h('h3', {}, 'Hobbies'), list(d.hobbies),
        h('h3', {}, 'Love language'), h('p', {}, d.loveLanguage),
        h('h3', { class: 'redh' }, 'Red flags'), list(d.redFlags),
        h('h3', { class: 'greenh' }, 'Green flags'), list(d.greenFlags),
        h('h3', {}, 'Looking for'), h('p', {}, d.lookingFor)
      )
    );
  }

  let excuseIdx = 0;
  function renderExcuses() {
    const e = data.excuses;
    const p = $('p-excuses');
    p.textContent = '';
    const fresh = h('p', { class: 'excuse', id: 'fresh' }, e.pool[excuseIdx % e.pool.length]);
    const btn = h('button', { class: 'btn primary', type: 'button' }, 'Another excuse');
    btn.addEventListener('click', () => { excuseIdx = (excuseIdx + 7) % e.pool.length; fresh.textContent = e.pool[excuseIdx]; });
    p.append(h('h2', {}, 'Excuse for tomorrow'), fresh, btn);
    p.append(h('h2', {}, 'Your missed weeks'));
    if (!e.weeks.length) {
      p.append(h('p', { class: 'meta' }, 'No missed weeks in the last 6 months. You do not need excuses. Annoying.'));
    } else {
      for (const w of e.weeks) p.append(h('div', { class: 'roast' }, h('p', { class: 'line' }, w.text), h('p', { class: 'fact' }, w.week)));
      if (e.total > e.weeks.length) p.append(h('p', { class: 'small' }, `Showing the latest ${e.weeks.length} of ${e.total} missed weeks.`));
    }
  }

  // Share card as a picture, drawn in the browser.
  function wrap(g, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function drawCard() {
    const W = 1080, H = 1350;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2a0f0a'); bg.addColorStop(1, '#0d0d0f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff6a3d'; g.font = '700 92px system-ui, sans-serif'; g.textBaseline = 'top';
    g.fillText('GYM GRILL', 70, 70);
    g.fillStyle = '#ffffff'; g.font = '600 40px system-ui, sans-serif';
    g.fillText(`Heat ${data.heat}/100 · ${data.heatLabel}`, 70, 185);
    g.fillStyle = '#3a2a26'; g.fillRect(70, 250, W - 140, 22);
    g.fillStyle = '#ff6a3d'; g.fillRect(70, 250, (W - 140) * data.heat / 100, 22);

    const items = data.roasts.slice(0, 3);
    let size = 46, boxes;
    for (; size >= 30; size -= 2) {
      g.font = `600 ${size}px system-ui, sans-serif`;
      boxes = items.map((r) => wrap(g, r.lines[level], W - 220));
      const total = boxes.reduce((a, l) => a + l.length * size * 1.3 + 60, 0);
      if (total < 800) break;
    }
    let y = 330;
    g.font = `600 ${size}px system-ui, sans-serif`;
    boxes.forEach((lines) => {
      const hgt = lines.length * size * 1.3 + 40;
      g.fillStyle = '#1e1513'; g.beginPath(); g.roundRect(70, y, W - 140, hgt, 24); g.fill();
      g.fillStyle = '#ff6a3d'; g.fillRect(70, y + 16, 8, hgt - 32);
      g.fillStyle = '#ffffff';
      lines.forEach((ln, i) => g.fillText(ln, 110, y + 20 + i * size * 1.3));
      y += hgt + 24;
    });
    if (!items.length) { g.fillStyle = '#ffffff'; g.fillText('Not enough workouts to roast yet.', 70, 340); }
    g.fillStyle = '#a89a95'; g.font = '500 34px system-ui, sans-serif';
    g.fillText(`Roast yours: ${location.host}`, 70, H - 110);
    return c;
  }
  function cardBlob() {
    return new Promise((resolve) => drawCard().toBlob(resolve, 'image/png'));
  }
  async function download() {
    const blob = await cardBlob();
    const a = h('a', { href: URL.createObjectURL(blob), download: 'gym-grill.png' });
    document.body.append(a); a.click(); a.remove();
  }
  async function share() {
    const blob = await cardBlob();
    const file = new File([blob], 'gym-grill.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: 'My workouts, roasted. Try yours:', url: location.origin }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    download();
  }

  function render() {
    $('who').hidden = !data.user || data.demo;
    $('logout').hidden = data.demo;
    if (data.user && !data.demo) $('who').textContent = data.user;
    $('demoBanner').hidden = !data.demo;
    renderRoast(); renderDating(); renderExcuses();
    show('dash');
  }

  async function load(demo) {
    show('loading');
    try {
      const q = new URLSearchParams({ tz: String(new Date().getTimezoneOffset()) });
      if (demo) q.set('demo', '1');
      const r = await fetch('/api/roast?' + q, { credentials: 'same-origin' });
      if (r.status === 401) { show('landing'); return; }
      if (!r.ok) throw new Error('bad');
      data = await r.json();
      render();
    } catch {
      show('landing');
      const e = $('error'); e.hidden = false; e.textContent = 'Hevy did not answer. Please try again in a minute.';
    }
  }

  const err = new URLSearchParams(location.search).get('error');
  if (err) {
    const e = $('error'); e.hidden = false;
    e.textContent = { denied: 'You did not allow access, so there is nothing to roast.', state: 'The sign-in could not be verified. Please try again.', token: 'Hevy did not accept the sign-in. Please try again.' }[err] || 'Something went wrong. Please try again.';
  }
  $('demo').addEventListener('click', () => load(true));
  $('share').addEventListener('click', share);
  $('download').addEventListener('click', download);
  for (const b of document.querySelectorAll('.lvl')) b.addEventListener('click', () => { level = b.dataset.level; renderRoast(); });
  for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => {
    for (const x of document.querySelectorAll('.tab')) { x.classList.toggle('on', x === t); x.setAttribute('aria-selected', String(x === t)); }
    for (const n of ['roast', 'dating', 'excuses']) $('p-' + n).hidden = n !== t.dataset.tab;
  });
  if (/connected=1|^$/.test(location.search.slice(1)) || location.search.includes('connected')) load(false);
  else if (!err) load(false);
})();
