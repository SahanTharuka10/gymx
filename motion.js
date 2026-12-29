'use strict';
/* Animated movement guide. Joint poses on a 240 x 170 canvas. */

const pose = (head, shoulder, hip, elbow, wrist, knee, ankle) => ({ head, shoulder, hip, elbow, wrist, knee, ankle });
const upright = pose([112, 28], [112, 47], [112, 91], [119, 70], [120, 92], [113, 119], [114, 146]);
const MOTIONS = {
  press: [pose([48, 90], [68, 98], [128, 99], [78, 118], [84, 91], [153, 111], [156, 146]), pose([48, 90], [68, 98], [128, 99], [73, 73], [75, 44], [153, 111], [156, 146])],
  shoulder: [pose([112, 28], [112, 47], [112, 91], [132, 66], [130, 40], [113, 119], [114, 146]), pose([112, 28], [112, 47], [112, 91], [121, 30], [120, 7], [113, 119], [114, 146])],
  raise: [upright, pose([112, 28], [112, 47], [112, 91], [133, 48], [155, 48], [113, 119], [114, 146])],
  curl: [upright, pose([112, 28], [112, 47], [112, 91], [120, 70], [101, 48], [113, 119], [114, 146])],
  overhead: [pose([112, 28], [112, 47], [112, 91], [113, 22], [98, 40], [113, 119], [114, 146]), pose([112, 28], [112, 47], [112, 91], [116, 24], [117, 4], [113, 119], [114, 146])],
  lying: [pose([48, 90], [68, 98], [128, 99], [73, 73], [52, 70], [153, 111], [156, 146]), pose([48, 90], [68, 98], [128, 99], [73, 73], [75, 44], [153, 111], [156, 146])],
  row: [pose([77, 51], [91, 62], [132, 91], [95, 86], [96, 111], [126, 119], [121, 146]), pose([77, 51], [91, 62], [132, 91], [119, 65], [108, 83], [126, 119], [121, 146])],
  fly: [pose([77, 51], [91, 62], [132, 91], [97, 85], [98, 108], [126, 119], [121, 146]), pose([77, 51], [91, 62], [132, 91], [81, 61], [63, 60], [126, 119], [121, 146])],
  squat: [pose([112, 28], [112, 47], [112, 91], [120, 68], [102, 57], [113, 119], [114, 146]), pose([98, 62], [103, 79], [135, 113], [121, 100], [95, 88], [101, 115], [112, 146])],
  hinge: [upright, pose([72, 57], [87, 70], [133, 94], [93, 94], [97, 119], [125, 119], [114, 146])],
  lunge: [upright, pose([112, 49], [112, 68], [113, 110], [120, 88], [120, 107], [91, 115], [87, 146])],
  calf: [upright, pose([112, 20], [112, 39], [112, 83], [119, 62], [120, 84], [113, 111], [118, 139])],
  plank: [pose([49, 93], [67, 104], [126, 112], [65, 129], [84, 139], [151, 123], [180, 139])],
  deadbug: [pose([45, 124], [64, 132], [120, 134], [70, 105], [71, 80], [131, 104], [161, 105]), pose([45, 124], [64, 132], [120, 134], [48, 113], [25, 105], [150, 134], [177, 139])]
};

