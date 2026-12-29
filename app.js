'use strict';
/* Router, actions, live updates and service worker. */

const TABS = [['today', 'home', 'Today'], ['train', 'train', 'Train'], ['food', 'food', 'Food'], ['progress', 'chart', 'Progress'], ['more', 'more', 'More']];
const TAB_OF = { today: 'today', train: 'train', plan: 'train', exercise: 'train', builder: 'train', food: 'food', progress: 'progress', history: 'progress', more: 'more', recovery: 'more', reminders: 'more', schedule: 'more', goals: 'more', settings: 'more', coach: 'more', insights: 'progress', records: 'progress', setup: 'more' };

function route() {
  const [name = 'today', ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  let arg = rest.join('/');
  try { arg = decodeURIComponent(arg); } catch { arg = ''; }
  return { name: name || 'today', arg };
}

let depth = 0;
function go(to) {
  closeSheet();
  if (location.hash === '#/' + to) { render(); return; }
  depth++;
  location.hash = '/' + to;
}

function applyTheme() {
  document.documentElement.dataset.theme = S.profile.dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = S.profile.dark ? '#121418' : '#f4f3ef';
}

let shown = '';
function render() {
  applyTheme();
  let { name, arg } = route();
  if (!S.profile.onboarded) name = 'welcome';
  const screens = {
    today: screenToday, train: screenTrain, food: screenFood, progress: screenProgress, more: screenMore,
    plan: () => screenPlan(Math.min(PLANS.length - 1, Math.max(0, parseInt(arg, 10) || 0))), exercise: () => screenExercise(arg), builder: screenBuilder,
    workout: screenWorkout, recovery: screenRecovery, reminders: screenReminders, schedule: screenSchedule,
    goals: screenGoals, history: screenHistory, settings: screenSettings, coach: screenCoach, welcome: screenWelcome, insights: screenInsights, records: screenRecords, setup: screenSetup
  };
  if (!screens[name]) name = 'today';
  const key = name + '/' + arg, moved = key !== shown, y = window.scrollY;
  shown = key;
  $('app').innerHTML = screens[name]();
  document.body.dataset.screen = name;
  const bare = name === 'workout' || name === 'welcome' || name === 'setup';
  $('tabs').hidden = bare;
  $('tabs').innerHTML = TABS.map(([to, ic, label]) => '<button data-act="tab" data-to="' + to + '" aria-current="' + (TAB_OF[name] === to ? 'page' : 'false') + '">' + icon(ic) + '<span>' + label + '</span></button>').join('');
  window.scrollTo(0, moved ? 0 : y);
  /* A running workout stays one tap away from every screen. */
  const pill = $('livepill');
  pill.hidden = !S.draft || bare || name === 'today';
  if (!pill.hidden) pill.innerHTML = icon('play') + '<span>' + esc(S.draft.name) + ' in progress</span><b data-elapsed>' + clock((Date.now() - (S.draft.started || Date.now())) / 1000) + '</b>';
  keepAwake(name === 'workout' && !!S.draft);
  paintRestDock();
}

function commit(message) {
  if (!save()) return false;
  render();
  if (message) toast(message);
  return true;
}

/* ---------- photos, weight, meals ---------- */

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), image = new Image();
    image.onload = () => {
      const c = document.createElement('canvas'), scale = Math.min(1, 720 / Math.max(image.width, image.height));
      c.width = Math.round(image.width * scale); c.height = Math.round(image.height * scale);
      c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
    image.src = url;
  });
}

function logWeight(kg, extra = {}) {
  S.metrics = S.metrics.filter(m => !(m.date === today() && !m.waist && !m.chest && !m.fat));
  S.metrics.push({ date: today(), weight: kg, waist: 0, chest: 0, fat: 0, ...extra });
  S.profile.weight = +kg.toFixed(2);
}

function addFood(entry) {
  const now = new Date();
  S.foods.push({ id: uid(), date: today(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()), ...entry });
  closeSheet();
  commit(entry.name + ' added.');
}

