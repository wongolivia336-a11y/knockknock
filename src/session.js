import { first, pair, duet, formatGap, MAX_GAP, MAX_REPLY } from './rhythm.js';

// One clock owns knocks, replays and invitations. Changing interaction cancels
// outstanding beats, so an interrupted invitation can't manufacture a reply.
export function createSession({ sound, change, save, complete, now = () => performance.now() }) {
  const pending = new Set();
  let mode = 'idle',
    started = 0,
    sequence = [],
    habit = 0,
    muted = false;
  function later(ms, callback) {
    const id = setTimeout(() => {
      pending.delete(id);
      callback();
    }, ms);
    pending.add(id);
  }
  function cancel() {
    pending.forEach(clearTimeout);
    pending.clear();
    mode = 'idle';
    sound.stop();
    change({ phase: 'idle', playing: null });
  }
  function signal(by, soft = false) {
    if (!muted) sound.play(by, soft);
    change({ actor: by, phase: by === 'box' ? 'answer' : 'tap' }, true);
  }
  function present(title, note, beats = []) {
    change({ title, note, beats });
  }
  function finish(beats, title, note) {
    mode = 'idle';
    present(title, note, beats);
    save({ title, beats, date: Date.now() });
    later(1040, () => change({ phase: 'idle' }));
  }
  function tap() {
    const time = now();
    if (mode === 'pairing' && time - started <= MAX_GAP) {
      const gap = Math.max(60, Math.round(time - started));
      cancel();
      mode = 'thinking';
      signal('me');
      const opening = pair(gap);
      present('敲了两下', '中间隔了 ' + formatGap(gap) + '。', opening);
      const delay = Math.round(740 + gap * 0.27 - Math.min(4, habit) * 62);
      later(115, () => change({ phase: 'pause' }));
      later(delay * 0.52, () => change({ phase: 'approach' }));
      later(delay, () => {
        signal('box');
        habit++;
        finish(duet(opening, delay, 'box'), '它回了一声', '两下之间，隔了 ' + formatGap(gap) + '。');
      });
      return;
    }
    if (mode === 'catch' || mode === 'reply') {
      const role = mode === 'reply' ? 'friend' : 'me';
      const gap = Math.min(MAX_REPLY, Math.max(60, Math.round(time - started)));
      const result = duet(sequence, gap, role);
      cancel();
      signal(role);
      if (role === 'friend') complete(result);
      finish(
        result,
        role === 'friend' ? '我接上了朋友的节奏' : '这回，它先敲了',
        '最后一下，隔了 ' + formatGap(gap) + '。',
      );
      return;
    }
    if (['thinking', 'opening', 'receiving'].includes(mode)) return;
    cancel();
    started = time;
    mode = 'pairing';
    signal('me');
    present('咚。', '再敲一下，听听里面。', [first('me')]);
    later(290, () => change({ phase: 'pause' }));
    later(MAX_GAP, () => {
      mode = 'idle';
      change({ phase: 'idle', note: '这声很轻。试试连敲两下。' });
    });
  }

  function invite(opening, letter = false) {
    cancel();
    mode = letter ? 'receiving' : 'opening';
    sequence = opening.slice(0, 2);
    present(letter ? '有两声捎给你' : '听，是它先敲。', '听完两声，再接一下。', []);
    sequence.forEach(({ at, by }, index) =>
      later(at + 240, () => {
        signal(by);
        change({ beats: sequence.slice(0, index + 1) });
        if (index === 1) {
          started = now();
          mode = letter ? 'reply' : 'catch';
          change({ phase: 'approach', note: '轮到你了。敲一下。' });
          later(MAX_REPLY, () => {
            mode = 'idle';
            change({ phase: 'idle', note: letter ? '想好了就再听一次。' : '它安静下来。下次再接也好。' });
          });
        }
      }),
    );
  }
  function replay(beats, id) {
    const stopOnly = mode === 'replay' && id === sequence;
    cancel();
    if (stopOnly) return;
    mode = 'replay';
    sequence = id;
    change({ playing: id });
    beats.forEach(({ at, by }) => later(at + 60, () => signal(by)));
    later(beats.at(-1).at + 660, () => {
      mode = 'idle';
      change({ phase: 'idle', playing: null });
    });
  }
  function hold() {
    cancel();
    mode = 'hold';
    change({ phase: 'pause' });
    later(310, () => {
      if (!muted) sound.play('box', true);
      change({ phase: 'hold', actor: 'box' }, true);
    });
  }
  function release() {
    if (mode !== 'hold') return;
    cancel();
    change({ phase: 'approach' });
    later(850 + Math.min(habit, 5) * 250, () => change({ phase: 'idle' }));
  }
  return {
    tap,
    hold,
    release,
    cancel,
    invite,
    replay,
    get mode() {
      return mode;
    },
    setMuted(value) {
      muted = value;
      if (value) sound.stop();
    },
    setHabit(n) {
      habit = n;
    },
    unlock() {
      if (!muted) sound.unlock();
    },
    dispose() {
      pending.forEach(clearTimeout);
      sound.close();
    },
  };
}
