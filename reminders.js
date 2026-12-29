'use strict';
/* Reminders: in-app alerts and system notifications while GymMate is running,
   plus a calendar file so the phone can alert when the app is closed. */

const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
const DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* Every occurrence the current settings describe. days: 0 = Monday. */
function reminderList(r = S.reminders) {
  const all = [0, 1, 2, 3, 4, 5, 6], out = [];
  if (r.workout.on && r.workout.days.length) out.push({ key: 'workout', time: r.workout.time, days: r.workout.days.map(d => (d + 6) % 7), title: 'Time to train', body: 'Your workout is ready in GymMate.', route: 'today' });
  if (r.water.on) for (let t = mins(r.water.from); t <= mins(r.water.to); t += r.water.every * 60) out.push({ key: 'water-' + hhmm(t), time: hhmm(t), days: all, title: 'Drink some water', body: 'A glass now keeps you on target.', route: 'food', group: 'water' });
  if (r.meals.on) [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']].forEach(([k, n]) => out.push({ key: 'meal-' + k, time: r.meals[k], days: all, title: n + ' time', body: 'Log your meal to keep protein on track.', route: 'food' }));
  if (r.weigh.on) out.push({ key: 'weigh', time: r.weigh.time, days: [(r.weigh.day + 6) % 7], title: 'Weekly weigh-in', body: 'Log your weight before breakfast.', route: 'progress' });
  if (r.sleep.on) out.push({ key: 'sleep', time: r.sleep.time, days: all, title: 'Wind down for sleep', body: 'Rest is when you get stronger.', route: 'recovery' });
  return out;
}

/* reminders.workout.days is stored as JavaScript weekdays (0 = Sunday). */
const weekday = d => (d.getDay() + 6) % 7;

function nextReminder(now = new Date()) {
  const list = reminderList();
  let best = null;
  for (let offset = 0; offset < 8 && !best; offset++) {
    const d = addDays(now, offset);
    list.forEach(x => {
      if (!x.days.includes(weekday(d))) return;
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), ...x.time.split(':').map(Number));
      if (at > now && (!best || at < best.at)) best = { ...x, at };
    });
  }
  return best;
}

function inText(ms) {
  const m = Math.ceil(ms / 60000);
  if (m < 60) return 'in ' + m + ' min';
  if (m < 1440) return 'in ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  return 'in ' + Math.round(m / 1440) + ' days';
}

const notifyState = () => !('Notification' in window) ? 'unsupported' : Notification.permission;

async function askPermission() {
  if (notifyState() === 'unsupported') return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

async function systemNotify(title, body, tag, route) {
  if (notifyState() !== 'granted') return false;
  const options = { body, tag, icon: 'icon512.png', badge: 'icon.png', data: { route } };
  try {
    const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.showNotification(title, options); return true; }
    new Notification(title, options);
    return true;
  } catch { return false; }
}

function addInbox(title, body, route, at = Date.now()) {
  S.inbox.unshift({ id: uid(), at, title, body, route, read: false });
  S.inbox = S.inbox.slice(0, 30);
}

/* When a reminder is switched on, times already past today should not fire. */
function skipPast() {
  const now = new Date(), stamp = today(), nowMin = now.getHours() * 60 + now.getMinutes();
  reminderList().forEach(x => { if (mins(x.time) <= nowMin) S.fired[x.key] = stamp; });
}

function stillWanted(x) {
  if (x.key === 'workout') return !workoutsOn(today()).length && todayPlan() !== REST_DAY;
  if (x.group === 'water') return waterOn(today()) < targets().water;
  if (x.key === 'weigh') return !S.metrics.some(m => m.date === today());
  return true;
}

/* Run often. Fires due reminders once per day; returns true if state changed. */
function checkReminders(now = new Date()) {
  const stamp = dateStr(now), nowMin = now.getHours() * 60 + now.getMinutes(), wd = weekday(now);
  const due = reminderList().filter(x => x.days.includes(wd) && mins(x.time) <= nowMin && S.fired[x.key] !== stamp);
  if (!due.length) return false;
  /* If several water reminders were missed, only the latest one matters. */
  const lastWater = due.filter(x => x.group === 'water').sort((a, b) => mins(b.time) - mins(a.time))[0];
  due.forEach(x => {
    S.fired[x.key] = stamp;
    if ((x.group === 'water' && x !== lastWater) || !stillWanted(x)) return;
    const late = nowMin - mins(x.time);
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), ...x.time.split(':').map(Number)).getTime();
    addInbox(x.title, x.body, x.route, at);
    if (late <= 10) {
      systemNotify(x.title, x.body, 'gymmate-' + x.key, x.route);
      toast(x.title + '. ' + x.body);
      chime();
    }
  });
  return true;
}

/* ---------- calendar export ---------- */

const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\n/g, '\\n');

function buildCalendar(now = new Date()) {
  const stampUtc = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GymMate//Reminders//EN', 'CALSCALE:GREGORIAN'];
  reminderList().forEach(x => {
    let start = new Date(now);
    for (let i = 0; i < 8 && !x.days.includes(weekday(start)); i++) start = addDays(start, 1);
    /* No time zone: the event follows the phone's local time. */
    const local = dateStr(start).replace(/-/g, '') + 'T' + x.time.replace(':', '') + '00';
    const rule = x.days.length === 7 ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=' + x.days.slice().sort().map(d => DAY_CODES[d]).join(',');
    lines.push('BEGIN:VEVENT', 'UID:gymmate-' + x.key.replace(':', '') + '@gymmate.local', 'DTSTAMP:' + stampUtc, 'DTSTART:' + local, 'DURATION:PT10M', 'RRULE:' + rule, 'SUMMARY:' + icsText('GymMate: ' + x.title), 'DESCRIPTION:' + icsText(x.body), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(x.title), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