let portion = 1;
function portionBody(f) {
  return '<div class="sheetphoto">' + img(f.photo, 'card') + '</div><p class="soft">Per ' + f.serving + '</p>' +
    '<div class="stepper"><button class="round" data-act="portion" data-d="-0.5" data-key="' + f.key + '" aria-label="Less">' + icon('minus') + '</button><b id="portion">' + portion + ' × ' + f.serving + '</b><button class="round" data-act="portion" data-d="0.5" data-key="' + f.key + '" aria-label="More">' + icon('plus') + '</button></div>' +
    '<div class="stats3" id="portionStats">' + portionStats(f) + '</div>' + btn('Add to diary', 'addPortion', 'primary block', 'data-key="' + f.key + '"');
}
const portionStats = f => '<div><b>' + Math.round(f.cal * portion) + '</b><span>kcal</span></div><div><b>' + Math.round(f.protein * portion) + '</b><span>g protein</span></div><div><b>' + Math.round(f.carbs * portion) + '</b><span>g carbs</span></div>';

/* ---------- stretching routine ---------- */

let stretch = null;
function stretchPaint() {
  const el = $('restfull'), s = STRETCHES[stretch.i];
  el.innerHTML = '<button class="round" data-act="stretchStop" aria-label="Stop stretching">' + icon('close') + '</button>' +
    plate(1, '<b data-stretch>' + clock(s[1]) + '</b><span>' + (stretch.i + 1) + ' of ' + STRETCHES.length + '</span>', 'huge tone-rest') +
    '<h2>' + s[0] + '</h2><p>' + s[2] + '</p><div class="rest-actions">' + btn(stretch.i === STRETCHES.length - 1 ? 'Finish' : 'Next stretch', 'stretchNext', 'primary') + '</div>';
}
function stretchStart() {
  unlockAudio();
  if ($('restfull')) $('restfull').remove();
  const el = document.createElement('div');
  el.id = 'restfull';
  el.className = 'stretching';
  document.body.appendChild(el);
  stretch = { i: 0, end: Date.now() + STRETCHES[0][1] * 1000 };
  stretchPaint();
  keepAwake(true);
}
function stretchNext() {
  if (!stretch) return;
  if (++stretch.i >= STRETCHES.length) { stretchStop(); toast('Stretching done. Nice work.'); return; }
  stretch.end = Date.now() + STRETCHES[stretch.i][1] * 1000;
  stretchPaint();
}
function stretchStop() {
  stretch = null;
  $('restfull')?.remove();
  keepAwake(route().name === 'workout');
}
function tickStretch() {
  if (!stretch) return;
  const left = (stretch.end - Date.now()) / 1000;
  if (left <= 0) { chime(2); buzz(150); stretchNext(); return; }
  const n = document.querySelector('[data-stretch]');
  if (n) n.textContent = clock(Math.ceil(left));
  setPlate(document.querySelector('#restfull .plate'), left / STRETCHES[stretch.i][1]);
}

/* ---------- actions ---------- */

