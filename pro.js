'use strict';
/* Pro tools: strength estimates, muscle volume, coaching tips, plate maths,
   voice cues, share cards, weekly report and CSV export. */

/* ---------- strength estimates ---------- */

/* Epley estimate of a one-rep max. It drifts at high reps, so stop at 15. */
const e1rm = (weight, reps) => !weight || !reps || reps > 15 ? 0 : reps === 1 ? weight : weight * (1 + reps / 30);
const repWeight = (max, reps) => reps === 1 ? max : max / (1 + reps / 30);
const bestOf = sets => sets.reduce((a, t) => t.done ? Math.max(a, e1rm(t.weight, t.reps)) : a, 0);

function sessionsOf(name, list = S.workouts) {
  return list.map(w => {
    const sets = w.ex.filter(e => e.name === name).flatMap(e => e.sets.filter(t => t.done));
    return sets.length ? { date: w.date, sets, max: bestOf(sets), top: Math.max(...sets.map(t => t.weight)) } : null;
  }).filter(Boolean);
}
const bestMax = (name, list) => sessionsOf(name, list).reduce((a, s) => Math.max(a, s.max), 0);

/* Records this workout set, compared with everything logged before it. */
function newBests(w) {
  const at = S.workouts.findIndex(x => x.id === w.id);
  const prior = at < 0 ? S.workouts : S.workouts.slice(0, at);
  return w.ex.map(e => {
    const done = e.sets.filter(t => t.done && t.weight > 0);
    const before = done.length ? sessionsOf(e.name, prior) : [];
    if (!before.length || loadKind(e.name) === 'body') return null;
    const top = Math.max(...done.map(t => t.weight)), max = bestOf(done);
    if (top > Math.max(...before.map(s => s.top)) + 0.01) return { name: e.name, text: weightText(top) };
    if (max > Math.max(...before.map(s => s.max)) + 0.01) return { name: e.name, text: weightText(max) + ' est. max' };
    return null;
  }).filter(Boolean);
}

/* Called as a set is ticked, so a record is celebrated on the spot. */
function checkRecord(e, t) {
  if (loadKind(e.name) === 'body') return false;
  const now = e1rm(t.weight, t.reps), past = bestMax(e.name);
  if (!now || !past) return false;
  const earlier = bestOf(e.sets.filter(x => x !== t));
  if (now <= Math.max(past, earlier) + 0.01) return false;
  chime(3);
  buzz([80, 60, 80, 60, 160]);
  toast('New record on ' + e.name + ': about ' + weightText(now) + ' one-rep max.');
  return true;
}

/* ---------- muscle volume ---------- */

const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Abs', 'Glutes', 'Quads', 'Hamstrings', 'Calves'];
/* [main muscles, helper muscles, push or pull] */
const WORKS = {
  'DB Bench Press': [['Chest'], ['Triceps', 'Shoulders'], 'push'],
  'Incline DB Press': [['Chest'], ['Shoulders', 'Triceps'], 'push'],
  'DB Floor Press': [['Chest'], ['Triceps'], 'push'],
  'DB Shoulder Press': [['Shoulders'], ['Triceps'], 'push'],
  'Lateral Raise': [['Shoulders'], [], 'push'],
  'DB Overhead Triceps Extension': [['Triceps'], [], 'push'],
  'Lying DB Triceps Extension': [['Triceps'], [], 'push'],
  'Barbell Row': [['Back'], ['Biceps', 'Shoulders'], 'pull'],
  'One-arm DB Row': [['Back'], ['Biceps'], 'pull'],
  'Chest-supported DB Row': [['Back'], ['Biceps'], 'pull'],
  'Reverse Fly': [['Shoulders'], ['Back'], 'pull'],
  'EZ Curl': [['Biceps'], [], 'pull'],
  'Hammer Curl': [['Biceps'], [], 'pull'],
  'DB Curl': [['Biceps'], [], 'pull'],
  'Goblet Squat': [['Quads'], ['Glutes', 'Abs'], 'legs'],
  'Romanian Deadlift': [['Hamstrings'], ['Glutes', 'Back'], 'legs'],
  'Reverse Lunge': [['Quads'], ['Glutes'], 'legs'],
  'DB Split Squat': [['Quads'], ['Glutes'], 'legs'],
  'Calf Raise': [['Calves'], [], 'legs'],
  'Plank': [['Abs'], ['Shoulders'], 'core'],
  'Dead Bug': [['Abs'], [], 'core'],
  'Barbell Overhead Press': [['Shoulders'], ['Triceps'], 'push'],
  'Incline DB Fly': [['Chest'], ['Shoulders'], 'push'],
  'DB Front Raise': [['Shoulders'], [], 'push'],
  'EZ Skull Crusher': [['Triceps'], [], 'push'],
  'Incline DB Curl': [['Biceps'], [], 'pull'],
  'DB Shrug': [['Back'], [], 'pull'],
  'DB Hip Thrust': [['Glutes'], ['Hamstrings'], 'legs'],
  'DB Step-up': [['Quads'], ['Glutes'], 'legs'],
  'Push-up': [['Chest'], ['Triceps', 'Shoulders'], 'push'],
  'Crunch': [['Abs'], [], 'core'],
  'Lying Leg Raise': [['Abs'], [], 'core'],
  'Barbell Bench Press': [['Chest'], ['Triceps', 'Shoulders'], 'push'],
  'Barbell Squat': [['Quads'], ['Glutes', 'Abs'], 'legs']
};

