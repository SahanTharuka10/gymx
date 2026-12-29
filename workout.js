'use strict';
/* Live workout session, rest timer, sound and screen wake lock. */

/* ---------- sound and vibration ---------- */

let audio = null;
function unlockAudio() {
  try {
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = new Ctx();
      /* Mix with the user's music instead of stopping it. */
      if (navigator.audioSession) navigator.audioSession.type = 'transient';
    }
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}

function chime(times = 1) {
  if (!S.restPrefs.sound || !audio || audio.state !== 'running') return;
  for (let i = 0; i < times; i++) {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.22;
    o.frequency.value = i === times - 1 && times > 1 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(at); o.stop(at + 0.2);
  }
}

const buzz = pattern => { if (S.restPrefs.vibrate && navigator.vibrate) navigator.vibrate(pattern); };

/* ---------- wake lock ---------- */

let wake = null;
async function keepAwake(on) {
  try {
    if (on && S.restPrefs.awake && 'wakeLock' in navigator && !wake && !document.hidden) {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    } else if (!on && wake) { await wake.release(); wake = null; }
  } catch { wake = null; }
}

/* ---------- rest timer ---------- */

const restSeconds = name => S.restPrefs.seconds || exInfo(name).rest;
const restLeft = () => S.rest ? Math.max(0, Math.ceil((S.rest.end - Date.now()) / 1000)) : 0;

function startRest(seconds, label = '') {
  unlockAudio();
  S.rest = { end: Date.now() + seconds * 1000, total: seconds, label };
  save();
  paintRestDock();
  speak('Rest ' + spokenTime(seconds) + '.');
}

function adjustRest(delta) {
  if (!S.rest) return;
  S.rest.end = Math.max(Date.now(), S.rest.end + delta * 1000);
  S.rest.total = Math.max(restLeft(), S.rest.total + delta, 1);
  save();
  tickRest();
}

function stopRest() {
  S.rest = null;
  save();
  paintRestDock();
}

function finishRest() {
  const late = Date.now() - S.rest.end, label = S.rest.label;
  stopRest();
  /* A timer that ran out long ago should not beep on reopening. */
  if (late > 30000) return;
  chime(3);
  buzz([200, 100, 200]);
  speak('Rest over. ' + (label || 'Start your next set.').replace(/^Next: /, ''));
  toast('Rest over. ' + (label || 'Start your next set.'));
  if (document.hidden) systemNotify('Rest over', label || 'Start your next set.', 'gymmate-rest', 'workout');
}

function paintRestDock() {
  const dock = $('restdock');
  if (!dock) return;
  if (!S.rest) { dock.hidden = true; dock.innerHTML = ''; document.body.classList.remove('resting'); return; }
  document.body.classList.add('resting');
  dock.hidden = false;
  dock.innerHTML = plate(restLeft() / S.rest.total, '', 'mini') +
    '<button class="rest-text" data-act="restFull" aria-label="Open rest timer"><b data-rest>' + clock(restLeft()) + '</b><span>' + esc(S.rest.label || 'Rest') + '</span></button>' +
    '<button class="chip" data-act="restAdjust" data-s="-15">−15</button><button class="chip" data-act="restAdjust" data-s="15">+15</button><button class="chip solid" data-act="restSkip">Skip</button>';
}

/* The stretching routine shares the full-screen style but not the rest timer. */
const closeRestFull = () => document.querySelector('#restfull:not(.stretching)')?.remove();

let warned = 0;
function tickRest() {
  if (!S.rest) { if (document.body.classList.contains('resting')) paintRestDock(); closeRestFull(); return; }
  if (Date.now() >= S.rest.end) { finishRest(); closeRestFull(); return; }
  if (restLeft() === 10 && S.rest.total > 20 && warned !== S.rest.end) { warned = S.rest.end; speak('Ten seconds.'); }
  const left = restLeft(), text = clock(left), pct = (S.rest.end - Date.now()) / 1000 / S.rest.total;
  document.querySelectorAll('[data-rest]').forEach(n => { n.textContent = text; });
  document.querySelectorAll('#restdock .plate, #restfull:not(.stretching) .plate').forEach(p => setPlate(p, pct));
}

function openRestFull() {
  if (!S.rest || $('restfull')) return;
  const el = document.createElement('div');
  el.id = 'restfull';
  el.innerHTML = '<button class="round" data-act="restClose" aria-label="Close rest timer">' + icon('down') + '</button>' +
    plate((S.rest.end - Date.now()) / 1000 / S.rest.total, '<b data-rest>' + clock(restLeft()) + '</b><span>rest</span>', 'huge') +
    '<p>' + esc(S.rest.label || 'Breathe slowly and get ready.') + '</p>' +
    '<div class="rest-actions"><button class="btn ghost" data-act="restAdjust" data-s="-15">−15 s</button><button class="btn primary" data-act="restSkip">Skip rest</button><button class="btn ghost" data-act="restAdjust" data-s="15">+15 s</button></div>';
  document.body.appendChild(el);
}

/* ---------- session ---------- */

const session = () => S.draft;

function newSession(name, list) {
  return {
    id: uid(), name, date: today(), started: Date.now(),
    ex: list.map(([n, sets, lo, hi]) => ({ name: n, lo, hi, sets: Array.from({ length: sets }, () => ({ weight: 0, reps: 0, done: false })) }))
  };
}

async function beginWorkout(name, list) {
  unlockAudio();
  if (S.draft) {
    if (S.draft.name === name) { go('workout'); return; }
    if (!await ask('Replace workout?', 'Your unfinished ' + S.draft.name + ' workout will be discarded.', 'Replace it', true)) return;
  }
  S.draft = newSession(name, list);
  S.rest = null;
  save();
  go('workout');
  speak(name.replace(/ ([AB])$/, ' day $1') + '. Let’s go.');
}