const actions = {
  go: d => go(d.to),
  tab: d => { if (d.to === 'train') { ui.query = ''; ui.muscle = 'All'; } go(d.to); },
  back: d => { if (depth > 0) { depth--; history.back(); } else go(d.to); },
  closeSheet: () => closeSheet(),
  confirmYes: () => confirmResolve && confirmResolve(),
  exercise: d => go('exercise/' + encodeURIComponent(d.name)),
  howto: d => openSheet(d.name, demoOf(d.name) ? videoDemo(d.name) + formNotes(d.name)
    : formNotes(d.name) + '<a class="btn soft-btn block" href="' + searchVideos(d.name) + '" target="_blank" rel="noopener">' + icon('play') + 'Find videos on YouTube</a>'),
  playDemo: (d, el) => {
    const box = el.closest('.demo'), name = box.dataset.name, which = d.v === 'full' ? 'full' : 'quick';
    if (box.querySelector('iframe')?.dataset.v === which) return;
    if (!navigator.onLine) { toast('Videos need an internet connection.'); return; }
    const v = demoOf(name)[which], by = box.querySelector('.credit a');
    box.querySelector('.stage').innerHTML = playerFrame(name, which);
    box.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === which));
    by.href = youtubePage(v.id);
    by.textContent = v.by + ' on YouTube';
  },
  trainTab: d => { ui.trainTab = d.v; render(); },
  muscle: d => { ui.muscle = d.v; render(); },

  startPlan: d => beginWorkout(PLAN_NAMES[+d.i], planExercises(+d.i)),
  startCustom: d => { const c = S.custom[+d.i]; if (c) beginWorkout(c.name, c.ex.map(n => [n, 3, 8, 12])); },
  saveCustom: () => {
    const name = $('customName').value.trim(), list = [...document.querySelectorAll('[name="pick"]:checked')].map(x => x.value);
    if (!name || !list.length) { toast(!name ? 'Give your workout a name.' : 'Pick at least one exercise.'); return; }
    S.custom.push({ name, ex: list });
    ui.trainTab = 'mine';
    if (save()) { go('train'); toast('Workout saved.'); }
  },
  deleteCustom: async d => { if (await ask('Delete workout?', S.custom[+d.i].name + ' will be removed. Your history stays.', 'Delete', true)) { S.custom.splice(+d.i, 1); commit(); } },

  tick: d => toggleSet(+d.i, +d.j),
  addSet: d => { S.draft.ex[+d.i].sets.push({ weight: 0, reps: 0, done: false }); commit(); },
  removeSet: d => { S.draft.ex[+d.i].sets.pop(); commit(); },
  applyLoad: d => { const e = S.draft.ex[+d.i], a = loadAdvice(e); if (a.kg === undefined) return; e.sets.forEach(t => { if (!t.done) t.weight = a.kg; }); commit('Weight filled in.'); },
  addExerciseSheet: () => openSheet('Add an exercise', '<ul class="list">' + Object.keys(EXERCISES).map(n => '<li><button class="navrow" data-act="addExercise" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<span class="navtext"><b>' + esc(n) + '</b><small>' + EXERCISES[n].muscle + '</small></span>' + icon('plus', 'chev') + '</button></li>').join('') + '</ul>'),
  addExercise: d => { if (!S.draft) return; S.draft.ex.push(newSession('', [[d.name, 3, exInfo(d.name).seconds ? 30 : 8, exInfo(d.name).seconds ? 45 : 12]]).ex[0]); closeSheet(); commit(d.name + ' added.'); },
  finish: () => finishWorkout(),
  discard: () => discardWorkout(),

  restStart: d => startRest(restSeconds(d.name), d.name),
  restAdjust: d => adjustRest(+d.s),
  restSkip: () => { stopRest(); $('restfull')?.remove(); },
  restFull: () => openRestFull(),
  restClose: () => $('restfull')?.remove(),
  restPref: d => { S.restPrefs.seconds = +d.v; commit(); },
  restToggle: d => { S.restPrefs[d.k] = !S.restPrefs[d.k]; unlockAudio(); commit(); },
  testSound: () => { unlockAudio(); setTimeout(() => { if (!S.restPrefs.sound) toast('Turn sound on first.'); else { chime(3); toast('No sound? Check the silent switch and volume.'); } buzz([200, 100, 200]); }, 120); },
  restDay: () => { S.restOverride = S.restOverride === today() ? '' : today(); commit(S.restOverride ? 'Rest day set. Enjoy it.' : 'Training is back on for today.'); },
  stretchStart: () => stretchStart(),
  stretchNext: () => stretchNext(),
  stretchStop: () => stretchStop(),
  checkin: () => {
    const hours = Number($('sleepHours').value), fatigue = $('fatigue').value;
    if (!(hours > 0 && hours <= 24)) { toast('Enter the hours you slept, between 0 and 24.'); return; }
    S.sleep = S.sleep.filter(x => x.date !== today());
    S.sleep.push({ date: today(), hours, fatigue, advice: hours < 7 || fatigue === 'high' ? 'Consider a rest day or lighter training today.' : 'If you feel recovered, follow your planned session.' });
    commit('Check-in saved.');
  },
  adaptive: () => { S.adaptive.enabled = !S.adaptive.enabled; commit(); },

  water: d => {
    const ml = +d.ml, now = waterOn(today());
    if (ml < 0 && !now) return;
    S.water.push({ date: today(), ml: Math.max(ml, -now) });
    const reached = now < targets().water && now + ml >= targets().water;
    buzz(30);
    commit(reached ? 'Water goal reached.' : (ml > 0 ? ml + ' ml added.' : 'Removed ' + Math.min(now, -ml) + ' ml.'));
  },
  foodSheet: d => { const f = FOODS.find(x => x.key === d.key); portion = 1; openSheet(f.name, portionBody(f)); },
  portion: d => {
    const f = FOODS.find(x => x.key === d.key);
    portion = Math.min(6, Math.max(0.5, portion + Number(d.d)));
    $('portion').textContent = portion + ' × ' + f.serving;
    $('portionStats').innerHTML = portionStats(f);
  },
  addPortion: d => {
    const f = FOODS.find(x => x.key === d.key);
    addFood({ key: f.key, name: portion === 1 ? f.name : f.name + ' × ' + portion, cal: Math.round(f.cal * portion), protein: Math.round(f.protein * portion), carbs: Math.round(f.carbs * portion), fat: Math.round(f.fat * portion) });
  },
  mealSheet: () => openSheet('Enter a meal', field('Food or meal', 'mName', '', 'text', 'maxlength="80"') + '<div class="pair">' + field('Calories', 'mCal') + field('Protein, g', 'mProtein') + '</div><div class="pair">' + field('Carbs, g', 'mCarbs') + field('Fat, g', 'mFat') + '</div>' + btn('Add to diary', 'logMeal', 'primary block')),
  logMeal: () => {
    const name = $('mName').value.trim();
    if (!name) { toast('Give the meal a name.'); return; }
    addFood({ name, cal: pos($('mCal').value), protein: pos($('mProtein').value), carbs: pos($('mCarbs').value), fat: pos($('mFat').value) });
  },
  removeFood: d => { const i = S.foods.findIndex(f => f.id === d.id); if (i < 0) return; const [gone] = S.foods.splice(i, 1); if (commit()) toast(gone.name + ' removed.', { label: 'Undo', run: () => { S.foods.push(gone); commit(); } }); },

  weighSheet: () => openSheet('Log weight', field('Weight, ' + unit(), 'quickWeight', toDisplay(S.profile.weight), 'number', 'step="0.1" min="1"') + btn('Save weight', 'saveWeight', 'primary block')),
  saveWeight: () => { const kg = fromInput($('quickWeight').value); if (!kg) { toast('Enter a weight above zero.'); return; } logWeight(kg); closeSheet(); commit('Weight saved.'); },
  metricSheet: () => {
    const last = S.metrics.at(-1);
    openSheet('Log measurements', '<div class="pair">' + field('Weight, ' + unit(), 'mw', toDisplay(S.profile.weight), 'number', 'step="0.1"') + field('Waist, cm', 'mwa', last?.waist || '', 'number', 'step="0.1"') + '</div><div class="pair">' + field('Chest, cm', 'mc', '', 'number', 'step="0.1"') + field('Body fat, % (your estimate)', 'bf', '', 'number', 'step="0.1"') + '</div>' + btn('Save measurements', 'saveMetrics', 'primary block'));
  },
  saveMetrics: () => {
    const kg = fromInput($('mw').value);
    if (!kg) { toast('Enter a weight above zero.'); return; }
    logWeight(kg, { waist: pos($('mwa').value), chest: pos($('mc').value), fat: pos($('bf').value) });
    closeSheet();
    commit('Measurements saved.');
  },
  range: d => { ui.range = +d.v; render(); },
  deletePhoto: async d => {
    if (!await ask('Delete photo?', 'This progress photo will be removed from this phone for good.', 'Delete photo', true)) return;
    S.photos = S.photos.filter(p => p.id !== d.id);
    S.scans = S.scans.filter(p => p.id !== d.id);
    commit();
  },

  dayInfo: d => {
    const done = workoutsOn(d.d), plan = d.d === today() ? todayPlan() : planFor(d.d);
    openSheet(niceDate(d.d, { weekday: 'long', day: 'numeric', month: 'long' }), done.length
      ? '<ul class="rows">' + done.map(w => '<li><span>' + esc(w.name) + '</span><b>' + plural(doneSets(w), 'set') + '</b></li>').join('') + '</ul>'
      : '<p class="soft">' + (d.d < today() ? 'No workout logged.' : 'Planned: ' + PLAN_NAMES[plan] + '.') + '</p>' + (d.d >= today() && plan < REST_DAY ? goTo('View ' + PLAN_NAMES[plan], 'plan/' + plan, 'primary block') : ''));
  },
  month: d => { const m = ui.month || new Date(); ui.month = new Date(m.getFullYear(), m.getMonth() + Number(d.d), 1, 12); render(); },
  clearStart: () => { S.start = ''; commit(); },
  addGoal: () => { const n = $('goal').value.trim(); if (!n) { toast('Type your goal first.'); return; } S.goals.push({ name: n, done: false }); commit(); },
  toggleGoal: d => { S.goals[+d.i].done = !S.goals[+d.i].done; commit(); },
  deleteGoal: d => { const [gone] = S.goals.splice(+d.i, 1); if (commit()) toast('Goal removed.', { label: 'Undo', run: () => { S.goals.splice(+d.i, 0, gone); commit(); } }); },
  workoutInfo: d => {
    const w = S.workouts.find(x => x.id === d.id);
    if (!w) return;
    openSheet(w.name, '<p class="soft">' + niceDate(w.date, { weekday: 'long', day: 'numeric', month: 'long' }) + '</p>' + w.ex.filter(e => e.sets.some(t => t.done)).map(e => '<h4>' + esc(e.name) + '</h4><ul class="rows">' + e.sets.filter(t => t.done).map((t, i) => '<li><span>Set ' + (i + 1) + '</span><b>' + (loadKind(e.name) === 'body' ? '' : weightText(t.weight) + ' × ') + t.reps + (exInfo(e.name).seconds ? ' sec' : ' reps') + '</b></li>').join('') + '</ul>').join('') + btn('Share workout card', 'share', 'soft-btn block', 'data-id="' + esc(w.id) + '"') + btn('Delete workout', 'deleteWorkout', 'ghost block dangertext', 'data-id="' + esc(w.id) + '"'));
  },
  deleteWorkout: async d => {
    if (!await ask('Delete workout?', 'It will be removed from your history and records for good.', 'Delete workout', true)) return;
    S.workouts = S.workouts.filter(w => w.id !== d.id);
    commit();
  },

  inbox: () => {
    const body = S.inbox.length ? '<ul class="list">' + S.inbox.map(n => '<li><button class="navrow' + (n.read ? '' : ' fresh') + '" data-act="go" data-to="' + esc(n.route || 'today') + '"><span class="navicon">' + icon('bell') + '</span><span class="navtext"><b>' + esc(n.title) + '</b><small>' + esc(n.body) + '</small><small>' + new Date(n.at).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + '</small></span></button></li>').join('') + '</ul>' : empty('Reminders you receive show up here.');
    openSheet('Alerts', body + goTo('Manage reminders', 'reminders', 'soft-btn block'));
    if (unread()) { S.inbox.forEach(n => { n.read = true; }); save(); document.querySelector('[data-act="inbox"] em')?.remove(); }
  },
  remToggle: async d => {
    const r = S.reminders[d.k];
    r.on = !r.on;
    unlockAudio();
    if (r.on) skipPast();
    commit();
    /* Ask here because iPhone only allows the prompt from a tap. */
    if (r.on && notifyState() === 'default') { await askPermission(); render(); }
  },
  remDay: d => { const days = S.reminders.workout.days, n = +d.d; S.reminders.workout.days = days.includes(n) ? days.filter(x => x !== n) : [...days, n]; skipPast(); commit(); },
  allowNotify: async () => { const result = await askPermission(); render(); toast(result === 'granted' ? 'Notifications allowed.' : 'Notifications were not allowed.'); },
  testNotify: async () => toast(await systemNotify('GymMate', 'Reminders are working.', 'gymmate-test', 'reminders') ? 'Test sent.' : 'This browser could not show a notification.'),
  exportCalendar: () => { download(new Blob([buildCalendar()], { type: 'text/calendar' }), 'gymmate-reminders.ics'); toast('Open the file and choose Add All to Calendar.'); },

  unit: d => { S.profile.unit = d.v; commit(); },
  theme: () => { S.profile.dark = !S.profile.dark; commit(); },
  saveProfile: () => {
    const p = S.profile, kg = fromInput($('pWeight').value), age = pos($('pAge').value), height = pos($('pHeight').value);
    if (!kg || !age || !height) { toast('Age, height and weight must be above zero.'); return; }
    p.name = $('pName').value.trim() || 'Athlete';
    p.age = age; p.height = height; p.sex = $('pSex').value;
    p.activity = Number($('pActivity').value); p.goal = $('pGoal').value;
    p.protein = pos($('pProtein').value) || 110;
    p.waterGoal = pos($('pWater').value) || 2250;
    p.calories = pos($('pCalories').value);
    if (Math.abs(toDisplay(kg) - toDisplay(p.weight)) > 0.05) logWeight(kg);
    commit('Profile saved.');
  },
  exportData: () => download(new Blob([JSON.stringify(S)], { type: 'application/json' }), 'gymmate-backup-' + today() + '.json'),
  erase: async () => {
    if (!await ask('Erase all data?', 'Workouts, meals, measurements and photos on this phone will be permanently deleted. Export a backup first if you might want them.', 'Erase everything', true)) return;
    try { localStorage.removeItem(KEY); } catch { /* unavailable */ }
    S = defaults();
    usePlan();
    ui.setup = null;
    go('today');
  },

  aiReview: async () => {
    if (!$('aiConsent').checked) { toast('Tick the consent box first.'); return; }
    const photo = $('sendPhoto').checked ? allPhotos().at(-1)?.data : null;
    if ($('sendPhoto').checked && !photo) { toast('Add a progress photo first.'); return; }
    const out = $('aiResult');
    out.textContent = 'Asking for a review…';
    const payload = {
      profile: { age: S.profile.age, height: S.profile.height, weight: S.profile.weight }, metrics: S.metrics.slice(-4), recovery: S.sleep.slice(-3),
      workouts: S.workouts.slice(-6).map(w => ({ name: w.name, date: w.date, ex: w.ex.map(e => ({ name: e.name, sets: e.sets.filter(t => t.done).map(t => ({ weight: t.weight, reps: t.reps })) })) })), photo
    };
    try {
      const r = await fetch('./api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('unavailable');
      const data = await r.json();
      if (!data.review) throw new Error('empty');
      S.aiReview = data.review; save(); out.textContent = data.review;
    } catch { out.textContent = 'The AI review is not available here. It needs the GymMate server and an OpenAI API key (see AI-SETUP).'; }
  },

  welcomeSkip: () => { ui.setup = null; S.profile.onboarded = true; save(); render(); }
};

