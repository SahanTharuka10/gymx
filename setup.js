'use strict';
/* First-run setup and the schedule maker: body details and photos, equipment,
   a generated schedule or the person's own, and the editor for it. */

/* Filled in from the owner's equipment. Every value can be changed in the app. */
const DEFAULT_GEAR = {
  db: [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20], bench: true, barbell: true, ez: true, rack: false, barKg: 15, ezKg: 10,
  plates: { 20: 0, 15: 0, 10: 2, 5: 2, 2.5: 2, 1.25: 0 }
};

/* What each movement needs. Anything not listed needs nothing. */
const NEEDS = {
  'DB Bench Press': ['db', 'bench'], 'Incline DB Press': ['db', 'bench'], 'Incline DB Fly': ['db', 'bench'], 'DB Floor Press': ['db'],
  'DB Shoulder Press': ['db'], 'Barbell Overhead Press': ['barbell'], 'Lateral Raise': ['db'], 'DB Front Raise': ['db'], 'Reverse Fly': ['db'],
  'DB Overhead Triceps Extension': ['db'], 'EZ Skull Crusher': ['ez', 'bench'], 'Lying DB Triceps Extension': ['db', 'bench'],
  'Barbell Row': ['barbell'], 'One-arm DB Row': ['db'], 'Chest-supported DB Row': ['db', 'bench'], 'DB Shrug': ['db'],
  'EZ Curl': ['ez'], 'DB Curl': ['db'], 'Hammer Curl': ['db'], 'Incline DB Curl': ['db', 'bench'],
  'Goblet Squat': ['db'], 'Romanian Deadlift': ['weights'], 'Reverse Lunge': ['db'], 'DB Split Squat': ['db'],
  'DB Hip Thrust': ['db', 'bench'], 'DB Step-up': ['db', 'bench'], 'Calf Raise': ['db'],
  'Barbell Bench Press': ['barbell', 'bench', 'rack'], 'Barbell Squat': ['barbell', 'rack']
};
const canDo = (name, g) => (NEEDS[name] || []).every(n => n === 'db' ? g.db.length > 0 : n === 'weights' ? g.db.length > 0 || g.barbell : g[n]);

/* Each slot lists its options, best first. */
const SLOTS = {
  flat: ['Barbell Bench Press', 'DB Bench Press', 'DB Floor Press', 'Push-up'],
  incline: ['Incline DB Press', 'Push-up'],
  fly: ['Incline DB Fly'],
  front: ['Barbell Overhead Press', 'DB Shoulder Press'],
  press: ['DB Shoulder Press', 'Barbell Overhead Press'],
  lateral: ['Lateral Raise'], frontRaise: ['DB Front Raise'], rear: ['Reverse Fly'],
  tri: ['DB Overhead Triceps Extension', 'Lying DB Triceps Extension'],
  skull: ['EZ Skull Crusher', 'Lying DB Triceps Extension', 'DB Overhead Triceps Extension'],
  row: ['Barbell Row', 'One-arm DB Row'], oneArm: ['One-arm DB Row', 'Barbell Row'], chestRow: ['Chest-supported DB Row', 'One-arm DB Row'],
  ezCurl: ['EZ Curl', 'DB Curl'], hammer: ['Hammer Curl'], inclineCurl: ['Incline DB Curl', 'DB Curl'], shrug: ['DB Shrug'],
  squat: ['Barbell Squat', 'Goblet Squat'], goblet: ['Goblet Squat'], hinge: ['Romanian Deadlift'],
  lunge: ['Reverse Lunge'], split: ['DB Split Squat'], thrust: ['DB Hip Thrust'], stepup: ['DB Step-up'], calf: ['Calf Raise'],
  plank: ['Plank'], deadbug: ['Dead Bug'], crunch: ['Crunch'], legraise: ['Lying Leg Raise']
};

