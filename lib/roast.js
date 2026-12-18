'use strict';
// Turns Hevy workouts into three silly outputs: a roast, a dating profile and excuses.
// Rules only (no AI, no randomness), so the same data always gives the same text.
const DAY = 86400000;
const WEEK = 7 * DAY;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CARDIO = /treadmill|running|elliptical|stair ?master|cycling|bike|rowing machine|swimming|walking|jump rope|ski erg|assault/i;
const CORE = /crunch|plank|sit.?up|\babs?\b|leg raise|knee raise|russian twist|ab wheel|woodchop/i;
const LEGS = /squat|leg press|leg extension|leg curl|lunge|calf|hip thrust|glute|romanian|rdl|hack|step.?up|deadlift|good morning|hamstring|adductor|abductor/i;
const CHEST = /bench press|chest|pec deck|\bfly\b|flye|incline press|push.?up/i;
const CURL = /curl/i;

function category(title) {
  const t = String(title || '');
  if (CARDIO.test(t)) return 'cardio';
  if (CORE.test(t)) return 'core';
  if (LEGS.test(t)) return 'legs';
  return 'upper';
}
const isChest = (t) => CHEST.test(t) && !/leg/i.test(t);
const isCurl = (t) => CURL.test(t) && !/leg|hamstring|nordic/i.test(t);
const num = (v) => (Number.isFinite(v) ? v : 0);
const pad = (n) => String(n).padStart(2, '0');
const fmt = (n) => String(Math.round(n * 100) / 100);
const pct = (x) => Math.round(x * 100);

