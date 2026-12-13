// Katha Mitra library: browse NCERT chapters, play ready films, make a film from any typed topic.
import { createPlayer } from '/web/engine/player.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const em = (title, e) => { const t = esc(title); return e && t.includes(esc(e)) ? t.replace(esc(e), `<em>${esc(e)}</em>`) : t; };
let LIB = null, TAB = localStorage.getItem('km.tab') || 'ready', player = null;
const jobs = JSON.parse(localStorage.getItem('km.jobs') || '[]');   // job ids we are watching

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 3200); }
async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}
async function load() { LIB = await api('/api/library'); $('#mineN').textContent = LIB.mine.length ? `(${LIB.mine.length})` : ''; render(); }

/* which film covers a syllabus topic or chapter */
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function filmFor(topic) { const n = norm(topic); return LIB.mine.find(f => norm(f.topic) === n) || null; }

function filmCard(f) {
  const pic = f.thumb ? `<div class="pic" style="background-image:url('${f.thumb}?v=${Date.now() % 1e5}')"></div>` : `<div class="pic none" data-em="${esc(f.titleEm || f.title)}"></div>`;
  return `<div class="film" role="button" tabindex="0" data-play="${esc(f.id)}">${pic}<div class="body"><div class="k">${esc(f.kicker || (f.class ? 'Class ' + f.class : 'Film'))}</div><h3>${em(f.title, f.titleEm)}</h3><p>${esc(f.pitch || f.topic || '')}</p><div class="n">${f.scenes} scenes · ${f.quiz} NEET questions</div></div>${f.kind === 'mine' ? `<button class="del" data-del="${esc(f.id)}" aria-label="Delete ${esc(f.title)}">Delete</button>` : ''}</div>`;
}

function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === TAB));
  const m = $('#main');
  if (TAB === 'ready') {
    m.innerHTML = `<p class="lead">Tap a film to watch. Each one is a short story you move through scene by scene: rotate the 3D models, drag the sliders, tap the parts, then practise NEET questions at the end.</p><div class="grid">${LIB.films.map(filmCard).join('')}</div>`;
  } else if (TAB === 'mine') {
    m.innerHTML = LIB.mine.length ? `<p class="lead">Films you made from your own topics. They are saved on this Mac in katha-mitra/stories/mine.</p><div class="grid">${LIB.mine.map(filmCard).join('')}</div>`
      : `<div class="empty">No films of your own yet.<br>Type any topic in the box above, or open Class 11 / Class 12 and tap a topic chip to make one. It takes about 2–5 minutes.</div>`;
  } else if (TAB === 'history') {
    m.innerHTML = `<p class="lead">Stories of the people behind the science. Tap one to make it into a film.</p><div class="chap"><div class="chips" style="margin-left:0">${LIB.syllabus.history.map(t => chip(t, {})).join('')}</div></div>`;
  } else {
    const C = LIB.syllabus.classes.find(c => String(c.class) === TAB);
    m.innerHTML = `<p class="lead">NCERT Biology Class ${TAB}, chapter by chapter. <b style="color:var(--gold)">Watch</b> plays a ready film; tap any topic to make a new film about it.</p>` + C.units.map(u => `<section class="unit"><h2><small>Unit</small>${esc(u.unit)}</h2>${u.chapters.map(ch => `<div class="chap"><header><span class="num">Ch ${ch.n}</span><h3>${esc(ch.title)}</h3>${ch.film ? `<button class="watch" data-play="${esc(ch.film)}">Watch film</button>` : ''}</header><div class="chips">${ch.topics.map(t => chip(t, { cls: C.class, chapter: ch.n, chapterTitle: ch.title })).join('')}</div></div>`).join('')}</section>`).join('');
  }
}
function chip(t, ctx) {
  const f = filmFor(t);
  return f ? `<button class="chip made" data-play="${esc(f.id)}">${esc(t)}</button>` : `<button class="chip make" data-make="${esc(t)}" data-ctx='${esc(JSON.stringify(ctx))}'>${esc(t)}</button>`;
}