/* [name, colour, slots in order of importance] */
const DAY_TEMPLATES = {
  pushA: ['Push A', 'push', ['flat', 'front', 'incline', 'lateral', 'tri', 'fly', 'crunch']],
  pushB: ['Push B', 'push', ['incline', 'press', 'flat', 'frontRaise', 'skull', 'lateral', 'plank']],
  pullA: ['Pull A', 'pull', ['row', 'oneArm', 'rear', 'ezCurl', 'hammer', 'shrug', 'legraise']],
  pullB: ['Pull B', 'pull', ['chestRow', 'row', 'rear', 'inclineCurl', 'ezCurl', 'shrug', 'crunch']],
  legsA: ['Legs A', 'legs', ['squat', 'hinge', 'lunge', 'calf', 'plank', 'thrust', 'crunch']],
  legsB: ['Legs B', 'legs', ['split', 'goblet', 'hinge', 'thrust', 'calf', 'deadbug', 'stepup']],
  upperA: ['Upper A', 'custom', ['flat', 'row', 'front', 'oneArm', 'ezCurl', 'tri', 'lateral']],
  upperB: ['Upper B', 'custom', ['incline', 'chestRow', 'press', 'lateral', 'hammer', 'skull', 'rear']],
  lowerA: ['Lower A', 'legs', ['squat', 'hinge', 'lunge', 'calf', 'plank', 'thrust', 'crunch']],
  lowerB: ['Lower B', 'legs', ['split', 'thrust', 'goblet', 'calf', 'deadbug', 'stepup', 'legraise']],
  fullA: ['Full body A', 'custom', ['goblet', 'flat', 'row', 'front', 'hinge', 'ezCurl', 'plank']],
  fullB: ['Full body B', 'custom', ['hinge', 'incline', 'oneArm', 'split', 'lateral', 'tri', 'deadbug']],
  fullC: ['Full body C', 'custom', ['lunge', 'press', 'chestRow', 'flat', 'thrust', 'hammer', 'legraise']]
};

const splitFor = (count, level) => ({
  1: ['fullA'],
  2: ['fullA', 'fullB'],
  3: level === 'new' ? ['fullA', 'fullB', 'fullC'] : ['pushA', 'pullA', 'legsA'],
  4: ['upperA', 'lowerA', 'upperB', 'lowerB'],
  5: ['pushA', 'pullA', 'legsA', 'upperB', 'lowerB'],
  6: ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB']
}[count]);

const COMPOUND = ['Barbell Bench Press', 'DB Bench Press', 'Incline DB Press', 'DB Floor Press', 'DB Shoulder Press', 'Barbell Overhead Press', 'Barbell Row', 'One-arm DB Row', 'Chest-supported DB Row', 'Goblet Squat', 'Barbell Squat', 'Romanian Deadlift', 'Reverse Lunge', 'DB Split Squat', 'DB Hip Thrust', 'DB Step-up', 'Push-up'];

/* [name, sets, low reps, high reps] */
function prescribe(name, level) {
  const big = COMPOUND.includes(name), sets = big ? (level === 'experienced' ? 4 : 3) : (level === 'new' ? 2 : 3);
  if (name === 'Plank') return level === 'new' ? [name, 2, 20, 30] : [name, 3, 30, 45];
  if (name === 'Calf Raise') return [name, sets, 12, 20];
  if (BODYWEIGHT.includes(name)) return [name, sets, 8, 15];
  if (big) return [name, sets, level === 'new' ? 10 : 8, 12];
  return [name, sets, name === 'Lateral Raise' || name === 'Reverse Fly' ? 12 : 10, 15];
}

const listText = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0] || '';
function focusOf(list) {
  const muscles = [...new Set(list.map(([n]) => worksOf(n)?.[0][0]).filter(Boolean))].slice(0, 4);
  return muscles.length ? listText(muscles.map((m, i) => i ? m.toLowerCase() : m)) : 'Your session';
}
function toneFor(list) {
  const kinds = list.map(([n]) => worksOf(n)?.[2]).filter(k => k && k !== 'core');
  return ['push', 'pull', 'legs'].find(k => kinds.length && kinds.filter(x => x === k).length >= kinds.length * 0.7) || 'custom';
}

/* A schedule from training days, experience, session length and equipment. */
function buildPlan({ days, level, minutes, gear }) {
  let weekdays = days.map((on, i) => on ? i : -1).filter(i => i >= 0);
  /* At least one full rest day a week. */
  weekdays = weekdays.slice(0, 6);
  if (!weekdays.length) return null;
  const count = { 30: 4, 45: 5, 60: 6 }[minutes] || 5;
  const keys = splitFor(weekdays.length, level);
  const planDays = keys.map(key => {
    const [label, tone, slots] = DAY_TEMPLATES[key], list = [];
    for (const slot of slots) {
      if (list.length >= count) break;
      const name = SLOTS[slot].find(n => canDo(n, gear) && !list.some(x => x[0] === n));
      if (name) list.push(prescribe(name, level));
    }
    /* "Push A" is just "Push" when there is no "Push B". */
    const stem = label.replace(/ [ABC]$/, ''), alone = keys.filter(k => DAY_TEMPLATES[k][0].replace(/ [ABC]$/, '') === stem).length === 1;
    return { name: alone ? stem : label, tone, focus: focusOf(list), ex: list };
  });
  const week = Array(7).fill(REST_DAY);
  weekdays.forEach((w, i) => { week[w] = i; });
  return { plan: { source: 'auto', made: today(), level, days: planDays }, week };
}

