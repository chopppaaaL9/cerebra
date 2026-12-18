/* study.js: student study tools (spot quiz, name it, flashcards, lesion localiser, cases, blank-label test). Uses window.CB only. */
(function () {
'use strict';
const CB = window.CB; if (!CB) return;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let R, CENT, CATS;
const LS = 'cerebra-study';
let st = { qs: { ok: 0, n: 0 }, nm: { ok: 0, n: 0 }, cs: { ok: 0, n: 0 }, bl: { ok: 0, n: 0 }, streak: 0, best: 0, cards: {}, fl: { rev: 0 } };
try { const o = JSON.parse(localStorage.getItem(LS)); if (o) st = Object.assign(st, o); } catch (e) {}
const save = () => { try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) {} };
function score(k, ok) { st[k].n++; if (ok) { st[k].ok++; st.streak++; st.best = Math.max(st.best, st.streak); } else st.streak = 0; save(); renderProg(); }

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
#st-ov{right:18px;top:126px;width:380px;max-height:calc(100vh - 230px);display:none;flex-direction:column;z-index:6}
#st-ov.on{display:flex}
#st-ov .st-h{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line)}
#st-ov .st-h h2{border:0;flex:1}
#st-ov .st-x{background:none;border:0;color:var(--cy);font-size:22px;cursor:pointer;width:44px;height:44px}
#st-ov .st-b{overflow:auto;padding:12px 14px 14px;scrollbar-width:thin;scrollbar-color:var(--cy2) transparent}
#st-ov .st-q{font-size:17px;margin:0 0 10px;color:#fff;line-height:1.35}
#st-ov .st-t{font-size:14px;color:#cfeaf3;line-height:1.5;margin:8px 0}
#st-ov .st-t b{color:var(--cy)}
#st-ov .st-r{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#st-ov .st-r select{flex:1 1 calc(50% - 6px)!important;width:auto!important;min-width:0;max-width:100%;text-overflow:ellipsis}
#st-ov .st-o{display:block;width:100%;text-align:left;margin:5px 0;white-space:normal;height:auto;min-height:40px;padding:6px 11px}
#st-ov .st-o.ok{border-color:#6dff7a;background:rgba(109,255,122,.18);color:#fff}
#st-ov .st-o.bad{border-color:#ff5d5d;background:rgba(255,93,93,.18);color:#fff}
#st-ov .good{color:#6dff7a}#st-ov .bad{color:#ff7a7a}
#st-ov .st-s{font:12px var(--mono);color:var(--dim);margin:6px 0}
#st-ov select.b{width:auto;flex:1;min-width:0}
#st-ov .st-c{border:1px solid var(--line);background:rgba(57,225,255,.05);padding:12px;margin:8px 0;min-height:90px}
#st-ov .st-sg{display:flex;align-items:center;gap:8px;font-size:14px;padding:3px 0;cursor:pointer}
#st-ov .st-sg input{width:18px;height:18px;accent-color:#39e1ff}
#st-ov .st-bar{height:6px;background:rgba(57,225,255,.15);margin:3px 0 6px}#st-ov .st-bar i{display:block;height:100%;background:var(--cy)}
#st-tools .st-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#st-tools .st-grid .b{height:auto;min-height:44px;white-space:normal;justify-content:flex-start;text-align:left;padding:6px 9px}
#st-prog{font:12px/1.5 var(--mono);color:var(--dim);margin:8px 0}
#st-tip{position:fixed;z-index:7;pointer-events:none;font:13px var(--mono);color:#fff;background:rgba(2,12,20,.9);border:1px solid var(--cy);padding:2px 8px;display:none;transform:translate(12px,12px)}
#st-flash{position:fixed;inset:0;pointer-events:none;z-index:6;opacity:0;transition:opacity .5s}
@media(max-width:900px){#st-ov{left:8px;right:8px;top:auto;bottom:70px;width:auto;max-height:50vh}}
`;
document.head.appendChild(css);

/* ---------- helpers ---------- */
const meshIds = () => Object.keys(CENT).filter(k => R[k] && CENT[k] && CENT[k].c > 0);
const flt = { cat: '', sys: '', diff: '' };
function pool() {
  let ids = meshIds();
  if (flt.cat) ids = ids.filter(k => R[k].c === flt.cat);
  if (flt.sys) ids = ids.filter(k => R[k].sys === flt.sys);
  if (flt.diff) {
    const all = meshIds().sort((a, b) => CENT[b].c - CENT[a].c), n = all.length, i0 = flt.diff === 'easy' ? 0 : flt.diff === 'med' ? n / 3 : 2 * n / 3, i1 = i0 + n / 3;
    const set = new Set(all.slice(Math.floor(i0), Math.ceil(i1))); ids = ids.filter(k => set.has(k));
  }
  return ids;
}
function filterUI(withDiff) {
  const cats = {}, syss = {};
  meshIds().forEach(k => { cats[R[k].c] = 1; if (R[k].sys) syss[R[k].sys] = 1; });
  const op = (o, cur, f) => Object.keys(o).sort().map(k => `<option value="${k}"${cur === k ? ' selected' : ''}>${esc(f ? f(k) : k)}</option>`).join('');
  return `<div class="st-r"><select class="b sm" data-f="cat" aria-label="Category"><option value="">All categories</option>${op(cats, flt.cat, k => CATS[k] || k)}</select>
  <select class="b sm" data-f="sys" aria-label="System"><option value="">All systems</option>${op(syss, flt.sys)}</select>
  ${withDiff ? `<select class="b sm" data-f="diff" aria-label="Difficulty"><option value="">Any size</option><option value="easy"${flt.diff === 'easy' ? ' selected' : ''}>Easy (large)</option><option value="med"${flt.diff === 'med' ? ' selected' : ''}>Medium</option><option value="hard"${flt.diff === 'hard' ? ' selected' : ''}>Hard (small)</option></select>` : ''}</div>`;
}
function bindFilters(redo) { body.querySelectorAll('[data-f]').forEach(s => s.addEventListener('change', () => { flt[s.dataset.f] = s.value; redo(); })); }
function isDeep(id) { const c = CENT[id]; return c && c.grp !== 'hemiR' && c.grp !== 'hemiL' && R[id].c !== 'cn' && R[id].c !== 'ar' && layer(id) !== 'cortex'; }
const layer = id => { try { return CB.layerOf(id); } catch (e) { return null; } };
function look(id, dist) {
  const T = CB.THREE, c = CENT[id]; if (!c) return;
  const lay = layer(id); if (lay && CB.toggleLayer) try { CB.toggleLayer(lay, true); } catch (e) {}
  if (isDeep(id) && !CB.S.deep) CB.setDeep(true);
  const t = CB.centWorld(id); if (!t) return;
  if (CB.S.rot && $('rot')) $('rot').click();
  const dir = CB.camera.position.clone().sub(CB.controls.target).normalize();
  const cortex = c.grp === 'hemiR' || c.grp === 'hemiL';
  if (cortex) { dir.set(Math.sign(t.x || 1), 0.25, 0.2).normalize(); }
  else if (isDeep(id)) dir.y = Math.max(dir.y, 0.25);
  dir.normalize();
  CB.flyTo(t.clone().addScaledVector(dir, dist || (isDeep(id) ? 3 : 3.4)), t.clone());
}
function mark(good, bad) { // ch1 = green highlight, ch0 = selection glow for the wrong pick
  const g = [].concat(good || []).filter(k => CENT[k]).map(k => [k, 255]);
  CB.hlSet(1, g); CB.hlSet(0, bad && CENT[bad] ? [[bad, 255]] : []);
}
function unmark() { CB.hlSet(1, []); CB.hlSet(0, []); }
function flash(ok) {
  let f = $('st-flash'); if (!f) { f = document.createElement('div'); f.id = 'st-flash'; document.body.appendChild(f); }
  f.style.boxShadow = `inset 0 0 120px 20px ${ok ? 'rgba(109,255,122,.55)' : 'rgba(255,80,80,.5)'}`; f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, 450);
}
const nm = k => R[k] ? R[k].n : k;

/* ---------- overlay shell ---------- */
const ov = document.createElement('div'); ov.id = 'st-ov'; ov.className = 'pn'; ov.setAttribute('role', 'dialog');
ov.innerHTML = '<div class="st-h"><h2 id="st-title"></h2><button class="st-x" type="button" aria-label="Close study tool">&times;</button></div><div class="st-b" id="st-body"></div>';
document.body.appendChild(ov);
const body = ov.querySelector('#st-body');
let cur = null, pickFn = null, cleanup = null;
function open(name, title, fn) { close(true); cur = name; $('st-title').textContent = title; ov.classList.add('on'); try { CB.clearSel(); } catch (e) {} fn(); }
function close(quiet) {
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  pickFn = null; cur = null; ov.classList.remove('on'); unmark(); const lb = $('labels'); if (lb) lb.style.visibility = ''; tip.style.display = 'none';
  if (!quiet) { try { CB.clearSel(); } catch (e) {} }
}
ov.querySelector('.st-x').addEventListener('click', () => close());
addEventListener('keydown', e => { if (e.key === 'Escape' && cur) { close(); e.stopPropagation(); } }, true);
const tip = document.createElement('div'); tip.id = 'st-tip'; document.body.appendChild(tip);

/* ---------- 1. Find it ---------- */
function findIt() {
  let tgt = null, done = false, left = 0;
  function next() {
    const p = pool(); if (!p.length) { body.querySelector('#qa').innerHTML = '<p class="st-t">No structures match these filters.</p>'; return; }
    tgt = rnd(p.filter(k => k !== tgt).length ? p.filter(k => k !== tgt) : p); done = false; unmark();
    if (isDeep(tgt) && !CB.S.deep) CB.setDeep(true);
    body.querySelector('#qa').innerHTML = `<p class="st-q">Click the <b style="color:var(--cy)">${esc(nm(tgt))}</b></p><p class="st-s">${esc(CATS[R[tgt].c] || '')}${isDeep(tgt) ? ' · deep structure (deep view on)' : ''}</p><div class="st-r"><button class="b sm" id="st-hint" type="button">Hint</button><button class="b sm" id="giveup" type="button">Show me</button></div><div id="fb"></div>`;
    $('st-hint').onclick = () => { $('fb').innerHTML = `<p class="st-t">${esc((R[tgt].loc || R[tgt].d || '').split('. ')[0])}.</p>`; };
    $('giveup').onclick = () => finish(null);
  }
  function finish(id) {
    if (done) return; done = true; const ok = id === tgt;
    if (id !== undefined) { if (id !== null) score('qs', ok); }
    mark(tgt, ok ? null : id); look(tgt); flash(ok);
    $('fb').innerHTML = (id === null ? `<p class="st-t">That was the <b>${esc(nm(tgt))}</b>.</p>` : ok ? `<p class="st-t good">Correct! ${esc(nm(tgt))}.</p>` : `<p class="st-t bad">You clicked <b>${esc(nm(id))}</b>. The <b>${esc(nm(tgt))}</b> is highlighted green.</p>`) + `<div class="st-r"><button class="b sm" id="nx" type="button">Next</button><button class="b sm" id="inf" type="button">Open notes</button></div>`;
    $('nx').onclick = next; $('inf').onclick = () => CB.showInfo(tgt, true);
  }
  body.innerHTML = `<p class="st-t">A structure name appears; click it on the model. Rotate and zoom freely.</p>${filterUI(true)}<div id="qa"></div><div class="st-s" id="sc"></div>`;
  bindFilters(() => { findIt(); });
  const upd = () => { const s = $('sc'); if (s) s.textContent = `Score ${st.qs.ok}/${st.qs.n} · streak ${st.streak} (best ${st.best})`; };
  pickFn = id => { if (!tgt) return false; if (done) return false; if (!id) return true; finish(id); upd(); return true; };
  const iv = setInterval(upd, 400); cleanup = () => clearInterval(iv); next(); upd();
}

/* ---------- 2. Name it ---------- */
function nameIt() {
  let tgt = null;
  function next() {
    const p = pool(); if (!p.length) { body.querySelector('#qa').innerHTML = '<p class="st-t">No structures match these filters.</p>'; return; }
    const c = p.filter(k => k !== tgt); tgt = rnd(c.length ? c : p);
    let d = meshIds().filter(k => k !== tgt && R[k].c === R[tgt].c && R[k].n !== R[tgt].n);
    if (d.length < 3) d = d.concat(shuffle(meshIds().filter(k => k !== tgt && R[k].c !== R[tgt].c)).slice(0, 3));
    const opts = shuffle([tgt].concat(shuffle(d).slice(0, 3)));
    unmark(); mark(tgt); look(tgt, 3.4);
    body.querySelector('#qa').innerHTML = `<p class="st-q">What is the highlighted structure?</p>` + opts.map(k => `<button class="b st-o" data-k="${k}" type="button">${esc(nm(k))}</button>`).join('') + '<div id="fb"></div>';
    body.querySelectorAll('.st-o').forEach(b => b.onclick = () => {
      if (body.querySelector('.st-o.ok')) return; const ok = b.dataset.k === tgt; score('nm', ok); flash(ok);
      b.classList.add(ok ? 'ok' : 'bad'); body.querySelector(`.st-o[data-k="${tgt}"]`).classList.add('ok');
      $('fb').innerHTML = `<p class="st-t ${ok ? 'good' : 'bad'}">${ok ? 'Correct.' : 'Not quite.'}</p><p class="st-t">${esc(R[tgt].d || '')}</p><div class="st-r"><button class="b sm" id="nx" type="button">Next</button></div>`;
      $('nx').onclick = next;
    });
  }
  body.innerHTML = `<p class="st-t">The model highlights a structure and flies to it. Pick its name.</p>${filterUI(true)}<div id="qa"></div><div class="st-s">Streak is shared across tools; see the Study tab for totals.</div>`;
  bindFilters(nameIt); next();
}

/* ---------- 3. Flashcards (Leitner) ---------- */
const INTERVAL = [0, 1, 2, 4, 8, 16]; // days per box 1..5 (index = box)
function flash_() {
  let id = null, shown = false, mode = 'name';
  const ids = () => Object.keys(R).filter(k => R[k].n && (R[k].d || R[k].fn) && (!flt.cat || R[k].c === flt.cat) && (!flt.sys || R[k].sys === flt.sys));
  function pickCard() {
    const now = Date.now(), all = ids(); if (!all.length) return null;
    const due = all.filter(k => st.cards[k] && st.cards[k].due <= now).sort((a, b) => st.cards[a].due - st.cards[b].due);
    const fresh = all.filter(k => !st.cards[k]);
    let c = due.length ? due[0] : fresh.length ? rnd(fresh) : all.sort((a, b) => st.cards[a].due - st.cards[b].due)[0];
    if (c === id && all.length > 1) c = rnd(all.filter(k => k !== id)); return c;
  }
  const boxes = () => { const b = [0, 0, 0, 0, 0, 0]; ids().forEach(k => b[st.cards[k] ? st.cards[k].b : 0]++); return b; };
  function clue(k) { const r = R[k], s = (r.fn || r.d || '').replace(new RegExp(esc(r.n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '____'); return s.length > 260 ? s.slice(0, 260) + '…' : s; }
  function render() {
    id = pickCard(); shown = false; const el = body.querySelector('#card'); if (!el) return;
    if (!id) { el.innerHTML = '<p class="st-t">No cards for these filters.</p>'; return; }
    const r = R[id], m = mode === 'mix' ? rnd(['name', 'clue']) : mode, bx = boxes();
    el.innerHTML = `<div class="st-c">${m === 'name' ? `<p class="st-q">${esc(r.n)}</p><p class="st-s">${esc(CATS[r.c] || '')}</p>` : `<p class="st-s">What structure is this?</p><p class="st-t">${esc(clue(id))}</p>`}<div id="bk"></div></div>
    <div class="st-r" id="act"><button class="b" id="rev" type="button">Show answer</button>${CENT[id] ? '<button class="b" id="s3" type="button">Show in 3D</button>' : ''}</div>
    <div class="st-s">Boxes: new ${bx[0]} · 1: ${bx[1]} · 2: ${bx[2]} · 3: ${bx[3]} · 4: ${bx[4]} · 5: ${bx[5]}</div>`;
    const reveal = () => { shown = true; $('bk').innerHTML = `${m === 'clue' ? `<p class="st-q">${esc(r.n)}</p>` : ''}${r.a ? `<p class="st-s">aka ${esc(r.a)}</p>` : ''}<p class="st-t"><b>Definition</b> ${esc(r.d)}</p>${r.loc ? `<p class="st-t"><b>Location</b> ${esc(r.loc)}</p>` : ''}${r.fn ? `<p class="st-t"><b>Function</b> ${esc(r.fn)}</p>` : ''}${r.cl ? `<p class="st-t"><b>Clinical</b> ${esc(r.cl)}</p>` : ''}`;
      $('act').innerHTML = `<button class="b" id="mis" type="button">Missed it</button><button class="b" id="hrd" type="button">Hard</button><button class="b" id="got" type="button">Got it</button>${CENT[id] ? '<button class="b" id="s3" type="button">Show in 3D</button>' : ''}`;
      const rate = d => { const c = st.cards[id] || { b: 0 }; c.b = d < 0 ? 1 : d === 0 ? Math.max(1, c.b) : Math.min(5, c.b + 1); c.due = Date.now() + INTERVAL[c.b] * 864e5 * (d < 0 ? 0 : 1) + (d < 0 ? 60e3 : 0); st.cards[id] = c; st.fl.rev++; save(); renderProg(); render(); };
      $('mis').onclick = () => rate(-1); $('hrd').onclick = () => rate(0); $('got').onclick = () => rate(1); bind3d(); };
    const bind3d = () => { const b = $('s3'); if (b) b.onclick = () => { CB.select(id, true); }; };
    $('rev').onclick = reveal; bind3d();
  }
  body.innerHTML = `<p class="st-t">Leitner spaced repetition: cards you miss return soon; cards you know come back after 1, 2, 4, 8, then 16 days.</p>${filterUI(false)}
  <div class="st-r"><select class="b sm" id="fm" aria-label="Front side"><option value="name">Front: name</option><option value="clue">Front: function clue</option><option value="mix">Front: mixed</option></select></div><div id="card"></div>`;
  $('fm').value = mode; $('fm').onchange = () => { mode = $('fm').value; render(); };
  bindFilters(flash_); render(); cleanup = () => { try { CB.clearSel(); } catch (e) {} };
}

/* ---------- 4. Lesion localiser ---------- */
const SIGNS = {
  hemipar_c: 'Contralateral hemiparesis incl. lower face', hemipar_nf: 'Contralateral arm/leg weakness sparing face', leg_c: 'Contralateral leg > arm weakness', hemipar_i: 'Ipsilateral weakness (UMN) below a spinal level',
  hemisens_c: 'Contralateral hemisensory loss (all modalities)', dc_c: 'Contralateral vibration/proprioception loss', dc_i: 'Ipsilateral vibration/proprioception loss (below level)', dc_bil: 'Bilateral vibration/proprioception loss, sensory ataxia',
  pt_c: 'Contralateral pain/temperature loss (body)', pt_if: 'Ipsilateral facial pain/temperature loss', pt_bil: 'Bilateral pain/temperature loss below a level, dorsal columns spared',
  cn3: 'Ipsilateral CN III palsy (down-and-out, ptosis, dilated pupil)', cn6: 'Ipsilateral CN VI palsy', cn7: 'Ipsilateral facial palsy (LMN, forehead too)', cn8: 'Ipsilateral hearing loss / tinnitus', cn12: 'Tongue deviates toward the lesion',
  horner: 'Ipsilateral Horner syndrome', ino: 'Internuclear ophthalmoplegia (adduction failure, abducting nystagmus)', gaze_h: 'Ipsilateral horizontal gaze palsy', upgaze: 'Vertical upgaze palsy', ln: 'Light-near dissociation / lid retraction',
  vert: 'Vertigo and nystagmus', dysph: 'Dysphagia, hoarseness, reduced palatal elevation', dysarth: 'Dysarthria (scanning / ataxic)',
  ataxia_i: 'Ipsilateral limb ataxia / intention tremor', ataxia_c: 'Contralateral limb ataxia / tremor', trunk: 'Truncal ataxia, wide-based gait',
  hh: 'Homonymous hemianopia', quad_s: 'Homonymous superior quadrantanopia (pie in the sky)', quad_i: 'Homonymous inferior quadrantanopia', bitemp: 'Bitemporal hemianopia', mono: 'Monocular vision loss (one eye)',
  aph_b: 'Non-fluent aphasia, comprehension intact (Broca)', aph_w: 'Fluent aphasia, poor comprehension (Wernicke)', aph_c: 'Poor repetition, fluent, good comprehension (conduction)', aph_g: 'Global aphasia', neglect: 'Hemispatial neglect / anosognosia (left)',
  gerst: 'Agraphia, acalculia, finger agnosia, L-R confusion', balint: 'Simultanagnosia, optic ataxia, ocular apraxia', anton: 'Cortical blindness with denial of blindness', agn: 'Visual object agnosia', prosop: 'Prosopagnosia', alexia: 'Alexia without agraphia',
  amnesia: 'Anterograde amnesia', confab: 'Confabulation', klu: 'Hyperorality, placidity, hypersexuality', abulia: 'Abulia, urinary incontinence', ballism: 'Hemiballismus (contralateral flinging)', parkin: 'Rest tremor, rigidity, bradykinesia',
  quad: 'Quadriparesis with preserved consciousness and vertical eye movement', cape: 'Cape-like dissociated sensory loss, arm > leg weakness', saddle: 'Saddle anaesthesia', lmn_legs: 'Flaccid leg weakness with areflexia (LMN)', bladder: 'Bladder / bowel dysfunction', para: 'Bilateral leg weakness (spastic)', thalpain: 'Delayed burning pain in a hemisensory-loss territory'
};
const SYN = [
  ['Weber syndrome (ventral midbrain)', ['cn3', 'hemipar_c'], ['crus', 'cn3', 'cn3_nuc', 'midbrain', 'pca'], 'Left CN III fascicles and left crus cerebri: ipsilateral oculomotor palsy with contralateral hemiparesis (PCA / basilar perforators).'],
  ['Benedikt syndrome (midbrain tegmentum)', ['cn3', 'ataxia_c'], ['red_nucleus', 'cn3', 'cn3_nuc', 'midbrain'], 'CN III fascicles plus red nucleus / dentatothalamic fibres: ipsilateral CN III palsy with contralateral tremor or ataxia.'],
  ['Claude syndrome (dorsomedial midbrain)', ['cn3', 'ataxia_c', 'dysarth'], ['red_nucleus', 'cn3_nuc', 'scp', 'midbrain'], 'Like Benedikt but smaller: CN III with the red nucleus / SCP crossing, giving contralateral ataxia.'],
  ['Parinaud (dorsal midbrain) syndrome', ['upgaze', 'ln'], ['pretectal', 'post_comm', 'sup_coll', 'pineal', 'aqueduct'], 'Compression of the pretectum, posterior commissure and riMLF, classically by a pineal tumour; hydrocephalus may coexist.'],
  ['Millard-Gubler syndrome (ventral pons)', ['cn7', 'hemipar_c'], ['pons', 'cn7', 'fac_nuc', 'cst'], 'Ipsilateral facial nerve fascicles and corticospinal fibres: ipsilateral LMN facial palsy, contralateral hemiparesis; CN VI may be involved.'],
  ['Foville syndrome (dorsal pontine tegmentum)', ['cn7', 'gaze_h', 'hemipar_c'], ['cn6_nuc', 'pprf', 'fac_nuc', 'pons'], 'Abducens nucleus / PPRF (gaze palsy toward lesion), facial nucleus and corticospinal fibres.'],
  ['Raymond syndrome (ventral pons)', ['cn6', 'hemipar_c'], ['cn6', 'cn6_nuc', 'pons', 'cst'], 'Abducens fascicle with corticospinal tract: ipsilateral lateral rectus palsy and contralateral hemiparesis.'],
  ['INO (medial longitudinal fasciculus)', ['ino'], ['mlf', 'cn6_nuc', 'cn3_nuc', 'pons'], 'MLF lesion between CN VI and contralateral CN III nuclei: ipsilateral adduction failure. Bilateral in MS, unilateral in brainstem stroke.'],
  ['One-and-a-half syndrome', ['ino', 'gaze_h'], ['mlf', 'cn6_nuc', 'pprf', 'pons'], 'Ipsilateral gaze palsy plus INO on the same side: only the contralateral eye can abduct.'],
  ['Locked-in syndrome (ventral pons)', ['quad', 'gaze_h'], ['pons', 'cst', 'basilar'], 'Bilateral ventral pons infarct (basilar): quadriplegia and facial/bulbar paralysis; vertical eye movement and blinking spared.'],
  ['Lateral medullary (Wallenberg) syndrome', ['pt_if', 'pt_c', 'horner', 'ataxia_i', 'dysph', 'vert'], ['medulla', 'sp5', 'stt', 'ambiguus', 'icp', 'vest_nuc', 'pica', 'vertebral'], 'PICA or vertebral occlusion: spinal trigeminal (ipsilateral face), spinothalamic (contralateral body), descending sympathetics, nucleus ambiguus, ICP / cerebellum, vestibular nuclei. Corticospinal tract spared.'],
  ['Medial medullary (Dejerine) syndrome', ['hemipar_nf', 'dc_c', 'cn12'], ['pyramid', 'ml', 'cn12_nuc', 'medulla', 'asa'], 'Anterior spinal / vertebral branches: pyramid (contralateral weakness sparing face), medial lemniscus (contralateral DC loss), CN XII (ipsilateral tongue).'],
  ['Lateral pontine (AICA) syndrome', ['cn7', 'cn8', 'pt_if', 'ataxia_i', 'horner', 'pt_c'], ['aica', 'cn7', 'cn8', 'mcp', 'sp5', 'pons'], 'AICA occlusion: facial and cochlear/vestibular nuclei, spinal trigeminal, MCP, descending sympathetics, spinothalamic tract. Hearing loss separates it from Wallenberg.'],
  ['Cerebellopontine angle lesion (vestibular schwannoma)', ['cn8', 'cn7', 'ataxia_i', 'pt_if'], ['cn8', 'cn7', 'cn5', 'mcp', 'cb_hemi'], 'Slow CN VIII hearing loss first, then CN VII, CN V (corneal reflex) and ipsilateral cerebellar signs as it grows.'],
  ['Brown-Sequard syndrome (hemicord)', ['hemipar_i', 'dc_i', 'pt_c'], ['cord', 'cst', 'stt', 'fasc_grac', 'cord_grey'], 'Hemisection: ipsilateral UMN weakness and DC loss (uncrossed), contralateral pain/temperature loss beginning 1-2 levels below (STT crosses in the anterior white commissure). LMN signs and anaesthesia at the level.'],
  ['Anterior cord syndrome', ['para', 'pt_bil', 'bladder'], ['asa', 'cord', 'cst', 'stt'], 'Anterior spinal artery infarct: bilateral corticospinal and spinothalamic loss with preserved dorsal columns (vibration, position).'],
  ['Central cord syndrome', ['cape', 'bladder'], ['cord_grey', 'ant_white_comm', 'cord', 'cst'], 'Syringomyelia or hyperextension injury: crossing spinothalamic fibres (cape sensory loss) and medial corticospinal fibres to the arms (arms > legs).'],
  ['Subacute combined degeneration / dorsal column disease', ['dc_bil', 'para'], ['fasc_grac', 'fasc_cun', 'cst', 'cord', 'dcn'], 'B12 deficiency or tabes dorsalis: posterior columns plus lateral corticospinal tracts; sensory ataxia and Romberg sign.'],
  ['Conus medullaris syndrome', ['saddle', 'bladder', 'para'], ['conus', 'cord'], 'Early sphincter loss and saddle anaesthesia, mixed UMN/LMN signs, symmetric and bilateral.'],
  ['Cauda equina syndrome', ['saddle', 'lmn_legs', 'bladder'], ['cauda_equina', 'conus'], 'Compression of lumbosacral roots (LMN): asymmetric radicular pain, flaccid legs, areflexia, saddle anaesthesia, retention. Surgical emergency.'],
  ['Gerstmann syndrome (dominant angular gyrus)', ['gerst'], ['angular', 'ba39', 'smg'], 'Agraphia, acalculia, finger agnosia and left-right disorientation from the dominant inferior parietal lobule (inferior-division MCA).'],
  ['Balint syndrome (bilateral parieto-occipital)', ['balint'], ['spl', 'ba7', 'ba19', 'latocc'], 'Bilateral dorsal-stream damage (watershed MCA/PCA): simultanagnosia, optic ataxia, oculomotor apraxia.'],
  ['Anton syndrome', ['anton', 'hh'], ['ba17', 'calc', 'cuneus', 'lingual', 'latocc'], 'Bilateral occipital (PCA) infarcts: cortical blindness with confabulated vision and denial.'],
  ['Kluver-Bucy syndrome', ['klu', 'agn'], ['amygdala', 'temporal_pole', 'amyg_bla'], 'Bilateral amygdala and anterior temporal damage (HSV encephalitis): placidity, hyperorality, hypersexuality, visual agnosia.'],
  ['Wernicke-Korsakoff syndrome', ['amnesia', 'confab', 'ino'], ['mammillary', 'th_md', 'th_an', 'fornix'], 'Thiamine deficiency: mammillary bodies, anterior and mediodorsal thalamus (Papez circuit) and periaqueductal region; ophthalmoplegia, ataxia, confusion then amnesia.'],
  ['Broca aphasia (left inferior frontal)', ['aph_b'], ['ifg_tri', 'ifg_op', 'ba44', 'ba45'], 'Dominant BA 44/45, superior-division MCA: effortful agrammatic speech, intact comprehension, impaired repetition; often with right face/arm weakness.'],
  ['Wernicke aphasia (left posterior superior temporal)', ['aph_w', 'quad_s'], ['stg', 'ba22', 'ba42', 'optic_rad'], 'Dominant posterior BA 22, inferior-division MCA: fluent neologistic speech, poor comprehension; superior quadrantanopia if Meyer loop involved.'],
  ['Conduction aphasia (arcuate fasciculus / SMG)', ['aph_c'], ['arcuate', 'smg', 'ba40'], 'Disconnection of Wernicke from Broca area: repetition disproportionately impaired.'],
  ['Global aphasia (large left MCA)', ['aph_g', 'hemipar_c', 'hh'], ['mca', 'ifg_tri', 'stg', 'precentral'], 'Proximal left MCA occlusion: Broca plus Wernicke areas with right hemiparesis and hemisensory/visual loss.'],
  ['Right parietal neglect syndrome', ['neglect'], ['ba40', 'angular', 'smg', 'spl'], 'Right inferior parietal / TPJ (right MCA inferior division): left neglect, anosognosia, constructional apraxia.'],
  ['ACA infarct', ['leg_c', 'abulia'], ['aca', 'paracentral', 'medfg', 'cingulate', 'cc_body'], 'Medial frontal: leg > arm weakness, urinary incontinence (paracentral), abulia / transcortical motor aphasia (SMA, cingulate), callosal apraxia.'],
  ['MCA infarct (superior division)', ['hemipar_c', 'hemisens_c', 'aph_b'], ['mca', 'precentral', 'postcentral', 'ifg_tri'], 'Face and arm > leg weakness with sensory loss, gaze deviation toward the lesion, Broca aphasia if dominant.'],
  ['PCA infarct (occipital)', ['hh', 'alexia', 'agn'], ['pca', 'ba17', 'calc', 'cc_splenium', 'lingual', 'fusiform'], 'Contralateral homonymous hemianopia with macular sparing; left PCA + splenium = alexia without agraphia; fusiform = prosopagnosia / agnosia.'],
  ['Alexia without agraphia', ['alexia', 'hh'], ['cc_splenium', 'lingual', 'ba17', 'angular'], 'Left V1 plus splenium: visual input from the right hemisphere cannot reach the left angular gyrus.'],
  ['Prosopagnosia (fusiform face area)', ['prosop'], ['fusiform', 'ffa', 'lingual'], 'Right (or bilateral) fusiform gyrus: inability to recognise faces despite intact acuity and naming.'],
  ['Thalamic pain (Dejerine-Roussy) syndrome', ['hemisens_c', 'thalpain'], ['th_vpl', 'th_vpm', 'thalamus'], 'VPL/VPM infarct (thalamogeniculate, PCA): initial hemisensory loss, later central neuropathic pain and allodynia.'],
  ['Hemiballismus (subthalamic nucleus)', ['ballism'], ['stn', 'gpi'], 'Contralateral STN lacune: reduced drive on GPi leads to disinhibited thalamocortical output.'],
  ['Parkinsonism (nigrostriatal loss)', ['parkin'], ['sn', 'putamen', 'caudate'], 'Loss of substantia nigra pars compacta dopaminergic neurons: loss of direct-pathway facilitation of the motor loop.'],
  ['Pure motor lacune (posterior limb internal capsule)', ['hemipar_c', 'dysarth'], ['ic_post', 'ic_genu', 'cst'], 'Lenticulostriate lacune: equal face, arm and leg weakness without sensory, visual or cortical signs.'],
  ['Internal capsule / thalamocapsular stroke', ['hemipar_c', 'hemisens_c', 'hh'], ['ic_post', 'th_vpl', 'optic_rad'], 'Anterior choroidal artery: contralateral hemiplegia, hemisensory loss and hemianopia (large capsular territory).'],
  ['Optic nerve lesion', ['mono'], ['cn2', 'retina'], 'Prechiasmal: monocular visual loss with afferent pupillary defect (optic neuritis, ischaemia).'],
  ['Optic chiasm lesion (pituitary adenoma)', ['bitemp'], ['chiasm', 'pit_ant', 'infundibulum'], 'Crossing nasal retinal fibres compressed from below: upper temporal fields lost first.'],
  ['Optic tract / LGN lesion', ['hh'], ['optic_tract', 'th_lgn', 'optic_rad'], 'Contralateral homonymous hemianopia (incongruous); LGN has dual blood supply (anterior choroidal and lateral choroidal).'],
  ['Meyer loop lesion (temporal lobe)', ['quad_s'], ['optic_rad', 'temporal_horn', 'stg'], 'Inferior retinal fibres loop through the temporal lobe: contralateral superior quadrantanopia.'],
  ['Parietal optic radiation lesion', ['quad_i'], ['optic_rad', 'spl', 'angular'], 'Superior retinal fibres run through the parietal lobe: contralateral inferior quadrantanopia.'],
  ['Cerebellar hemisphere lesion', ['ataxia_i', 'dysarth', 'vert'], ['cb_hemi', 'dentate', 'scp'], 'Ipsilateral dysmetria, intention tremor, dysdiadochokinesia (double decussation), scanning speech.'],
  ['Cerebellar vermis / flocculonodular lesion', ['trunk', 'vert'], ['nodulus', 'cb_ant', 'flocculus', 'vest_nuc'], 'Midline: truncal ataxia, titubation, gait ataxia (e.g. medulloblastoma); flocculonodular: vestibular signs and nystagmus.']
];
/* vascular syndromes by artery: extra signs / syndromes, and territory structure sets (highlighted in 3D) */
Object.assign(SIGNS, { gaze_dev: 'Gaze deviation toward the lesion (eyes look at the lesion)', coma: 'Decreased consciousness / hypersomnolence', vis_hall: 'Peduncular hallucinosis / bilateral visual loss', cn6_c: 'Bilateral CN VI palsy / impaired horizontal gaze', hicc: 'Nystagmus, nausea and falls toward the lesion' });
const _sg = (n, add) => { const e = SYN.find(x => x[0] === n); if (e) add.forEach(g => { if (!e[1].includes(g)) e[1].push(g); }); };
_sg('MCA infarct (superior division)', ['gaze_dev']);
SYN.push(
  ['MCA infarct (inferior division)', ['aph_w', 'quad_s', 'neglect'], ['mca', 'stg', 'angular', 'smg', 'ba22', 'ba39', 'ba40', 'optic_rad'], 'Posterior temporal and inferior parietal cortex: Wernicke aphasia (dominant) or left neglect (non-dominant), contralateral superior quadrantanopia or hemianopia; little or no weakness.'],
  ['Lenticulostriate (lacunar) infarct', ['hemipar_c', 'dysarth'], ['lsa', 'putamen', 'caudate', 'ic_ant', 'ic_genu', 'ic_post', 'gp'], 'Small end-arteries off M1 supplying putamen, caudate, internal capsule: pure motor hemiparesis, ataxic hemiparesis or dysarthria-clumsy hand; lipohyalinosis from hypertension.'],
  ['Anterior choroidal artery (AChA) infarct', ['hemipar_c', 'hemisens_c', 'hh'], ['acha', 'ic_post', 'optic_tract', 'th_lgn', 'gpi', 'optic_rad'], 'Posterior limb of the internal capsule, optic tract / LGN and medial globus pallidus: contralateral hemiplegia, hemisensory loss and homonymous hemianopia (often sparing the horizontal meridian: quadruple sectoranopia).'],
  ['SCA infarct (superior cerebellar artery)', ['ataxia_i', 'dysarth', 'vert', 'pt_c', 'horner'], ['sca', 'cb_ant', 'dentate', 'scp', 'cb_hemi', 'stt'], 'Superior cerebellum and dentate: ipsilateral limb ataxia, dysarthria, vertigo; lateral pontine tegmentum: contralateral pain/temperature loss, ipsilateral Horner; hearing preserved.'],
  ['Basilar artery occlusion (mid-basilar)', ['quad', 'cn6_c', 'coma'], ['basilar', 'pons', 'cst', 'cn6_nuc', 'pprf', 'ml'], 'Bilateral pontine ischaemia: quadriparesis, bulbar paralysis, impaired horizontal gaze, reduced consciousness; preceded by vertigo and prodromal TIAs.'],
  ['Top-of-the-basilar syndrome', ['upgaze', 'coma', 'hh', 'amnesia', 'cn3'], ['basilar', 'pca', 'sca', 'midbrain', 'th_md', 'th_vpl', 'ba17', 'cn3_nuc'], 'Embolus to the basilar tip: midbrain (vertical gaze palsy, pupillary abnormalities, CN III, somnolence), thalamus (amnesia) and occipital lobes (hemianopia or cortical blindness).'],
  ['PICA / vertebral infarct: cerebellar PICA branch', ['ataxia_i', 'vert', 'trunk'], ['pica', 'cb_post', 'tonsil', 'cb_hemi', 'vest_nuc'], 'Medial PICA branch to the inferior vermis and tonsil: severe vertigo, truncal ataxia and nystagmus mimicking vestibular neuritis (HINTS exam), risk of tonsillar swelling and brainstem compression.'],
  ['Anterior spinal artery infarct (cord)', ['para', 'pt_bil', 'bladder'], ['asa', 'cord', 'cst', 'stt'], 'Watershed at T4-T8 (artery of Adamkiewicz T9-L2): sudden bilateral weakness and loss of pain/temperature below the lesion with preserved vibration/proprioception.']
);
const VASC = { 'ACA infarct': 'aca', 'MCA infarct (superior division)': 'mca', 'MCA infarct (inferior division)': 'mca', 'Global aphasia (large left MCA)': 'mca', 'PCA infarct (occipital)': 'pca', 'Lenticulostriate (lacunar) infarct': 'lsa', 'Pure motor lacune (posterior limb internal capsule)': 'lsa', 'Anterior choroidal artery (AChA) infarct': 'acha', 'Internal capsule / thalamocapsular stroke': 'acha', 'Lateral medullary (Wallenberg) syndrome': 'pica', 'PICA / vertebral infarct: cerebellar PICA branch': 'pica', 'Lateral pontine (AICA) syndrome': 'aica', 'SCA infarct (superior cerebellar artery)': 'sca', 'Basilar artery occlusion (mid-basilar)': 'basilar', 'Locked-in syndrome (ventral pons)': 'basilar', 'Top-of-the-basilar syndrome': 'topbas', 'Medial medullary (Dejerine) syndrome': 'asa', 'Anterior spinal artery infarct (cord)': 'asa', 'Anterior cord syndrome': 'asa', 'Thalamic pain (Dejerine-Roussy) syndrome': 'pca', 'Weber syndrome (ventral midbrain)': 'pca' };
const TERR = {
  aca: ['aca', 'heubner', 'paracentral', 'medfg', 'cingulate', 'cc_body', 'sfg', 'ba24', 'ba32'],
  mca: ['mca', 'precentral', 'postcentral', 'ifg_tri', 'ifg_op', 'mfg', 'stg', 'mtg', 'angular', 'smg', 'insula', 'ba44', 'ba45', 'ba22', 'ba39', 'ba40'],
  pca: ['pca', 'ba17', 'calc', 'cuneus', 'lingual', 'fusiform', 'cc_splenium', 'th_vpl', 'th_lgn', 'midbrain'],
  lsa: ['lsa', 'putamen', 'caudate', 'ic_ant', 'ic_genu', 'gp'],
  acha: ['acha', 'ic_post', 'optic_tract', 'th_lgn', 'gpi', 'hippocampus', 'choroid'],
  pica: ['pica', 'vertebral', 'medulla', 'cb_post', 'tonsil', 'sp5', 'stt', 'ambiguus', 'icp'],
  aica: ['aica', 'pons', 'mcp', 'flocculus', 'cn7', 'cn8', 'sp5'],
  sca: ['sca', 'cb_ant', 'dentate', 'scp', 'cb_hemi', 'midbrain'],
  basilar: ['basilar', 'pons', 'pca', 'sca', 'aica', 'cst'],
  topbas: ['basilar', 'pca', 'sca', 'midbrain', 'thalamus', 'ba17', 'cn3_nuc'],
  asa: ['asa', 'pyramid', 'ml', 'cn12_nuc', 'cord', 'cst']
};
const TERRN = { aca: 'ACA territory', mca: 'MCA territory', pca: 'PCA territory', lsa: 'Lenticulostriate territory', acha: 'Anterior choroidal territory', pica: 'PICA territory', aica: 'AICA territory', sca: 'SCA territory', basilar: 'Basilar territory', topbas: 'Top-of-basilar territory', asa: 'Anterior spinal territory' };
let _syn = null;
function getSyn() {
  if (_syn) return _syn;
  return _syn = SYN.map(s => { const t = VASC[s[0]], base = s[2].filter(k => R[k] && CENT[k]); return { n: s[0], sg: s[1], t, ids: base, terr: t ? TERR[t].filter(k => R[k] && CENT[k]) : [], x: s[3] }; });
}
const HL = 0xff5a2e, HT = 0xffb04a;
function showSyn(s) { // lesion structures bright, whole arterial territory amber
  const les = new Set(s.ids), all = new Set(s.ids.concat(s.terr));
  try { CB.setPalette(id => les.has(id) ? HL : all.has(id) ? HT : null, [[HL, 'Lesion site']].concat(s.t ? [[HT, TERRN[s.t]]] : [])); } catch (e) {}
  mark(s.ids); const t = s.ids.find(k => CENT[k]) || s.terr.find(k => CENT[k]); if (t) look(t, 3.8);
}
function localiser() {
  const sel = new Set(); let vasc = false;
  const used = getSyn();
  function rank() {
    const n = sel.size, box = body.querySelector('#res'); if (!n) { box.innerHTML = '<p class="st-t">Tick the findings on examination.</p>'; unmark(); return; }
    const sc = used.filter(s => !vasc || s.t).map(s => { const m = s.sg.filter(g => sel.has(g)).length; return { s, m, v: m ? (m / s.sg.length) * 0.6 + (m / n) * 0.4 : 0 }; }).filter(o => o.m).sort((a, b) => b.v - a.v).slice(0, 5);
    if (!sc.length) { box.innerHTML = '<p class="st-t">No syndrome in the table matches. Re-check laterality and combine signs.</p>'; unmark(); return; }
    box.innerHTML = '<h5 style="color:var(--cy);font:600 12px var(--mono)">CANDIDATE LESIONS</h5>' + sc.map((o, i) => `<div class="st-c" style="min-height:0"><button class="b sm" data-i="${i}" type="button" style="height:auto;padding:4px 8px;white-space:normal;text-align:left">${esc(o.s.n)}</button><div class="st-bar"><i style="width:${Math.round(o.v * 100)}%"></i></div><p class="st-s">${o.m}/${o.s.sg.length} signs · ${Math.round(o.v * 100)}% match${o.s.t ? ' · ' + esc(TERRN[o.s.t]) : ''}</p><p class="st-t">${esc(o.s.x)}</p></div>`).join('');
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => showSyn(sc[+b.dataset.i].s));
    showSyn(sc[0].s);
  }
  body.innerHTML = `<p class="st-t">Tick the signs. Candidate sites are ranked; the lesion is red and, for vascular syndromes, the whole arterial territory is amber in 3D. Signs are relative to the lesion side.</p><div class="st-r"><button class="b sm" id="clr" type="button">Clear all</button><button class="b sm" id="vas" type="button" aria-pressed="false">Vascular only: off</button></div><div id="res"></div><div id="sg" style="max-height:34vh;overflow:auto;border-top:1px solid var(--line);margin-top:8px;padding-top:6px"></div>`;
  $('sg').innerHTML = Object.keys(SIGNS).map(k => `<label class="st-sg"><input type="checkbox" data-s="${k}"><span>${esc(SIGNS[k])}</span></label>`).join('');
  $('sg').addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; e.target.checked ? sel.add(k) : sel.delete(k); rank(); });
  $('clr').onclick = () => { sel.clear(); body.querySelectorAll('[data-s]').forEach(c => c.checked = false); rank(); };
  $('vas').onclick = () => { vasc = !vasc; $('vas').textContent = 'Vascular only: ' + (vasc ? 'on' : 'off'); $('vas').setAttribute('aria-pressed', vasc); rank(); };
  cleanup = () => { try { CB.setPalette(null); } catch (e) {} };
  rank();
}

/* ---------- 4b. Timed exam: find-it, name-it, pathway order, lesion ---------- */
function exam() {
  const N = 10, PER = 40; let qs = [], qi = 0, left = PER * N, iv = null, ended = false, cur_ = null;
  const fmt = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const stepsOf = p => (p.steps || []).filter(s => s.t);
  function mk() {
    const T = rnd(['find', 'name', 'order', 'lesion', 'find', 'name']);
    if (T === 'order') { const ps = (CB.PW || []).filter(p => stepsOf(p).length >= 5); if (ps.length) { const p = rnd(ps), st_ = stepsOf(p), n = Math.min(5, st_.length), i0 = Math.floor(Math.random() * (st_.length - n + 1)), win = st_.slice(i0, i0 + n).map(s => s.t); return { T, p, win, ans: win.slice(), ids: [] }; } }
    if (T === 'lesion') { const sy = getSyn().filter(s => s.sg.length >= 1 && s.ids.length), s = rnd(sy), d = shuffle(sy.filter(x => x.n !== s.n)).slice(0, 3); return { T, s, opts: shuffle([s].concat(d)), ids: s.ids }; }
    const pl = pool(), t = rnd(pl); if (!t) return mk();
    if (T === 'name') { let d = meshIds().filter(k => k !== t && R[k].c === R[t].c && R[k].n !== R[t].n); if (d.length < 3) d = d.concat(meshIds().filter(k => k !== t)); return { T, t, opts: shuffle([t].concat(shuffle(d).slice(0, 3))), ids: [t] }; }
    return { T: 'find', t, ids: [t] };
  }
  qs = Array.from({ length: N }, mk);
  function ans(ok, userTxt, correctTxt) { const q = qs[qi]; if (q.done) return; q.done = true; q.ok = ok; q.user = userTxt; q.correct = correctTxt; flash(ok); mark(q.ids); const t = q.ids.find(k => CENT[k]); if (t && q.T !== 'order') look(t, 3.4); body.querySelector('#fbk').innerHTML = `<p class="st-t ${ok ? 'good' : 'bad'}">${ok ? 'Correct.' : 'Answer: <b>' + esc(correctTxt) + '</b>'}</p><div class="st-r"><button class="b sm" id="nx" type="button">${qi + 1 >= N ? 'Finish' : 'Next'}</button></div>`; $('nx').onclick = next; }
  function next() { if (qs[qi] && !qs[qi].done) { qs[qi].done = true; qs[qi].ok = false; qs[qi].user = '(skipped)'; qs[qi].correct = qLabel(qs[qi]); } if (qi + 1 >= N) return end(); qi++; draw(); }
  const qLabel = q => q.T === 'order' ? q.ans.join(' → ') : q.T === 'lesion' ? q.s.n : nm(q.t);
  function head() { return `<div class="st-s" style="display:flex;justify-content:space-between"><span>Question ${qi + 1}/${N}</span><span id="tm">${fmt(left)}</span></div>`; }
  function draw() {
    const q = qs[qi]; unmark(); q.done = false; cur_ = q;
    let h = head();
    if (q.T === 'find') { if (isDeep(q.t) && !CB.S.deep) CB.setDeep(true); h += `<p class="st-q">Find it: click the <b style="color:var(--cy)">${esc(nm(q.t))}</b></p>`; }
    else if (q.T === 'name') { unmark(); mark(q.t); look(q.t, 3.4); h += `<p class="st-q">Name the highlighted structure</p>` + q.opts.map(k => `<button class="b st-o" data-k="${k}" type="button">${esc(nm(k))}</button>`).join(''); }
    else if (q.T === 'lesion') { h += `<p class="st-q">Which lesion fits?</p><p class="st-t">${q.s.sg.map(g => esc(SIGNS[g])).join('; ')}.</p>` + q.opts.map(s => `<button class="b st-o" data-n="${esc(s.n)}" type="button">${esc(s.n)}</button>`).join(''); }
    else { q.pick = []; q.sh = shuffle(q.win); h += `<p class="st-q">Put these steps of <b>${esc(q.p.name)}</b> in order</p><p class="st-s">Tap the steps in sequence.</p><div id="ordl">${q.sh.map((t, i) => `<button class="b st-o" data-i="${i}" type="button">${esc(t)}</button>`).join('')}</div><div id="ordp" class="st-s"></div>`; }
    body.querySelector('#qa').innerHTML = h + '<div id="fbk"></div><div class="st-r"><button class="b sm" id="skp" type="button">Skip</button></div>';
    $('skp').onclick = () => next();
    if (q.T === 'name') body.querySelectorAll('.st-o').forEach(b => b.onclick = () => { if (q.done) return; const ok = b.dataset.k === q.t; b.classList.add(ok ? 'ok' : 'bad'); body.querySelector(`.st-o[data-k="${q.t}"]`).classList.add('ok'); ans(ok, nm(b.dataset.k), nm(q.t)); });
    if (q.T === 'lesion') body.querySelectorAll('.st-o').forEach(b => b.onclick = () => { if (q.done) return; const ok = b.dataset.n === q.s.n; b.classList.add(ok ? 'ok' : 'bad'); body.querySelectorAll('.st-o').forEach(x => { if (x.dataset.n === q.s.n) x.classList.add('ok'); }); showSyn(q.s); ans(ok, b.dataset.n, q.s.n); });
    if (q.T === 'order') body.querySelectorAll('#ordl .st-o').forEach(b => b.onclick = () => { if (q.done || b.disabled) return; b.disabled = true; b.classList.add('ok'); q.pick.push(q.sh[+b.dataset.i]); $('ordp').textContent = q.pick.map((t, i) => (i + 1) + '. ' + t).join('  '); if (q.pick.length === q.win.length) { const ok = q.pick.every((t, i) => t === q.ans[i]); ans(ok, q.pick.join(' → '), q.ans.join(' → ')); } });
  }
  function end() {
    if (ended) return; ended = true; clearInterval(iv); unmark(); const ok = qs.filter(q => q.ok).length, pct = Math.round(100 * ok / N), used_ = PER * N - left;
    st.ex = st.ex || { n: 0, best: 0 }; st.ex.n++; st.ex.best = Math.max(st.ex.best, pct); save();
    cur_ = null;
    body.querySelector('#qa').innerHTML = `<p class="st-q">Exam complete: ${ok}/${N} (${pct}%)</p><p class="st-s">Time ${fmt(used_)} · best ${st.ex.best}%</p>` + qs.map((q, i) => `<div class="st-c" style="min-height:0"><p class="st-s">${i + 1}. ${q.T === 'find' ? 'Find it' : q.T === 'name' ? 'Name it' : q.T === 'order' ? 'Pathway order' : 'Lesion'} · <b class="${q.ok ? 'good' : 'bad'}">${q.ok ? 'correct' : 'wrong'}</b></p><p class="st-t">${q.T === 'lesion' ? esc(q.s.sg.map(g => SIGNS[g]).join('; ')) + '<br>' : ''}${q.ok ? esc(q.correct) : 'Your answer: ' + esc(q.user || '-') + '<br>Correct: <b>' + esc(q.correct || qLabel(q)) + '</b>'}</p>${q.ids.some(k => CENT[k]) ? `<button class="b sm" data-r="${i}" type="button">Show in 3D</button>` : ''}</div>`).join('') + '<div class="st-r"><button class="b" id="again" type="button">New exam</button></div>';
    body.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const q = qs[+b.dataset.r]; if (q.s) showSyn(q.s); else { mark(q.ids); look(q.ids.find(k => CENT[k]), 3.4); } });
    $('again').onclick = () => exam();
  }
  body.innerHTML = `<p class="st-t">Timed exam: ${N} mixed questions (find it, name it, pathway order, lesion) in ${fmt(PER * N)}. A full review follows.</p>${filterUI(true)}<div id="qa"><div class="st-r"><button class="b" id="go" type="button">Start exam</button></div></div>`;
  bindFilters(() => exam());
  $('go').onclick = () => { iv = setInterval(() => { left--; const t = $('tm'); if (t) t.textContent = fmt(left); if (left <= 0) end(); }, 1000); draw(); };
  pickFn = id => { const q = cur_; if (!q || q.T !== 'find' || q.done) return !!q; if (!id) return true; ans(id === q.t, nm(id), nm(q.t)); return true; };
  cleanup = () => { clearInterval(iv); try { CB.setPalette(null); } catch (e) {} };
}

/* ---------- 5. Clinical cases ---------- */
function cases() {
  const C = (window.CASES || []).map((c, i) => ({ c, i })); let k = null, done = false;
  function next() {
    if (!C.length) { body.innerHTML = '<p class="st-t">No cases available.</p>'; return; }
    const o = C.filter(x => x !== k); k = rnd(o.length ? o : C); done = false; unmark(); const c = k.c;
    body.querySelector('#qa').innerHTML = `<p class="st-s">Case ${k.i + 1} of ${C.length}</p><p class="st-t">${esc(c.v)}</p><p class="st-q">${esc(c.q)}</p><p class="st-t">Click the structure on the model where you think the lesion is, or show the options.</p><div class="st-r"><button class="b sm" id="opt" type="button">Show options</button><button class="b sm" id="rv" type="button">Reveal</button></div><div id="op"></div><div id="fb"></div>`;
    $('rv').onclick = () => reveal(null);
    $('opt').onclick = () => { $('op').innerHTML = c.o.map((t, j) => `<button class="b st-o" data-j="${j}" type="button">${esc(t)}</button>`).join(''); $('op').querySelectorAll('.st-o').forEach(b => b.onclick = () => { reveal(+b.dataset.j === c.a ? 'ok' : 'bad', +b.dataset.j); }); };
  }
  function reveal(res, j) {
    if (done) return; done = true; const c = k.c, ids = (c.r || []).filter(x => CENT[x]);
    if (res) score('cs', res === 'ok'); else if (res === null) {}
    mark(ids); if (ids[0]) look(ids[0], 3.6); flash(res !== 'bad');
    if ($('op').children.length) $('op').querySelectorAll('.st-o').forEach(b => { if (+b.dataset.j === c.a) b.classList.add('ok'); else if (+b.dataset.j === j) b.classList.add('bad'); });
    $('fb').innerHTML = `<p class="st-t ${res === 'bad' ? 'bad' : 'good'}"><b>Answer: ${esc(c.o[c.a])}</b></p><p class="st-t">${esc(c.x)}</p><p class="st-s">Highlighted: ${ids.map(nm).map(esc).join(', ')}</p><div class="st-r"><button class="b sm" id="nx" type="button">Next case</button></div>`; $('nx').onclick = next;
  }
  body.innerHTML = '<div id="qa"></div>';
  pickFn = id => {
    if (!k || done) return false; if (!id) return true; const ids = k.c.r || [], ok = ids.includes(id) || (R[id] && (R[id].rel || []).some(r => ids.includes(r)) && false);
    done = true; score('cs', ok); flash(ok); mark(ids, ok ? null : id); if (ids.find(x => CENT[x])) look(ids.find(x => CENT[x]), 3.6);
    $('fb').innerHTML = `<p class="st-t ${ok ? 'good' : 'bad'}">${ok ? 'Correct location.' : 'You clicked ' + esc(nm(id)) + '; the highlighted structures are the answer.'}</p><p class="st-t"><b>${esc(k.c.o[k.c.a])}</b></p><p class="st-t">${esc(k.c.x)}</p><div class="st-r"><button class="b sm" id="nx" type="button">Next case</button></div>`; $('nx').onclick = next; return true;
  };
  next();
}

/* ---------- 6. Blank-label self-test ---------- */
function blank() {
  let seen = new Set(), last = null;
  const lb = $('labels'); if (lb) lb.style.visibility = 'hidden';
  body.innerHTML = `<p class="st-t">All labels are hidden. Hover any structure to see "?", then click it and say its name before it is revealed. Tell the tool whether you knew it.</p><div id="bl"><p class="st-t">Click a structure.</p></div><div class="st-s" id="bs"></div>`;
  const upd = () => { $('bs').textContent = `Session ${st.bl.ok}/${st.bl.n} knew it · ${seen.size} structures tried`; };
  pickFn = id => {
    if (!id) return true; last = id; mark(id);
    $('bl').innerHTML = `<div class="st-c"><p class="st-q">${esc(nm(id))}</p><p class="st-s">${esc(CATS[R[id].c] || '')}</p><p class="st-t">${esc(R[id].d || '')}</p></div><div class="st-r"><button class="b" id="kn" type="button">I knew it</button><button class="b" id="dk" type="button">I did not</button></div>`;
    const done = ok => { if (!seen.has(id)) { seen.add(id); score('bl', ok); } upd(); $('bl').innerHTML = '<p class="st-t">Click another structure.</p>'; unmark(); };
    $('kn').onclick = () => done(true); $('dk').onclick = () => done(false); return true;
  };
  const mv = e => {
    if (cur !== 'blank' || e.target.closest && e.target.closest('.pn,#dock,#side,button')) { tip.style.display = 'none'; return; }
    const id = CB.pickAt(e.clientX, e.clientY); if (id && R[id]) { tip.textContent = '?'; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.style.display = 'block'; CB.hlSet(2, [[id, 200]]); } else { tip.style.display = 'none'; CB.hlSet(2, []); }
  };
  let busy = 0; const mvT = e => { const t = performance.now(); if (t - busy < 70) return; busy = t; mv(e); };
  document.addEventListener('pointermove', mvT); cleanup = () => { document.removeEventListener('pointermove', mvT); CB.hlSet(2, []); }; upd();
}

/* ---------- registration, panel UI ---------- */
CB.onPick.push((id, e) => pickFn ? !!pickFn(id, e) : false);
const TOOLS = [['find', 'Find it', '3D spot quiz', findIt], ['name', 'Name it', 'Multiple choice', nameIt], ['cards', 'Flashcards', 'Spaced repetition', flash_], ['lesion', 'Lesion localiser', 'Signs to site', localiser], ['exam', 'Timed exam', 'Mixed questions + review', exam], ['cases', 'Clinical cases', 'Click the lesion', cases], ['blank', 'Blank-label test', 'Hidden labels', blank]];
const TITLES = { find: 'FIND IT', name: 'NAME IT', cards: 'FLASHCARDS', lesion: 'LESION LOCALISER', exam: 'TIMED EXAM', cases: 'CLINICAL CASES', blank: 'BLANK-LABEL TEST' };
function launch(key) { const t = TOOLS.find(x => x[0] === key); open(key, TITLES[key], t[3]); }
function renderProg() {
  const p = $('st-prog'); if (!p) return; const pc = o => o.n ? Math.round(100 * o.ok / o.n) + '% (' + o.ok + '/' + o.n + ')' : '-';
  const learned = Object.values(st.cards).filter(c => c.b >= 4).length;
  p.innerHTML = `Find it ${pc(st.qs)} · Name it ${pc(st.nm)}<br>Cases ${pc(st.cs)} · Blank ${pc(st.bl)}<br>Streak ${st.streak} (best ${st.best}) · cards reviewed ${st.fl.rev}, mastered ${learned}`;
}
function mountPanel() {
  const sp = document.querySelector('#p-stu .scrollp'); if (!sp || $('st-tools')) return;
  const d = document.createElement('div'); d.id = 'st-tools';
  d.innerHTML = `<h5>Study tools</h5><p class="intro">Test yourself on the 3D model. Press Esc to close a tool.</p><div class="st-grid">${TOOLS.map(t => `<button class="b" data-tool="${t[0]}" type="button"><span><b>${t[1]}</b><br><small style="opacity:.7">${t[2]}</small></span></button>`).join('')}</div><div id="st-prog"></div><button class="b sm" id="st-reset" type="button">Reset progress</button>`;
  sp.prepend(d);
  d.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => launch(b.dataset.tool)));
  $('st-reset').onclick = () => { if (confirm('Reset all study progress?')) { st = { qs: { ok: 0, n: 0 }, nm: { ok: 0, n: 0 }, cs: { ok: 0, n: 0 }, bl: { ok: 0, n: 0 }, streak: 0, best: 0, cards: {}, fl: { rev: 0 } }; save(); renderProg(); } };
  renderProg();
}
CB.ready(() => { R = CB.R; CENT = CB.CENT; CATS = window.CATS || {}; mountPanel(); });
window.STUDY = { launch, close: () => close() };
})();
