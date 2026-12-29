'use strict';
/* Static content: plans, exercises, foods and photos.
   Photos are served by Unsplash (free Unsplash License) and cached for offline use. */

const PHOTO_HOST = 'https://images.unsplash.com/photo-';
const photoUrl = (id, size = 'hero') => id.startsWith('yt:') ? 'https://i.ytimg.com/vi/' + id.slice(3) + '.jpg' : PHOTO_HOST + id +
  (size === 'thumb' ? '?fm=webp&fit=crop&crop=faces,center&q=64&w=240&h=240'
    : size === 'card' ? '?fm=webp&fit=crop&crop=faces,center&q=66&w=720&h=480'
      : '?fm=webp&fit=crop&q=70&w=1000');

/* Up to six training days. Index 6 always means rest. */
const REST_DAY = 6;
const DEFAULT_NAMES = ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'];

const DEFAULT_PLANS = [
  [['DB Bench Press', 3, 8, 12], ['Incline DB Press', 3, 8, 12], ['DB Shoulder Press', 2, 8, 12], ['Lateral Raise', 3, 12, 15], ['DB Overhead Triceps Extension', 2, 10, 15]],
  [['Barbell Row', 3, 8, 12], ['One-arm DB Row', 3, 10, 12], ['Reverse Fly', 2, 12, 15], ['EZ Curl', 3, 10, 12], ['Hammer Curl', 2, 10, 15]],
  [['Goblet Squat', 3, 10, 12], ['Romanian Deadlift', 3, 8, 12], ['Reverse Lunge', 2, 10, 10], ['Calf Raise', 3, 12, 20], ['Plank', 3, 30, 45]],
  [['DB Bench Press', 3, 8, 12], ['DB Floor Press', 2, 10, 12], ['DB Shoulder Press', 2, 8, 12], ['Lateral Raise', 3, 12, 20], ['Lying DB Triceps Extension', 3, 10, 15]],
  [['Chest-supported DB Row', 3, 10, 12], ['One-arm DB Row', 3, 8, 12], ['Reverse Fly', 3, 12, 15], ['DB Curl', 2, 10, 15], ['EZ Curl', 2, 10, 12]],
  [['DB Split Squat', 3, 8, 12], ['Goblet Squat', 3, 10, 15], ['Romanian Deadlift', 3, 10, 12], ['Calf Raise', 3, 15, 20], ['Dead Bug', 3, 10, 10]]
];

const DEFAULT_META = [
  { tone: 'push', photo: '1704223523449-ca3925f89dcc', pos: '50% 20%', focus: 'Chest, shoulders and triceps' },
  { tone: 'pull', photo: '1646072508097-0c8b3cbe44bc', pos: '50% 30%', focus: 'Back and biceps' },
  { tone: 'legs', photo: '1606328500899-38351f33df8a', pos: '50% 40%', focus: 'Quads, hamstrings and core' },
  { tone: 'push', photo: '1600878601444-d5d1e8fa6069', pos: '50% 40%', focus: 'Chest, shoulders and triceps' },
  { tone: 'pull', photo: '1605296867724-fa87a8ef53fd', pos: '50% 30%', focus: 'Back, rear delts and biceps' },
  { tone: 'legs', photo: '1567598508481-65985588e295', pos: '50% 30%', focus: 'Legs, glutes and core' }
];
const REST_META = { tone: 'rest', photo: '1676996238280-49484aff1db6', pos: '50% 40%', focus: 'Recover, stretch and sleep well' };

const SCENES = {
  welcome: '1637430308606-86576d8fef3c',
  train: '1734630341082-0fec0e10126c',
  rack: '1775993703558-e7afab02b7bd',
  sleep: '1531353826977-0941b4779a1c',
  stretch: '1651786039465-d0580bb22ab7'
};

const DUMBBELLS = '1638536532686-d610adfc8e5c';

/* photo: a picture that actually shows the movement. Exercises without one
   use the animated movement guide instead of a misleading photo. */
