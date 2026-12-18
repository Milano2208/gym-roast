'use strict';
const assert = require('assert');
const { analyze } = require('../lib/roast');
const { demoWorkouts } = require('../lib/demo');

const now = Date.now();
const out = analyze(demoWorkouts(now, 0), { now, tz: 0, user: 'Sample lifter' });
const ids = out.roasts.map((r) => r.id);

assert.strictEqual(out.summary.workouts, 54, '18 weeks x 3 sessions');
for (const id of ['legs', 'chest', 'curls', 'gap', 'warmup', 'stuck', 'long', 'clock']) assert.ok(ids.includes(id), `roast ${id} fires on demo data`);
assert.ok(out.roasts.length <= 8 && out.roasts.length >= 3);
for (const r of out.roasts) for (const l of ['mild', 'medium', 'spicy']) assert.ok(r.lines[l] && !/undefined|NaN|\u2014/.test(r.lines[l]), `${r.id} ${l} text is clean`);
assert.ok(out.heat >= 8 && out.heat <= 99);
assert.ok(out.dating.redFlags.length >= 1 && out.dating.greenFlags.length >= 1);
assert.strictEqual(out.dating.hobbies.length, 3);
assert.strictEqual(out.excuses.weeks.length, 2, 'two missed weeks in demo');
assert.ok(out.respect.length > 10);

// time zone shifts the clock rule consistently
const cet = analyze(demoWorkouts(now, -60), { now, tz: -60 });
assert.ok(cet.roasts.some((r) => r.id === 'clock'));

// sparse / odd data must not crash
assert.doesNotThrow(() => analyze([], { now }));
assert.doesNotThrow(() => analyze([{ start_time: 'nope' }, null, { start_time: new Date().toISOString() }], { now }));
assert.doesNotThrow(() => analyze([{ start_time: new Date().toISOString(), exercises: [{ title: 'X', sets: [null, { reps: 'a' }] }] }], { now }));
assert.strictEqual(analyze([], { now }).roasts.length, 0);

console.log('all tests passed');
console.log('heat', out.heat, out.heatLabel);
for (const r of out.roasts) console.log(`[${r.id}] ${r.lines.medium}`);
console.log(out.respect);
console.log(JSON.stringify(out.dating, null, 1));
console.log(out.excuses.weeks);
