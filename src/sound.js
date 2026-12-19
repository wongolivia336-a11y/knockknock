// Three short, local, additive sounds. Browsers unlock audio on a user gesture.
export function makeSound() {
  let ctx;
  const notes = new Set();
  function unlock() {
    try {
      if (!ctx && window.AudioContext) ctx = new AudioContext();
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
    } catch {
      /* Visual feedback also works when audio is unavailable. */
    }
  }
  function play(by, soft = false) {
    if (!ctx || ctx.state !== 'running') return;
    const time = ctx.currentTime;
    const pitch = { me: 232, box: 361, friend: 514 }[by];
    for (const [ratio, level] of [
      [1, 0.19],
      [1.62, 0.062],
      [3.47, 0.028],
      [4.2, 0.01],
    ]) {
      const tone = ctx.createOscillator(),
        gain = ctx.createGain();
      tone.frequency.setValueAtTime(pitch * ratio * 1.12, time);
      tone.frequency.exponentialRampToValueAtTime(pitch * ratio, time + 0.04);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(
        level * (soft ? 0.43 : 1) * (by === 'me' ? 1 : 0.77),
        time + (by === 'me' ? 0.003 : 0.012),
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        time + (by === 'me' ? 0.27 : 0.54) / Math.sqrt(ratio),
      );
      tone.connect(gain).connect(ctx.destination);
      tone.start(time);
      tone.stop(time + 0.57);
      notes.add(tone);
      tone.onended = () => notes.delete(tone);
    }
  }
  // Touch, food and listening each have a different envelope and interval.
  // The box never records audio. The tones begin in the unlocked local context.
  function gesture(kind) {
    if (!ctx || ctx.state !== 'running') return;
    const score = {
      harbor: [[523, 523, 0, .5], [784, 784, .13, .57], [1046, 1046, .22, .59]],
      feed:   [[392, 494, 0, .32], [659, 784, .14, .57], [988, 1046, .29, .63]],
      hold:   [[196, 174, 0, 1.28], [294, 261, .04, 1.12], [392, 348, .2, .85]],
      stroke: [[330, 494, 0, .56], [440, 659, .09, .65], [554, 830, .17, .62]],
      listen: [[156, 196, 0, .82], [234, 294, .04, .76], [196, 131, .82, 1.08], [294, 196, .86, 1]],
    }[kind];
    if (!score) return;
    for (const [from, to, delay, length] of score) {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + length * .8);
      gain.gain.setValueAtTime(.0001, start);
      const attack = kind === 'feed' ? .014 : length * .28;
      gain.gain.exponentialRampToValueAtTime(kind === 'listen' ? .066 : .055, start + attack);
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      osc.connect(gain).connect(ctx.destination);
      notes.add(osc);
      osc.onended = () => { notes.delete(osc); gain.disconnect(); };
      osc.start(start);
      osc.stop(start + length + .04);
    }
  }
  function stop() {
    for (const note of notes) note.stop();
  }
  return { unlock, play, gesture, stop, close: () => ctx?.close().catch(() => {}) };
}
