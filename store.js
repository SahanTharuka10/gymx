'use strict';
/* State. Uses the same localStorage key and shape as earlier GymMate versions,
   so existing data and backups keep working. */

const KEY = 'gymmate';

const pad = n => String(n).padStart(2, '0');
const dateStr = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dateStr();
const fromDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysBetween = (a, b) => Math.round((fromDate(b) - fromDate(a)) / 86400000);
const weekStart = (d = new Date()) => { const x = addDays(d, -((d.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const pos = v => Math.max(0, num(v));
const str = (v, max = 120) => String(v ?? '').slice(0, max);
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];

const defaultReminders = () => ({
  workout: { on: false, time: '17:30', days: [1, 2, 3, 4, 5, 6] },
  water: { on: false, from: '08:00', to: '20:00', every: 2 },
  meals: { on: false, breakfast: '08:00', lunch: '13:00', dinner: '19:30' },
  weigh: { on: false, time: '07:00', day: 1 },
  sleep: { on: false, time: '22:00' }
});

const defaults = () => ({
  profile: { name: 'Athlete', age: 24, height: 170, weight: 64, calories: 0, protein: 110, unit: 'kg', dark: true, sex: 'male', activity: 1.55, goal: 'recomp', waterGoal: 2250, onboarded: false },
  workouts: [], foods: [], metrics: [], water: [], sleep: [], custom: [], photos: [], goals: [], start: '', notes: [],
  draft: null, exNotes: {}, adaptive: { enabled: false }, scans: [], aiReview: '', gear: null, myPlan: null, myExercises: {},
  schedule: [0, 1, 2, 3, 4, 5, 6], restOverride: '', reminders: defaultReminders(),
  restPrefs: { auto: true, seconds: 0, sound: true, vibrate: true, awake: true, voice: false }, rest: null, inbox: [], fired: {}
});

function cleanWorkout(w) {
  return {
    ...w,
    id: str(w.id || uid(), 40),
    name: str(w.name, 60) || 'Workout',
    date: isDate(w.date) ? w.date : today(),
    started: pos(w.started) || undefined,
    ended: pos(w.ended) || undefined,
    ex: arr(w.ex).map(e => ({
      name: str(e.name, 60), lo: pos(e.lo), hi: pos(e.hi),
      sets: arr(e.sets).map(t => ({ weight: pos(t.weight), reps: pos(t.reps), done: !!t.done })),
      ...(arr(e.warmups).length ? { warmups: arr(e.warmups).map(t => ({ weight: pos(t.weight), reps: pos(t.reps), done: !!t.done })) } : {})
    }))
  };
}

function cleanPlan(p) {
  if (!p || typeof p !== 'object') return null;
  const used = new Set();
  const days = arr(p.days).slice(0, 6).map((day, i) => {
    let name = cleanName(day.name, 30) || 'Day ' + (i + 1);
    while (used.has(name) || name === 'Rest') name += ' ' + (i + 1);
    used.add(name);
    const list = (Array.isArray(day.ex) ? day.ex : []).filter(x => Array.isArray(x) && cleanName(x[0])).slice(0, 14).map(([n, sets, lo, hi]) => {
      const low = Math.min(600, Math.max(1, Math.round(pos(lo)) || 8));
      return [cleanName(n), Math.min(10, Math.max(1, Math.round(pos(sets)) || 3)), low, Math.min(600, Math.max(low, Math.round(pos(hi)) || low))];
    });
    return { name, tone: ['push', 'pull', 'legs', 'custom'].includes(day.tone) ? day.tone : 'custom', focus: cleanName(day.focus, 60), ex: list };
  }).filter(day => day.ex.length);
  return days.length ? { source: p.source === 'own' ? 'own' : 'auto', made: isDate(p.made) ? p.made : today(), level: ['new', 'some', 'experienced'].includes(p.level) ? p.level : 'new', days } : null;
}

const DB_SIZES = [1, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 17.5, 20, 22.5, 25, 27.5, 30, 35, 40];
const PLATE_KG = [20, 15, 10, 5, 2.5, 1.25];
function cleanGear(g) {
  if (!g || typeof g !== 'object') return null;
  return {
    db: [...new Set((Array.isArray(g.db) ? g.db : []).map(Number).filter(n => DB_SIZES.includes(n)))].sort((a, b) => a - b),
    bench: !!g.bench, barbell: !!g.barbell, ez: !!g.ez, rack: !!g.rack,
    barKg: [20, 15, 10, 7.5].includes(num(g.barKg)) ? num(g.barKg) : 15,
    ezKg: [15, 10, 7.5].includes(num(g.ezKg)) ? num(g.ezKg) : 10,
    plates: Object.fromEntries(PLATE_KG.map(k => [k, Math.min(12, Math.floor(pos(g.plates?.[k])))]))
  };
}

/* Coerces anything loaded from storage or a backup file into safe types. */
function normalize(raw) {
  const d = defaults(), v = raw && typeof raw === 'object' ? raw : {};
  const s = { ...d, ...v };
  const p = { ...d.profile, ...(v.profile || {}) };
  p.name = str(p.name, 40).trim() || 'Athlete';
  p.age = pos(p.age) || 24;
  p.height = pos(p.height) || 170;
  p.weight = pos(p.weight) || 64;
  p.protein = pos(p.protein) || 110;
  p.calories = pos(p.calories);
  p.waterGoal = pos(p.waterGoal) || 2250;
  p.unit = p.unit === 'lb' ? 'lb' : 'kg';
  p.dark = p.dark !== false;
  p.sex = p.sex === 'female' ? 'female' : 'male';
  p.activity = [1.2, 1.375, 1.55, 1.725].includes(num(p.activity)) ? num(p.activity) : 1.55;
  p.goal = ['lose', 'recomp', 'maintain', 'gain'].includes(p.goal) ? p.goal : 'recomp';
  /* People who already used the app skip the welcome screens. */
  const used = ['workouts', 'foods', 'metrics', 'water', 'sleep'].some(k => arr(v[k]).length) || (v.profile && v.profile.onboarded === undefined);
  p.onboarded = !!p.onboarded || !!used;
  s.profile = p;

  s.workouts = arr(v.workouts).map(cleanWorkout);
  s.foods = arr(v.foods).map(f => ({ ...f, id: str(f.id || uid(), 40), name: str(f.name), date: isDate(f.date) ? f.date : today(), time: str(f.time, 5), cal: pos(f.cal), protein: pos(f.protein), carbs: pos(f.carbs), fat: pos(f.fat), key: str(f.key, 30) }));
  s.metrics = arr(v.metrics).map(m => ({ ...m, date: isDate(m.date) ? m.date : today(), weight: pos(m.weight), waist: pos(m.waist), chest: pos(m.chest), fat: pos(m.fat) })).filter(m => m.weight);
  s.water = arr(v.water).map(w => ({ date: isDate(w.date) ? w.date : today(), ml: num(w.ml) }));
  s.sleep = arr(v.sleep).map(x => ({ date: isDate(x.date) ? x.date : today(), hours: pos(x.hours), fatigue: ['low', 'medium', 'high'].includes(x.fatigue) ? x.fatigue : 'low', advice: str(x.advice, 200) }));
  s.custom = arr(v.custom).map(c => ({ name: str(c.name, 40), ex: (Array.isArray(c.ex) ? c.ex : []).map(n => str(n, 60)) })).filter(c => c.ex.length);
  const image = x => typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x);
  s.photos = arr(v.photos).filter(x => image(x.data)).map(x => ({ id: str(x.id || uid(), 40), date: isDate(x.date) ? x.date : today(), data: x.data }));
  s.scans = arr(v.scans).filter(x => image(x.photo)).map(x => ({ id: str(x.id || uid(), 40), date: isDate(x.date) ? x.date : today(), photo: x.photo }));
  s.goals = arr(v.goals).map(g => ({ name: str(g.name), done: !!g.done }));
  s.start = isDate(v.start) ? v.start : '';
  s.draft = v.draft && typeof v.draft === 'object' && Array.isArray(v.draft.ex) ? cleanWorkout(v.draft) : null;
  s.exNotes = Object.fromEntries(Object.entries(v.exNotes && typeof v.exNotes === 'object' ? v.exNotes : {}).filter(([, x]) => typeof x === 'string').map(([k, x]) => [str(k, 60), str(x, 200)]));
  s.adaptive = { enabled: !!(v.adaptive && v.adaptive.enabled) };
  s.aiReview = str(v.aiReview, 6000);
  s.myExercises = Object.fromEntries(Object.entries(v.myExercises && typeof v.myExercises === 'object' ? v.myExercises : {}).map(([k, m]) => [cleanName(k), MUSCLES.includes(m) ? m : 'Other']).filter(([k]) => k));
  s.myPlan = cleanPlan(v.myPlan);
  s.gear = cleanGear(v.gear);
  const planDays = s.myPlan ? s.myPlan.days.length : DEFAULT_PLANS.length;
  s.schedule = Array.isArray(v.schedule) && v.schedule.length === 7 ? v.schedule.map(n => { const i = Math.floor(pos(n)); return i < planDays ? i : REST_DAY; }) : d.schedule;
  s.restOverride = isDate(v.restOverride) ? v.restOverride : '';
  const r = defaultReminders();
  for (const k of Object.keys(r)) Object.assign(r[k], (v.reminders || {})[k] || {});
  r.workout.days = (Array.isArray(r.workout.days) ? r.workout.days : []).map(Number).filter(n => n >= 0 && n <= 6);
  const time = (x, f) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : f, base = defaultReminders();
  r.workout.time = time(r.workout.time, base.workout.time);
  r.water.from = time(r.water.from, base.water.from);
  r.water.to = time(r.water.to, base.water.to);
  r.water.every = Math.min(6, Math.max(1, Math.round(num(r.water.every)) || 2));
  ['breakfast', 'lunch', 'dinner'].forEach(k => { r.meals[k] = time(r.meals[k], base.meals[k]); });
  r.weigh.time = time(r.weigh.time, base.weigh.time);
  r.weigh.day = Math.min(6, Math.floor(pos(r.weigh.day)));
  r.sleep.time = time(r.sleep.time, base.sleep.time);
  s.reminders = r;
  s.restPrefs = { ...d.restPrefs, ...(v.restPrefs || {}) };
  s.restPrefs.seconds = pos(s.restPrefs.seconds);
  s.rest = v.rest && pos(v.rest.end) ? { end: pos(v.rest.end), total: pos(v.rest.total) || 90, label: str(v.rest.label, 80) } : null;
  s.inbox = arr(v.inbox).slice(0, 40).map(n => ({ id: str(n.id || uid(), 40), at: pos(n.at), title: str(n.title, 80), body: str(n.body, 200), route: str(n.route, 30), read: !!n.read }));
  s.fired = v.fired && typeof v.fired === 'object' ? v.fired : {};
  return s;
}

function load() {
  let text = null;
  try { text = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (!text) return defaults();
  try { return normalize(JSON.parse(text)); }
  catch {
    /* Keep the unreadable copy so nothing is lost. */
    try { localStorage.setItem(KEY + '-corrupt', text); } catch { /* full */ }
    return defaults();
  }
}

let S = load();
function usePlan() { registerExercises(S.myExercises); applyPlan(S.myPlan); }
usePlan();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch { if (typeof toast === 'function') toast('Storage is full. Export a backup, then delete some photos.'); return false; }
}

/* ---------- selectors ---------- */

const sum = (list, key) => list.reduce((a, x) => a + num(x[key]), 0);
const foodsOn = d => S.foods.filter(f => f.date === d);
const waterOn = d => Math.max(0, sum(S.water.filter(w => w.date === d), 'ml'));
const totalsOn = d => { const f = foodsOn(d); return { cal: Math.round(sum(f, 'cal')), protein: Math.round(sum(f, 'protein')), carbs: Math.round(sum(f, 'carbs')), fat: Math.round(sum(f, 'fat')) }; };

function bmr(p = S.profile) { return 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'female' ? -161 : 5); }
const bmi = (p = S.profile) => p.weight / Math.pow(p.height / 100, 2);

function targets(p = S.profile) {
  const tdee = Math.round(bmr(p) * p.activity);
  let adjust = { lose: -400, recomp: -250, maintain: 0, gain: 250 }[p.goal];
  /* No calorie deficit for under-18s or an underweight BMI. */
  if (adjust < 0 && (p.age < 18 || bmi(p) < 18.5)) adjust = 0;
  const floor = p.sex === 'female' ? 1200 : 1500;
  const cal = p.calories || Math.max(floor, Math.round((tdee + adjust) / 10) * 10);
  const protein = p.protein;
  const fat = Math.round(cal * 0.27 / 9);
  const carbs = Math.max(0, Math.round((cal - protein * 4 - fat * 9) / 4));
  return { cal, protein, carbs, fat, tdee, water: p.waterGoal };
}

/* ---------- schedule ---------- */

function cycleSlot(date = today()) {
  if (!S.start) return (fromDate(date).getDay() + 6) % 7;
  return Math.max(0, daysBetween(S.start, date) % 7);
}

const planFor = date => S.schedule[cycleSlot(date)];
const checkinOn = d => S.sleep.slice().reverse().find(x => x.date === d);

/* Local schedule adaptation uses logged training and recovery only. */
function todayPlan() {
  const td = today();
  if (S.restOverride === td) return REST_DAY;
  const base = planFor(td), count = PLANS.length;
  if (!S.adaptive.enabled) return base;
  const names = PLANS.map((p, i) => PLAN_NAMES[i]);
  const last = S.workouts.slice().reverse().find(w => names.includes(w.name));
  if (last && last.date === td) return names.indexOf(last.name);
  const check = checkinOn(td);
  if (check && (check.fatigue === 'high' || check.hours < 6)) return REST_DAY;
  /* A personal schedule keeps its own rest days. */
  if (S.myPlan && base === REST_DAY) return REST_DAY;
  if (!last) return base;
  if (!S.myPlan && daysBetween(last.date, td) === 1 && names.indexOf(last.name) === count - 1) return REST_DAY;
  return (names.indexOf(last.name) + 1) % count;
}

function lighterToday() {
  const c = checkinOn(today());
  return !!(S.adaptive.enabled && c && (c.fatigue === 'medium' || c.hours < 7));
}

function planExercises(i) {
  const less = lighterToday();
  return PLANS[i].map(([n, sets, lo, hi]) => [n, less ? Math.max(2, sets - 1) : sets, lo, hi]);
}

const planMinutes = list => Math.round(list.reduce((a, [n, sets]) => a + sets * (45 + exInfo(n).rest), 360) / 60 / 5) * 5;

/* ---------- training stats ---------- */

const workoutsOn = d => S.workouts.filter(w => w.date === d);
const doneSets = w => w.ex.reduce((a, e) => a + e.sets.filter(t => t.done).length, 0);
const totalSets = w => w.ex.reduce((a, e) => a + e.sets.length, 0);
/* Volume counts both dumbbells as logged: weight x reps. */
const volume = w => Math.round(w.ex.reduce((a, e) => a + e.sets.filter(t => t.done).reduce((b, t) => b + t.weight * t.reps, 0), 0));

function lastPerformance(name) {
  for (let i = S.workouts.length - 1; i >= 0; i--) {
    const e = S.workouts[i].ex.find(x => x.name === name && x.sets.some(t => t.done));
    if (e) return { date: S.workouts[i].date, sets: e.sets.filter(t => t.done) };
  }
  return null;
}

function records(list = S.workouts) {
  const pr = {};
  list.forEach(w => w.ex.forEach(e => e.sets.filter(t => t.done && t.weight > 0).forEach(t => {
    if (!pr[e.name] || t.weight > pr[e.name].weight) pr[e.name] = { weight: t.weight, reps: t.reps, date: w.date };
  })));
  return pr;
}

/* Scheduled rest days don't break a streak. */
function streak() {
  const days = new Set(S.workouts.map(w => w.date));
  if (!days.size) return 0;
  let d = new Date(), n = 0;
  if (!days.has(dateStr(d))) d = addDays(d, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
    const key = dateStr(d);
    if (days.has(key)) n++;
    else if (planFor(key) !== REST_DAY) break;
  }
  return n;
}

function weekSummary() {
  const start = weekStart();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = dateStr(addDays(start, i));
    return { date: d, plan: d === today() ? todayPlan() : planFor(d), done: workoutsOn(d).length > 0 };
  });
  return { days, done: days.filter(d => d.done).length, planned: S.schedule.filter(x => x !== REST_DAY).length };
}