const ex = (muscle, also, gear, photo, pose, rest, steps, extra = {}) => ({ muscle, also, gear, photo, pose, rest, steps, ...extra });

const EXERCISES = {
  'DB Bench Press': ex('Chest', 'Triceps, shoulders', 'Dumbbells, bench', '1600878601444-d5d1e8fa6069', 'press', 120,
    ['Lie on a stable bench with feet planted. Hold dumbbells beside your chest.', 'Press up smoothly, keeping wrists stacked over elbows.', 'Lower with control to a comfortable depth.']),
  'Incline DB Press': ex('Chest', 'Shoulders, triceps', 'Dumbbells, incline bench', '1646072508263-af94f0218bf0', 'incline', 120,
    ['Set a stable bench to a low incline and plant your feet.', 'Press the dumbbells up from upper-chest level.', 'Lower slowly. Use a flat press if the bench cannot incline.']),
  'DB Shoulder Press': ex('Shoulders', 'Triceps', 'Dumbbells', '1797013505676-9db02ab95232', 'shoulder', 120,
    ['Sit or stand tall with dumbbells at shoulder height.', 'Press overhead without leaning back.', 'Lower to shoulder height with control.']),
  'Lateral Raise': ex('Shoulders', 'Upper back', 'Light dumbbells', null, 'raise', 75,
    ['Stand tall with light dumbbells at your sides.', 'Raise arms out to the sides to about shoulder height.', 'Lower slowly with a slight bend in your elbows.']),
  'DB Overhead Triceps Extension': ex('Arms', 'Triceps', 'One dumbbell', null, 'overhead', 75,
    ['Hold a dumbbell overhead with both hands.', 'Bend your elbows to lower it behind your head.', 'Straighten your elbows without swinging.']),
  'Barbell Row': ex('Back', 'Biceps, rear delts', 'Barbell', '1517963879433-6ad2b056d712', 'row', 120,
    ['Hinge at your hips with knees slightly bent.', 'Pull the bar toward your lower ribs.', 'Lower the bar while keeping your torso steady.']),
  'One-arm DB Row': ex('Back', 'Biceps', 'Dumbbell, bench', '1546483875-ad9014c88eba', 'row', 120,
    ['Support one hand on the bench and hinge forward.', 'Pull the dumbbell toward your hip.', 'Lower slowly and repeat on both sides.']),
  'Reverse Fly': ex('Shoulders', 'Upper back', 'Light dumbbells', '1750698544726-8bc312ac1ffd', 'fly', 75,
    ['Hinge forward with a neutral back and light weights.', 'Raise arms outward with a soft elbow bend.', 'Lower under control without swinging.']),
  'EZ Curl': ex('Arms', 'Biceps', 'EZ bar', '1581009146145-b5ef050c2e1e', 'curl', 75,
    ['Stand tall holding the EZ bar with elbows near your sides.', 'Curl the bar upward without rocking.', 'Lower slowly until arms are comfortably extended.']),
  'Hammer Curl': ex('Arms', 'Biceps, forearms', 'Dumbbells', '1704223523321-7b0b44a1a0b9', 'curl', 75,
    ['Hold dumbbells at your sides with palms facing inward.', 'Curl with a neutral grip and steady elbows.', 'Lower slowly.']),
  'Goblet Squat': ex('Legs', 'Glutes, core', 'One dumbbell', '1567598508481-65985588e295', 'squat', 120,
    ['Hold one dumbbell at your chest and plant your feet.', 'Bend knees and hips to sit down comfortably.', 'Push through your feet to stand.']),
  'Romanian Deadlift': ex('Legs', 'Hamstrings, glutes', 'Barbell or dumbbells', '1584863231364-2edc166de576', 'hinge', 120,
    ['Stand with weights in front of your thighs and knees soft.', 'Push hips back with weights close to your legs.', 'Stand by extending your hips, keeping your back steady.']),
  'Reverse Lunge': ex('Legs', 'Glutes', 'Dumbbells', '1635863840074-4f967862da03', 'lunge', 105,
    ['Stand tall holding dumbbells at your sides.', 'Step back and bend both knees within a comfortable range.', 'Push through the front foot to return. Alternate sides.']),
  'Calf Raise': ex('Legs', 'Calves', 'Dumbbells', '1633354129320-163fb10dd288', 'calf', 60,
    ['Stand tall holding weights near your sides.', 'Rise onto the balls of your feet.', 'Lower heels slowly. Use support for balance if needed.']),
  'Plank': ex('Core', 'Shoulders', 'Bodyweight', '1714646442330-9068099f5521', 'plank', 45,
    ['Place elbows under shoulders and extend your legs.', 'Brace your abdomen and keep a straight body line.', 'Breathe steadily and stop when form fades.'], { seconds: true }),
  'DB Floor Press': ex('Chest', 'Triceps', 'Dumbbells', '1674834726923-3ba828d37846', 'press', 105,
    ['Lie on the floor with knees bent and dumbbells beside your chest.', 'Press the weights upward.', 'Lower until upper arms gently touch the floor.'], { floor: true }),
  'Lying DB Triceps Extension': ex('Arms', 'Triceps', 'Light dumbbells, bench', '1692372372344-41aed374b848', 'lying', 75,
    ['Lie on a bench holding light dumbbells above your chest.', 'Bend elbows to lower the weights beside your head.', 'Straighten elbows with upper arms steady.']),
  'Chest-supported DB Row': ex('Back', 'Biceps', 'Dumbbells, incline bench', null, 'supported', 105,
    ['Lie chest-down on a stable incline bench.', 'Pull dumbbells toward your ribs.', 'Lower slowly. Use a supported one-arm row if no incline is available.']),
  'DB Curl': ex('Arms', 'Biceps', 'Dumbbells', '1641337221253-fdc7237f6b61', 'curl', 75,
    ['Stand with palms facing forward and elbows near your sides.', 'Curl dumbbells without swinging.', 'Lower with control.']),
  'DB Split Squat': ex('Legs', 'Glutes', 'Dumbbells', '1701826510650-c505cf56e2bf', 'split', 105,
    ['Take a split stance with feet planted.', 'Bend both knees to lower straight down.', 'Push up through your front foot. Finish both sides.']),
  'Dead Bug': ex('Core', 'Hip flexors', 'Bodyweight', null, 'deadbug', 45,
    ['Lie on your back with arms up and knees bent.', 'Extend opposite arm and leg while keeping your lower back comfortable.', 'Return and alternate sides.']),
  'Barbell Overhead Press': ex('Shoulders', 'Triceps', 'Barbell', null, 'shoulder', 120,
    ['Stand tall with the bar at the front of your shoulders, hands just outside them.', 'Brace, move your head back slightly and press the bar straight up.', 'Lower to the upper chest with control. Do not lean back.']),
  'Incline DB Fly': ex('Chest', 'Shoulders', 'Light dumbbells, incline bench', null, null, 90,
    ['Lie on a low incline with the dumbbells above your chest, elbows slightly bent.', 'Open your arms out wide until you feel a comfortable stretch.', 'Bring the weights back together in the same arc.']),
  'DB Front Raise': ex('Shoulders', 'Upper chest', 'Light dumbbells', null, 'raise', 75,
    ['Stand with light dumbbells in front of your thighs.', 'Raise them forward to shoulder height with soft elbows.', 'Lower slowly without swinging.']),
  'EZ Skull Crusher': ex('Arms', 'Triceps', 'EZ bar, bench', null, 'lying', 90,
    ['Lie on the bench holding the EZ bar above your chest.', 'Bend only your elbows to bring the bar toward your forehead.', 'Press back up. Keep the weight light enough to control fully.']),
  'Incline DB Curl': ex('Arms', 'Biceps', 'Dumbbells, incline bench', null, null, 75,
    ['Sit back on an incline bench with your arms hanging.', 'Curl both dumbbells without moving your upper arms.', 'Lower all the way, slowly.']),
  'DB Shrug': ex('Back', 'Upper traps', 'Dumbbells', null, null, 75,
    ['Stand tall with a dumbbell in each hand.', 'Lift your shoulders straight up toward your ears.', 'Pause, then lower slowly. Do not roll the shoulders.']),
  'DB Hip Thrust': ex('Legs', 'Glutes, hamstrings', 'Dumbbell, bench', null, 'thrust', 90,
    ['Rest your upper back on the bench with a dumbbell on your hips.', 'Drive through your heels until your body is level.', 'Squeeze, then lower with control.']),
  'DB Step-up': ex('Legs', 'Glutes', 'Dumbbells, sturdy bench', null, null, 105,
    ['Check the bench is flat and cannot slide or tip.', 'Place one whole foot on it and stand up through that leg.', 'Step down slowly. Finish both sides.']),
  'Push-up': ex('Chest', 'Triceps, shoulders', 'Bodyweight', null, 'pushup', 75,
    ['Hands a little wider than shoulders, body in a straight line.', 'Lower your chest toward the floor.', 'Press up. Put your knees down if the line breaks.']),
  'Crunch': ex('Core', 'Abs', 'Bodyweight', null, null, 45,
    ['Lie on your back with knees bent and hands by your temples.', 'Curl your shoulders off the floor, breathing out.', 'Lower slowly without pulling on your neck.']),
  'Lying Leg Raise': ex('Core', 'Hip flexors', 'Bodyweight', null, null, 45,
    ['Lie on the floor or bench and hold something steady.', 'Raise your legs with a slight knee bend.', 'Lower only as far as your lower back stays down.']),
  'Barbell Bench Press': ex('Chest', 'Triceps, shoulders', 'Barbell, bench, rack', null, 'press', 150,
    ['Use a rack with safety bars, or a spotter. Plant your feet.', 'Lower the bar to mid chest with control.', 'Press up and rack it only when your arms are straight.']),
  'Barbell Squat': ex('Legs', 'Glutes, core', 'Barbell, rack', null, 'squat', 150,
    ['Set the safety bars just below your lowest position.', 'With the bar on your upper back, sit down between your hips.', 'Stand up through your whole foot, chest proud.'])
};

