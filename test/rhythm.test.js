import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  duet,
  pair,
  readLetter,
  letterURL,
  readBook,
  memory,
  formatGap,
  MAX_GAP,
  MAX_REPLY,
} from '../src/rhythm.js';
import { createSession } from '../src/session.js';

function start(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const events = [],
    book = [],
    mail = [],
    state = {};
  const session = createSession({
    sound: {
      stop() {},
      close() {},
      play(by) {
        events.push(by);
      },
    },
    save: (e) => book.unshift(e),
    change: (e) => Object.assign(state, e),
    complete: (b) => mail.push(b),
    now: Date.now,
  });
  return { session, state, events, mail, book, tick: (ms) => t.mock.timers.tick(ms) };
}

test('the gap survives both a return visit and the human response', (t) => {
  const { session, state, events, book, tick } = start(t);
  session.tap();
  tick(427);
  session.tap();
  assert.equal(book.length, 0);
  tick(1200);
  assert.equal(memory(readBook(JSON.stringify(book))), 427);
  assert.deepEqual(events, ['me', 'me', 'box']);
  session.invite(pair(memory(book), 'box'));
  tick(240);
  tick(427);
  tick(319);
  session.tap();
  assert.deepEqual(book[0].beats, duet(pair(427, 'box'), 319, 'me'));
  assert.equal(state.phase, 'tap');
  tick(1200);
  assert.equal(state.phase, 'idle');
});
test('unanswered, isolated or interrupted taps never create journal entries', (t) => {
  const { session, book, tick } = start(t);
  session.tap();
  tick(MAX_GAP + 1);
  session.tap();
  tick(MAX_GAP + 1);
  session.tap();
  tick(80);
  session.tap();
  session.cancel();
  tick(4000);
  session.invite(pair(200, 'box'));
  tick(240);
  tick(200);
  tick(MAX_REPLY + 1);
  assert.equal(book.length, 0);
  session.tap();
  assert.equal(session.mode, 'pairing');
});
test('a letter only includes the chosen rhythm, also under the site subpath', () => {
  for (const base of ['https://example.org/', 'https://example.org/knock-demo/index.html']) {
    for (const by of ['me', 'box']) {
      const input = duet(pair(482, by), 948, 'box');
      const u = new URL(letterURL(base + '?tracking=aaa#old', input));
      assert.equal(u.href.split('#')[0], base);
      assert.deepEqual(readLetter(u.hash), pair(482, by));
      const out = duet(pair(482, by), 371, 'friend');
      assert.deepEqual(readLetter(new URL(letterURL(base, out)).hash), out);
    }
  }
});
test('a reply needs a real third beat and cannot overwrite the local rhythm', (t) => {
  const { session, book, mail, tick } = start(t);
  session.invite(pair(404), true);
  tick(240);
  tick(404);
  assert.equal(mail.length, 0);
  tick(778);
  session.tap();
  assert.deepEqual(mail, [duet(pair(404), 778, 'friend')]);
  assert.equal(memory(book), undefined);
});
test('untrusted links and malformed storage fail closed', () => {
  for (const hash of [
    '',
    '#kk1-b-0',
    '#kk1-m-2001',
    '#kk1-m-160-5001',
    '#kk1-m-166-0',
    '#kk1-b-90-4000?name=a',
    '#kk1-x-90',
  ])
    assert.equal(readLetter(hash), null);
  assert.deepEqual(readBook('['), []);
  assert.deepEqual(
    readBook(JSON.stringify([null, { title: 'x', date: 3, beats: [null, null, null] }])),
    [],
  );
  assert.equal(formatGap(1000), '1 秒');
  assert.equal(formatGap(520), '0.52 秒');
});
test('silent mode and replay leave memory alone', (t) => {
  const { session, state, events, book, tick } = start(t);
  session.setMuted(true);
  session.replay(pair(770), 'a');
  tick(1000);
  assert.equal(state.playing, 'a');
  assert.equal(state.actor, 'me');
  session.replay(pair(770), 'a');
  assert.equal(state.playing, null);
  assert.deepEqual([events, book], [[], []]);
});