/* Exercises the person added are placed by the muscle they chose. */
function worksOf(name) {
  if (WORKS[name]) return WORKS[name];
  const arm = /tricep|skull|push.?down|dip/i.test(name) ? [['Triceps'], [], 'push'] : [['Biceps'], [], 'pull'];
  return { Chest: [['Chest'], [], 'push'], Back: [['Back'], [], 'pull'], Shoulders: [['Shoulders'], [], 'push'], Arms: arm, Legs: [['Quads'], [], 'legs'], Core: [['Abs'], [], 'core'] }[exInfo(name).muscle] || null;
}

const LEVELS = ['Not trained', 'Light', 'Building', 'On target', 'Very high'];
const volumeLevel = n => !n ? 0 : n < 5 ? 1 : n < 10 ? 2 : n <= 20 ? 3 : 4;

const workoutsSince = days => {
  const from = dateStr(addDays(new Date(), -(days - 1)));
  return S.workouts.filter(w => w.date >= from && w.date <= today());
};

/* Includes the workout in progress, so the map fills as sets are ticked. */
function muscleSets(days = 7) {
  const out = Object.fromEntries(MUSCLE_GROUPS.map(m => [m, 0]));
  [...workoutsSince(days), ...(S.draft ? [S.draft] : [])].forEach(w => w.ex.forEach(e => {
    const n = e.sets.filter(t => t.done).length, work = worksOf(e.name);
    if (!n || !work) return;
    work[0].forEach(m => { out[m] += n; });
    work[1].forEach(m => { out[m] += n / 2; });
  }));
  return out;
}

/* Front and back figures, drawn for GymMate. */
function muscleMap(sets, mini = false, focus = '') {
  const tap = m => mini || focus ? '' : ' data-act="muscleInfo" data-m="' + m + '"';
  const part = (m, shape) => '<g class="mus lv' + volumeLevel(sets[m]) + '"' + tap(m) + '>' + shape + '</g>';
  const oval = (x, y, rx, ry, turn = 0) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"' + (turn ? ' transform="rotate(' + turn + ' ' + x + ' ' + y + ')"' : '') + '/>';
  const path = d => '<path d="' + d + '"/>';
  const base = '<g class="base"><circle cx="50" cy="15" r="11"/><path d="M44 24h12v10H44z"/>' +
    '<path d="M31 36q19-8 38 0l-6 34-2 30 4 16H35l4-16-2-30z"/>' +
    '<path class="limb" d="M28 46 20 76 13 108M72 46l8 30 7 32"/><path class="leg" d="M42 112l-3 52v44M58 112l3 52v44"/>' +
    '<circle cx="12" cy="114" r="5"/><circle cx="88" cy="114" r="5"/>' + oval(38, 212, 7, 4) + oval(62, 212, 7, 4) + '</g>';
  const front = base +
    part('Shoulders', oval(29, 44, 7.5, 10, 24) + oval(71, 44, 7.5, 10, -24)) +
    part('Chest', path('M36 40q7-4 13 0v17q-10 5-15-4z') + path('M64 40q-7-4-13 0v17q10 5 15-4z')) +
    part('Biceps', oval(23.500, 63, 5.500, 13, 17) + oval(76.500, 63, 5.500, 13, -17)) +
    part('Abs', '<rect x="41" y="61" width="8" height="10" rx="3"/><rect x="51" y="61" width="8" height="10" rx="3"/><rect x="41" y="73" width="8" height="10" rx="3"/><rect x="51" y="73" width="8" height="10" rx="3"/><rect x="41" y="85" width="8" height="14" rx="3"/><rect x="51" y="85" width="8" height="14" rx="3"/>') +
    part('Quads', oval(40.500, 138, 8.500, 25, 4) + oval(59.500, 138, 8.500, 25, -4));
  const back = base +
    part('Shoulders', oval(29, 44, 7.500, 10, 24) + oval(71, 44, 7.500, 10, -24)) +
    part('Back', path('M50 30l15 9-15 25-15-25z') + path('M35 47q3 22 13 37l1-2V68z') + path('M65 47q-3 22-13 37l-1-2V68z')) +
    part('Triceps', oval(23.500, 63, 5.500, 14, 17) + oval(76.500, 63, 5.500, 14, -17)) +
    part('Glutes', oval(42.500, 109, 8.500, 10) + oval(57.500, 109, 8.500, 10)) +
    part('Hamstrings', oval(40.500, 142, 7.500, 21, 4) + oval(59.500, 142, 7.500, 21, -4)) +
    part('Calves', oval(39, 180, 6, 16) + oval(61, 180, 6, 16));
  const label = focus || 'Muscles trained: ' + (MUSCLE_GROUPS.filter(m => sets[m]).map(m => m + ' ' + sets[m] + ' sets').join(', ') || 'none yet');
  return '<div class="musclemap' + (mini ? ' mini' : '') + '" role="img" aria-label="' + label + '"><figure><svg viewBox="0 0 100 220">' + front + '</svg>' + (mini ? '' : '<figcaption>Front</figcaption>') + '</figure><figure><svg viewBox="0 0 100 220">' + back + '</svg>' + (mini ? '' : '<figcaption>Back</figcaption>') + '</figure></div>';
}

