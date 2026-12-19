// Timing is in ms. A duet stores two intervals, never recorded sound.
export const MAX_GAP = 2000;
export const MAX_REPLY = 5000;
export const STORAGE = 'knockknock.echo.v1';
export const first = (by) => ({ at: 0, by });
export const pair = (gap, by = 'me') => [first(by), { at: gap, by }];
export const duet = (beats, delay, by) => [...beats, { at: beats[1].at + delay, by }];
const valid = (n, limit) => Number.isInteger(n) && n >= 60 && n <= limit;

export function readLetter(hash) {
  const found = /^#kk1-([mb])-(\d{2,4})(?:-(\d{2,4}))?$/.exec(hash);
  if (!found) return null;
  const gap = Number(found[2]);
  const reply = Number(found[3]);
  if (!valid(gap, MAX_GAP) || (found[3] && !valid(reply, MAX_REPLY))) return null;
  const opening = pair(gap, found[1] === 'm' ? 'me' : 'box');
  return reply ? duet(opening, reply, 'friend') : opening;
}

// A share cannot carry a name, a timestamp, analytics parameters or a journal.
export function letterURL(base, beats) {
  const url = new URL(base);
  url.search = '';
  url.hash = 'kk1-' + (beats[0].by === 'box' ? 'b' : 'm') + '-' + beats[1].at;
  if (beats[2]?.by === 'friend') url.hash += '-' + (beats[2].at - beats[1].at);
  return url.href;
}

function knownEntry(entry) {
  const b = entry?.beats;
  return (
    Number.isSafeInteger(entry?.date) &&
    entry.date >= 0 &&
    entry.date < 8.64e15 &&
    typeof entry.title === 'string' &&
    entry.title.length < 80 &&
    Array.isArray(b) &&
    b.length === 3 &&
    b[0]?.at === 0 &&
    ['me', 'box'].includes(b[0].by) &&
    b[1]?.by === b[0].by &&
    ['me', 'box', 'friend'].includes(b[2]?.by) &&
    valid(b[1].at, MAX_GAP) &&
    valid(b[2].at - b[1].at, MAX_REPLY)
  );
}

export function readBook(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(knownEntry).slice(0, 40) : [];
  } catch {
    return [];
  }
}

export function memory(book) {
  return book.find((entry) => entry.beats[2].by !== 'friend')?.beats[1].at;
}

export function formatGap(ms) {
  return (ms / 1000).toFixed(2).replace(/\.?0+$/, '') + ' 秒';
}