function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

const changes = {
  set: el => setValue(+el.dataset.i, +el.dataset.j, el.dataset.field, el.value),
  strengthEx: el => { ui.strengthEx = el.value; render(); },
  slot: el => { S.schedule[+el.dataset.i] = +el.value; commit(); },
  startDate: el => { S.start = el.value; commit(); },
  rem: el => {
    const { k, p } = el.dataset;
    if (!el.value) { render(); return; }
    S.reminders[k][p] = el.type === 'time' ? el.value : Number(el.value);
    skipPast(); commit();
  },
  photo: async el => {
    const file = el.files[0];
    if (!file) return;
    try {
      S.photos.push({ id: uid(), date: today(), data: await readPhoto(file) });
      if (!save()) S.photos.pop();
      render();
    } catch { toast('That file could not be read as a photo.'); }
  },
  import: async el => {
    const file = el.files[0];
    if (!file) return;
    let data;
    try {
      data = JSON.parse(await file.text());
      if (!data.profile || !['workouts', 'foods', 'metrics', 'water', 'sleep', 'custom', 'photos', 'goals'].every(k => Array.isArray(data[k]))) throw new Error('shape');
    } catch { toast('That is not a GymMate backup file.'); el.value = ''; return; }
    if (!await ask('Restore backup?', 'This replaces everything currently on this phone.', 'Replace my data', true)) { el.value = ''; return; }
    const before = S;
    S = normalize(data);
    S.profile.onboarded = true;
    if (!save()) S = before;
    usePlan();
    render();
    toast('Backup restored.');
  }
};