function setValue(i, j, field, value) {
  const t = S.draft.ex[i].sets[j];
  t[field] = field === 'weight' ? fromInput(value) : Math.round(pos(value));
  if (field === 'reps' && !t.reps) t.done = false;
  save();
  paintSetRow(i, j);
  paintSessionProgress();
}

function toggleSet(i, j) {
  const e = S.draft.ex[i], t = e.sets[j];
  unlockAudio();
  if (!t.done) {
    const last = lastPerformance(e.name), prev = last && (last.sets[j] || last.sets.at(-1));
    const earlier = e.sets.slice(0, j).reverse().find(x => x.done);
    if (!t.reps) {
      const reps = earlier?.reps || prev?.reps;
      if (!reps) {
        toast(exInfo(e.name).seconds ? 'Enter the seconds you held first.' : 'Enter your reps first.');
        document.querySelector('[data-set="' + i + '-' + j + '"] [data-field="reps"]')?.focus();
        return;
      }
      t.reps = reps;
    }
    if (!t.weight && loadKind(e.name) !== 'body') t.weight = earlier?.weight || prev?.weight || 0;
  }
  t.done = !t.done;
  if (t.done) buzz(40);
  save();
  paintSetRow(i, j);
  paintSessionProgress();
  const record = t.done && checkRecord(e, t);
  if (t.done && S.restPrefs.auto) {
    const next = e.sets.findIndex(x => !x.done);
    const following = S.draft.ex.slice(i + 1).find(x => x.sets.some(s => !s.done));
    if (next >= 0) startRest(restSeconds(e.name), 'Next: ' + e.name + ', set ' + (next + 1));
    else if (following) startRest(restSeconds(e.name), 'Next: ' + following.name);
  }
  if (record) speak('New personal record. Well done.', true);
}

function paintSetRow(i, j) {
  const row = document.querySelector('[data-set="' + i + '-' + j + '"]');
  if (!row) return;
  const t = S.draft.ex[i].sets[j];
  row.classList.toggle('done', t.done);
  row.querySelector('.tick').setAttribute('aria-pressed', t.done);
  const w = row.querySelector('[data-field="weight"]'), r = row.querySelector('[data-field="reps"]');
  if (w && document.activeElement !== w) w.value = t.weight ? toDisplay(t.weight) : '';
  if (document.activeElement !== r) r.value = t.reps || '';
}

function paintSessionProgress() {
  const w = S.draft;
  if (!w) return;
  const done = doneSets(w), all = totalSets(w);
  const set = (sel, text) => { const n = document.querySelector(sel); if (n) n.textContent = text; };
  set('[data-done-sets]', done + ' of ' + all);
  set('[data-volume]', Math.round(toDisplay(volume(w))).toLocaleString('en-US'));
  const f = document.querySelector('[data-session-bar]');
  if (f) f.style.width = (all ? done / all * 100 : 0) + '%';
  w.ex.forEach((e, i) => document.querySelector('[data-exercise="' + i + '"]')?.classList.toggle('complete', e.sets.length > 0 && e.sets.every(t => t.done)));
}

function finishWorkout() {
  const w = S.draft;
  if (!w || !doneSets(w)) { toast('Tick off at least one set before finishing.'); return; }
  w.ended = Date.now();
  /* A workout left open overnight should not report a huge duration. */
  if (w.started && w.ended - w.started > 4 * 3600000) w.started = w.ended - planMinutes(w.ex.map(e => [e.name, e.sets.length])) * 60000;
  S.workouts.push(w);
  S.draft = null;
  S.rest = null;
  if (!save()) { S.workouts.pop(); S.draft = w; return; }
  keepAwake(false);
  paintRestDock();
  const fresh = newBests(w);
  chime(3);
  const minutes = Math.max(1, Math.round((w.ended - (w.started || w.ended)) / 60000));
  /* Replace the workout in history and draw now, so the summary stays open. */
  history.replaceState(null, '', '#/today');
  render();
  openSheet('Workout saved', '<div class="done-head">' + plate(doneSets(w) / totalSets(w), icon('check'), 'big tone-' + toneOf(w.name)) + '<h3>' + esc(w.name) + ' complete</h3></div>' +
    '<div class="stats3"><div><b>' + minutes + '</b><span>' + (minutes === 1 ? 'minute' : 'minutes') + '</span></div><div><b>' + doneSets(w) + '</b><span>' + (doneSets(w) === 1 ? 'set' : 'sets') + '</span></div><div><b>' + Math.round(toDisplay(volume(w))).toLocaleString('en-US') + '</b><span>' + unit() + ' lifted</span></div></div>' +
    (fresh.length ? '<h4>New personal bests</h4><ul class="rows">' + fresh.map(n => '<li>' + icon('trophy') + '<span>' + esc(n.name) + '</span><b>' + n.text + '</b></li>').join('') + '</ul>' : '') +
    '<button class="btn primary block" data-act="share" data-id="' + esc(w.id) + '">Share workout card</button><button class="btn ghost block" data-act="closeSheet">Done</button>');
  speak('Workout complete.' + (fresh.length ? ' ' + plural(fresh.length, 'new personal best') + '.' : ''));
}

async function discardWorkout() {
  if (!await ask('Discard workout?', 'The sets you logged in this session will be lost.', 'Discard workout', true)) return;
  S.draft = null;
  S.rest = null;
  save();
  keepAwake(false);
  paintRestDock();
  go('train');
}

const toneOf = name => { const i = PLAN_NAMES.indexOf(name); return i < 0 ? 'custom' : PLAN_META[i].tone; };