function balance() {
  let push = 0, pull = 0;
  workoutsSince(28).forEach(w => w.ex.forEach(e => {
    const kind = worksOf(e.name)?.[2], n = e.sets.filter(t => t.done).length;
    if (kind === 'push') push += n; else if (kind === 'pull') pull += n;
  }));
  return { push, pull };
}

/* ---------- coaching ---------- */

function planSpec(name) {
  for (const plan of PLANS) { const x = plan.find(x => x[0] === name); if (x) return x; }
  return exInfo(name).seconds ? [name, 3, 30, 45] : [name, 3, 8, 12];
}
const specExercise = (name, sets, lo, hi) => ({ name, lo, hi, sets: Array.from({ length: sets }, () => ({})) });

const readyToProgress = () => Object.keys(EXERCISES).filter(n => {
  if (!sessionsOf(n).length) return false;
  const [, sets, lo, hi] = planSpec(n);
  return loadAdvice(specExercise(n, sets, lo, hi)).up;
});

/* No better estimated max across the last three sessions. */
function plateaus() {
  return Object.keys(EXERCISES).filter(n => loadKind(n) !== 'body').map(name => {
    const s = sessionsOf(name).filter(x => x.max);
    if (s.length < 4 || daysBetween(s.at(-1).date, today()) > 30) return null;
    if (Math.max(...s.slice(-3).map(x => x.max)) > Math.max(...s.slice(0, -3).map(x => x.max)) + 0.01) return null;
    const last = s.at(-1).sets.filter(t => t.weight).at(-1);
    return last ? { name, weight: loadSteps(name) ? snapDown(loadSteps(name), last.weight * 0.9) : roundLoad(last.weight * 0.9) } : null;
  }).filter(Boolean);
}

function coachTips() {
  const tips = [], add = (ic, tone, title, body, route) => tips.push({ ic, tone, title, body, route });
  const ready = readiness();
  if (ready && ready.score < 50) add('moon', 'rest', 'Go easier today', 'Readiness is ' + ready.score + ' out of 100. Rest, or drop a set from each exercise.', 'recovery');
  if (!S.workouts.length) { add('train', 'push', 'Log your first workout', 'Coaching starts once there is training to learn from.', 'train'); return tips; }
  plateaus().slice(0, 2).forEach(p => add('history', 'legs', p.name + ' has stalled', 'No new best in 3 sessions. Try ' + weightText(p.weight) + ' with clean reps, then build back up.', 'exercise/' + encodeURIComponent(p.name)));
  const up = readyToProgress();
  if (up.length) add('trophy', 'rest', 'Ready to go heavier', up.slice(0, 3).join(', ') + '. You reached the top of the rep range last time.', 'insights');
  if (workoutsSince(10).length >= 3) {
    const sets = muscleSets(), low = MUSCLE_GROUPS.filter(m => sets[m] < 5);
    if (low.length) add('target', 'push', (low.length > 2 ? low.slice(0, 2).join(', ') + ' and ' + (low.length - 2) + ' more' : low.join(' and ')) + ' need work', 'Under 5 sets in the last 7 days.', 'insights');
  }
  const b = balance();
  if (b.push + b.pull >= 20 && (b.push > b.pull * 1.5 || b.pull > b.push * 1.5)) add('chart', 'pull', 'Push and pull are uneven', b.push + ' pushing sets and ' + b.pull + ' pulling sets in 4 weeks. Add more ' + (b.push > b.pull ? 'rows and curls' : 'presses') + '.', 'train');
  if (!tips.length) add('check', 'rest', 'You are on track', 'Nothing to fix right now. Keep logging every set.', 'insights');
  return tips;
}

/* Today's session, or the next one if today is done or a rest day. */
function nextSession() {
  let i = todayPlan(), when = 'Today';
  if (i === REST_DAY || workoutsOn(today()).length) {
    for (let k = 1; k <= 7; k++) {
      const d = dateStr(addDays(new Date(), k));
      if (planFor(d) !== REST_DAY) { i = planFor(d); when = k === 1 ? 'Tomorrow' : niceDate(d, { weekday: 'long' }); break; }
    }
  }
  return { i, when, list: i === REST_DAY ? [] : planExercises(i) };
}

