'use strict';
// Deterministic sample workouts (a chest-and-biceps fan who rarely trains legs) so anyone can try the app.
const DAY = 86400000;
const WEEK = 7 * DAY;

function mondayOf(t) {
  const d = new Date(t);
  const offset = (d.getUTCDay() + 6) % 7;
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime() - offset * DAY;
}

const EX = {
  bench: { id: 'demo-bench', title: 'Bench Press (Barbell)', reps: 8 },
  incline: { id: 'demo-incline', title: 'Incline Bench Press (Dumbbell)', reps: 10 },
  fly: { id: 'demo-fly', title: 'Chest Fly (Machine)', reps: 12 },
  curl: { id: 'demo-curl', title: 'Bicep Curl (Dumbbell)', reps: 12 },
  pulldown: { id: 'demo-pulldown', title: 'Lat Pulldown (Cable)', reps: 10 },
  row: { id: 'demo-row', title: 'Seated Row (Cable)', reps: 10 },
  raise: { id: 'demo-raise', title: 'Lateral Raise (Dumbbell)', reps: 15 },
  ohp: { id: 'demo-ohp', title: 'Shoulder Press (Dumbbell)', reps: 10 },
  pushdown: { id: 'demo-pushdown', title: 'Triceps Pushdown (Cable)', reps: 12 },
  squat: { id: 'demo-squat', title: 'Squat (Barbell)', reps: 8 },
};

function weightFor(name, w) {
  switch (name) {
    case 'bench': return w < 6 ? 50 + 2.5 * w : 60; // stuck at 60 kg
    case 'incline': return 20 + Math.min(w, 8) * 0.5;
    case 'fly': return 35;
    case 'curl': return 12 + Math.floor(w / 4) * 2;
    case 'pulldown': return 50;
    case 'row': return 45;
    case 'raise': return 8;
    case 'ohp': return 18;
    case 'pushdown': return 25;
    default: return 60;
  }
}

function demoWorkouts(now = Date.now(), tz = 0) {
  const out = [];
  const total = 20;
  const base = mondayOf(now) - total * WEEK;
  const plan = [
    { day: 0, lifts: ['bench', 'incline', 'fly', 'curl'] },
    { day: 2, lifts: ['pulldown', 'row', 'curl', 'raise'] },
    { day: 4, lifts: ['bench', 'ohp', 'pushdown', 'curl'] },
  ];
  for (let w = 0; w < total; w++) {
    if (w === 11 || w === 12) continue; // a two week break
    for (const p of plan) {
      const lifts = p.lifts.slice();
      if (p.day === 4 && (w === 3 || w === 9 || w === 15)) lifts.push('squat');
      // Local 06:30, written as UTC using the viewer's offset.
      const start = base + w * WEEK + p.day * DAY + 6.5 * 3600000 + tz * 60000;
      const minutes = w === 7 && p.day === 0 ? 135 : 58;
      out.push({
        id: `demo-${w}-${p.day}`,
        title: 'Sample workout',
        start_time: new Date(start).toISOString(),
        end_time: new Date(start + minutes * 60000).toISOString(),
        exercises: lifts.map((name, index) => {
          const e = EX[name];
          const weight = weightFor(name, w);
          const sets = [];
          for (let i = 0; i < 3; i++) sets.push({ index: i, type: 'normal', weight_kg: weight, reps: e.reps });
          return { index, title: e.title, exercise_template_id: e.id, sets };
        }),
      });
    }
  }
  return out;
}

module.exports = { demoWorkouts };