/* ---------- typed and pasted exercise names ---------- */

const nameKey = s => s.toLowerCase().replace(/dumb ?bells?/g, 'db').replace(/[^a-z0-9]/g, '').replace(/s$/, '');
const ALIASES = {
  'front press': 'Barbell Overhead Press', 'overhead press': 'Barbell Overhead Press', 'military press': 'Barbell Overhead Press',
  'shoulder press': 'DB Shoulder Press', 'incline press': 'Incline DB Press', 'incline bench press': 'Incline DB Press', 'incline fly': 'Incline DB Fly',
  'side raise': 'Lateral Raise', 'front raise': 'DB Front Raise', 'rear delt fly': 'Reverse Fly', 'bent over row': 'Barbell Row', 'one arm row': 'One-arm DB Row',
  'bicep curl': 'DB Curl', 'barbell curl': 'EZ Curl', 'ez bar curl': 'EZ Curl', 'skull crusher': 'EZ Skull Crusher', 'rdl': 'Romanian Deadlift',
  'lunge': 'Reverse Lunge', 'calf raises': 'Calf Raise', 'shrug': 'DB Shrug', 'hip thrust': 'DB Hip Thrust', 'pushup': 'Push-up', 'leg raise': 'Lying Leg Raise'
};
function findExercise(text) {
  const key = nameKey(text);
  return Object.keys(EXERCISES).find(n => nameKey(n) === key) || Object.entries(ALIASES).find(([a]) => nameKey(a) === key)?.[1] || null;
}
const guessMuscle = s => [
  [/squat|lunge|leg|calf|quad|ham|glute|thrust/i, 'Legs'], [/curl|tricep|bicep|skull|pushdown|arm/i, 'Arms'], [/shoulder|raise|delt|overhead|front press|military/i, 'Shoulders'],
  [/bench|chest|fly|crossover|pec|push.?up|dip|press/i, 'Chest'], [/row|pull|lat|deadlift|shrug|back/i, 'Back'], [/plank|crunch|abs|sit.?up|core|twist/i, 'Core']
].find(([re]) => re.test(s))?.[1] || 'Other';

/* Lines like "Bench press 4x10" or "Curl 3 x 8-12". Other lines start a day. */
function parseSchedule(text) {
  const days = [], custom = {};
  let day = null;
  const open = name => { day = { name: cleanName(name.replace(/[:\-–]+$/, ''), 30) || 'Day ' + (days.length + 1), ex: [] }; days.push(day); };
  String(text).slice(0, 4000).split(/\r?\n/).forEach(raw => {
    const line = raw.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s*/, '').trim();
    if (!line) return;
    const m = line.match(/^(.*?)[\s:–—-]*(\d{1,2})\s*(?:x|×|\*|sets?\s*(?:of|x)?)\s*(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?\s*(?:reps?|seconds?|secs?|s)?\s*$/i);
    const written = cleanName(m ? m[1].replace(/[\s:–—-]+$/, '') : line);
    const known = written && findExercise(written);
    if (!m && !known) { open(written || line); return; }
    if (!written) return;
    if (!day) open('Day 1');
    const name = known || written.charAt(0).toUpperCase() + written.slice(1);
    if (!known) custom[name] = guessMuscle(name);
    const base = prescribe(name, 'some');
    day.ex.push(m ? [name, Math.min(10, Math.max(1, +m[2])), Math.max(1, +m[3]), Math.max(+m[3], +(m[4] || m[3]))] : base);
  });
  return { days: days.filter(d => d.ex.length).slice(0, 6), custom };
}

/* ---------- setup state ---------- */

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const copy = x => JSON.parse(JSON.stringify(x));

function newSetup(first) {
  const p = S.profile;
  return {
    first, step: first ? 0 : 1, name: p.name === 'Athlete' ? '' : p.name, age: p.age, sex: p.sex, height: p.height, weight: toDisplay(p.weight),
    goal: p.goal, activity: p.activity, level: S.myPlan?.level || 'new', minutes: 45,
    days: S.myPlan ? S.schedule.map(v => v !== REST_DAY) : [true, false, true, false, true, false, false],
    gear: copy(S.gear || DEFAULT_GEAR), photos: [null, null], result: null, edit: null
  };
}

const STEP = { name: 0, body: 1, training: 2, gear: 3, choose: 4, preview: 5, editor: 6 };

function setupStep(n) {
  ui.setup.step = n;
  render();
  window.scrollTo(0, 0);
}