const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];
const BODYWEIGHT = ['Plank', 'Dead Bug', 'Push-up', 'Crunch', 'Lying Leg Raise'];
const BARBELL = ['Barbell Row', 'EZ Curl', 'Romanian Deadlift', 'Barbell Overhead Press', 'EZ Skull Crusher', 'Barbell Bench Press', 'Barbell Squat'];

const exInfo = name => EXERCISES[name] || { muscle: 'Other', also: '', gear: '', photo: null, pose: null, rest: 90, steps: [] };
const exThumb = name => exInfo(name).photo || posterOf(name) || DUMBBELLS;

/* Names typed by the person end up in page text, so markup characters are dropped. */
const cleanName = (v, max = 48) => String(v ?? '').replace(/&/g, ' and ').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

function registerExercises(map) {
  Object.entries(map || {}).forEach(([name, muscle]) => {
    if (!Object.hasOwn(EXERCISES, name)) EXERCISES[name] = ex(muscle, '', /plank|push.?up|crunch|sit.?up|pull.?up|bodyweight/i.test(name) ? 'Bodyweight' : /barbell|\bbar\b/i.test(name) ? 'Barbell' : 'Your exercise', null, null, 90, [], { own: true });
  });
}

/* The active schedule: the built-in six days, or the person's own. */
let PLANS, PLAN_NAMES, PLAN_META;
function applyPlan(plan) {
  const days = plan?.days?.length ? plan.days : null;
  PLANS = days ? days.map(d => d.ex) : DEFAULT_PLANS;
  PLAN_NAMES = days ? days.map(d => d.name) : [...DEFAULT_NAMES];
  PLAN_META = days ? days.map((d, i) => {
    const look = d.tone === 'push' ? DEFAULT_META[i % 2 ? 3 : 0] : d.tone === 'pull' ? DEFAULT_META[i % 2 ? 4 : 1] : d.tone === 'legs' ? DEFAULT_META[i % 2 ? 5 : 2] : DEFAULT_META[[0, 4, 5, 3, 1, 2][i % 6]];
    return { tone: d.tone, photo: look.photo, pos: look.pos, focus: d.focus };
  }) : [...DEFAULT_META];
  /* Index 6 is rest whatever the number of training days. */
  PLAN_NAMES[REST_DAY] = 'Rest';
  PLAN_META[REST_DAY] = REST_META;
}
applyPlan(null);