(() => {
  const a = 25 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), origin = [128, 99];
  MOTIONS.incline = MOTIONS.press.map(p => {
    const out = {};
    for (const k of Object.keys(p)) {
      const [x, y] = p[k];
      out[k] = ['head', 'shoulder', 'hip', 'elbow', 'wrist'].includes(k) ? [128 + (x - origin[0]) * c - (y - origin[1]) * s, 99 + (x - origin[0]) * s + (y - origin[1]) * c] : p[k];
    }
    return out;
  });
})();
MOTIONS.supported = [
  pose([75, 54], [89, 66], [131, 96], [91, 90], [94, 115], [140, 123], [146, 146]),
  pose([75, 54], [89, 66], [131, 96], [111, 64], [108, 84], [140, 123], [146, 146])
];
MOTIONS.thrust = [
  pose([54, 84], [72, 96], [116, 134], [94, 116], [112, 126], [152, 108], [156, 146]),
  pose([54, 84], [72, 96], [122, 98], [96, 98], [116, 90], [156, 101], [156, 146])
];
MOTIONS.pushup = [
  pose([56, 84], [72, 97], [126, 115], [70, 122], [68, 146], [153, 130], [180, 144]),
  pose([54, 116], [71, 126], [126, 132], [96, 126], [70, 146], [153, 139], [180, 144])
];
MOTIONS.split = [
  pose([112, 28], [112, 47], [112, 91], [119, 70], [120, 92], [88, 119], [78, 146]),
  pose([112, 49], [112, 68], [112, 111], [119, 88], [120, 109], [84, 113], [78, 146])
];

function motionArt(name) {
  const info = exInfo(name), key = info.pose, frames = MOTIONS[key];
  if (!frames) return '';
  const moving = frames.length > 1;
  const seq = moving ? [0, 1, 1, 0, 0] : [0, 0, 0, 0, 0], times = '0;0.42;0.52;0.94;1';
  const val = fn => seq.map(i => fn(frames[Math.min(i, frames.length - 1)])).join(';');
  const smooth = ' calcMode="spline" keySplines=".45 0 .55 1;0 0 1 1;.45 0 .55 1;0 0 1 1" keyTimes="' + times + '" dur="3.2s" repeatCount="indefinite"';
  const anim = (attr, fn) => moving ? '<animate attributeName="' + attr + '" values="' + val(fn) + '"' + smooth + '/>' : '';
  const chain = (keys, cls) => {
    const fn = p => keys.map(k => p[k].map(n => +n.toFixed(1)).join(',')).join(' ');
    return '<polyline class="' + cls + '" points="' + fn(frames[0]) + '">' + anim('points', fn) + '</polyline>';
  };
  let bench = ['press', 'lying'].includes(key) ? '<path class="m-gear" d="M39 110H140M52 110v37M130 110v37"/>' : '';
  if (key === 'incline' || key === 'supported') bench = '<path class="m-gear" d="M38 72l93 43M56 82v65M124 113v34"/>';
  if (key === 'thrust') bench = '<path class="m-gear" d="M44 106h36M50 106v45M74 106v45"/>';
  if (info.floor) bench = '';
  const head = '<circle class="m-head" cx="' + frames[0].head[0] + '" cy="' + frames[0].head[1] + '" r="10">' + anim('cx', p => p.head[0]) + anim('cy', p => p.head[1]) + '</circle>';
  const held = !['plank', 'deadbug', 'pushup'].includes(key);
  const bigBar = BARBELL.includes(name);
  const weight = !held ? '' : '<g transform="translate(' + frames[0].wrist.join(' ') + ')">' +
    (moving ? '<animateTransform attributeName="transform" type="translate" values="' + val(p => p.wrist.join(' ')) + '"' + smooth + '/>' : '') +
    (bigBar ? '<circle class="m-disc" r="13"/><circle class="m-hub" r="3.500"/>' : '<circle class="m-disc" r="8"/><circle class="m-hub" r="2.500"/>') + '</g>';
  return '<div class="motion"><svg viewBox="0 0 240 170" role="img" aria-label="Movement guide for ' + esc(name) + '"><path class="m-floor" d="M16 151H224"/>' + bench +
    chain(['hip', 'knee', 'ankle'], 'm-leg') + chain(['head', 'shoulder', 'hip'], 'm-body') + chain(['shoulder', 'elbow', 'wrist'], 'm-arm') + head + weight + '</svg>' +
    (moving ? '<button class="chip" data-act="motionToggle">Pause</button>' : '<span class="chip">Hold position</span>') + '</div>';
}