/* ---------- playing ---------- */
async function play(id) {
  let story;
  try { story = await api('/api/story/' + encodeURIComponent(id)); } catch (e) { return toast(e.message); }
  const st = $('#stage'); st.innerHTML = ''; st.classList.add('on'); document.body.classList.add('playing');
  if (location.hash !== '#' + id) history.pushState({ film: id }, '', '#' + id);
  const isMine = LIB.mine.some(f => f.id === id), hasThumb = [...LIB.films, ...LIB.mine].find(f => f.id === id)?.thumb;
  player = await createPlayer(st, story, {
    onClose: () => { if (history.state?.film) history.back(); else { history.replaceState(null, '', location.pathname); closePlayer(); } },
    onThumb: hasThumb && !isMine ? null : url => api('/api/thumb', { id, data: url }).catch(() => { })
  });
}
function closePlayer() {
  if (player) { try { player.destroy(); } catch (e) { } player = null; }
  const st = $('#stage'); st.classList.remove('on'); st.innerHTML = ''; document.body.classList.remove('playing');
  load();
}
addEventListener('popstate', () => { if (player) closePlayer(); });
addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && !player) play(id); });

/* ---------- making films ---------- */
async function make(topic, ctx = {}) {
  topic = topic.trim(); if (topic.length < 3) return toast('Type a topic first.');
  if (!LIB.claude) return toast('Claude Code was not found on this Mac. Install it and sign in with "claude" in Terminal.');
  try {
    const { job } = await api('/api/generate', { topic, model: $('#model').value, ...ctx });
    jobs.push(job); saveJobs(); toast('Writing your film. This takes a few minutes; keep browsing.'); poll();
  } catch (e) { toast(e.message); }
}
function saveJobs() { localStorage.setItem('km.jobs', JSON.stringify(jobs.slice(-8))); }
let polling = false, finished = {};
async function poll() {
  if (polling) return; polling = true;
  while (jobs.length) {
    const box = $('#jobs'), rows = [];
    for (const id of [...jobs]) {
      let j; try { j = await api('/api/job/' + id); } catch (e) { jobs.splice(jobs.indexOf(id), 1); saveJobs(); continue; }
      if (j.state === 'done' && !finished[id]) { finished[id] = 1; await load(); toast('Your film is ready: ' + j.topic); }
      rows.push(j);
    }
    box.hidden = !rows.length;
    box.innerHTML = rows.map(j => j.state === 'running'
      ? `<div class="job"><div class="t"><b>${esc(j.topic)}</b><small>${esc(j.stage)} · ${Math.round((Date.now() / 1000 - j.started) / 60 * 10) / 10} min</small><div class="bar"><i style="width:${j.pct}%"></i></div></div><button data-cancel="${j.id}">Stop</button></div>`
      : j.state === 'done' ? `<div class="job"><div class="t"><b>${esc(j.topic)}</b><small>Ready${j.warnings?.length ? ` · ${j.warnings.length} small fixes made` : ''}</small></div><button class="play" data-play="${esc(j.story)}">Watch</button><button data-dismiss="${j.id}">Close</button></div>`
        : `<div class="job err"><div class="t"><b>${esc(j.topic)}</b><small>${esc(j.error)}</small></div><button data-retry="${esc(j.topic)}" data-dismiss="${j.id}">Try again</button><button data-dismiss="${j.id}">Close</button></div>`).join('');
    if (!rows.some(j => j.state === 'running')) break;
    await new Promise(r => setTimeout(r, 2500));
  }
  polling = false;
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-play]'); if (!t) return;
  if (t.dataset.tab) { TAB = t.dataset.tab; localStorage.setItem('km.tab', TAB); render(); return; }
  if (t.dataset.del) { e.stopPropagation(); if (confirm('Delete this film from your Mac?')) api('/api/delete', { id: t.dataset.del }).then(load).catch(x => toast(x.message)); return; }
  if (t.dataset.cancel) { api('/api/cancel', { job: t.dataset.cancel }); return; }
  if (t.dataset.retry) make(t.dataset.retry);
  if (t.dataset.dismiss) { jobs.splice(jobs.indexOf(t.dataset.dismiss), 1); saveJobs(); t.closest('.job').remove(); if (!jobs.length) $('#jobs').hidden = true; return; }
  if (t.dataset.make) { make(t.dataset.make, JSON.parse(t.dataset.ctx || '{}')); return; }
  if (t.dataset.play) play(t.dataset.play);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.play && !player) play(e.target.dataset.play); });
$('#ask').addEventListener('submit', e => { e.preventDefault(); make($('#topic').value); $('#topic').value = ''; });

await load();
if (jobs.length) poll();
if (location.hash.length > 1) play(decodeURIComponent(location.hash.slice(1)));