/* ---------- recovery ---------- */

function readiness() {
  const c = checkinOn(today());
  if (!c) return null;
  let score = 70;
  score += c.hours >= 8 ? 20 : c.hours >= 7 ? 12 : c.hours >= 6 ? 0 : -25;
  score += { low: 10, medium: -10, high: -30 }[c.fatigue];
  const recent = [1, 2, 3].filter(i => workoutsOn(dateStr(addDays(new Date(), -i))).length).length;
  if (recent === 3) score -= 10; else if (workoutsOn(dateStr(addDays(new Date(), -1))).length) score -= 4;
  score = Math.max(0, Math.min(100, score));
  return { score, label: score >= 75 ? 'Ready to train' : score >= 50 ? 'Train, but go lighter' : 'Rest is the better choice', check: c };
}

function muscleRecovery() {
  const last = {};
  S.workouts.forEach(w => {
    const at = w.ended || fromDate(w.date).getTime() + 6 * 3600000;
    w.ex.forEach(e => { if (e.sets.some(t => t.done)) last[exInfo(e.name).muscle] = Math.max(last[exInfo(e.name).muscle] || 0, at); });
  });
  return MUSCLES.map(m => {
    const hours = last[m] ? Math.max(0, (Date.now() - last[m]) / 3600000) : null;
    const pct = hours === null ? 100 : Math.min(100, Math.round(hours / 48 * 100));
    return { muscle: m, hours, pct, state: pct >= 100 ? 'Ready' : pct >= 50 ? 'Recovering' : 'Needs rest' };
  });
}