/* Per-serving values are everyday estimates, not lab measurements. */
const food = (key, name, serving, cal, protein, carbs, fat, photo) => ({ key, name, serving, cal, protein, carbs, fat, photo });
const FOODS = [
  food('rice-chicken', 'Rice and chicken curry', '1 plate', 550, 32, 70, 14, '1636401870585-a8852371e84a'),
  food('rice-fish', 'Rice and vegetable curry', '1 plate', 460, 12, 72, 13, '1706145779556-f2c642db2699'),
  food('dhal', 'Dhal curry', '1 cup', 230, 12, 32, 6, '1626500155537-93690c24099e'),
  food('roti', 'Roti', '1 piece', 180, 5, 28, 6, '1600935926387-12d9b03066f0'),
  food('oats', 'Oats with banana', '1 bowl', 300, 10, 55, 5, '1715098841757-0e9690ec12d6'),
  food('egg', 'Boiled egg', '1 egg', 78, 6, 1, 5, '1577111064880-4601019411fe'),
  food('fish', 'Fried fish', '1 portion', 280, 30, 4, 16, '1665401015549-712c0dc5ef85'),
  food('salmon', 'Grilled fish and vegetables', '1 plate', 360, 34, 14, 18, '1676300185165-3f543c1fcb72'),
  food('milk', 'Milk', '1 glass, 250 ml', 152, 8, 12, 8, '1550583724-b2692b85b150'),
  food('banana', 'Banana', '1 medium', 105, 1, 27, 0, '1587132137056-bfbf0166836e'),
  food('yogurt', 'Yogurt and fruit', '1 cup', 180, 9, 28, 4, '1633104060731-32143505bacc'),
  food('bowl', 'Rice and greens bowl', '1 bowl', 420, 14, 66, 11, '1771074168434-95cb12896146')
];