/* ---------- screens ---------- */

const choiceChips = (key, current, options) => '<div class="seg" role="group">' + options.map(([v, t]) => '<button data-act="sfPick" data-k="' + key + '" data-v="' + v + '" aria-pressed="' + (String(v) === String(current)) + '">' + t + '</button>').join('') + '</div>';

function setupShell(title, sub, body, footer) {
  const st = ui.setup, from = st.first ? 0 : 1, at = Math.min(st.step, STEP.preview) - from, total = STEP.preview - from;
  return '<div class="wrap setup"><header class="setupbar"><button class="round" data-act="sfBack" aria-label="Back">' + icon('back') + '</button><div class="progress" role="img" aria-label="Step ' + (at + 1) + ' of ' + (total + 1) + '">' +
    Array.from({ length: total + 1 }, (_, i) => '<i class="' + (i <= at ? 'on' : '') + '"></i>').join('') + '</div></header>' +
    '<h1>' + title + '</h1>' + (sub ? '<p class="soft">' + sub + '</p>' : '') + body + (footer ? '<div class="stickybar">' + footer + '</div>' : '') + '</div>';
}

const sfInput = (label, key, value, type = 'number', extra = '') => field(label, 'sf_' + key, value, type, 'data-input="sf" data-k="' + key + '" ' + extra);

function photoSlot(i, label) {
  const data = ui.setup.photos[i];
  return data
    ? '<figure class="photoslot"><img src="' + data + '" alt="' + label + ' photo"><button class="round glass" data-act="sfPhotoClear" data-i="' + i + '" aria-label="Remove ' + label + ' photo">' + icon('trash') + '</button><figcaption>' + label + '</figcaption></figure>'
    : '<label class="photoslot empty-slot">' + icon('camera') + '<b>' + label + '</b><small>Optional</small><input type="file" accept="image/*" data-change="sfPhoto" data-i="' + i + '" hidden></label>';
}

function screenBody() {
  const st = ui.setup;
  return setupShell('About you', 'Your weight sets your starting weights and food targets. It stays on this phone.',
    '<div class="pair">' + sfInput('Weight, ' + unit(), 'weight', st.weight, 'number', 'step="0.1" min="1"') + sfInput('Height, cm', 'height', st.height) + '</div>' +
    '<div class="pair">' + sfInput('Age', 'age', st.age) + select('Sex', 'sf_sex', st.sex, [['male', 'Male'], ['female', 'Female']], 'data-change="sf" data-k="sex"') + '</div>' +
    section('Starting photos', '<div class="photoslots">' + photoSlot(0, 'Front') + photoSlot(1, 'Side') + '</div><p class="soft">Saved on this phone under Progress, so you can compare later. The app does not analyse them.</p>'),
    btn('Continue', 'sfNext', 'primary block'));
}

function screenTraining() {
  const st = ui.setup, n = st.days.filter(Boolean).length;
  return setupShell('Your training', '',
    select('Goal', 'sf_goal', st.goal, [['lose', 'Lose fat'], ['recomp', 'Lose fat and build muscle'], ['maintain', 'Stay in shape'], ['gain', 'Build muscle']], 'data-change="sf" data-k="goal"') +
    select('How active are you outside the gym?', 'sf_activity', st.activity, [[1.2, 'Mostly sitting'], [1.375, 'Lightly active'], [1.55, 'Active'], [1.725, 'Very active']], 'data-change="sf" data-k="activity"') +
    section('Experience', choiceChips('level', st.level, [['new', 'New'], ['some', '6+ months'], ['experienced', '2+ years']])) +
    section('Training days', '<div class="daypick">' + WEEKDAY_SHORT.map((d, i) => '<button data-act="sfDay" data-d="' + i + '" aria-pressed="' + st.days[i] + '" aria-label="' + d + '">' + d.charAt(0) + '</button>').join('') + '</div><p class="soft">' + (n === 7 ? 'Six training days at most. Sunday stays a rest day.' : plural(n, 'day') + ' a week') + '</p>') +
    section('Time per workout', choiceChips('minutes', st.minutes, [[30, '30 min'], [45, '45 min'], [60, '60 min']])),
    btn('Continue', 'sfNext', 'primary block'));
}

