const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const slides = $$('.slide');
let cur = 0, st = 0, cleanT = 0;
const hooks = {};  // id -> { enter(), step(i), leave() }

function setStep(i) {
  st = i; const s = slides[cur]; s.dataset.step = i;
  hooks[s.id]?.step?.(i);
  location.hash = `${cur}.${st}`;
  $('#prev').disabled = cur === 0 && st === 0;
  $('#next').disabled = cur === slides.length - 1 && st === +s.dataset.steps - 1;
  $('#count').textContent = `${cur + 1} / ${slides.length}`;
}
function go(n, step = 0, instant = false) {
  if (n < 0 || n >= slides.length) return;
  const old = slides[cur], nu = slides[n];
  clearTimeout(cleanT);
  slides.forEach((s) => s.classList.remove('in', 'out', ...[...s.classList].filter((c) => c.startsWith('t-'))));
  if (old !== nu) {
    hooks[old.id]?.leave?.();
    old.classList.remove('on');
    if (!instant) {
      const t = 't-fade';
      old.classList.add('out', t); nu.classList.add('in', t);
      cleanT = setTimeout(() => { old.classList.remove('out', t); nu.classList.remove('in', t); }, 550);
    }
  }
  nu.classList.add('on'); cur = n;
  hooks[nu.id]?.enter?.();
  setStep(step);
  updateStrip(); manageViewer();
}
const next = () => st < +slides[cur].dataset.steps - 1 ? setStep(st + 1) : go(cur + 1);
const prev = () => st > 0 ? setStep(st - 1) : cur > 0 && go(cur - 1, +slides[cur - 1].dataset.steps - 1);
$('#next').onclick = next; $('#prev').onclick = prev;
addEventListener('keydown', (e) => {
  if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); next(); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
});
const idx = (id) => slides.findIndex((s) => s.id === id);

// theme
const themeSel = $('#theme');
themeSel.value = [...themeSel.options].some((o) => o.value === localStorage.daveTheme) ? localStorage.daveTheme : 'anthropic';
const applyTheme = () => { document.documentElement.dataset.theme = localStorage.daveTheme = themeSel.value; };
themeSel.onchange = applyTheme; applyTheme();

