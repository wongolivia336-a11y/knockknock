// Invitations contain an anonymous island code and five symbols. The code
// identifies a local mailbox, not an account or a verified sender.
export const ISLE_KEY = 'knockknock.island.v1';
export const gifts = {
  shell: { badge: '回声贝', note: '把海风留在贝壳里。', sound: 'listen' },
  lamp: { badge: '潮汐灯', note: '等天暗下来，陪它亮一会儿。', sound: 'feed' },
  sail: { badge: '纸帆船', note: '让一只小船停在它的岸边。', sound: 'stroke' },
};
export const spots = [
  { title: '西边的云', x: 17, y: 23 },
  { title: '东边的云', x: 83, y: 24 },
  { title: '草坡', x: 22, y: 60 },
  { title: '浅滩', x: 74, y: 66 },
  { title: '栈桥', x: 42, y: 82 },
];
const kinds = ['feed', 'hold', 'stroke', 'listen', 'duet', 'catch', 'game', 'friend',
  'shell', 'lamp', 'sail', 'pinwheel'];
const giftKinds = Object.keys(gifts);
const validId = id => typeof id === 'string' && /^[a-f0-9]{10}$/.test(id);
const code = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(5)),
  byte => byte.toString(16).padStart(2,'0')).join('');
const blank = () => spots.map(() => null);
export function newIsland() {
  return { id: code(), decor: blank(), received: [], souvenirs: {} };
}

export function islandName(id) {
  const first = ['落日','风铃','琥珀','浅蓝','白桃','松针','薄荷','星屑'];
  const last = ['屿','沙岛','湾','灯岛','礁','小岛','港','海岸'];
  return first[parseInt(id[0],16) % 8] + last[parseInt(id[1],16) % 8];
}

export function inventory(care, island) {
  return [...kinds.filter(k => care.discoveries[k] || island.souvenirs[k]), 'pinwheel'];
}

export function arrange(decor, kind, target) {
  if (!kinds.includes(kind) || !Number.isInteger(target) || target < 0 || target >= spots.length) return decor;
  const at = decor.indexOf(kind);
  if (target === at) return decor;
  const next = [...decor];
  if (at >= 0) next[at] = decor[target];
  next[target] = kind;
  return next;
}

const pack = decor => decor.map(k => k == null ? '-' : kinds.indexOf(k).toString(16)).join('');
function unpack(word) {
  if (typeof word !== 'string' || !/^[0-9ab-]{5}$/.test(word)) return null;
  const tokens = word.split('').filter(c => c !== '-');
  if (new Set(tokens).size !== tokens.length) return null;
  return [...word].map(c => c === '-' ? null : kinds[parseInt(c,16)]);
}

function snapshot(id, word) {
  const decor = unpack(word);
  return validId(id) && decor ? { id, decor } : null;
}

export function invitation(home) {
  return { type: 'isle', id: home.id, decor: [...home.decor] };
}
export function deliver(target, home, kind, local = false) {
  return { type: 'visit', target, sender: home && !local ? invitation(home) : null,
    kind, ticket: code(), local };
}

export function islandURL(base, item) {
  const url = new URL(base);
  url.search = '';
  if (item.type === 'isle') {
    url.hash = ['kk-isle1', item.id, pack(item.decor)].join('.');
  } else {
    const sender = item.sender ? [item.sender.id, pack(item.sender.decor)] : [];
    url.hash = ['kk-visit1', item.target, item.ticket, item.kind, ...sender].join('.');
  }
  return url.href;
}

export function readPortal(hash) {
  if (typeof hash !== 'string' || !/^#kk-(isle|visit)/.test(hash)) return null;
  const invalid = { type: 'invalid' };
  if (hash.length > 80) return invalid;
  const [path, id, value, kind, from, decor, extra] = hash.slice(1).split('.');
  if (path === 'kk-isle1' && !kind && hash.split('.').length === 3) {
    const data = snapshot(id, value);
    return data ? invitation(data) : invalid;
  }
  if (path !== 'kk-visit1' || extra !== undefined || !validId(id) || !validId(value) ||
    !giftKinds.includes(kind)) return invalid;
  const sender = from === undefined ? null : snapshot(from, decor);
  if (from !== undefined && (!sender || from === id)) return invalid;
  return { type: 'visit', target: id, ticket: value, kind, sender, local: false };
}

export function visitStatus(home, item) {
  if (!item || item.type !== 'visit' || item.target !== home.id ||
    !giftKinds.includes(item.kind) || !validId(item.ticket)) return 'wrong';
  return home.received.some(v => v.ticket === item.ticket) ? 'seen' : 'new';
}

export function acceptVisit(home, item, date = Date.now()) {
  if (visitStatus(home, item) !== 'new') return home;
  return { ...home, received: [{ ...item, date }, ...home.received].slice(0,60),
    souvenirs: { ...home.souvenirs, [item.kind]: home.souvenirs[item.kind] || date } };
}

export function restoreIsland(raw, care) {
  let data;
  try { data = JSON.parse(raw); } catch { return newIsland(); }
  if (!validId(data?.id)) return newIsland();
  const home = { id: data.id, received: [], souvenirs: {}, decor: blank() };
  const dateOK = d => Number.isSafeInteger(d) && d > 0 && d < 8640000000000000;
  for (const kind of giftKinds) {
    if (dateOK(data.souvenirs?.[kind])) home.souvenirs[kind] = data.souvenirs[kind];
  }
  if (Array.isArray(data.received)) {
    for (const item of data.received.slice(0,60)) {
      if (!dateOK(item?.date) || visitStatus(home, item) !== 'new') continue;
      const sender = Array.isArray(item.sender?.decor) && item.sender.decor.length === spots.length
        ? snapshot(item.sender.id, pack(item.sender.decor)) : null;
      home.received.push({ type: 'visit', target: home.id, kind: item.kind, ticket: item.ticket,
        sender, local: item.local === true, date: item.date });
    }
  }
  const allowed = inventory(care,home);
  if (Array.isArray(data.decor)) data.decor.slice(0,spots.length).forEach((kind,i) => {
    if (allowed.includes(kind) && !home.decor.includes(kind)) home.decor[i] = kind;
  });
  return home;
}