const STRETCHES = [
  ['Child’s pose', 45, 'Sit hips back to heels and reach arms forward.'],
  ['Doorway chest stretch', 40, 'Forearm on a door frame, step through gently. Swap sides.'],
  ['Hip flexor lunge', 45, 'Back knee down, tuck hips and lean forward. Swap sides.'],
  ['Hamstring reach', 40, 'Heel forward, hinge at the hips with a long back.'],
  ['Cross-body shoulder', 30, 'Draw one arm across your chest. Swap sides.'],
  ['Deep breathing', 60, 'Lie down. Breathe in for 4, out for 6.']
];

/* Every photo used by the app, for offline caching. */
const ALL_PHOTOS = () => {
  const urls = new Set();
  [...DEFAULT_META, REST_META].forEach(p => { urls.add(photoUrl(p.photo)); urls.add(photoUrl(p.photo, 'card')); });
  Object.values(SCENES).forEach(id => urls.add(photoUrl(id)));
  Object.keys(EXERCISES).forEach(n => {
    urls.add(photoUrl(exThumb(n), 'thumb'));
    if (EXERCISES[n].photo) { urls.add(photoUrl(EXERCISES[n].photo)); urls.add(photoUrl(EXERCISES[n].photo, 'card')); }
  });
  Object.keys(EXERCISES).forEach(n => { if (posterOf(n)) urls.add(photoUrl(posterOf(n))); });
  FOODS.forEach(f => { urls.add(photoUrl(f.photo, 'thumb')); urls.add(photoUrl(f.photo, 'card')); });
  return [...urls];
};
