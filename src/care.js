// These are local discoveries. A quiet day never erases a relationship.
export const CARE_KEY = 'knockknock.care.v1';
export const gestures = {
  feed: { title: '喂了一点光', note: '它把光藏在了里面。', badge: '一粒暖光', hint: '给它喂一点光。' },
  hold: { title: '在掌心歇了一会儿', note: '它轻轻哼了一声。', badge: '掌心', hint: '按住方盒，等光靠过来。' },
  stroke: { title: '光跟着手指走', note: '指尖滑过，光追了上来。', badge: '小尾巴', hint: '长按后，不松手慢慢滑动。' },
  listen: { title: '听见它的呼吸', note: '很近，很轻，一长一短。', badge: '听风', hint: '点「听听看」，听它的呼吸。' },
  duet: { title: '第一次有问有答', badge: '合奏', hint: '两秒内敲两下，等它回一声。' },
  catch: { title: '接住它的邀请', badge: '轮到我', hint: '完成双敲后，让它先敲，再接一拍。' },
  game: { title: '和灯塔合了一拍', note: '小船带回了一点星光。', badge: '同频', hint: '在群岛里接准灯塔的第三拍。' },
  friend: { title: '隔着海合奏', badge: '漂流信', hint: '接上朋友的节奏，或收下朋友的回信。' },
};
export function rhythmKind(beats) {
  return beats[2].by === 'friend' ? 'friend' : beats[0].by === 'box' ? 'catch' : 'duet';
}

// A small, reversible change in breathing based on recent care. One repeated
// action is not enough to label a companion, and quiet days add no penalty.
export function temperament(care, book = []) {
  const profiles = {
    hold: { pace: 1.33, label: '喜欢依偎', text: '你常摸摸它。靠在掌心时，它的呼吸放慢了。' },
    listen: { pace: 1.15, label: '喜欢安静', text: '你常听它呼吸。现在它吸一口气，停得更久。' },
    feed: { pace: 1.85, label: '爱追光', text: '你常喂它光。光在壳里起伏得轻快了些。' },
    duet: { pace: 2.04, label: '爱合奏', text: '你们常一起接拍。它的呼吸也跟着轻快起来。' },
  };
  const moments = [...care.entries, ...book.map(e => ({date:e.date, kind:rhythmKind(e.beats)}))]
    .filter(item => item.kind !== 'friend' && item.kind !== 'game')
    .sort((a,b) => b.date - a.date).slice(0,12);
  const counts = new Map();
  for (const moment of moments) {
    const kind = ({ catch: 'duet', stroke: 'hold' })[moment.kind] || moment.kind;
    counts.set(kind, 1 + (counts.get(kind) ?? 0));
  }
  const [key, n] = [...counts].sort((a,b) => b[1]-a[1])[0] || [];
  return n >= 3 ? profiles[key] : { pace: 1.62, label: '', text: '' };
}
export const todayKey = (value) => {
  const date = new Date(value);
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');
};
export const freshCare = () => ({ name: '', entries: [], discoveries: {}, days: [], best: null });
const validTime = n => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000;
const careEvents = ['feed', 'hold', 'listen', 'stroke', 'game'];
export function readCare(raw, book = []) {
  let data;
  try { data = JSON.parse(raw); } catch { /* Old or malformed data. */ }
  const state = freshCare();
  if (typeof data?.name === 'string') state.name = [...data.name].slice(0, 8).join('');
  if (Array.isArray(data?.entries)) state.entries = data.entries.filter(e =>
    e && careEvents.includes(e.kind) && validTime(e.date)).slice(0, 60).map(({kind,date}) => ({kind,date}));
  if (Number.isSafeInteger(data?.best) && data.best >= 0) state.best = data.best;
  for (const key of Object.keys(gestures)) {
    if (validTime(data?.discoveries?.[key])) state.discoveries[key] = data.discoveries[key];
  }
  const days = new Set(Array.isArray(data?.days) ? data.days.filter(d => /^\d{4,6}-\d{1,2}-\d{1,2}$/.test(d)) : []);
  for (const entry of [...state.entries, ...book]) {
    const kind = entry.beats ? rhythmKind(entry.beats) : entry.kind;
    state.discoveries[kind] = Math.min(entry.date, state.discoveries[kind] ?? Infinity);
    days.add(todayKey(entry.date));
  }
  state.days = [...days];
  return state;
}
export function discover(state, kind, date, remember = true) {
  const day = todayKey(date);
  const latest = state.entries[0];
  // Moving a finger while petting should leave a single moment.
  const log = remember && careEvents.includes(kind) && !(latest?.kind === kind && date-latest.date < 5000);
  return {
    ...state,
    entries: log ? [{ kind, date }, ...state.entries].slice(0, 60) : state.entries,
    days: state.days.includes(day) ? state.days : [...state.days, day],
    discoveries: state.discoveries[kind] ? state.discoveries : { ...state.discoveries, [kind]: date },
  };
}
export function bond(care) {
  const count = Object.keys(care.discoveries).length;
  const stages = ['初次见面', '记得你了', '渐渐熟悉', '心有灵犀', '老朋友'];
  const index = Math.min(4, Math.floor(count / 2));
  return { stage: stages[index], count, next: stages[index + 1], left: 2 - count % 2 };
}
export function resultFor(beats) {
  const error = Math.round(beats[2].at - 2 * beats[1].at);
  return { error, matched: Math.abs(error) <= 170 };
}