const repRange = (name, lo, hi) => (lo === hi ? lo : lo + '–' + hi) + (exInfo(name).seconds ? ' sec' : ' reps');

function targetText(name, sets, lo, hi) {
  if (loadKind(name) === 'body') return repRange(name, lo, hi);
  const advice = loadAdvice(specExercise(name, sets, lo, hi));
  if (!sessionsOf(name).length || !advice.kg) return 'Start light';
  return weightText(advice.kg) + ' × ' + (lo === hi ? lo : lo + '–' + hi);
}

/* ---------- plates and warm-ups ---------- */

const PLATE_SIZES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
const BARS = { kg: [20, 15, 10, 7.5], lb: [45, 35, 25, 15] };
/* Height and competition colour of each plate. */
const PLATE_LOOK = {
  kg: { 25: [132, 'red'], 20: [120, 'blue'], 15: [104, 'yellow'], 10: [88, 'green'], 5: [68, 'chalk'], 2.5: [54, 'red'], 1.25: [44, 'dust'] },
  lb: { 45: [132, 'blue'], 35: [116, 'yellow'], 25: [100, 'green'], 10: [78, 'chalk'], 5: [62, 'blue'], 2.5: [50, 'dust'] }
};

/* Rounds to a weight that can really be loaded: 2.5 kg or 5 lb steps. */
const roundLoad = kg => {
  const step = unit() === 'lb' ? 5 : 2.5;
  return fromInput(Math.max(step, Math.round(toDisplay(kg) / step) * step));
};

function platesFor(total, bar) {
  let side = (total - bar) / 2;
  if (side < 0) return null;
  if (S.gear && unit() === 'kg') return ownedPlates(side);
  const plates = [];
  for (const size of PLATE_SIZES[unit()]) while (side >= size - 1e-6) { plates.push(size); side -= size; }
  return { plates, short: Math.round(side * 200) / 100 };
}

/* The closest load at or under the target from the pairs actually owned. */
function ownedPlates(side) {
  const sizes = PLATE_SIZES.kg.filter(size => Math.floor((S.gear.plates[size] || 0) / 2) > 0);
  let best = { sum: 0, plates: [] };
  (function fill(i, sum, plates) {
    if (sum > best.sum + 1e-6 || (Math.abs(sum - best.sum) < 1e-6 && plates.length < best.plates.length)) best = { sum, plates };
    if (i >= sizes.length) return;
    const size = sizes[i], pairs = Math.floor(S.gear.plates[size] / 2);
    for (let k = 0; k <= pairs && sum + k * size <= side + 1e-6; k++) fill(i + 1, sum + k * size, [...plates, ...Array(k).fill(size)]);
  })(0, 0, []);
  return { plates: best.plates, short: Math.round((side - best.sum) * 200) / 100 };
}

function plateResult(total, bar) {
  const load = platesFor(total, bar);
  if (!total) return '<p class="soft">Enter the total weight you want on the bar.</p>';
  if (!load) return '<p class="soft">That is lighter than the empty bar (' + bar + ' ' + unit() + ').</p>';
  let x = 40;
  const drawn = load.plates.slice(0, 9).map(size => {
    const [h, colour] = PLATE_LOOK[unit()][size], w = size >= (unit() === 'kg' ? 10 : 25) ? 24 : 17;
    const out = '<rect x="' + x + '" y="' + (75 - h / 2) + '" width="' + w + '" height="' + h + '" rx="5" style="fill:var(--' + colour + ')"/>';
    x += w + 3;
    return out;
  }).join('');
  return '<svg class="barbell" viewBox="0 0 300 150" role="img" aria-label="Plates on one side: ' + (load.plates.join(', ') || 'none') + '"><rect class="shaft" x="0" y="71" width="30" height="8"/><rect class="collar" x="28" y="60" width="10" height="30" rx="2"/><rect class="shaft" x="38" y="68" width="250" height="14" rx="3"/>' + drawn + '</svg>' +
    '<p class="eachside">' + (load.plates.length ? 'Each side: <b>' + load.plates.join(' + ') + '</b> ' + unit() : 'Just the empty bar.') + '</p>' +
    (load.short ? '<p class="soft center">' + load.short + ' ' + unit() + ' can’t be made with your plates.</p>' : '');
}

const workingWeight = e => e.sets.find(t => t.weight > 0)?.weight || (sessionsOf(e.name).length ? loadAdvice(e).kg : 0) || 0;