function screenGear() {
  const g = ui.setup.gear;
  const stepper = size => '<li><span>' + size + ' kg plates</span><button class="round" data-act="sfPlate" data-k="' + size + '" data-d="-1" aria-label="One less ' + size + ' kg plate">' + icon('minus') + '</button><b>' + (g.plates[size] || 0) + '</b><button class="round" data-act="sfPlate" data-k="' + size + '" data-d="1" aria-label="One more ' + size + ' kg plate">' + icon('plus') + '</button></li>';
  return setupShell('Your equipment', 'Check that this matches what you have. Plans and weight suggestions use only these.',
    section('Dumbbell pairs, kg', '<div class="chips wrapchips">' + [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30].map(k => '<button class="chip" data-act="sfDb" data-k="' + k + '" aria-pressed="' + g.db.includes(k) + '">' + k + '</button>').join('') + '</div>') +
    section('Bench and bars', toggle('Adjustable bench', g.bench, 'sfGear', 'data-k="bench"', 'Flat and incline') +
      toggle('Barbell', g.barbell, 'sfGear', 'data-k="barbell"') + (g.barbell ? select('Barbell weight', 'sf_barKg', g.barKg, [[20, '20 kg'], [15, '15 kg'], [10, '10 kg'], [7.5, '7.5 kg']], 'data-change="sf" data-k="barKg"') : '') +
      toggle('EZ curl bar', g.ez, 'sfGear', 'data-k="ez"') + (g.ez ? select('EZ bar weight', 'sf_ezKg', g.ezKg, [[15, '15 kg'], [10, '10 kg'], [7.5, '7.5 kg']], 'data-change="sf" data-k="ezKg"') : '') +
      toggle('Squat and bench rack', g.rack, 'sfGear', 'data-k="rack"', 'Turn on only if it has safety bars or you have a spotter')) +
    (g.barbell || g.ez ? section('Plates, total of each', '<ul class="rows platerows">' + [20, 15, 10, 5, 2.5, 1.25].map(stepper).join('') + '</ul>') : ''),
    btn('Continue', 'sfNext', 'primary block'));
}

function screenChoose() {
  return setupShell('Your schedule', 'Pick one. You can change it any time.',
    '<button class="choice" data-act="sfGenerate">' + icon('spark') + '<span><b>Generate it for me</b><small>Built from your weight, goal, days and equipment</small></span>' + icon('next', 'chev') + '</button>' +
    '<button class="choice" data-act="sfOwn">' + icon('plus') + '<span><b>Enter my own schedule</b><small>Pick exercises, or paste the list you already have</small></span>' + icon('next', 'chev') + '</button>', '');
}

const weekdayNames = (week, i) => WEEKDAY_SHORT.filter((d, w) => week[w] === i).join(', ');

function screenPreview() {
  const st = ui.setup, { plan, week } = st.result;
  const who = { weight: fromInput(st.weight), sex: st.sex, age: +st.age };
  const load = name => {
    if (loadKind(name) === 'body') return '';
    const kg = startKg(name, who, st.level);
    return kg ? 'start ' + weightText(kg) + (loadKind(name) === 'db' && !singleDumbbell(name) ? ' each' : '') : '';
  };
  return setupShell('Your new schedule', plan.days.length + ' training ' + (plan.days.length === 1 ? 'day' : 'days') + ' a week, built for your equipment.',
    plan.days.map((d, i) => '<article class="dayplan tone-' + d.tone + '"><header><h2>' + esc(d.name) + '</h2><span>' + weekdayNames(week, i) + '</span></header><p class="soft">' + esc(d.focus) + '</p><ul class="rows">' +
      d.ex.map(([n, sets, lo, hi]) => '<li><span>' + esc(n) + '<small>' + load(n) + '</small></span><b>' + sets + ' × ' + (lo === hi ? lo : lo + '–' + hi) + (exInfo(n).seconds ? ' s' : '') + '</b></li>').join('') + '</ul></article>').join('') +
    '<p class="soft">Starting weights are careful guesses. Warm up first, and stop if something hurts. Check with a doctor first if you have a health condition.</p>' +
    btn('Change exercises', 'sfEditResult', 'soft-btn block'),
    btn('Use this schedule', 'sfUse', 'primary block'));
}

