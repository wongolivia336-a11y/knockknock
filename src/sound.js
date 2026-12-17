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
  function stop() {
    for (const note of notes) note.stop();
  }
  return { unlock, play, stop, close: () => ctx?.close().catch(() => {}) };
}