/* Two to four lighter sets that lead up to the working weight. */
function warmupSets(e) {
  const kg = workingWeight(e), kind = loadKind(e.name);
  if (!kg || kind === 'body') return null;
  const bar = unit() === 'kg' ? barKg(e.name) : fromInput(BARS.lb[EZ_MOVES.includes(e.name) ? 2 : 0]);
  const owned = loadSteps(e.name), near = x => owned ? snapDown(owned, x) : roundLoad(x);
  const steps = kind === 'bar' ? [[bar, 10], [near(kg * 0.5), 8], [near(kg * 0.7), 5], [near(kg * 0.85), 3]] : [[near(kg * 0.5), 8], [near(kg * 0.7), 5]];
  const out = [];
  steps.forEach(([weight, reps]) => {
    if (kind === 'bar' && weight < bar) return;
    if (weight < kg - 0.01 && !out.some(x => Math.abs(x.weight - weight) < 0.01)) out.push({ weight, reps, done: false });
  });
  return out;
}

/* Same main muscle first, then the same body area. */
function swapOptions(name, used) {
  const main = worksOf(name)?.[0][0], area = exInfo(name).muscle;
  return Object.keys(EXERCISES)
    .filter(n => !used.has(n) && (!S.gear || canDo(n, S.gear)) && (worksOf(n)?.[0][0] === main || exInfo(n).muscle === area))
    .sort((a, b) => (worksOf(b)?.[0][0] === main) - (worksOf(a)?.[0][0] === main));
}

/* ---------- voice coach ---------- */

function speak(text, after) {
  if (!S.restPrefs.voice || !('speechSynthesis' in window)) return;
  try {
    /* "after" waits for the current sentence instead of cutting it off. */
    if (!after) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\bDB\b/g, 'dumbbell').replace(/\bEZ\b/g, 'E Z'));
    u.lang = 'en-US';
    speechSynthesis.speak(u);
  } catch { /* no voice available */ }
}
const spokenTime = s => [s >= 60 ? plural(Math.floor(s / 60), 'minute') : '', s % 60 ? plural(s % 60, 'second') : ''].filter(Boolean).join(' ');

/* ---------- weekly report ---------- */

function weekReport(back) {
  const start = addDays(weekStart(), -7 * back), a = dateStr(start), b = dateStr(addDays(start, 6));
  const inWeek = x => x.date >= a && x.date <= b;
  const workouts = S.workouts.filter(inWeek), sleep = S.sleep.filter(inWeek), foodDays = [...new Set(S.foods.filter(inWeek).map(f => f.date))];
  const average = list => list.length ? list.reduce((x, y) => x + y, 0) / list.length : 0;
  return {
    workouts: workouts.length,
    sets: workouts.reduce((n, w) => n + doneSets(w), 0),
    volume: Math.round(toDisplay(workouts.reduce((n, w) => n + volume(w), 0))),
    records: workouts.reduce((n, w) => n + newBests(w).length, 0),
    protein: Math.round(average(foodDays.map(d => totalsOn(d).protein))),
    sleep: +average(sleep.map(x => x.hours)).toFixed(1)
  };
}

/* ---------- CSV export ---------- */

/* A leading =, +, - or @ would run as a formula in a spreadsheet. */
const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