Object.assign(actions, proActions, setupActions);
Object.assign(changes, setupChanges);
changes.plates = () => paintPlates();

const inputs = {
  plates: () => paintPlates(),
  query: el => { ui.query = el.value; $('tiles').innerHTML = exerciseTiles(); },
  compare: el => el.parentElement.style.setProperty('--cut', el.value + '%')
};
Object.assign(inputs, setupInputs);

/* ---------- events ---------- */

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && actions[el.dataset.act]) actions[el.dataset.act](el.dataset, el, e);
});
document.addEventListener('change', e => { const k = e.target.dataset.change; if (k && changes[k]) changes[k](e.target); });
document.addEventListener('input', e => { const k = e.target.dataset.input; if (k && inputs[k]) inputs[k](e.target); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('sheet')) closeSheet(); else if (stretch) stretchStop(); else $('restfull')?.remove(); }
  if (e.key === 'Enter' && e.target.id === 'goal') actions.addGoal();
});
document.addEventListener('pointerdown', e => { unlockAudio(); const c = e.target.closest('.chart'); if (c) scrubChart(c, e.clientX); });
document.addEventListener('pointermove', e => { const c = e.target.closest?.('.chart'); if (c && (e.buttons || e.pointerType === 'mouse')) scrubChart(c, e.clientX); });
/* A photo that cannot load leaves its tinted frame instead of a broken icon. */
document.addEventListener('error', e => { if (e.target.classList?.contains('ph')) e.target.classList.add('failed'); }, true);
window.addEventListener('hashchange', () => { closeSheet(); if (!stretch) $('restfull')?.remove(); render(); });