/* ---------- weights ---------- */

const LB = 2.20462262;
const unit = () => S.profile.unit;
const toDisplay = kg => +(kg * (unit() === 'lb' ? LB : 1)).toFixed(1);
const fromInput = v => pos(v) / (unit() === 'lb' ? LB : 1);
const weightText = kg => toDisplay(kg) + ' ' + unit();

const loadKind = name => {
  if (BODYWEIGHT.includes(name) || exInfo(name).gear === 'Bodyweight') return 'body';
  /* Without a barbell the same movement is done with dumbbells. */
  if (name === 'Romanian Deadlift' && S.gear && !S.gear.barbell) return 'db';
  return BARBELL.includes(name) || (exInfo(name).own && exInfo(name).gear === 'Barbell') ? 'bar' : 'db';
};

const EZ_MOVES = ['EZ Curl', 'EZ Skull Crusher'];
const singleDumbbell = name => /^(One dumbbell|Dumbbell, bench)$/.test(exInfo(name).gear);
const barKg = name => S.gear ? (EZ_MOVES.includes(name) ? S.gear.ezKg : S.gear.barKg) : (EZ_MOVES.includes(name) ? 10 : 20);

/* Every total that can be built on the bar with pairs of owned plates. */
function barLoads(name) {
  let sides = [0];
  PLATE_KG.forEach(size => {
    const pairs = Math.floor((S.gear?.plates[size] || 0) / 2);
    const next = [];
    sides.forEach(a => { for (let k = 0; k <= pairs; k++) next.push(+(a + k * size).toFixed(2)); });
    sides = [...new Set(next)];
  });
  return sides.map(x => +(barKg(name) + 2 * x).toFixed(2)).sort((a, b) => a - b);
}