function buildCsv() {
  const rows = [['date', 'workout', 'exercise', 'set', 'type', 'weight_kg', 'reps_or_seconds', 'estimated_1rm_kg']];
  S.workouts.forEach(w => w.ex.forEach(e => {
    const add = (list, type) => list.filter(t => t.done).forEach((t, i) => rows.push([w.date, w.name, e.name, i + 1, type, +t.weight.toFixed(2), t.reps, type === 'working' && e1rm(t.weight, t.reps) ? +e1rm(t.weight, t.reps).toFixed(1) : '']));
    add(e.warmups || [], 'warm-up');
    add(e.sets, 'working');
  }));
  return rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/* ---------- meal ideas ---------- */

/* Foods from the list that fit today's remaining calories, most protein first. */
function mealIdeas() {
  const eaten = totalsOn(today()), goal = targets();
  const calLeft = goal.cal - eaten.cal, proteinLeft = goal.protein - eaten.protein;
  if (proteinLeft < 10 || calLeft < 150) return null;
  const picks = FOODS.filter(f => f.cal <= calLeft && f.protein >= 5).sort((a, b) => b.protein / b.cal - a.protein / a.cal).slice(0, 3);
  return picks.length ? { proteinLeft, picks } : null;
}

/* ---------- share card ---------- */

const loadPhoto = src => new Promise(resolve => {
  const image = new Image(), give = ok => { clearTimeout(timer); resolve(ok ? image : null); };
  const timer = setTimeout(give, 6000, false);
  image.crossOrigin = 'anonymous';
  image.onload = () => give(true);
  image.onerror = () => give(false);
  image.src = src;
});

/* Draws a 4:5 picture of a finished workout, ready for stories or chats. */
async function buildShareCard(w) {
  const W = 1080, H = 1350, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const i = PLAN_NAMES.indexOf(w.name), meta = i >= 0 && i < REST_DAY ? PLAN_META[i] : null;
  const colour = { push: '#ff5348', pull: '#4f8fff', legs: '#ffc62b', rest: '#33c583', custom: '#f4f2ec' }[toneOf(w.name)];
  const display = 'Shoulders, "Arial Narrow", sans-serif', body = '-apple-system, "Segoe UI", Roboto, sans-serif';
  try { await Promise.all([document.fonts.load('900 100px Shoulders'), document.fonts.load('800 100px Shoulders')]); } catch { /* fallback font */ }

  g.fillStyle = '#111317';
  g.fillRect(0, 0, W, H);
  const photo = await loadPhoto(photoUrl(meta ? meta.photo : SCENES.train));
  if (photo) {
    const scale = Math.max(W / photo.width, H / photo.height), pw = photo.width * scale, ph = photo.height * scale;
    g.drawImage(photo, (W - pw) / 2, (H - ph) * 0.3, pw, ph);
  }
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(10,11,14,.65)');
  shade.addColorStop(0.3, 'rgba(10,11,14,.25)');
  shade.addColorStop(0.62, 'rgba(10,11,14,.9)');
  shade.addColorStop(1, 'rgba(10,11,14,.98)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);

  const text = (value, x, y, font, fill = '#fff', align = 'left', max) => { g.font = font; g.fillStyle = fill; g.textAlign = align; g.fillText(value, x, y, max); };
  text('GymMate', 72, 112, '900 58px ' + display);
  text(niceDate(w.date, { weekday: 'long', day: 'numeric', month: 'long' }), W - 72, 108, '600 32px ' + body, 'rgba(255,255,255,.85)', 'right');

  const lifts = w.ex.map(e => {
    const done = e.sets.filter(t => t.done);
    if (!done.length) return null;
    const top = done.reduce((a, t) => t.weight > a.weight || (t.weight === a.weight && t.reps > a.reps) ? t : a);
    return [e.name, (loadKind(e.name) === 'body' ? '' : weightText(top.weight) + ' × ') + top.reps + (exInfo(e.name).seconds ? ' sec' : loadKind(e.name) === 'body' ? ' reps' : '')];
  }).filter(Boolean).slice(0, 5);

  let y = H - 490 - lifts.length * 66;
  g.fillStyle = colour;
  g.fillRect(72, y - 190, 130, 16);
  text(w.name, 68, y, '900 176px ' + display, '#fff', 'left', W - 140);
  const minutes = w.ended && w.started ? Math.max(1, Math.round((w.ended - w.started) / 60000)) : 0;
  const stats = [[minutes || '–', minutes === 1 ? 'minute' : 'minutes'], [doneSets(w), doneSets(w) === 1 ? 'set' : 'sets'], [Math.round(toDisplay(volume(w))).toLocaleString('en-US'), unit() + ' lifted']];
  y += 130;
  stats.forEach(([value, label], k) => {
    const x = 72 + k * 312;
    text(String(value), x, y, '800 108px ' + display, '#fff', 'left', 290);
    text(label, x, y + 46, '500 32px ' + body, 'rgba(255,255,255,.7)');
  });
  y += 140;
  lifts.forEach(([name, value]) => {
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(72, y - 46, W - 144, 2);
    text(name, 72, y + 4, '600 34px ' + body, '#fff', 'left', 600);
    text(value, W - 72, y + 4, '800 42px ' + display, '#fff', 'right', 300);
    y += 66;
  });
  const bests = newBests(w).length;
  if (bests) text(bests === 1 ? '1 new personal best' : bests + ' new personal bests', 72, H - 58, '800 46px ' + display, colour);

  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('no image')), 'image/jpeg', 0.9));
}

let shareBlob = null, shareUrl = '';
async function shareSheet(w) {
  openSheet('Share your workout', '<div id="shareBox"><p class="soft">Drawing your card…</p></div>');
  try {
    const blob = await buildShareCard(w), box = $('shareBox');
    if (!box) return;
    shareBlob = blob;
    if (shareUrl) URL.revokeObjectURL(shareUrl);
    shareUrl = URL.createObjectURL(blob);
    box.innerHTML = '<img class="sharecard" src="' + shareUrl + '" alt="Summary card for ' + esc(w.name) + '"><button class="btn primary block" data-act="shareSend">Share image</button><button class="btn soft-btn block" data-act="shareSave">Save image</button>';
  } catch {
    const box = $('shareBox');
    if (box) box.innerHTML = '<p class="soft">The card could not be drawn on this device.</p>';
  }
}

/* ---------- screens ---------- */

const tipCard = t => '<li><button class="tip tone-' + t.tone + '" data-act="go" data-to="' + esc(t.route) + '"><span class="navicon">' + icon(t.ic) + '</span><span class="navtext"><b>' + esc(t.title) + '</b><small>' + esc(t.body) + '</small></span></button></li>';