function screenEditor() {
  const e = ui.setup.edit;
  const days = e.days.map((d, i) => '<article class="dayplan editday"><header><input type="text" maxlength="30" value="' + esc(d.name) + '" data-input="edName" data-d="' + i + '" aria-label="Day name">' +
    (e.days.length > 1 ? '<button class="round" data-act="edRemoveDay" data-d="' + i + '" aria-label="Remove ' + esc(d.name) + '">' + icon('trash') + '</button>' : '') + '</header>' +
    '<div class="daypick">' + WEEKDAY_SHORT.map((w, k) => '<button data-act="edWeek" data-d="' + i + '" data-w="' + k + '" aria-pressed="' + (e.week[k] === i) + '" aria-label="' + w + '">' + w.charAt(0) + '</button>').join('') + '</div>' +
    (d.ex.length ? '<ul class="edrows"><li class="edhead"><span>Exercise</span><span>Sets</span><span>Reps</span><i></i></li>' + d.ex.map(([n, sets, lo, hi], k) => '<li><b>' + esc(n) + '</b><input type="number" inputmode="numeric" min="1" max="10" value="' + sets + '" data-change="edSets" data-d="' + i + '" data-x="' + k + '" aria-label="Sets for ' + esc(n) + '"><input type="text" inputmode="text" maxlength="7" value="' + (lo === hi ? lo : lo + '-' + hi) + '" data-change="edReps" data-d="' + i + '" data-x="' + k + '" aria-label="Reps for ' + esc(n) + '"><button class="round" data-act="edRemove" data-d="' + i + '" data-x="' + k + '" aria-label="Remove ' + esc(n) + '">' + icon('close') + '</button></li>').join('') + '</ul>' : '') +
    btn(icon('plus') + 'Add exercise', 'edPick', 'soft-btn block small', 'data-d="' + i + '"') + '</article>').join('');
  return setupShell('My schedule', 'Name each day, tap the weekdays you do it, then add exercises.',
    btn('Paste a written schedule', 'edPasteSheet', 'soft-btn block') + days +
    (e.days.length < 6 ? btn(icon('plus') + 'Add a day', 'edAddDay', 'ghost block') : ''),
    btn('Save schedule', 'edSave', 'primary block'));
}

function screenWelcome() {
  ui.setup = ui.setup || newSetup(true);
  if (ui.setup.step === STEP.name) {
    return '<section class="welcome">' + img(SCENES.welcome, 'hero') + '<div class="welcome-body"><h1>Train at home like you mean it</h1><p>Your schedule, your sets, your food and your rest in one place.</p>' +
      sfInput('What should we call you?', 'name', ui.setup.name, 'text', 'maxlength="40" autocomplete="given-name" placeholder="Your name"') +
      btn('Get started', 'sfNext', 'primary block') + btn('Skip for now', 'welcomeSkip', 'ghost block') + '</div></section>';
  }
  return screenSetup();
}

function screenSetup() {
  ui.setup = ui.setup || newSetup(false);
  const st = ui.setup;
  if (st.step === STEP.preview && !st.result) st.step = STEP.choose;
  if (st.step === STEP.editor && !st.edit) st.step = STEP.choose;
  return [screenBody, screenBody, screenTraining, screenGear, screenChoose, screenPreview, screenEditor][st.step]();
}

/* ---------- saving ---------- */

function saveDetails() {
  const st = ui.setup, p = S.profile, kg = fromInput(st.weight), first = st.first;
  const changed = Math.abs(toDisplay(kg) - toDisplay(p.weight)) > 0.05;
  p.name = cleanName(st.name, 40) || 'Athlete';
  Object.assign(p, { age: pos(st.age), sex: st.sex, height: pos(st.height), weight: kg, goal: st.goal, activity: Number(st.activity) });
  if (first) {
    p.protein = Math.round(kg * 1.7 / 5) * 5;
    p.waterGoal = Math.round(kg * 35 / 250) * 250;
  }
  if (first || changed) logWeight(kg);
}

function useSchedule(plan, week) {
  const st = ui.setup;
  saveDetails();
  S.gear = cleanGear(st.gear);
  S.myPlan = cleanPlan(plan);
  S.schedule = week.map(v => v < S.myPlan.days.length ? v : REST_DAY);
  S.start = '';
  S.restOverride = '';
  S.profile.onboarded = true;
  usePlan();
  const added = st.photos.filter(Boolean).map(data => ({ id: uid(), date: today(), data }));
  S.photos.push(...added);
  if (!save() && added.length) { S.photos = S.photos.filter(x => !added.includes(x)); save(); }
  ui.setup = null;
  ui.trainTab = 'plans';
  go('today');
  toast('Your schedule is ready.');
}

/* ---------- actions ---------- */

function pickerList(query = '') {
  const q = query.trim().toLowerCase(), g = ui.setup.gear;
  const names = Object.keys(EXERCISES).filter(n => n.toLowerCase().includes(q)).sort((a, b) => canDo(b, g) - canDo(a, g));
  return names.map(n => '<li><button class="navrow" data-act="edAdd" data-name="' + esc(n) + '">' + img(exThumb(n), 'thumb') + '<span class="navtext"><b>' + esc(n) + '</b><small>' + EXERCISES[n].muscle + (canDo(n, g) ? '' : ', needs equipment you have not ticked') + '</small></span>' + icon('plus', 'chev') + '</button></li>').join('') || '<li><p class="soft">No match. Add it as your own below.</p></li>';
}