// ---------- title: flying letters
const flyers = $$('.fly');
function layTitle(i) {
  const root = $('#title');
  $$('.lay', root).forEach((l) => l.classList.toggle('act', +l.dataset.lay === i));
  const lay = $(`.lay[data-lay="${i}"]`, root);
  flyers.forEach((f) => {
    const slot = $(`.slot[data-l="${f.dataset.l}"]`, lay);
    let x = 0, y = 0;
    for (let e = slot; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    f.textContent = slot.textContent;
    f.style.fontSize = getComputedStyle(slot).fontSize;
    f.style.transform = `translate(${x}px, ${y}px)`;
    f.style.color = i === 2 ? 'var(--accent)' : i === 1 ? 'var(--accent)' : 'var(--fg)';
  });
}
hooks['s-title'] = { step: layTitle };
addEventListener('resize', () => { if (slides[cur].id === 's-title') layTitle(st); drawTreeLines(); });

// ---------- map (3D scene in map3d.js, HUD in mapui.js)
window.deck = { setStep, go: (id) => go(idx(id)) };
hooks['s-map'] = { step: (i) => window.Map3D?.setStep(i) };

// ---------- tech tree
const NODES = [
  { id: 'comms', slide: 's-comms', name: 'Communication', desc: 'Discord for humans and agents', col: 1, row: 2, to: ['eval', 'sim', 'viz'] },
  { id: 'eval', slide: 's-eval', name: 'Solid evaluation', desc: 'An internal score that predicts the judges', col: 2, row: 1, to: ['policy'] },
  { id: 'sim', slide: 's-sim', name: 'Solid simulation', desc: 'ultisim, closer to reality than MuJoCo', col: 2, row: 2, to: ['policy'] },
  { id: 'viz', slide: 's-viz', name: 'Solid visualization', desc: 'A photoreal twin of the room', col: 2, row: 3, to: ['policy'] },
  { id: 'policy', slide: 's-policy', name: 'The policy', desc: 'See, rebuild, plan, replay, recover', col: 3, row: 2, to: ['race'] },
  { id: 'race', slide: 's-race', name: 'The leaderboard', desc: 'From 14.8 to 97.6 in 24 hours', col: 4, row: 2, to: [] },
];
const seen = new Set();
NODES.forEach((n, i) => {
  const b = document.createElement('button'); b.className = 'node'; b.id = 'node-' + n.id;
  b.style.gridColumn = n.col; b.style.gridRow = n.row; b.style.animationDelay = `${0.3 + n.col * 0.18}s`;
  b.innerHTML = `<span class="n-ico">${i + 1}</span><span><b>${n.name}</b><span>${n.desc}</span></span>`;
  b.onclick = () => go(idx(n.slide));
  $('#tree').appendChild(b);
  const s = document.createElement('button'); s.textContent = n.name; s.dataset.node = n.id; s.onclick = () => go(idx(n.slide));
  $('#strip').appendChild(s);
});
const treeBtn = document.createElement('button'); treeBtn.textContent = 'Tree'; treeBtn.onclick = () => go(idx('s-tree')); $('#strip').prepend(treeBtn);
function drawTreeLines() {
  const L = $('#tree-lines'); L.innerHTML = '';
  for (const n of NODES) for (const t of n.to) {
    const a = $('#node-' + n.id), b = $('#node-' + t);
    const x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + a.offsetHeight / 2, x2 = b.offsetLeft, y2 = b.offsetTop + b.offsetHeight / 2, xm = (x1 + x2) / 2;
    svg('path', { d: `M${x1},${y1} H${xm - 10} Q${xm},${y1} ${xm},${y1 + Math.sign(y2 - y1) * 10} V${y2 - Math.sign(y2 - y1) * 10} Q${xm},${y2} ${xm + 10},${y2} H${x2}`, pathLength: 1 }, L);
  }
}
hooks['s-tree'] = { enter() { drawTreeLines(); NODES.forEach((n) => $('#node-' + n.id).classList.toggle('seen', seen.has(n.id))); } };
function updateStrip() {
  const node = slides[cur].dataset.node; if (node) seen.add(node);
  $('#strip').classList.toggle('show', !!node);
  $$('#strip button[data-node]').forEach((b) => { b.classList.toggle('cur', b.dataset.node === node); b.classList.toggle('done', seen.has(b.dataset.node) && b.dataset.node !== node); });
}

// ---------- comms
function countUp(el, to) { const t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString('en'); if (k < 1) requestAnimationFrame(f); })(t0); }
hooks['s-comms'] = {
  enter() {
    const D = DATA.discord, c = $('#disc-chart'); c.innerHTML = '';
    const n = D.agents.length, max = Math.max(...D.agents.map((a, i) => a + D.humans[i])), W = 560, H = 300, pad = 30, bw = (W - pad) / n, sy = (H - 40) / max;
    for (let v = 0; v <= max; v += 25) { const y = H - 25 - v * sy; svg('line', { x1: pad, x2: W, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': 0.12 }, c); svg('text', { x: pad - 4, y: y + 3, 'font-size': 9, 'text-anchor': 'end' }, c).textContent = v; }
    D.agents.forEach((a, i) => {
      const h = D.humans[i], x = pad + i * bw + 1.5, d = `${0.6 + i * 0.04}s`;
      svg('rect', { x, y: H - 25 - a * sy, width: bw - 3, height: a * sy, fill: 'var(--accent2)', rx: 2 }, c).style.animationDelay = d;
      svg('rect', { x, y: H - 25 - (a + h) * sy, width: bw - 3, height: h * sy, fill: 'var(--accent)', rx: 2 }, c).style.animationDelay = d;
      const hr = (10 + i) % 24; if (i % 3 === 2 && i < n - 1) svg('text', { x: x + bw / 2, y: H - 12, 'font-size': 9, 'text-anchor': 'middle' }, c).textContent = `${i < 14 ? 'Sat' : 'Sun'} ${String(hr).padStart(2, '0')}h`;
    });
    $('#posters').innerHTML = 'Loudest voices: ' + D.top.map(([a, k]) => `<span>${a} <b>${k}</b></span>`).join('');
  },
  step(i) { if (i === 1) { const D = DATA.discord, h = D.humans.reduce((a, b) => a + b, 0); countUp($('#n-total'), D.total); countUp($('#n-agents'), D.total - h); countUp($('#n-humans'), h); } },
};

// ---------- eval
hooks['s-eval'] = {
  enter() {
    const c = $('#eval-chart'); c.innerHTML = '';
    const lo = 80, hi = 99, X = (v) => 45 + (v - lo) / (hi - lo) * 360, Y = (v) => 345 - (v - lo) / (hi - lo) * 330;
    for (let v = 80; v <= 96; v += 2) { svg('line', { x1: X(v), x2: X(v), y1: Y(lo), y2: Y(hi), stroke: 'currentColor', 'stroke-opacity': 0.08 }, c); svg('line', { x1: X(lo), x2: X(hi), y1: Y(v), y2: Y(v), stroke: 'currentColor', 'stroke-opacity': 0.08 }, c); svg('text', { x: X(v), y: 360, 'font-size': 10, 'text-anchor': 'middle' }, c).textContent = v; svg('text', { x: 38, y: Y(v) + 3, 'font-size': 10, 'text-anchor': 'end' }, c).textContent = v; }
    svg('line', { x1: X(lo), y1: Y(lo), x2: X(hi), y2: Y(hi), class: 'diag' }, c);
    svg('text', { x: X(90), y: 376, 'font-size': 11, 'text-anchor': 'middle' }, c).textContent = 'our internal number';
    svg('text', { x: 12, y: Y(90), 'font-size': 11, 'text-anchor': 'middle', transform: `rotate(-90 12 ${Y(90)})` }, c).textContent = 'judged total';
    const F = DATA.forecast, fg = svg('g', { id: 'eval-forecast', style: 'opacity:0;transition:opacity .6s 1.2s' }, c);
    svg('circle', { cx: X(F.pred), cy: Y(F.judged), r: 9, fill: '#d11f1f', style: 'transition:none' }, fg);
    svg('text', { x: X(F.pred) - 14, y: Y(F.judged) + 4, 'font-size': 11, 'text-anchor': 'end', style: 'fill:#d11f1f' }, fg).textContent = `${F.build}: forecast ${F.pred}, judged ${F.judged}, error 0.00`;
    Object.entries(DATA.eval).forEach(([b, [before, after, judged, fit]], i) => {
      const p = svg('circle', { cx: X(before), cy: Y(judged), r: 7, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 1.5 }, c);
      p.dataset.dx = X(after) - X(before); p.dataset.fit = fit;
      svg('text', { x: X(judged) + (i % 2 ? 12 : -12), y: Y(judged) + (i % 2 ? 13 : -4), 'font-size': 10, 'text-anchor': i % 2 ? 'start' : 'end' }, c).textContent = b;
    });
  },
  step(i) {
    $('#eval-forecast').style.opacity = i;
    $$('#eval-chart > circle').forEach((p, k) => { p.style.transitionDelay = `${k * 0.08}s`; p.style.transform = i ? `translateX(${p.dataset.dx}px)` : 'none'; p.style.fill = i ? (p.dataset.fit === 'true' ? 'var(--accent2)' : 'var(--gold)') : 'var(--accent)'; });
    const v = Object.values(DATA.eval), gap = (k) => (v.reduce((a, e) => a + Math.abs(e[k] - e[2]), 0) / v.length).toFixed(2);
    $('#eval-gap').textContent = i ? `calibrated: mean gap ${gap(1)} points` : `plain mean over 32 seeds: mean gap ${gap(0)} points`;
  },
};

// ---------- viewer (loaded one slide ahead, dropped when far so the path tracer does not eat the GPU)
function manageViewer() {
  const f = $('#viewer'), near = ['s-sim', 's-viz'].includes(slides[cur].id), want = near ? 'viewer/index.html' : 'about:blank';
  if (f.dataset.src !== want) { f.dataset.src = want; f.src = want; }
}
// the first click or drag on the fake photo reveals the rest of the slide
$('#viewer').addEventListener('load', (e) => e.target.contentWindow.addEventListener('pointerdown', () => $('#s-viz').classList.add('revealed')));
hooks['s-viz'] = { enter: () => $('#s-viz').classList.remove('revealed') };

// ---------- race
const R = DATA.race.map((f) => ({ t: Date.parse(f.t), s: f.s }));
const TEAMS = [...new Set(R.flatMap((f) => Object.keys(f.s)))], ROWS = 12, DUR = 28000;
let raceRaf = 0;
const rows = {};
TEAMS.forEach((name, i) => {
  const r = document.createElement('div'); r.className = 'bar-row' + (name === 'DAVE' ? ' dave' : '');
  r.innerHTML = `<div class="bar-name"></div><div class="bar-track"><div class="bar-fill" style="background:hsl(${(i * 47 + 190) % 360} 45% 45%)"></div></div>`;
  r.firstChild.textContent = name; $('#race').appendChild(r); rows[name] = r;
});
function raceAt(T) {
  let i = 0; while (i < R.length - 2 && R[i + 1].t <= T) i++;
  const a = R[i], b = R[i + 1], f = Math.min(1, Math.max(0, (T - a.t) / (b.t - a.t)));
  const vals = TEAMS.map((n) => [n, a.s[n] === undefined ? (f >= 1 ? b.s[n] : undefined) : a.s[n] + ((b.s[n] ?? a.s[n]) - a.s[n]) * f]).filter((x) => x[1] !== undefined).sort((x, y) => y[1] - x[1]);
  const h = $('#race').clientHeight / ROWS, rank = new Map(vals.map(([n], k) => [n, k]));
  for (const n of TEAMS) {
    const r = rows[n], k = rank.get(n), show = k !== undefined && k < ROWS;
    r.style.height = h + 'px'; r.style.opacity = show ? 1 : 0; r.style.transform = `translateY(${(show ? k : ROWS) * h}px)`;
    if (k !== undefined) { const v = vals[k][1], fill = r.lastChild.firstChild; fill.style.width = v + '%'; fill.textContent = v.toFixed(1); }
  }
  const d = new Date(T); $('#race-time').textContent = `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  $('#race-note').textContent = `DAVE: rank ${rank.get('DAVE') + 1} of ${vals.length}, ${vals[rank.get('DAVE')][1].toFixed(2)} points`;
}
function playRace() {
  cancelAnimationFrame(raceRaf); const t0 = performance.now(), A = R[0].t, B = R[R.length - 1].t;
  (function f(t) { const k = Math.min(1, (t - t0) / DUR); raceAt(A + (B - A) * k); if (k < 1) raceRaf = requestAnimationFrame(f); })(t0);
}
hooks['s-race'] = { enter: () => setTimeout(playRace, 900), leave: () => cancelAnimationFrame(raceRaf) };
$('#race-replay').onclick = playRace;

// ---------- start
const [h0, h1] = location.hash.slice(1).split('.').map(Number);
slides.forEach((s) => { s.dataset.step = 0; });
cur = Math.min(slides.length - 1, h0 || 0); go(cur, Math.min(h1 || 0, +slides[cur].dataset.steps - 1), true);
requestAnimationFrame(() => hooks[slides[cur].id]?.step?.(st));

// live reload while developing locally
if (['127.0.0.1', 'localhost'].includes(location.hostname)) {
  let sig = null;
  setInterval(async () => {
    const s = (await Promise.all(['index.html', 'style.css', 'app.js', 'mapui.js', 'map3d.js', 'civui.css'].map((f) => fetch(f, { method: 'HEAD', cache: 'no-store' }).then((r) => r.headers.get('Last-Modified'))))).join();
    if (sig && s !== sig) location.reload(); sig = s;
  }, 1000);
}