function coachCard() {
  const tip = coachTips()[0];
  return '<button class="coachcard" data-act="go" data-to="insights">' + muscleMap(muscleSets(), true) + '<span><b>' + esc(tip.title) + '</b><small>' + esc(tip.body) + '</small><em>Muscle map and coach' + icon('next') + '</em></span></button>';
}

function screenInsights() {
  const tab = ui.insightTab;
  let body = '';
  if (tab === 'coach') {
    const next = nextSession(), tips = coachTips();
    /* A tip that only leads back here is shown without a tap. */
    body = '<ul class="tips">' + tips.map(tipCard).join('') + '</ul>' +
      (next.list.length ? section(next.when + ': ' + PLAN_NAMES[next.i], '<ul class="rows targets">' + next.list.map(([n, sets, lo, hi]) => '<li><span>' + esc(n) + '<small>' + plural(sets, 'set') + '</small></span><b>' + targetText(n, sets, lo, hi) + '</b></li>').join('') + '</ul>', '<span class="soft">Targets</span>') : '');
  } else if (tab === 'muscles') {
    const sets = muscleSets();
    body = muscleMap(sets) +
      '<div class="heatkey">' + LEVELS.map((name, i) => '<span><i class="lv' + i + '"></i>' + name + '</span>').join('') + '</div>' +
      '<ul class="mrows">' + MUSCLE_GROUPS.map(m => '<li><span>' + m + '</span><div class="mbar"><i class="lv' + volumeLevel(sets[m]) + '" style="width:' + Math.min(100, sets[m] / 20 * 100) + '%"></i></div><b>' + sets[m] + '</b></li>').join('') + '</ul>' +
      '<p class="soft">Sets in the last 7 days. A helper muscle counts as half a set. About 10 to 20 a week is a common range for muscle growth; beginners can grow on less.</p>';
  } else {
    const now = weekReport(0), before = weekReport(1);
    const line = (label, a, b, suffix = '') => '<tr><th scope="row">' + label + '</th><td>' + (a ? a.toLocaleString('en-US') + suffix : '–') + '</td><td>' + (b ? b.toLocaleString('en-US') + suffix : '–') + '</td></tr>';
    body = '<table class="report"><thead><tr><td></td><th scope="col">This week</th><th scope="col">Last week</th></tr></thead><tbody>' +
      line('Workouts', now.workouts, before.workouts) + line('Sets', now.sets, before.sets) + line('Lifted', now.volume, before.volume, ' ' + unit()) +
      line('Records', now.records, before.records) + line('Protein a day', now.protein, before.protein, ' g') + line('Sleep a night', now.sleep, before.sleep, ' h') + '</tbody></table>' +
      '<p class="soft">This week is still running. Protein and sleep average only the days you logged.</p>' +
      goTo(icon('trophy') + 'Strength records', 'records', 'soft-btn block') + btn('Export workouts as CSV', 'exportCsv', 'soft-btn block');
  }
  return '<div class="wrap">' + topbar('Coach insights', 'progress') + segmented('insightTab', tab, [['coach', 'Coach'], ['muscles', 'Muscles'], ['week', 'Week']]) + body + '</div>';
}

function screenRecords() {
  const pr = records(), names = Object.keys(EXERCISES).filter(n => pr[n]).map(n => [n, bestMax(n)]).sort((a, b) => b[1] - a[1]);
  return '<div class="wrap">' + topbar('Strength records', 'progress') +
    (names.length ? '<ul class="list">' + names.map(([n, max]) => '<li><button class="navrow" data-act="exercise" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<span class="navtext"><b>' + esc(n) + '</b><small>Heaviest ' + weightText(pr[n].weight) + ' × ' + pr[n].reps + '</small></span><em class="pr">' + (max ? toDisplay(max) : '–') + '<small>est. max</small></em></button></li>').join('') + '</ul>' +
      '<p class="soft">Estimated one-rep max in ' + unit() + ', worked out from your sets of 15 reps or fewer. It is a guide, not a weight to try alone.</p>'
      : empty('Finish a workout with weights and your records appear here.', goTo('Choose a plan', 'train'))) + '</div>';
}

/* Estimated loads for other rep counts, shown on an exercise page. */
function repTable(name) {
  const max = loadKind(name) === 'body' ? 0 : bestMax(name);
  if (!max) return '';
  return section('Estimated max', '<div class="reptable">' + [1, 3, 5, 8, 10, 12].map(r => '<div><b>' + toDisplay(repWeight(max, r)) + '</b><span>' + plural(r, 'rep') + '</span></div>').join('') + '</div><p class="soft">' + unit() + ', estimated from your best set.</p>');
}

/* ---------- actions ---------- */

