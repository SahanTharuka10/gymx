'use strict';
/* Screen templates. Each returns an HTML string; app.js handles the actions. */

const ui = { trainTab: 'plans', query: '', muscle: 'All', month: null, strengthEx: '', range: 90, step: 0, insightTab: 'coach', compare: [0, -1], sex: null };

const btn = (label, act, cls = 'primary', data = '') => '<button class="btn ' + cls + '" data-act="' + act + '" ' + data + '>' + label + '</button>';
const goTo = (label, route, cls = 'primary') => btn(label, 'go', cls, 'data-to="' + esc(route) + '"');
const section = (title, body, aside = '') => '<section class="block"><div class="block-head"><h2>' + title + '</h2>' + aside + '</div>' + body + '</section>';
const link = (label, route) => '<button class="textlink" data-act="go" data-to="' + esc(route) + '">' + label + '</button>';
const topbar = (title, parent, aside = '') => '<header class="topbar"><button class="round" data-act="back" data-to="' + parent + '" aria-label="Back">' + icon('back') + '</button><h1>' + title + '</h1><div class="topbar-aside">' + aside + '</div></header>';
const pageHead = (title, sub = '', aside = '') => '<header class="pagehead"><div><h1>' + title + '</h1>' + (sub ? '<p data-live-sub>' + sub + '</p>' : '') + '</div>' + aside + '</header>';
const empty = (text, action = '') => '<div class="empty"><p>' + text + '</p>' + action + '</div>';
const field = (label, id, value = '', type = 'number', extra = '') => '<label class="field"><span>' + label + '</span><input id="' + id + '" type="' + type + '" value="' + esc(value) + '" ' + (type === 'number' ? 'inputmode="decimal" ' : '') + extra + '></label>';
const select = (label, id, value, options, extra = '') => '<label class="field"><span>' + label + '</span><select id="' + id + '" ' + extra + '>' + options.map(([v, t]) => '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
const segmented = (act, current, options) => '<div class="seg" role="group">' + options.map(([v, t]) => '<button data-act="' + act + '" data-v="' + esc(v) + '" aria-pressed="' + (String(v) === String(current)) + '">' + t + '</button>').join('') + '</div>';
const toggle = (label, on, act, data = '', note = '') => '<button class="switch-row" role="switch" aria-checked="' + !!on + '" data-act="' + act + '" ' + data + '><span><b>' + label + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span><i class="switch"></i></button>';
const row = (ic, title, sub, route, tone = '') => '<li><button class="navrow ' + tone + '" data-act="go" data-to="' + route + '"><span class="navicon">' + icon(ic) + '</span><span class="navtext"><b>' + title + '</b><small>' + sub + '</small></span>' + icon('next', 'chev') + '</button></li>';

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const unread = () => S.inbox.filter(n => !n.read).length;

/* ---------- Today ---------- */

function screenToday() {
  const d = todayPlan(), meta = PLAN_META[d], list = d < REST_DAY ? planExercises(d) : [];
  const t = totalsOn(today()), goal = targets(), water = waterOn(today()), week = weekSummary();
  const done = workoutsOn(today()).length > 0, ready = readiness(), resume = S.draft;
  const title = resume ? resume.name : PLAN_NAMES[d];
  const action = resume ? goTo(icon('play') + 'Resume workout', 'workout', 'primary block')
    : d === REST_DAY ? btn(icon('play') + 'Start recovery stretch', 'stretchStart', 'primary block')
      : done ? goTo(icon('check') + 'Done for today, view it', 'history', 'glass block')
        : btn(icon('play') + 'Start workout', 'startPlan', 'primary block', 'data-i="' + d + '"');

  const hero = '<section class="hero tone-' + meta.tone + '">' + img(meta.photo, 'hero', meta.pos) +
    '<div class="hero-top"><div><p data-clock>' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p><h1><span data-greet>' + greeting() + '</span>, ' + esc(S.profile.name) + '</h1></div>' +
    '<button class="round glass" data-act="inbox" aria-label="Alerts, ' + unread() + ' unread">' + icon('bell') + (unread() ? '<em>' + unread() + '</em>' : '') + '</button></div>' +
    '<div class="hero-bottom"><h2>' + esc(title) + '</h2><p>' + (resume ? 'In progress' : meta.focus) + '</p>' +
    (list.length && !resume ? '<div class="hero-facts"><span>' + icon('train') + plural(list.length, 'exercise') + '</span><span>' + icon('timer') + 'about ' + planMinutes(list) + ' min</span>' + (lighterToday() ? '<span>Lighter day</span>' : '') + '</div>' : '') +
    action + '</div></section>';

  const weekStrip = '<div class="week">' + week.days.map((x, i) => '<button data-act="go" data-to="schedule" class="tone-' + PLAN_META[x.plan].tone + (x.date === today() ? ' now' : '') + (x.done ? ' done' : '') + '" aria-label="' + DAY_NAMES[i] + ', ' + PLAN_NAMES[x.plan] + (x.done ? ', completed' : '') + '"><span>' + 'MTWTFSS'[i] + '</span><b>' + fromDate(x.date).getDate() + '</b><i>' + (x.done ? icon('check') : '') + '</i></button>').join('') + '</div>' +
    '<div class="weekline"><span><b>' + week.done + '</b> of ' + week.planned + ' workouts this week</span><span class="flame">' + icon('flame') + '<b>' + streak() + '</b> day streak</span></div>';

  const meter = (label, value, max, text, sub, cls) => '<button class="meter ' + cls + '" data-act="go" data-to="food">' + plate(max ? value / max : 0, '<b>' + text + '</b>') + '<span>' + label + '</span><small>' + sub + '</small></button>';
  const fuel = '<div class="meters">' +
    meter('Calories', t.cal, goal.cal, t.cal, 'of ' + goal.cal, 'tone-legs') +
    meter('Protein', t.protein, goal.protein, t.protein + 'g', 'of ' + goal.protein + ' g', 'tone-push') +
    meter('Water', water, goal.water, (water / 1000).toFixed(1) + 'L', 'of ' + (goal.water / 1000).toFixed(1) + ' L', 'tone-pull') + '</div>' +
    '<div class="pair">' + btn(icon('drop') + 'Add 250 ml', 'water', 'soft-btn', 'data-ml="250"') + btn(icon('scale') + 'Log weight', 'weighSheet', 'soft-btn') + '</div>';

  const nxt = nextReminder();
  const upcoming = '<ul class="list">' +
    row('bell', nxt ? esc(nxt.title) : 'Set up reminders', nxt ? '<span data-next-in="' + nxt.at.getTime() + '">' + inText(nxt.at - Date.now()) + '</span> at ' + time12(nxt.time) : 'Workout, water, meals and sleep', 'reminders') +
    row('moon', ready ? ready.label : 'How did you sleep?', ready ? 'Readiness ' + ready.score + ' out of 100' : 'Check in to get your readiness score', 'recovery') + '</ul>';

  const moves = list.length ? section('In today’s workout', '<div class="scroller">' + list.map(([n, sets, lo, hi]) => '<button class="movecard" data-act="exercise" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<b>' + esc(n) + '</b><small>' + sets + ' sets of ' + (lo === hi ? lo : lo + '–' + hi) + (exInfo(n).seconds ? ' sec' : '') + '</small></button>').join('') + '</div>', link('See all', 'plan/' + d)) : '';

  const offer = !S.myPlan && !S.planCardOff ? '<div class="offer"><b>Get a schedule for your equipment</b><p>Generate one from your weight and training days, or enter your own.</p>' + btn('Set it up', 'openSetup', 'primary small') + btn('Not now', 'hidePlanCard', 'ghost small') + '</div>' : '';

  return hero + '<div class="wrap">' + offer + weekStrip + section('Today’s fuel', fuel) + section('Coach', coachCard()) + moves + section('Coming up', upcoming) + '</div>';
}

/* ---------- Train ---------- */

function screenTrain() {
  const tab = ui.trainTab;
  let body = '';
  if (tab === 'plans') {
    const d = todayPlan();
    body = '<div class="plans">' + PLANS.map((p, i) => '<button class="plancard tone-' + PLAN_META[i].tone + '" data-act="go" data-to="plan/' + i + '">' + img(PLAN_META[i].photo, 'card', PLAN_META[i].pos) +
      (i === d ? '<em>Today</em>' : '') + '<span><b>' + esc(PLAN_NAMES[i]) + '</b><small>' + esc(PLAN_META[i].focus) + '</small><small>' + plural(p.length, 'exercise') + ', about ' + planMinutes(p) + ' min</small></span></button>').join('') + '</div>' +
      btn(S.myPlan ? 'New schedule' : 'Make my schedule', 'openSetup', 'soft-btn block') + (S.myPlan ? btn('Use the original plans', 'builtinPlans', 'ghost block') : '');
  } else if (tab === 'moves') {
    body = '<label class="searchbox">' + icon('search') + '<input type="search" data-input="query" placeholder="Search exercises" value="' + esc(ui.query) + '" aria-label="Search exercises"></label>' +
      '<div class="chips">' + ['All', ...MUSCLES].map(m => '<button class="chip" data-act="muscle" data-v="' + m + '" aria-pressed="' + (ui.muscle === m) + '">' + m + '</button>').join('') + '</div>' +
      '<div class="tiles" id="tiles">' + exerciseTiles() + '</div>';
  } else {
    body = (S.custom.length ? '<ul class="list">' + S.custom.map((c, i) => '<li class="custom"><div><b>' + esc(c.name) + '</b><small>' + c.ex.map(esc).join(', ') + '</small></div>' + btn('Start', 'startCustom', 'small primary', 'data-i="' + i + '"') + '<button class="round" data-act="deleteCustom" data-i="' + i + '" aria-label="Delete ' + esc(c.name) + '">' + icon('trash') + '</button></li>').join('') + '</ul>'
      : empty('Put your favourite exercises together and start them with one tap.')) + goTo(icon('plus') + 'Build a workout', 'builder', 'primary block');
  }
  return '<div class="wrap">' + pageHead('Train') + segmented('trainTab', tab, [['plans', 'Plans'], ['moves', 'Exercises'], ['mine', 'My workouts']]) + body + '</div>';
}

function exerciseTiles() {
  const q = ui.query.trim().toLowerCase();
  const names = Object.keys(EXERCISES).filter(n => (ui.muscle === 'All' || EXERCISES[n].muscle === ui.muscle) && n.toLowerCase().includes(q));
  return names.map(n => '<button class="tile" data-act="exercise" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<b>' + esc(n) + '</b><small>' + EXERCISES[n].muscle + '</small></button>').join('') || empty('No exercise matches that search.');
}

function screenPlan(i) {
  const list = planExercises(i), meta = PLAN_META[i];
  return '<section class="banner tone-' + meta.tone + '">' + img(meta.photo, 'hero', meta.pos) + '<button class="round glass" data-act="back" data-to="train" aria-label="Back">' + icon('back') + '</button><div><h1>' + PLAN_NAMES[i] + '</h1><p>' + meta.focus + '</p></div></section>' +
    '<div class="wrap"><ul class="list">' + list.map(([n, sets, lo, hi]) => '<li><button class="navrow" data-act="exercise" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<span class="navtext"><b>' + esc(n) + '</b><small>' + sets + ' sets of ' + (lo === hi ? lo : lo + '–' + hi) + (exInfo(n).seconds ? ' seconds' : ' reps') + '</small></span>' + icon('next', 'chev') + '</button></li>').join('') + '</ul>' +
    '<p class="soft">Warm up for 5–8 minutes first.' + (lighterToday() ? ' Sets are reduced because of today’s check-in.' : '') + '</p>' +
    '<div class="stickybar">' + btn(icon('play') + 'Start workout', 'startPlan', 'primary block', 'data-i="' + i + '"') + '</div></div>';
}

/* ---------- video demos ---------- */

const youtubePage = id => 'https://www.youtube.com/watch?v=' + id;
const searchVideos = name => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(name + ' exercise form tutorial');
const demoTone = name => 'tone-' + (worksOf(name)?.[2] || 'custom');

/* The quick demo starts by itself, muted and looping, so one tap is enough on a phone.
   The full guide waits for its own play button so that it starts with sound. */
function playerFrame(name, which) {
  const v = demoOf(name)[which];
  const loop = which === 'quick' ? 'autoplay=1&mute=1&loop=1&playlist=' + v.id + '&' : '';
  return '<iframe data-v="' + which + '" src="https://www.youtube-nocookie.com/embed/' + v.id + '?' + loop + 'playsinline=1&rel=0" title="' + esc(name) + ' video by ' + esc(v.by) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
}

function videoDemo(name) {
  const d = demoOf(name);
  const second = d.full.sec < d.quick.sec + 30 ? 'Second demo' : 'Full guide';
  return '<div class="demo ' + demoTone(name) + '" data-name="' + esc(name) + '">' +
    '<div class="stage"><button class="stagebtn" data-act="playDemo" data-v="quick" aria-label="Play the ' + esc(name) + ' demo video">' +
    '<img class="ph poster" src="' + esc(photoUrl(posterOf(name))) + '" alt="" crossorigin="anonymous" decoding="async">' +
    '<span class="playplate">' + icon('play') + '</span></button></div>' +
    '<div class="seg" role="group" aria-label="Choose a video">' +
    '<button data-act="playDemo" data-v="quick" aria-pressed="true">Quick demo <small>' + clock(d.quick.sec) + '</small></button>' +
    '<button data-act="playDemo" data-v="full" aria-pressed="false">' + second + ' <small>' + clock(d.full.sec) + '</small></button></div>' +
    '<p class="credit">Video by <a href="' + youtubePage(d.quick.id) + '" target="_blank" rel="noopener">' + esc(d.quick.by) + ' on YouTube</a></p>' +
    (navigator.onLine ? '' : '<p class="soft">You are offline. Videos need internet; the form notes below still work.</p>') +
    '</div>';
}

function formNotes(name) {
  const x = exInfo(name), d = demoOf(name);
  return (x.steps.length ? section('How to do it', '<ol class="steps">' + x.steps.map(s => '<li>' + s + '</li>').join('') + '</ol>' + (d ? '<p class="breathe"><b>Breathing</b><span>' + d.breathe + '</span></p>' : '')) : '') +
    (d ? section('Avoid these mistakes', '<ul class="avoid">' + d.avoid.map(m => '<li>' + icon('close') + '<span>' + m + '</span></li>').join('') + '</ul>') : '');
}

function musclesWorked(name) {
  const work = worksOf(name);
  if (!work) return '';
  const [main, also] = work, sets = {};
  main.forEach(m => { sets[m] = 99; });
  also.forEach(m => { sets[m] = 1; });
  const label = 'Works mainly ' + main.join(', ') + (also.length ? ', helped by ' + also.join(', ') : '');
  return section('Muscles worked', '<div class="focus ' + demoTone(name) + '">' + muscleMap(sets, false, label) +
    '<dl class="focuskey"><div><dt><i class="lv4"></i>Main</dt><dd>' + main.join(', ') + '</dd></div>' +
    (also.length ? '<div><dt><i class="lv1"></i>Helping</dt><dd>' + also.join(', ') + '</dd></div>' : '') + '</dl></div>');
}

function screenExercise(name) {
  const x = EXERCISES[name];
  if (!x) return '<div class="wrap">' + topbar('Exercise', 'train') + empty('That exercise is not in the library.') + '</div>';
  const last = lastPerformance(name), best = records()[name];
  const history = S.workouts.map(w => { const e = w.ex.find(e => e.name === name); const top = e ? Math.max(0, ...e.sets.filter(t => t.done).map(t => t.weight)) : 0; return top ? { x: niceDate(w.date), y: toDisplay(top) } : null; }).filter(Boolean);
  return '<div class="wrap exercisepage">' + topbar(esc(name), 'train') +
    (demoOf(name) ? videoDemo(name) : '') +
    '<div class="tags"><span>' + x.muscle + '</span>' + (x.also ? '<span>' + x.also + '</span>' : '') + (x.gear ? '<span>' + x.gear + '</span>' : '') + '<span>Rest ' + clock(restSeconds(name)) + '</span></div>' +
    formNotes(name) +
    musclesWorked(name) +
    repTable(name) +
    section('Your numbers', last ? '<div class="stats3"><div><b>' + (best ? toDisplay(best.weight) : '–') + '</b><span>best ' + unit() + '</span></div><div><b>' + last.sets.length + '</b><span>sets last time</span></div><div><b>' + Math.max(...last.sets.map(s => s.reps)) + '</b><span>top ' + (x.seconds ? 'seconds' : 'reps') + '</span></div></div>' + (history.length > 1 ? lineChart(history, unit()) : '') : empty('Log this exercise once and your numbers show up here.')) +
    '<a class="btn soft-btn block" href="' + searchVideos(name) + '" target="_blank" rel="noopener">' + icon('play') + 'Find more videos on YouTube</a></div>';
}

function screenBuilder() {
  return '<div class="wrap">' + topbar('Build a workout', 'train') + field('Workout name', 'customName', '', 'text', 'maxlength="40" placeholder="Arms and core"') +
    '<ul class="list picks">' + Object.keys(EXERCISES).map(n => '<li><label class="pick">' + img(exThumb(n), 'thumb') + '<span><b>' + esc(n) + '</b><small>' + EXERCISES[n].muscle + '</small></span><input type="checkbox" name="pick" value="' + esc(n) + '"><i>' + icon('check') + '</i></label></li>').join('') + '</ul>' +
    '<div class="stickybar">' + btn('Save workout', 'saveCustom', 'primary block') + '</div></div>';
}

/* ---------- live workout ---------- */

function screenWorkout() {
  const w = S.draft;
  if (!w) return '<div class="wrap">' + topbar('Workout', 'train') + empty('No workout is running.', goTo('Choose a plan', 'train')) + '</div>';
  const elapsed = clock((Date.now() - (w.started || Date.now())) / 1000);
  return '<div class="session tone-' + toneOf(w.name) + '"><header class="sessionbar"><button class="round" data-act="back" data-to="today" aria-label="Minimise workout">' + icon('down') + '</button><div><h1>' + esc(w.name) + '</h1><p data-elapsed>' + elapsed + '</p></div>' + btn('Finish', 'finish', 'primary small') +
    '<div class="bar"><i data-session-bar style="width:' + (totalSets(w) ? doneSets(w) / totalSets(w) * 100 : 0) + '%"></i></div></header>' +
    '<div class="wrap"><div class="sessionstats"><span>Sets done <b data-done-sets>' + doneSets(w) + ' of ' + totalSets(w) + '</b></span><span>Lifted <b data-volume>' + Math.round(toDisplay(volume(w))).toLocaleString('en-US') + '</b> ' + unit() + '</span></div>' +
    w.ex.map((e, i) => exerciseBlock(e, i)).join('') +
    btn(icon('plus') + 'Add an exercise', 'addExerciseSheet', 'soft-btn block') + btn('Discard workout', 'discard', 'ghost block dangertext') + '</div></div>';
}

function exerciseBlock(e, i) {
  const info = exInfo(e.name), advice = loadAdvice(e), last = lastPerformance(e.name), body = loadKind(e.name) === 'body';
  return '<article class="xblock' + (e.sets.length && e.sets.every(t => t.done) ? ' complete' : '') + '" data-exercise="' + i + '">' +
    '<header><button class="thumbbtn" data-act="howto" data-name="' + esc(e.name) + '" aria-label="How to do ' + esc(e.name) + '">' + img(exThumb(e.name), 'thumb') + icon(demoOf(e.name) ? 'play' : 'info') + '</button>' +
    '<div><h2>' + esc(e.name) + '</h2><p>' + (e.lo === e.hi ? e.lo : e.lo + '–' + e.hi) + (info.seconds ? ' seconds' : ' reps') + (demoOf(e.name) ? '<button class="watch" data-act="howto" data-name="' + esc(e.name) + '">' + icon('play') + 'Watch video</button>' : '') + '</p></div>' +
    '<button class="chip" data-act="restStart" data-name="' + esc(e.name) + '" aria-label="Start rest timer">' + icon('timer') + clock(restSeconds(e.name)) + '</button></header>' +
    '<div class="tools">' + (body ? '' : btn('Warm-up', 'warmup', 'chip', 'data-i="' + i + '" aria-pressed="' + !!e.warmups?.length + '"')) + (loadKind(e.name) === 'bar' ? btn('Plates', 'plates', 'chip', 'data-i="' + i + '"') : '') + btn('Swap', 'swapSheet', 'chip', 'data-i="' + i + '"') + btn(S.exNotes[e.name] ? 'Edit note' : 'Note', 'noteSheet', 'chip', 'data-i="' + i + '"') + '</div>' +
    (S.exNotes[e.name] ? '<p class="exnote">' + esc(S.exNotes[e.name]) + '</p>' : '') +
    '<div class="advice' + (advice.up ? ' up' : '') + '"><span>' + esc(advice.text) + '</span>' + (advice.kg ? btn('Use', 'applyLoad', 'chip', 'data-i="' + i + '"') : '') + '</div>' +
    '<div class="sethead"><span>Set</span><span>Last time</span><span>' + (body ? '' : unit()) + '</span><span>' + (info.seconds ? 'Sec' : 'Reps') + '</span><span></span></div>' +
    (e.warmups || []).map((t, k) => '<div class="set warm' + (t.done ? ' done' : '') + '"><span class="setno">W</span><span class="prev">warm-up</span><span class="wv">' + toDisplay(t.weight) + '</span><span class="wv">' + t.reps + '</span><button class="tick" data-act="warmTick" data-i="' + i + '" data-k="' + k + '" aria-pressed="' + t.done + '" aria-label="Warm-up set ' + (k + 1) + ' done">' + icon('check') + '</button></div>').join('') +
    e.sets.map((t, j) => {
      const prev = last && last.sets[j];
      return '<div class="set' + (t.done ? ' done' : '') + '" data-set="' + i + '-' + j + '"><span class="setno">' + (j + 1) + '</span><span class="prev">' + (prev ? (body ? prev.reps : toDisplay(prev.weight) + ' × ' + prev.reps) : '–') + '</span>' +
        (body ? '<span class="bw">body</span>' : '<input type="number" inputmode="decimal" min="0" step="0.5" data-change="set" data-field="weight" data-i="' + i + '" data-j="' + j + '" value="' + (t.weight ? toDisplay(t.weight) : '') + '" placeholder="' + (prev?.weight ? toDisplay(prev.weight) : '–') + '" aria-label="Set ' + (j + 1) + ' weight">') +
        '<input type="number" inputmode="numeric" min="0" data-change="set" data-field="reps" data-i="' + i + '" data-j="' + j + '" value="' + (t.reps || '') + '" placeholder="' + (prev?.reps || e.lo) + '" aria-label="Set ' + (j + 1) + (info.seconds ? ' seconds' : ' reps') + '">' +
        '<button class="tick" data-act="tick" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + t.done + '" aria-label="Set ' + (j + 1) + ' done">' + icon('check') + '</button></div>';
    }).join('') +
    '<footer>' + btn(icon('plus') + 'Add set', 'addSet', 'ghost small', 'data-i="' + i + '"') + (e.sets.length > 1 && !e.sets.at(-1).done ? btn(icon('minus') + 'Remove set', 'removeSet', 'ghost small', 'data-i="' + i + '"') : '') + '</footer></article>';
}

/* ---------- Food ---------- */

/* Suggestions for closing today's protein gap. */
function ideasBlock() {
  const ideas = mealIdeas();
  return ideas ? section(ideas.proteinLeft + ' g protein to go', '<ul class="list">' + ideas.picks.map(f => '<li><button class="navrow" data-act="foodSheet" data-key="' + f.key + '">' + img(f.photo, 'thumb') + '<span class="navtext"><b>' + f.name + '</b><small>' + f.protein + ' g protein, ' + f.cal + ' kcal</small></span>' + icon('plus', 'chev') + '</button></li>').join('') + '</ul>') : '';
}

function screenFood() {
  const t = totalsOn(today()), goal = targets(), water = waterOn(today()), left = goal.cal - t.cal;
  const meals = foodsOn(today());
  const glasses = Math.max(1, Math.ceil(goal.water / 250));
  const macro = (name, v, max, tone) => '<div class="macro ' + tone + '"><div><span>' + name + '</span><b>' + v + '<small> / ' + max + ' g</small></b></div>' + bar(v, max) + '</div>';
  const week = Array.from({ length: 7 }, (_, i) => { const d = addDays(new Date(), i - 6), key = dateStr(d); return { label: 'SMTWTFS'[d.getDay()], v: totalsOn(key).cal, now: i === 6 }; });

  return '<div class="wrap">' + pageHead('Food', niceDate(today(), { weekday: 'long', day: 'numeric', month: 'long' })) +
    '<div class="fuelcard">' + plate(t.cal / goal.cal, '<b>' + Math.abs(left) + '</b><span>kcal ' + (left >= 0 ? 'left' : 'over') + '</span>', 'big tone-legs') +
    '<div class="macros">' + macro('Protein', t.protein, goal.protein, 'tone-push') + macro('Carbs', t.carbs, goal.carbs, 'tone-legs') + macro('Fat', t.fat, goal.fat, 'tone-pull') + '</div></div>' +
    ideasBlock() +
    section('Water', '<div class="glasses">' + Array.from({ length: glasses }, (_, i) => '<button class="glass-cup' + (water >= (i + 1) * 250 ? ' full' : '') + '" data-act="water" data-ml="250" aria-label="Add a 250 ml glass"><i></i></button>').join('') + '</div>' +
      '<div class="pair">' + btn(icon('minus') + '250 ml', 'water', 'soft-btn', 'data-ml="-250"') + btn(icon('plus') + '500 ml', 'water', 'soft-btn', 'data-ml="500"') + '</div>', '<span class="soft">' + water + ' of ' + goal.water + ' ml</span>') +
    section('Quick add', '<div class="foods">' + FOODS.map(f => '<button class="foodcard" data-act="foodSheet" data-key="' + f.key + '">' + img(f.photo, 'card') + '<i>' + icon('plus') + '</i><b>' + f.name + '</b><small>' + f.cal + ' kcal, ' + f.protein + ' g protein</small></button>').join('') + '</div>', '<button class="textlink" data-act="mealSheet">Enter manually</button>') +
    section('Eaten today', meals.length ? '<ul class="list">' + meals.map(f => { const known = FOODS.find(x => x.key === f.key); return '<li class="meal">' + (known ? img(known.photo, 'thumb') : '<span class="navicon">' + icon('food') + '</span>') + '<div><b>' + esc(f.name) + '</b><small>' + (f.time ? time12(f.time) + ', ' : '') + Math.round(f.cal) + ' kcal, ' + Math.round(f.protein) + ' g protein</small></div><button class="round" data-act="removeFood" data-id="' + esc(f.id) + '" aria-label="Remove ' + esc(f.name) + '">' + icon('trash') + '</button></li>'; }).join('') + '</ul>' : empty('Nothing logged yet. Tap a meal above to add it.')) +
    section('Calories this week', barChart(week, goal.cal), '<span class="soft">Line is your target</span>') +
    '<p class="soft">Nutrition values are estimates for a typical serving. Your calorie target comes from your profile; change it in ' + link('Settings', 'settings') + '.</p></div>';
}

/* ---------- Progress ---------- */

function screenProgress() {
  const cutoff = ui.range ? dateStr(addDays(new Date(), -ui.range)) : '';
  const metrics = S.metrics.slice().sort((a, b) => a.date.localeCompare(b.date));
  const inRange = metrics.filter(m => m.date >= cutoff);
  const weights = inRange.map(m => ({ x: niceDate(m.date), y: toDisplay(m.weight) }));
  const waists = inRange.filter(m => m.waist).map(m => ({ x: niceDate(m.date), y: m.waist }));
  const change = inRange.length > 1 ? toDisplay(inRange.at(-1).weight) - toDisplay(inRange[0].weight) : 0;

  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(weekStart(), (i - 7) * 7), a = dateStr(start), b = dateStr(addDays(start, 6));
    return { label: String(start.getDate()), v: Math.round(toDisplay(S.workouts.filter(w => w.date >= a && w.date <= b).reduce((s, w) => s + volume(w), 0))), now: i === 7 };
  });

  const heatStart = addDays(weekStart(), -11 * 7);
  const heat = Array.from({ length: 84 }, (_, i) => {
    const d = dateStr(addDays(heatStart, i)), w = workoutsOn(d);
    return '<i class="' + (w.length ? 'on tone-' + toneOf(w[0].name) : '') + (d > today() ? ' future' : '') + (d === today() ? ' now' : '') + '" title="' + niceDate(d) + (w.length ? ', ' + esc(w[0].name) : '') + '"></i>';
  }).join('');

  const pr = records(), prNames = Object.keys(pr).sort((a, b) => pr[b].date.localeCompare(pr[a].date));
  const lifted = Object.keys(EXERCISES).filter(n => pr[n]);
  const chosen = lifted.includes(ui.strengthEx) ? ui.strengthEx : lifted[0];
  const strength = chosen ? S.workouts.map(w => { const e = w.ex.find(e => e.name === chosen); const top = e ? Math.max(0, ...e.sets.filter(t => t.done).map(t => t.weight)) : 0; return top ? { x: niceDate(w.date), y: toDisplay(top) } : null; }).filter(Boolean) : [];

  const photos = allPhotos();
  let compare = '';
  if (photos.length > 1 && photos[0].date !== photos.at(-1).date) {
    const a = photos[Math.min(ui.compare[0], photos.length - 1)], b = photos.at(ui.compare[1]) || photos.at(-1);
    compare = '<div class="compare" style="--cut:50%"><img src="' + a.data + '" alt="Earlier progress photo"><img class="top" src="' + b.data + '" alt="Later progress photo"><i></i><span class="l">' + niceDate(b.date) + '</span><span class="r">' + niceDate(a.date) + '</span><input type="range" min="0" max="100" value="50" data-input="compare" aria-label="Compare photos"></div>';
  }

  return '<div class="wrap">' + pageHead('Progress') + coachCard() +
    '<div class="bigweight"><div><b>' + toDisplay(S.profile.weight) + '</b><span>' + unit() + '</span></div><p>' + (inRange.length > 1 ? (change > 0 ? 'Up ' : change < 0 ? 'Down ' : 'Level, ') + Math.abs(change).toFixed(1) + ' ' + unit() + ' since ' + niceDate(inRange[0].date) : 'Body weight') + '</p>' + btn(icon('plus') + 'Log measurements', 'metricSheet', 'primary small') + '</div>' +
    segmented('range', ui.range, [[30, '1 month'], [90, '3 months'], [0, 'All']]) +
    section('Weight', weights.length ? lineChart(weights, unit()) : empty('Log your weight to start the trend.')) +
    (waists.length ? section('Waist', lineChart(waists, 'cm')) : '') +
    section('Weekly lifting volume', barChart(weeks), '<span class="soft">' + unit() + ', 8 weeks</span>') +
    section('Consistency', '<div class="heat">' + heat + '</div>', '<span class="soft">Last 12 weeks</span>') +
    section('Strength', chosen ? '<select class="wide" data-change="strengthEx" aria-label="Exercise">' + lifted.map(n => '<option' + (n === chosen ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' + lineChart(strength, unit()) : empty('Finish a workout with weights and your strength trend appears.')) +
    section('Personal bests', prNames.length ? '<ul class="list">' + prNames.slice(0, 8).map(n => '<li><button class="navrow" data-act="exercise" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<span class="navtext"><b>' + esc(n) + '</b><small>' + pr[n].reps + ' reps, ' + relDate(pr[n].date).replace(/^(Today|Yesterday)$/, x => x.toLowerCase()) + '</small></span><em class="pr">' + weightText(pr[n].weight) + '</em></button></li>').join('') + '</ul>' : empty('Your heaviest sets will be listed here.')) +
    section('Progress photos', compare + (photos.length ? '<div class="photos">' + photos.slice().reverse().map(p => '<figure><img src="' + p.data + '" alt="Progress photo from ' + niceDate(p.date) + '" loading="lazy"><figcaption>' + niceDate(p.date) + '</figcaption><button class="round glass" data-act="deletePhoto" data-id="' + esc(p.id) + '" aria-label="Delete photo">' + icon('trash') + '</button></figure>').join('') + '</div>' : empty('Photos stay on this phone. Use the same light and pose each time.')) +
      '<label class="btn soft-btn block">' + icon('camera') + 'Add a photo<input type="file" accept="image/*" data-change="photo" hidden></label>') +
    goTo(icon('history') + 'Workout history', 'history', 'soft-btn block') + '</div>';
}

const allPhotos = () => [...S.photos, ...S.scans.map(x => ({ id: x.id, date: x.date, data: x.photo }))].sort((a, b) => a.date.localeCompare(b.date));

/* ---------- More and its pages ---------- */

function screenMore() {
  const p = S.profile, goalName = { lose: 'Lose fat', recomp: 'Lose fat and build muscle', maintain: 'Stay in shape', gain: 'Build muscle' }[p.goal];
  return '<div class="wrap">' + pageHead('More') +
    '<button class="profile" data-act="go" data-to="settings"><span class="avatar">' + esc(p.name.trim().charAt(0).toUpperCase()) + '</span><span><b>' + esc(p.name) + '</b><small>' + goalName + '</small></span>' + icon('next', 'chev') + '</button>' +
    '<div class="stats3"><div><b>' + S.workouts.length + '</b><span>workouts</span></div><div><b>' + streak() + '</b><span>day streak</span></div><div><b>' + Object.keys(records()).length + '</b><span>personal bests</span></div></div>' +
    (S.draft ? goTo(icon('play') + 'Resume ' + esc(S.draft.name), 'workout', 'primary block') : '') +
    '<ul class="list">' +
    row('spark', 'Coach insights', 'Muscle map, targets, weekly report', 'insights', 'tone-legs') +
    row('trophy', 'Strength records', 'Heaviest sets and estimated max', 'records', 'tone-legs') +
    row('moon', 'Rest and recovery', 'Readiness, rest timer, stretching', 'recovery', 'tone-rest') +
    row('bell', 'Reminders', 'Workout, water, meals, sleep', 'reminders', 'tone-push') +
    '<li><button class="navrow tone-push" data-act="openSetup"><span class="navicon">' + icon('spark') + '</span><span class="navtext"><b>My schedule and equipment</b><small>Generate or enter your own plan</small></span>' + icon('next', 'chev') + '</button></li>' +
    row('calendar', 'Calendar', 'Month view and weekdays', 'schedule', 'tone-pull') +
    row('target', 'Goals and badges', plural(S.goals.filter(g => !g.done).length, 'open goal'), 'goals', 'tone-legs') +
    row('history', 'Workout history', S.workouts.length + ' saved', 'history') +
    row('info', 'AI coach review', 'Optional, needs your own server', 'coach') +
    row('gear', 'Settings and backup', 'Profile, units, appearance', 'settings') +
    '</ul><p class="soft center">Your data stays on this device.</p></div>';
}

function screenRecovery() {
  const r = readiness(), muscles = muscleRecovery(), prefs = S.restPrefs, rest = todayPlan() === REST_DAY, last = checkinOn(today());
  return '<div class="wrap">' + topbar('Rest and recovery', 'more') +
    '<div class="ready tone-rest">' + plate(r ? r.score / 100 : 0, r ? '<b>' + r.score + '</b><span>readiness</span>' : icon('moon'), 'big') + '<div><h2>' + (r ? r.label : 'Check in first') + '</h2><p>' + (r ? r.check.hours + ' hours of sleep, ' + { low: 'feeling fresh', medium: 'some fatigue', high: 'very tired' }[r.check.fatigue] + '.' : 'Tell GymMate how you slept to get today’s score.') + '</p></div></div>' +
    section('Daily check-in', '<div class="pair">' + field('Hours slept', 'sleepHours', last?.hours ?? '', 'number', 'min="0" max="24" step="0.5" placeholder="7.5"') + select('How you feel', 'fatigue', last?.fatigue || 'low', [['low', 'Fresh'], ['medium', 'Some fatigue'], ['high', 'Very tired']]) + '</div>' + btn('Save check-in', 'checkin', 'primary block') +
      toggle('Adjust my plan automatically', S.adaptive.enabled, 'adaptive', '', 'Very tired or under 6 hours of sleep gives a rest day. Under 7 hours trims sets.')) +
    section('Today', '<p class="soft">' + (rest ? 'Today is a rest day.' : 'Today’s plan is ' + PLAN_NAMES[todayPlan()] + '.') + '</p>' + (S.restOverride === today() ? btn('Train today after all', 'restDay', 'soft-btn block') : rest ? '' : btn(icon('moon') + 'Make today a rest day', 'restDay', 'soft-btn block'))) +
    section('Muscle recovery', '<div class="muscles">' + muscles.map(m => '<div class="' + (m.state === 'Ready' ? 'tone-rest' : m.state === 'Recovering' ? 'tone-legs' : 'tone-push') + '"><span>' + m.muscle + '</span>' + bar(m.pct, 100) + '<small>' + m.state + '</small></div>').join('') + '</div><p class="soft">Estimated from the time since you last trained each group, using a 48 hour window.</p>') +
    section('Rest timer', '<p class="soft">Time between sets</p>' + segmented('restPref', prefs.seconds, [[0, 'Smart'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00']]) +
      toggle('Start after each set', prefs.auto, 'restToggle', 'data-k="auto"', 'Smart gives big lifts 2 minutes and small ones about 1.') +
      toggle('Voice coach', prefs.voice, 'voiceToggle', '', 'Speaks rest times, your next set and new records.') + toggle('Sound when rest ends', prefs.sound, 'restToggle', 'data-k="sound"') +
      toggle('Vibrate when rest ends', prefs.vibrate, 'restToggle', 'data-k="vibrate"', navigator.vibrate ? '' : 'This phone’s browser does not support vibration.') +
      toggle('Keep screen on during workouts', prefs.awake, 'restToggle', 'data-k="awake"', 'So the timer can alert you.') + btn('Test the sound', 'testSound', 'ghost block')) +
    section('Recovery stretch', '<ul class="rows">' + STRETCHES.map(s => '<li><span>' + s[0] + '</span><b>' + clock(s[1]) + '</b></li>').join('') + '</ul>' + btn(icon('play') + 'Start stretching', 'stretchStart', 'primary block')) + '</div>';
}

function screenReminders() {
  const r = S.reminders, state = notifyState();
  const banner = state === 'granted' ? '<div class="notice ok">' + icon('check') + '<div><b>Notifications are allowed</b><p>Alerts arrive while GymMate is open or recently used.</p></div>' + btn('Send test', 'testNotify', 'chip') + '</div>'
    : state === 'default' ? '<div class="notice">' + icon('bell') + '<div><b>Allow notifications</b><p>So reminders can appear on your lock screen.</p></div>' + btn('Allow', 'allowNotify', 'chip solid') + '</div>'
      : state === 'denied' ? '<div class="notice">' + icon('bell') + '<div><b>Notifications are blocked</b><p>Turn them on for GymMate in your phone’s settings. In-app alerts still work.</p></div></div>'
        : '<div class="notice">' + icon('info') + '<div><b>Add GymMate to your Home Screen</b><p>On iPhone, notifications work only from the installed app: tap Share, then Add to Home Screen.</p></div></div>';
  const card = (key, title, note, controls) => '<div class="remcard' + (r[key].on ? ' on' : '') + '">' + toggle(title, r[key].on, 'remToggle', 'data-k="' + key + '"', note) + (r[key].on ? '<div class="remopts">' + controls + '</div>' : '') + '</div>';
  const time = (label, key, prop) => '<label class="field"><span>' + label + '</span><input type="time" data-change="rem" data-k="' + key + '" data-p="' + prop + '" value="' + r[key][prop] + '"></label>';
  const nxt = nextReminder();

  return '<div class="wrap">' + topbar('Reminders', 'more') + banner +
    (nxt ? '<p class="nextline">Next: <b>' + esc(nxt.title) + '</b> <span data-next-in="' + nxt.at.getTime() + '">' + inText(nxt.at - Date.now()) + '</span></p>' : '') +
    card('workout', 'Workout', 'Skipped on rest days and after you train', time('Time', 'workout', 'time') + '<div class="daypick">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button data-act="remDay" data-d="' + d + '" aria-pressed="' + r.workout.days.includes(d) + '" aria-label="' + DAY_NAMES[(d + 6) % 7] + '">' + 'SMTWTFS'[d] + '</button>').join('') + '</div>') +
    card('water', 'Water', 'Stops once you reach your goal', '<div class="pair">' + time('From', 'water', 'from') + time('Until', 'water', 'to') + '</div>' + select('How often', 'waterEvery', r.water.every, [[1, 'Every hour'], [2, 'Every 2 hours'], [3, 'Every 3 hours'], [4, 'Every 4 hours']], 'data-change="rem" data-k="water" data-p="every"')) +
    card('meals', 'Meals', 'Breakfast, lunch and dinner', time('Breakfast', 'meals', 'breakfast') + time('Lunch', 'meals', 'lunch') + time('Dinner', 'meals', 'dinner')) +
    card('weigh', 'Weekly weigh-in', 'Skipped if already logged', select('Day', 'weighDay', r.weigh.day, [1, 2, 3, 4, 5, 6, 0].map(d => [d, DAY_NAMES[(d + 6) % 7]]), 'data-change="rem" data-k="weigh" data-p="day"') + time('Time', 'weigh', 'time')) +
    card('sleep', 'Bedtime', 'Wind down on time', time('Time', 'sleep', 'time')) +
    section('Alerts when the app is closed', '<p class="soft">A web app cannot wake your phone on its own. Add these reminders to your calendar and the phone will alert you even when GymMate is closed. After changing times, delete the old GymMate events first, then add them again.</p>' + btn(icon('calendar') + 'Add to my calendar', 'exportCalendar', 'primary block', reminderList().length ? '' : 'disabled') + (reminderList().length ? '' : '<p class="soft center">Switch on a reminder first.</p>')) +
    '</div>';
}

function screenSchedule() {
  const m = ui.month || new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12);
  const first = (m.getDay() + 6) % 7, count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: first }, () => '<i></i>').concat(Array.from({ length: count }, (_, i) => {
    const d = dateStr(new Date(m.getFullYear(), m.getMonth(), i + 1, 12)), done = workoutsOn(d), plan = d === today() ? todayPlan() : planFor(d);
    const tone = done.length ? toneOf(done[0].name) : PLAN_META[plan].tone;
    return '<button class="tone-' + tone + (done.length ? ' done' : d >= today() ? ' plan' : ' past') + (d === today() ? ' now' : '') + '" data-act="dayInfo" data-d="' + d + '" aria-label="' + niceDate(d) + ', ' + (done.length ? esc(done[0].name) + ' completed' : PLAN_NAMES[plan]) + '">' + (i + 1) + '</button>';
  })).join('');
  const options = PLAN_NAMES.map((n, i) => [i, n]);
  return '<div class="wrap">' + topbar('Calendar', 'more') +
    '<div class="monthnav"><button class="round" data-act="month" data-d="-1" aria-label="Previous month">' + icon('back') + '</button><h2>' + m.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '</h2><button class="round" data-act="month" data-d="1" aria-label="Next month">' + icon('next') + '</button></div>' +
    '<div class="month">' + 'MTWTFSS'.split('').map(x => '<span>' + x + '</span>').join('') + cells + '</div>' +
    '<div class="legend"><span class="tone-push">Push</span><span class="tone-pull">Pull</span><span class="tone-legs">Legs</span><span class="tone-rest">Rest</span>' + (PLAN_META.some(m => m.tone === 'custom') ? '<span class="tone-custom">Mixed</span>' : '') + '</div>' +
    section('Weekly plan', '<div class="weekplan">' + S.schedule.map((v, i) => '<div class="tone-' + PLAN_META[v].tone + '">' + select(S.start ? 'Day ' + (i + 1) : DAY_NAMES[i], 'slot' + i, v, options, 'data-change="slot" data-i="' + i + '"') + '</div>').join('') + '</div>') +
    section('Cycle start date', '<p class="soft">Leave empty to follow weekdays. Set a date to run Day 1 to Day 7 from then.</p>' + field('Start date', 'startDate', S.start, 'date', 'data-change="startDate"') + (S.start ? btn('Follow weekdays instead', 'clearStart', 'ghost block') : '')) + '</div>';
}

function screenGoals() {
  const n = S.workouts.length, best = streak(), pr = Object.keys(records()).length;
  const badges = [['First workout', n >= 1], ['10 workouts', n >= 10], ['50 workouts', n >= 50], ['3 day streak', best >= 3], ['7 day streak', best >= 7], ['5 personal bests', pr >= 5]];
  return '<div class="wrap">' + topbar('Goals and badges', 'more') +
    '<div class="addrow"><input id="goal" type="text" maxlength="120" placeholder="Bench press 20 kg for 10 reps" aria-label="New goal">' + btn('Add goal', 'addGoal', 'primary') + '</div>' +
    (S.goals.length ? '<ul class="list">' + S.goals.map((g, i) => '<li class="goal' + (g.done ? ' done' : '') + '"><button class="tick" data-act="toggleGoal" data-i="' + i + '" aria-pressed="' + g.done + '" aria-label="Mark ' + esc(g.name) + '">' + icon('check') + '</button><span>' + esc(g.name) + '</span><button class="round" data-act="deleteGoal" data-i="' + i + '" aria-label="Delete goal">' + icon('trash') + '</button></li>').join('') + '</ul>' : empty('Write down one thing you want to reach this month.')) +
    section('Badges', '<div class="badges">' + badges.map(([name, on]) => '<div class="' + (on ? 'on' : '') + '">' + plate(on ? 1 : 0, icon('trophy'), 'tone-legs') + '<span>' + name + '</span></div>').join('') + '</div>') + '</div>';
}

function screenHistory() {
  return '<div class="wrap">' + topbar('Workout history', 'progress') +
    (S.workouts.length ? '<ul class="list">' + S.workouts.slice().reverse().map(w => '<li><button class="navrow tone-' + toneOf(w.name) + '" data-act="workoutInfo" data-id="' + esc(w.id) + '"><span class="swatch"></span><span class="navtext"><b>' + esc(w.name) + '</b><small>' + relDate(w.date) + ', ' + plural(doneSets(w), 'set') + ', ' + Math.round(toDisplay(volume(w))).toLocaleString('en-US') + ' ' + unit() + '</small></span>' + icon('next', 'chev') + '</button></li>').join('') + '</ul>' : empty('Finished workouts are saved here.', goTo('Choose a plan', 'train'))) + '</div>';
}

function screenSettings() {
  const p = S.profile, t = targets();
  let used = 0;
  try { used = (localStorage.getItem(KEY) || '').length; } catch { /* unavailable */ }
  return '<div class="wrap">' + topbar('Settings', 'more') +
    section('Profile', field('Name', 'pName', p.name, 'text', 'maxlength="40"') + '<div class="pair">' + field('Age', 'pAge', p.age) + select('Sex (for calorie estimate)', 'pSex', p.sex, [['male', 'Male'], ['female', 'Female']]) + '</div><div class="pair">' + field('Height, cm', 'pHeight', p.height) + field('Weight, ' + unit(), 'pWeight', toDisplay(p.weight), 'number', 'step="0.1"') + '</div>' +
      select('Activity', 'pActivity', p.activity, [[1.2, 'Mostly sitting'], [1.375, 'Lightly active'], [1.55, 'Active'], [1.725, 'Very active']]) +
      select('Goal', 'pGoal', p.goal, [['lose', 'Lose fat'], ['recomp', 'Lose fat and build muscle'], ['maintain', 'Stay in shape'], ['gain', 'Build muscle']]) +
      '<div class="pair">' + field('Protein target, g', 'pProtein', p.protein) + field('Water target, ml', 'pWater', p.waterGoal, 'number', 'step="250"') + '</div>' +
      field('Calorie target (empty = calculated)', 'pCalories', p.calories || '', 'number', 'placeholder="' + t.cal + '"') + btn('Save profile', 'saveProfile', 'primary block') +
      '<p class="soft">BMI ' + bmi().toFixed(1) + ', estimated daily use ' + t.tdee + ' kcal. These are estimates, not medical advice.</p>') +
    section('Display', '<p class="soft">Weight units</p>' + segmented('unit', p.unit, [['kg', 'Kilograms'], ['lb', 'Pounds']]) + toggle('Dark appearance', p.dark, 'theme')) +
    section('Backup', '<p class="soft">Your phone can clear web app storage, so export a backup now and then. Photos and health entries are included.</p>' + btn('Export backup', 'exportData', 'soft-btn block') + btn('Export workouts as CSV', 'exportCsv', 'soft-btn block') + '<label class="btn soft-btn block">Restore from a backup<input type="file" accept=".json,application/json" data-change="import" hidden></label><p class="soft">Using about ' + (used / 1048576).toFixed(2) + ' MB of roughly 5 MB available.</p>' + btn('Erase all data', 'erase', 'ghost block dangertext')) +
    '<p class="soft center">GymMate 2.3. Photos from Unsplash.</p></div>';
}

function screenCoach() {
  return '<div class="wrap">' + topbar('AI coach review', 'more') +
    '<p class="soft">Sends your recent check-ins and workouts to OpenAI for general training suggestions. It only works when GymMate runs through its own server with your API key, and usage may cost money.</p>' +
    '<label class="checkline"><input type="checkbox" id="sendPhoto">Include my latest progress photo</label><label class="checkline"><input type="checkbox" id="aiConsent">I agree to send these details to OpenAI</label>' +
    btn(icon('spark') + 'Get a review', 'aiReview', 'primary block') + '<div id="aiResult" role="status" class="review">' + esc(S.aiReview) + '</div></div>';
}
