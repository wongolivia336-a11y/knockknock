import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bond, discover, freshCare, gestures, readCare, resultFor, rhythmKind, temperament } from '../src/care.js';
import { createSession } from '../src/session.js';
import { duet, pair, MAX_REPLY } from '../src/rhythm.js';

test('care is counted by local dates and discoveries, not a streak or repeated input', () => {
  const day = new Date(2026, 11, 17, 14).getTime();
  const first = discover(freshCare(), 'feed', day);
  const repeat = discover(first, 'feed', day + 800);
  assert.equal(repeat.entries.length, 1);
  assert.equal(bond(repeat).count, 1);
  const other = discover(repeat, 'hold', day + 1000);
  assert.equal(other.days.length, 1);
  assert.equal(bond(other).stage, '记得你了');
  const later = discover(other, 'hold', day + 10 * 86400000);
  assert.equal(later.days.length, 2);
  assert.equal(bond(later).count, 2);
  assert.equal(later.discoveries.hold, day + 1000);
  const all = Object.keys(gestures).reduce((s, k) => discover(s, k, day + 10000), later);
  assert.equal(bond(all).next, undefined);
  assert.deepEqual(readCare(JSON.stringify(all)), all);
});

test('old rhythm history imports once, while invalid local entries are ignored', () => {
  const history = [
    { date: 77777, beats: duet(pair(308, 'box'), 210, 'me') },
    { date: 66666, beats: duet(pair(312), 470, 'friend') },
    { date: 55555, beats: duet(pair(399), 1056, 'box') },
  ];
  const saved = JSON.stringify({
    best: -11, name: 73, days: [null, 2000], discoveries: { wrong: 42 },
    entries: [null, { kind: 'other', date: 4 }, { kind: 'feed', date: -4 }],
  });
  const care = readCare(saved, history);
  assert.deepEqual(care.entries, []);
  assert.equal(care.best, null);
  assert.deepEqual(care.discoveries, { catch: 77777, friend: 66666, duet: 55555 });
  assert.deepEqual(readCare(JSON.stringify(care), history), care);
  assert.deepEqual(readCare('{'), freshCare());
});

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const log = [], stamps = [], sounds = [], matches = [];
  const s = createSession({
    sound: { play() {}, stop() {}, gesture(k) { sounds.push(k); } },
    change() {}, save: e => log.push(e), care: k => stamps.push(k),
    complete: (beats, practice) => matches.push([practice, resultFor(beats)]),
    now: Date.now,
  });
  return { s, log, stamps, sounds, matches, tick: ms => t.mock.timers.tick(ms) };
}

test('a cancelled touch never earns a sticker and a stroke replaces the initial hold', t => {
  const { s, stamps, log, sounds, tick } = setup(t);
  s.hold();
  tick(250);
  s.release(true);
  assert.deepEqual(stamps, []);
  s.hold();
  tick(220);
  s.stroke();
  s.stroke();
  s.release();
  assert.deepEqual(stamps, ['stroke']);
  assert.deepEqual(sounds, ['hold','hold','stroke']);
  s.hold(true);
  tick(1800);
  assert.deepEqual(stamps, ['stroke','hold']);
  assert.deepEqual(log, []);
});

test('gesture playback honors mute and has a bounded idle transition', t => {
  const { s, stamps, sounds, tick } = setup(t);
  s.interact('feed');
  s.interact('listen');
  tick(1400);
  assert.equal(s.mode, 'idle');
  s.setMuted(true);
  s.interact('listen');
  tick(2000);
  assert.equal(s.mode, 'idle');
  assert.deepEqual(sounds, ['feed']);
  assert.deepEqual(stamps, ['feed','listen']);
});

test('a lighthouse round scores the timing without inventing a friend or a journal duet', t => {
  const { s, matches, tick, log } = setup(t);
  const invite = () => { s.invite(pair(700, 'box'), true, true); tick(240); tick(700); };
  invite(); tick(590); s.tap();
  invite(); tick(871); s.tap();
  invite(); tick(MAX_REPLY + 1);
  assert.equal(s.mode, 'idle');
  assert.deepEqual(matches, [
    [true, {error: -110, matched: true}], [true, {error: 171, matched: false}],
  ]);
  assert.deepEqual(log, []);
  s.invite(pair(370), true); tick(240); tick(370); tick(420); s.tap();
  assert.equal(rhythmKind(log[0].beats), 'friend');
  assert.equal(matches[2][0], false);
});

test('a preference emerges from recent care and can change as habits change', () => {
  let care = freshCare();
  const base = temperament(care).pace;
  care = discover(care, 'hold', 8000);
  care = discover(care, 'stroke', 14000);
  assert.equal(temperament(care).label, '');
  care = discover(care, 'hold', 20000);
  assert(temperament(care).pace < base);
  const duets = Array.from({ length: 4 }, (_, i) => ({
    date: 30000 + i * 5000, beats: duet(pair(444), 712, 'box'),
  }));
  assert(temperament(care, duets).pace > base);
  for (let i = 0; i < 12; i++) care = discover(care, 'listen', 60000 + i * 6000);
  assert.equal(temperament(care, duets).label, '喜欢安静');
});