function stats(workouts, now, tz) {
  const local = (t) => new Date(t - tz * 60000);
  const works = [];
  for (const w of Array.isArray(workouts) ? workouts : []) {
    if (!w || !w.start_time) continue;
    const t = Date.parse(w.start_time);
    if (!Number.isFinite(t)) continue;
    const end = Date.parse(w.end_time);
    works.push({
      t,
      dur: Number.isFinite(end) && end > t ? (end - t) / 60000 : null,
      exercises: Array.isArray(w.exercises) ? w.exercises : [],
    });
  }
  works.sort((a, b) => a.t - b.t);

  const s = {
    n: works.length,
    work: 0, warm: 0, legSets: 0, chestSets: 0, curlSets: 0, repSum: 0, tonnage: 0,
    perEx: new Map(), cats: { legs: 0, upper: 0, core: 0, cardio: 0 },
  };
  const sessions = new Map(); // title -> [{t, top}]
  for (const w of works) {
    for (const ex of w.exercises) {
      if (!ex) continue;
      const title = String(ex.title || 'Exercise');
      const cat = category(title);
      let top = 0;
      for (const set of Array.isArray(ex.sets) ? ex.sets : []) {
        if (!set) continue;
        if (set.type === 'warmup') { s.warm++; continue; }
        const reps = num(set.reps);
        const weight = num(set.weight_kg);
        if (reps <= 0) continue;
        s.work++;
        s.repSum += reps;
        s.tonnage += weight * reps;
        s.cats[cat]++;
        if (cat === 'legs') s.legSets++;
        if (isChest(title)) s.chestSets++;
        if (isCurl(title)) s.curlSets++;
        s.perEx.set(title, (s.perEx.get(title) || 0) + 1);
        if (weight > top) top = weight;
      }
      if (top > 0) {
        if (!sessions.has(title)) sessions.set(title, []);
        sessions.get(title).push({ t: w.t, top });
      }
    }
  }

  s.first = works.length ? works[0].t : null;
  s.last = works.length ? works[works.length - 1].t : null;
  s.weeks = s.first ? Math.max(1, (now - s.first) / WEEK) : 1;
  s.perWeek = s.n / s.weeks;
  s.daysSinceLast = s.last ? Math.floor((now - s.last) / DAY) : null;

  // Longest break between two workouts.
  s.gap = { days: 0, at: null };
  for (let i = 1; i < works.length; i++) {
    const d = (works[i].t - works[i - 1].t) / DAY;
    if (d > s.gap.days) s.gap = { days: Math.floor(d), at: works[i - 1].t };
  }

  // Weekly streak and the weeks without any workout (Monday based weeks, local time).
  const weekIdx = (t) => Math.floor((t - tz * 60000 + 3 * DAY) / WEEK);
  const have = new Set(works.map((w) => weekIdx(w.t)));
  s.streak = 0;
  let run = 0;
  if (works.length) {
    for (let i = weekIdx(works[0].t); i <= weekIdx(now); i++) {
      if (have.has(i)) { run++; if (run > s.streak) s.streak = run; } else run = 0;
    }
  }
  s.missedWeeks = [];
  if (works.length) {
    const cur = weekIdx(now);
    for (let i = cur - 1; i >= Math.max(weekIdx(works[0].t), cur - 26); i--) {
      if (!have.has(i)) s.missedWeeks.push(i * WEEK - 3 * DAY + tz * 60000);
    }
    s.missedWeeks.reverse();
  }

  // Weekday and time of day.
  const dayCount = new Array(7).fill(0);
  const hours = [];
  for (const w of works) {
    const d = local(w.t);
    dayCount[d.getUTCDay()]++;
    hours.push(d.getUTCHours());
  }
  let bestDay = 0;
  for (let i = 1; i < 7; i++) if (dayCount[i] > dayCount[bestDay]) bestDay = i;
  s.favDay = DAYS[bestDay];
  s.favDayShare = works.length ? dayCount[bestDay] / works.length : 0;
  hours.sort((a, b) => a - b);
  s.medianHour = hours.length ? hours[Math.floor(hours.length / 2)] : null;

  // Durations.
  const durs = works.map((w) => w.dur).filter((d) => d);
  s.maxDur = durs.length ? Math.max(...durs) : 0;
  s.avgDur = durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : 0;

  // Longest run of identical top weights for one exercise.
  s.stuck = null;
  for (const [title, list] of sessions) {
    if (list.length < 6) continue;
    let r = 1;
    let best = 1;
    let bestW = list[0].top;
    for (let i = 1; i < list.length; i++) {
      r = Math.abs(list[i].top - list[i - 1].top) < 0.01 ? r + 1 : 1;
      if (r > best) { best = r; bestW = list[i].top; }
    }
    if (best >= 5 && (!s.stuck || best > s.stuck.k)) s.stuck = { title, k: best, w: bestW };
  }

  s.topExercises = [...s.perEx.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([title, sets]) => ({ title, sets }));
  s.variety = s.perEx.size;
  s.avgReps = s.work ? s.repSum / s.work : 0;
  const allSets = s.work + s.warm;
  s.warmShare = allSets ? s.warm / allSets : 0;
  s.legShare = s.work ? s.legSets / s.work : 0;
  s.chestShare = s.work ? s.chestSets / s.work : 0;
  s.curlShare = s.work ? s.curlSets / s.work : 0;
  return s;
}