/* ---------- live updates ---------- */

let day = today(), pending = false;

/* Re-render without pulling the keyboard out from under someone typing. */
function refresh() {
  const a = document.activeElement;
  /* Redrawing would also stop a video that is playing. */
  if ($('sheet') || document.querySelector('.stage iframe') || (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && !/^(checkbox|radio|range|file)$/.test(a.type))) { pending = true; return; }
  pending = false;
  render();
}

function tickSecond() {
  if (today() !== day) { day = today(); refresh(); }
  if (S.draft) { const t = clock((Date.now() - (S.draft.started || Date.now())) / 1000); document.querySelectorAll('[data-elapsed]').forEach(n => { n.textContent = t; }); }
  const greet = document.querySelector('[data-greet]');
  if (greet && greet.textContent !== greeting()) greet.textContent = greeting();
  let passed = false;
  document.querySelectorAll('[data-next-in]').forEach(n => { const ms = +n.dataset.nextIn - Date.now(); if (ms <= 0) passed = true; else n.textContent = inText(ms); });
  if (checkReminders()) { save(); passed = true; }
  if (passed || pending) refresh();
}

setInterval(() => { tickRest(); tickStretch(); }, 250);
setInterval(tickSecond, 1000);

/* Changes made in another tab or window show up straight away. */
window.addEventListener('storage', e => {
  if (e.key !== KEY) return;
  S = load();
  usePlan();
  applyTheme();
  paintRestDock();
  refresh();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (audio) audio.resume().catch(() => {});
  if (route().name === 'workout' && S.draft) keepAwake(true);
  tickRest(); tickSecond(); refresh();
  navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
});