let pickDay = 0;
function addToDay(name) {
  const day = ui.setup.edit.days[pickDay];
  if (!day) return;
  if (day.ex.some(x => x[0] === name)) { toast(name + ' is already in this day.'); return; }
  if (day.ex.length >= 14) { toast('That day is full.'); return; }
  day.ex.push(prescribe(name, ui.setup.level));
  render();
  toast(name + ' added.');
}

const blankDay = n => ({ name: 'Day ' + n, ex: [] });

function editorFrom(plan, week) {
  return { days: copy(plan.days).map(d => ({ name: d.name, ex: d.ex })), week: [...week] };
}

const setupActions = {
  openSetup: () => { ui.setup = newSetup(false); go('setup'); },
  hidePlanCard: () => { S.planCardOff = true; commit(); },
  builtinPlans: async () => {
    if (!await ask('Use the original plans?', 'Your own schedule is removed. Workout history stays.', 'Use original plans', true)) return;
    S.myPlan = null; S.schedule = [0, 1, 2, 3, 4, 5, 6]; S.start = ''; S.restOverride = '';
    usePlan(); commit('Original plans restored.');
  },

  sfBack: () => {
    const st = ui.setup;
    if (st.step === STEP.editor) { setupStep(st.result ? STEP.preview : STEP.choose); return; }
    if (st.step > (st.first ? 0 : 1)) { setupStep(st.step - 1); return; }
    ui.setup = null;
    if (depth > 0) { depth--; history.back(); } else go('more');
  },
  sfNext: () => {
    const st = ui.setup;
    if (st.step === STEP.body) {
      const age = pos(st.age), height = pos(st.height), weight = fromInput(st.weight);
      if (!(age >= 10 && age <= 100) || !(height >= 100 && height <= 250) || !(weight >= 25 && weight <= 300)) { toast('Check your weight, height and age.'); return; }
    }
    if (st.step === STEP.training && !st.days.some(Boolean)) { toast('Pick at least one training day.'); return; }
    if (st.step === STEP.gear) { S.gear = cleanGear(st.gear); save(); }
    setupStep(st.step + 1);
  },
  sfPick: d => { ui.setup[d.k] = d.k === 'minutes' ? +d.v : d.v; render(); },
  sfDay: d => { ui.setup.days[+d.d] = !ui.setup.days[+d.d]; render(); },
  sfDb: d => { const g = ui.setup.gear, k = +d.k; g.db = g.db.includes(k) ? g.db.filter(x => x !== k) : [...g.db, k].sort((a, b) => a - b); render(); },
  sfGear: d => { ui.setup.gear[d.k] = !ui.setup.gear[d.k]; render(); },
  sfPlate: d => { const p = ui.setup.gear.plates; p[d.k] = Math.min(12, Math.max(0, (p[d.k] || 0) + Number(d.d))); render(); },
  sfPhotoClear: d => { ui.setup.photos[+d.i] = null; render(); },
  sfGenerate: () => {
    const st = ui.setup;
    st.result = buildPlan(st);
    if (!st.result || st.result.plan.days.some(x => !x.ex.length)) { st.result = null; toast('Add some equipment or training days first.'); return; }
    st.edit = null;
    setupStep(STEP.preview);
  },
  sfOwn: () => {
    const st = ui.setup;
    st.result = null;
    st.edit = st.edit || (S.myPlan ? editorFrom(S.myPlan, S.schedule) : { days: [blankDay(1)], week: Array(7).fill(REST_DAY) });
    setupStep(STEP.editor);
  },
  sfEditResult: () => { ui.setup.edit = editorFrom(ui.setup.result.plan, ui.setup.result.week); setupStep(STEP.editor); },
  sfUse: () => useSchedule(ui.setup.result.plan, ui.setup.result.week),

  edWeek: d => { const w = ui.setup.edit.week, k = +d.w; w[k] = w[k] === +d.d ? REST_DAY : +d.d; render(); },
  edAddDay: () => { const e = ui.setup.edit; if (e.days.length < 6) { e.days.push(blankDay(e.days.length + 1)); render(); } },
  edRemoveDay: async d => {
    const e = ui.setup.edit, i = +d.d;
    if (e.days[i].ex.length && !await ask('Remove this day?', e.days[i].name + ' and its exercises will be removed from the schedule.', 'Remove day', true)) return;
    e.days.splice(i, 1);
    e.week = e.week.map(v => v === i ? REST_DAY : v !== REST_DAY && v > i ? v - 1 : v);
    render();
  },
  edRemove: d => { ui.setup.edit.days[+d.d].ex.splice(+d.x, 1); render(); },
  edPick: d => {
    pickDay = +d.d;
    openSheet('Add exercises', '<label class="searchbox">' + icon('search') + '<input type="search" data-input="edSearch" placeholder="Search" aria-label="Search exercises"></label><ul class="list" id="pickList">' + pickerList() + '</ul>' +
      '<h4>Add your own</h4>' + field('Exercise name', 'ownName', '', 'text', 'maxlength="48"') + select('Muscle', 'ownMuscle', 'Chest', [...MUSCLES, 'Other'].map(m => [m, m])) + btn('Add my exercise', 'edAddOwn', 'soft-btn block') + btn('Done', 'closeSheet', 'primary block'));
  },
  edAdd: d => addToDay(d.name),
  edAddOwn: () => {
    const typed = cleanName($('ownName').value);
    if (!typed) { toast('Type the exercise name.'); return; }
    const name = findExercise(typed) || typed;
    if (!Object.hasOwn(EXERCISES, name)) { S.myExercises[name] = $('ownMuscle').value; registerExercises(S.myExercises); save(); }
    $('ownName').value = '';
    $('pickList').innerHTML = pickerList();
    addToDay(name);
  },
  edPasteSheet: () => openSheet('Paste your schedule', '<p class="soft">One exercise per line with sets and reps. A line without them starts a new day.</p><label class="field"><span>Schedule</span><textarea id="pasteText" rows="10" maxlength="4000" placeholder="Chest day&#10;Bench press 4x10&#10;Incline press 3x8-12&#10;&#10;Back day&#10;Barbell row 3x10"></textarea></label>' + btn('Read it', 'edPaste', 'primary block')),
  edPaste: () => {
    const { days, custom } = parseSchedule($('pasteText').value);
    if (!days.length) { toast('No exercises found. Write them like “Curl 3x10”.'); return; }
    Object.assign(S.myExercises, custom);
    registerExercises(S.myExercises);
    save();
    const spread = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] }[days.length];
    const week = Array(7).fill(REST_DAY);
    spread.forEach((w, i) => { week[w] = i; });
    ui.setup.edit = { days, week };
    closeSheet();
    render();
    toast(plural(days.length, 'day') + ' added. Check the weekdays.');
  },
  edSave: () => {
    const e = ui.setup.edit;
    const empty = e.days.findIndex(d => !d.ex.length), loose = e.days.findIndex((d, i) => !e.week.includes(i));
    if (empty >= 0) { toast('Add an exercise to ' + (e.days[empty].name || 'day ' + (empty + 1)) + '.'); return; }
    if (loose >= 0) { toast('Tap a weekday for ' + (e.days[loose].name || 'day ' + (loose + 1)) + '.'); return; }
    const days = e.days.map(d => ({ name: d.name, tone: toneFor(d.ex), focus: focusOf(d.ex), ex: d.ex }));
    useSchedule({ source: 'own', made: today(), level: ui.setup.level, days }, e.week);
  }
};