/* Weights the person can really pick up for this exercise, or null if unknown. */
function loadSteps(name) {
  if (!S.gear) return null;
  const kind = loadKind(name);
  if (kind === 'db') return S.gear.db.length ? S.gear.db : null;
  return kind === 'bar' ? barLoads(name) : null;
}
const snapDown = (steps, kg) => steps.filter(x => x <= kg + 0.01).at(-1) ?? steps[0];

/* A careful first guess from body weight and experience. Share of body weight:
   per dumbbell, or the whole bar for barbell and EZ bar work. */
const START_SHARE = {
  'DB Bench Press': .12, 'Incline DB Press': .1, 'DB Floor Press': .12, 'DB Shoulder Press': .08, 'Lateral Raise': .04, 'DB Front Raise': .04,
  'Reverse Fly': .04, 'Incline DB Fly': .06, 'DB Overhead Triceps Extension': .1, 'Lying DB Triceps Extension': .05, 'One-arm DB Row': .15,
  'Chest-supported DB Row': .11, 'DB Shrug': .18, 'DB Curl': .07, 'Hammer Curl': .08, 'Incline DB Curl': .06, 'Goblet Squat': .16,
  'Romanian Deadlift': .4, 'Reverse Lunge': .1, 'DB Split Squat': .08, 'DB Hip Thrust': .18, 'DB Step-up': .08, 'Calf Raise': .15,
  'Barbell Row': .35, 'EZ Curl': .22, 'Barbell Overhead Press': .28, 'EZ Skull Crusher': .18, 'Barbell Bench Press': .4, 'Barbell Squat': .45
};
function startKg(name, p = S.profile, level = S.myPlan?.level || 'new') {
  const steps = loadSteps(name);
  if (!steps) return 0;
  let share = START_SHARE[name] || .06;
  if (name === 'Romanian Deadlift' && loadKind(name) === 'db') share = .15;
  const kg = p.weight * share * (p.sex === 'female' ? .6 : 1) * { new: 1, some: 1.35, experienced: 1.7 }[level] * (p.age < 18 ? .7 : p.age >= 55 ? .8 : 1);
  return snapDown(steps, kg);
}