const netState = () => { $('offline').hidden = navigator.onLine; };
window.addEventListener('online', () => { netState(); warmPhotos(); });
window.addEventListener('offline', netState);

/* ---------- install, offline, updates ---------- */

async function warmPhotos() {
  if (!('caches' in window) || !navigator.onLine) return;
  try {
    const cache = await caches.open('gymmate-img');
    const queue = ALL_PHOTOS();
    const worker = async () => {
      for (let url; (url = queue.shift());) {
        if (await cache.match(url)) continue;
        try { const r = await fetch(url, { mode: 'cors' }); if (r.ok) await cache.put(url, r); } catch { /* try next time */ }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  } catch { /* cache unavailable */ }
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then(reg => {
    reg.update().catch(() => {});
    setInterval(() => reg.update().catch(() => {}), 5 * 60000);
  }).catch(() => {});
  /* A newly deployed version takes over; offer to reload into it. */
  const offer = () => toast('GymMate has been updated.', { label: 'Reload', sticky: true, run: () => location.reload() });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) offer(); });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'updated') offer();
    if (e.data?.type === 'open' && e.data.route) go(e.data.route);
  });
  window.addEventListener('load', () => setTimeout(warmPhotos, 1500));
}

render();
netState();
checkReminders() && commit();
tickRest();