const setupChanges = {
  sf: el => {
    const k = el.dataset.k;
    if (k === 'barKg' || k === 'ezKg') ui.setup.gear[k] = Number(el.value);
    else ui.setup[k] = el.value;
  },
  sfPhoto: async el => {
    const file = el.files[0], i = +el.dataset.i;
    if (!file) return;
    try { const data = await readPhoto(file); if (ui.setup) { ui.setup.photos[i] = data; render(); } }
    catch { toast('That file could not be read as a photo.'); }
  },
  edSets: el => {
    const x = ui.setup.edit.days[+el.dataset.d].ex[+el.dataset.x];
    x[1] = Math.min(10, Math.max(1, Math.round(pos(el.value)) || 1));
    el.value = x[1];
  },
  edReps: el => {
    const x = ui.setup.edit.days[+el.dataset.d].ex[+el.dataset.x], found = el.value.match(/\d{1,3}/g);
    if (found) { x[2] = Math.max(1, +found[0]); x[3] = Math.max(x[2], +(found[1] || found[0])); }
    el.value = x[2] === x[3] ? x[2] : x[2] + '-' + x[3];
  }
};

const setupInputs = {
  sf: el => { ui.setup[el.dataset.k] = el.value; },
  edName: el => { ui.setup.edit.days[+el.dataset.d].name = el.value; },
  edSearch: el => { $('pickList').innerHTML = pickerList(el.value); }
};