function when(t, tz) {
  const d = new Date(t - tz * 60000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
function hm(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m}m` : `${m} min`;
}

function tonnageLabel(kg) {
  if (kg < 1000) return `${Math.round(kg / 300)} grand pianos` ;
  if (kg < 20000) return `${fmt(kg / 1500)} small cars`;
  if (kg < 100000) return `${fmt(kg / 5000)} elephants`;
  return `${fmt(kg / 150000)} blue whales`;
}

// Each rule: { id, score, fact, lines: [mild, medium, spicy] }
function rules(s, tz) {
  const out = [];
  const add = (id, score, fact, mild, medium, spicy) => out.push({ id, score, fact, lines: { mild, medium, spicy } });

  if (s.n >= 8 && s.work >= 40 && s.legShare < 0.2) {
    const p = pct(s.legShare);
    add('legs', Math.min(10, 4 + (0.2 - s.legShare) * 30), `${p}% leg sets (${s.legSets} of ${s.work})`,
      `Only ${p}% of your sets are leg work. Your legs would like an invite to the gym too.`,
      `${p}% of your sets are legs. Your upper body is carrying a team that does not exist.`,
      `Leg day is not skipped, it is retired: ${p}% of your sets. Your chest is training for a beach your legs will never reach.`);
  }
  if (s.work >= 40 && s.chestShare > 0.22) {
    const p = pct(s.chestShare);
    add('chest', Math.min(9, 4 + (s.chestShare - 0.22) * 20), `${p}% chest sets`,
      `${p}% of your sets are chest. Every day is chest day for you.`,
      `${p}% of your sets are chest. Your pecs have seen more action than your calendar.`,
      `${p}% chest. Do you know the rest of your body exists, or is it a bench with a person attached?`);
  }
  if (s.work >= 40 && s.curlShare >= 0.1) {
    add('curls', 5 + Math.min(3, s.curlShare * 10), `${s.curlSets} sets of curls`,
      `${s.curlSets} sets of curls. Your biceps are well loved.`,
      `${s.curlSets} sets of curls. Your biceps get more attention than most pets.`,
      `${s.curlSets} sets of curls. Every shirt you own is a size too small on purpose.`);
  }
  if (s.gap.days >= 10) {
    const d = s.gap.days;
    const at = when(s.gap.at, tz);
    add('gap', Math.min(9, 3 + d / 4), `${d} days without a workout, from ${at}`,
      `Your longest break was ${d} days, starting around ${at}. Rest is part of the plan, right?`,
      `${d} days without a workout from ${at}. The barbell filed a missing person report.`,
      `${d} days off from ${at}. Even your gym towel forgot your name.`);
  }
  if (s.daysSinceLast !== null && s.daysSinceLast >= 14) {
    const d = s.daysSinceLast;
    add('ghost', Math.min(9, 4 + d / 7), `last workout ${d} days ago`,
      `Your last workout was ${d} days ago. Hevy misses you.`,
      `${d} days since your last workout. The gym is starting to take it personally.`,
      `${d} days of silence. By now this app is a diary of who you used to be.`);
  }
  if (s.n >= 8 && s.warmShare < 0.03) {
    add('warmup', 5, `${s.warm} warm-up sets in ${s.n} workouts`,
      `${s.warm} warm-up sets in ${s.n} workouts. Brave, or maybe you just do not log them?`,
      `${s.n} workouts and almost no warm-ups. Your joints are filing a complaint.`,
      `You open with max effort like your shoulders are renewable. ${s.warm} warm-up sets in ${s.n} workouts.`);
  }
  if (s.stuck) {
    const { title, k, w } = s.stuck;
    add('stuck', Math.min(9, k), `${title}: ${k} sessions at ${fmt(w)} kg`,
      `${title}: ${fmt(w)} kg for ${k} sessions in a row. A calm, stable relationship.`,
      `${title} at ${fmt(w)} kg for ${k} sessions in a row. That is not a plateau, that is a lifestyle.`,
      `${k} sessions of ${title} at exactly ${fmt(w)} kg. The weight is not stuck, the two of you are just committed.`);
  }
  if (s.maxDur >= 120) {
    const t = hm(s.maxDur);
    add('long', 5, `longest session ${t}`,
      `Your longest session was ${t}. That is dedication, or a very long chat by the water cooler.`,
      `A ${t} session. Were you training or hosting a meeting?`,
      `${t} in one session. The staff knows your name and your coffee order.`);
  }
  if (s.n >= 8 && s.avgDur > 0 && s.avgDur < 35) {
    const m = Math.round(s.avgDur);
    add('quick', 4, `${m} min average session`,
      `Average session: ${m} minutes. Efficient!`,
      `${m} minutes per session on average. The shower probably takes longer.`,
      `${m} minutes on average. That is not a workout, that is a drive-by.`);
  }
  if (s.n >= 4 && s.weeks >= 4 && s.perWeek < 1.6) {
    const x = fmt(Math.round(s.perWeek * 10) / 10);
    add('frequency', 4 + (1.6 - s.perWeek), `${x} workouts per week`,
      `You train ${x}x per week on average. Quality over quantity, hopefully.`,
      `${x} workouts per week on average. Casual, I see.`,
      `${x} sessions a week. Your gym membership is basically a donation.`);
  }
  if (s.weeks >= 4 && s.perWeek >= 5.5) {
    const x = fmt(Math.round(s.perWeek * 10) / 10);
    add('frequency', 5, `${x} workouts per week`,
      `${x} workouts a week. Your rest days are being wasted.`,
      `${x} workouts a week. Do you live there?`,
      `${x} workouts a week. Your gym bag has a mailing address by now.`);
  }
  if (s.n >= 10 && s.variety <= 6) {
    add('variety', 5, `${s.variety} different exercises`,
      `${s.variety} different exercises in ${s.n} workouts. Consistency is a skill.`,
      `Only ${s.variety} different exercises in ${s.n} workouts. Routine is comfort, and also a little boring.`,
      `${s.variety} exercises in ${s.n} workouts. Your program is a loop with a playlist.`);
  }
  if (s.variety >= 28) {
    add('variety', 4, `${s.variety} different exercises`,
      `${s.variety} different exercises. A true variety lover!`,
      `${s.variety} different exercises. Do you commit to anything, or just date machines?`,
      `${s.variety} exercises. Your training is speed dating with equipment.`);
  }
  if (s.n >= 8 && s.medianHour !== null && s.medianHour < 7) {
    const hh = `${pad(s.medianHour)}:00`;
    add('clock', 4, `usually around ${hh}`,
      `You usually train around ${hh}. Early birds get the squat rack.`,
      `Training around ${hh}. Nobody asked you to be this disciplined, show some mercy.`,
      `Workouts around ${hh}. Your alarm clock is scared of you.`);
  }
  if (s.n >= 8 && s.medianHour !== null && s.medianHour >= 21) {
    const hh = `${pad(s.medianHour)}:00`;
    add('clock', 4, `usually around ${hh}`,
      `You usually train around ${hh}. A true night owl.`,
      `Training around ${hh}. The gym is basically your night club.`,
      `Workouts around ${hh}. You only get strong when the sun gives up.`);
  }
  if (s.n >= 8 && s.favDayShare >= 0.45) {
    const p = pct(s.favDayShare);
    add('weekday', 4, `${p}% on ${s.favDay}s`,
      `${p}% of your workouts are on ${s.favDay}s. Loyalty, I like it.`,
      `${p}% of your workouts fall on ${s.favDay}. The other days feel unseen.`,
      `${p}% on ${s.favDay}s. Do the other six days know they are allowed?`);
  }
  if (s.work >= 50 && s.avgReps >= 15) {
    const r = fmt(Math.round(s.avgReps * 10) / 10);
    add('reps', 4, `${r} reps per set`,
      `Your average set is ${r} reps. Endurance is also strength.`,
      `${r} reps per set on average. That is cardio with extra steps.`,
      `${r} reps a set. You do not lift, you negotiate with the weight.`);
  }
  if (s.work >= 50 && s.avgReps <= 4) {
    const r = fmt(Math.round(s.avgReps * 10) / 10);
    add('reps', 4, `${r} reps per set`,
      `Average set: ${r} reps. Heavy stuff.`,
      `${r} reps per set. Strong, but do you remember cardio exists?`,
      `${r} reps per set. Fear of volume is also a lifestyle.`);
  }
  return out.sort((a, b) => b.score - a.score);
}

function respect(s) {
  if (s.streak >= 6) return `Longest streak: ${s.streak} weeks in a row without missing one. That is real consistency, and most people never get there.`;
  if (s.work >= 40 && s.legShare >= 0.3) return `${pct(s.legShare)}% of your sets are legs. You are a rare and respected species.`;
  if (s.n >= 20) return `${s.n} workouts logged. You keep showing up, and that beats any perfect program.`;
  return `You logged ${s.n} workout${s.n === 1 ? '' : 's'}. Starting is the hardest part, and you did it.`;
}

function heatOf(list) {
  const top = list.slice(0, 5);
  const heat = Math.max(8, Math.min(99, Math.round(top.reduce((a, r) => a + r.score, 0) * 2)));
  const label = heat < 30 ? 'Lukewarm' : heat < 60 ? 'Medium rare' : heat < 80 ? 'Well done' : 'Charred';
  return { heat, label };
}

function dating(s, list, user) {
  const name = user || 'Lifter';
  const months = s.first ? Math.max(1, Math.round(s.weeks / 4.345)) : 0;
  const tops = s.topExercises.map((e) => `${e.title}, ${e.sets} sets`);
  const has = (id) => list.find((r) => r.id === id);
  const red = [];
  if (has('legs')) red.push(`Has skipped leg day (${pct(s.legShare)}% leg sets).`);
  if (has('gap')) red.push(`Once disappeared for ${s.gap.days} days without a text.`);
  if (has('ghost')) red.push(`Last seen ${s.daysSinceLast} days ago. Might ghost you too.`);
  if (has('stuck')) red.push(`Will never change: ${s.stuck.title} at ${fmt(s.stuck.w)} kg for ${s.stuck.k} sessions.`);
  if (has('warmup')) red.push('Skips the warm-up and goes straight to the main event.');
  if (has('curls')) red.push('Talks about biceps more than feelings.');
  if (has('long')) red.push(`Once spent ${hm(s.maxDur)} in the gym and called it a date.`);
  if (!red.length) red.push('Takes rest days seriously. Suspiciously healthy.');
  const green = [];
  if (s.streak >= 4) green.push(`Showed up ${s.streak} weeks in a row. Reliable.`);
  if (s.perWeek >= 2.5) green.push(`Plans ahead: ${fmt(Math.round(s.perWeek * 10) / 10)} workouts a week.`);
  if (s.warmShare >= 0.1) green.push('Always warms up first. Considerate.');
  if (s.legShare >= 0.3) green.push('Does leg day. Rare and attractive.');
  if (s.n >= 30) green.push(`${s.n} workouts on record. Commitment issues? No.`);
  if (!green.length) green.push('Honest about the numbers. It is all logged.');
  const love = s.medianHour === null ? 'Quality time' : s.medianHour < 7 ? 'Early morning dates' : s.medianHour >= 21 ? 'Late night sessions' : `${s.favDay}s around ${pad(s.medianHour)}:00`;
  return {
    name,
    age: months ? `Training for ${months} month${months === 1 ? '' : 's'}` : 'Just getting started',
    bio: s.n
      ? `${s.n} workouts, ${fmt(Math.round(s.perWeek * 10) / 10)} a week, and ${tonnageLabel(s.tonnage)} lifted so far. Looking for someone who counts reps and does not count rest days.`
      : 'Looking for someone who counts reps.',
    hobbies: tops.length ? tops : ['Still deciding'],
    loveLanguage: love,
    redFlags: red.slice(0, 4),
    greenFlags: green.slice(0, 3),
    lookingFor: has('legs') ? 'A spotter who is not afraid to say "legs, today".' : 'A spotter who keeps up and does not film my sets.',
  };
}

const EXCUSES = [
  'My foam roller needed emotional support.',
  'The barbell and I are taking a break.',
  'I was recovering from my previous recovery.',
  'My gym bag was in a different time zone.',
  'I was waiting for the perfect playlist.',
  'My protein shaker went missing in action.',
  'Mercury was in retrograde, and so were my gains.',
  'I did a mental workout. Very intense.',
  'My alarm clock chose violence, I chose sleep.',
  'The squat rack was not emotionally available.',
  'I was saving my energy for a bigger comeback.',
  'My left sock was missing and I do not train unbalanced.',
  'I read about training for three hours. That counts.',
  'It was too sunny. Or too cloudy. I forget which.',
  'I was busy carrying groceries. Heavy ones. Basically a deadlift.',
];

function excuses(s, tz) {
  const list = s.missedWeeks.slice(-8).map((t, i) => ({
    week: `Week of ${when(t, tz)}`,
    text: EXCUSES[(Math.floor(t / WEEK) + i) % EXCUSES.length],
  }));
  return { weeks: list, pool: EXCUSES, total: s.missedWeeks.length };
}

function analyze(workouts, opts = {}) {
  const now = opts.now || Date.now();
  const tz = Number.isFinite(opts.tz) ? opts.tz : 0;
  const s = stats(workouts, now, tz);
  const list = rules(s, tz);
  const { heat, label } = heatOf(list);
  return {
    summary: {
      workouts: s.n,
      perWeek: Math.round(s.perWeek * 10) / 10,
      streak: s.streak,
      tonnage: Math.round(s.tonnage),
      tonnageLabel: s.tonnage > 0 ? tonnageLabel(s.tonnage) : null,
    },
    heat,
    heatLabel: label,
    roasts: list.slice(0, 8).map(({ id, fact, lines }) => ({ id, fact, lines })),
    respect: respect(s),
    dating: dating(s, list, opts.user),
    excuses: excuses(s, tz),
  };
}

module.exports = { analyze, category };