const proActions = {
  insightTab: d => { ui.insightTab = d.v; render(); },
  muscleInfo: d => { const n = muscleSets()[d.m]; toast(d.m + ': ' + n + (n === 1 ? ' set' : ' sets') + ' in the last 7 days.'); },
  exportCsv: () => {
    if (!S.workouts.length) { toast('Finish a workout first.'); return; }
    download(new Blob([buildCsv()], { type: 'text/csv' }), 'gymmate-workouts-' + today() + '.csv');
  },
  share: d => { const w = S.workouts.find(x => x.id === d.id); if (w) shareSheet(w); },
  shareSave: () => { if (shareBlob) download(shareBlob, 'gymmate-workout.jpg'); },
  shareSend: async () => {
    if (!shareBlob) return;
    const file = new File([shareBlob], 'gymmate-workout.jpg', { type: 'image/jpeg' });
    if (!navigator.canShare?.({ files: [file] })) { download(shareBlob, file.name); toast('Sharing is not available here, so the image was saved.'); return; }
    try { await navigator.share({ files: [file] }); } catch { /* closed by the person */ }
  },

  warmup: d => {
    const e = S.draft?.ex[+d.i];
    if (!e) return;
    if (e.warmups?.length) { delete e.warmups; commit('Warm-up removed.'); return; }
    const list = warmupSets(e);
    if (!list) { toast('Enter your working weight in set 1 first.'); return; }
    if (!list.length) { toast('That weight is light enough to start straight away.'); return; }
    e.warmups = list;
    commit('Warm-up added.');
  },
  warmTick: d => {
    const t = S.draft?.ex[+d.i]?.warmups?.[+d.k];
    if (!t) return;
    unlockAudio();
    t.done = !t.done;
    if (t.done) { buzz(40); if (S.restPrefs.auto) startRest(60, 'Warm-up rest'); }
    commit();
  },
  plates: d => {
    const e = S.draft?.ex[+d.i];
    if (!e) return;
    const bar = unit() === 'kg' ? barKg(e.name) : BARS.lb[EZ_MOVES.includes(e.name) ? 2 : 0], kg = workingWeight(e);
    openSheet('Plate calculator', '<div class="pair">' + field('Total, ' + unit(), 'plateTotal', kg ? toDisplay(kg) : '', 'number', 'step="2.5" min="0" data-input="plates"') + select('Bar, ' + unit(), 'plateBar', bar, BARS[unit()].map(b => [b, b + ' ' + unit()]), 'data-change="plates"') + '</div><div id="plateOut">' + plateResult(kg ? toDisplay(kg) : 0, bar) + '</div>');
  },
  swapSheet: d => {
    const e = S.draft?.ex[+d.i];
    if (!e) return;
    const options = swapOptions(e.name, new Set(S.draft.ex.map(x => x.name)));
    openSheet('Swap ' + e.name, options.length ? '<ul class="list">' + options.map(n => '<li><button class="navrow" data-act="swap" data-i="' + d.i + '" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<span class="navtext"><b>' + esc(n) + '</b><small>' + EXERCISES[n].gear + '</small></span>' + icon('next', 'chev') + '</button></li>').join('') + '</ul>' : empty('No other exercise for this muscle is free to swap in.'));
  },
  swap: d => {
    const at = +d.i, e = S.draft?.ex[at];
    if (!e) return;
    const [, , lo, hi] = planSpec(d.name);
    const next = { name: d.name, lo, hi, sets: e.sets.map(() => ({ weight: 0, reps: 0, done: false })) };
    /* Sets already logged are kept; the new movement goes underneath. */
    const logged = e.sets.some(t => t.done);
    if (logged) next.sets = next.sets.filter((x, k) => !e.sets[k].done);
    if (logged && !next.sets.length) next.sets = [{ weight: 0, reps: 0, done: false }];
    if (logged) { e.sets = e.sets.filter(t => t.done); S.draft.ex.splice(at + 1, 0, next); } else S.draft.ex[at] = next;
    closeSheet();
    commit(d.name + ' swapped in.');
  },
  noteSheet: d => {
    const e = S.draft?.ex[+d.i];
    if (!e) return;
    openSheet('Note for ' + e.name, '<label class="field"><span>Shown every time you do this exercise</span><textarea id="noteText" rows="3" maxlength="200" placeholder="Seat height, grip, what felt right">' + esc(S.exNotes[e.name] || '') + '</textarea></label><button class="btn primary block" data-act="saveNote" data-i="' + d.i + '">Save note</button>');
  },
  saveNote: d => {
    const e = S.draft?.ex[+d.i];
    if (!e) return;
    const text = $('noteText').value.trim();
    if (text) S.exNotes[e.name] = text; else delete S.exNotes[e.name];
    closeSheet();
    commit(text ? 'Note saved.' : 'Note removed.');
  },
  voiceToggle: () => {
    if (!('speechSynthesis' in window)) { toast('This browser has no voice.'); return; }
    S.restPrefs.voice = !S.restPrefs.voice;
    speak('Voice coach on.');
    commit();
  }
};

const paintPlates = () => { $('plateOut').innerHTML = plateResult(pos($('plateTotal').value), Number($('plateBar').value)); };