function loadAdvice(e) {
  const kind = loadKind(e.name);
  if (kind === 'body') return { text: 'Bodyweight only. Focus on control and breathing.' };
  const past = S.workouts.slice().reverse().map(w => w.ex.find(x => x.name === e.name)).find(x => x && x.sets.some(t => t.done && t.weight > 0));
  const how = kind === 'db' ? (singleDumbbell(e.name) ? ' with one dumbbell' : ' per dumbbell') : ' including the bar';
  const steps = loadSteps(e.name);
  if (!past) {
    const start = startKg(e.name);
    if (start) return { text: 'First time: try ' + weightText(start) + how + '. Warm up first and go lighter if you can’t control it.', kg: start };
    if (kind === 'bar') return { text: 'First time: start with a light bar and log its total weight.' };
    return { text: 'First trial: ' + weightText(2.5) + how + '. Adjust after a warm-up set.', kg: 2.5 };
  }
  const done = past.sets.filter(t => t.done && t.weight > 0), base = done.at(-1).weight;
  const ready = done.length >= e.sets.length && done.every(t => t.reps >= e.hi && Math.abs(t.weight - base) < 0.01);
  let next = base;
  if (ready && steps) next = steps.find(x => x > base + 0.01) ?? base;
  else if (ready && kind === 'db') next = Math.min(20, Math.ceil((base + 0.01) / 2.5) * 2.5);
  else if (ready && kind === 'bar') next = base + 2.5;
  if (next < base) next = base;
  if (ready && steps && next === base) return { text: weightText(base) + how + ' is your heaviest. Add reps or lower more slowly.', kg: base };
  return next > base
    ? { text: 'Try ' + weightText(next) + how + ' if every set felt controlled last time.', kg: next, up: true }
    : { text: 'Repeat ' + weightText(next) + how + '. Keep 2–3 clean reps in reserve.', kg: next };
}
