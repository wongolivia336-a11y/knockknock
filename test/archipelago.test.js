import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshCare, discover } from '../src/care.js';
import {
  acceptVisit, arrange, deliver, inventory, invitation, islandURL, newIsland, readPortal,
  restoreIsland, visitStatus,
} from '../src/archipelago.js';

const urlFor = entry => new URL(islandURL('https://example.org/knock-demo/index.html?ref=ad#old', entry));
const parse = item => readPortal(urlFor(item).hash);
const decorate = () => {
  const home = newIsland();
  home.decor = arrange(home.decor, 'feed', 1);
  home.decor = arrange(home.decor, 'pinwheel', 4);
  return home;
};
test('move, swap and replace preserve the album and never duplicate a sticker', () => {
  const original = decorate();
  const swap = arrange(original.decor, 'feed', 4);
  assert.deepEqual(swap, [null,'pinwheel',null,null,'feed']);
  assert.deepEqual(arrange(swap, 'lamp', 4), [null,'pinwheel',null,null,'lamp']);
  assert.deepEqual(arrange(swap, 'feed', 2), [null,'pinwheel','feed',null,null]);
  assert.deepEqual(original.decor, [null,'feed',null,null,'pinwheel']);
  assert.equal(arrange(swap,'unknown',0), swap);
  assert.equal(arrange(swap,'feed',-1), swap);
});

test('a shared island is a snapshot, never a profile, journal, timestamp or live mailbox', () => {
  const home = decorate();
  home.name = 'visitor';
  home.received = [{ kind:'sail',date:1 }];
  const link = invitation(home);
  home.decor[1] = null;
  const url = urlFor(link);
  assert.equal(url.pathname,'/knock-demo/index.html');
  assert.equal(url.search,'');
  assert.match(url.hash, /^#kk-isle1\.[a-f0-9]{10}\.-0--b$/);
  assert.deepEqual(readPortal(url.hash), link);
  assert.equal(link.decor[1], 'feed');
});

test('two islands can exchange gifts, visit back, and reopen a receipt without duplication', () => {
  const a = newIsland(), b = decorate();
  const letter = parse(deliver(a.id, b, 'shell'));
  assert.equal(visitStatus(b,letter),'wrong');
  assert.equal(acceptVisit(b,letter),b);
  const accepted = acceptVisit(a, letter, 21000);
  assert.equal(accepted.souvenirs.shell,21000);
  assert.equal(visitStatus(accepted, letter), 'seen');
  assert.equal(acceptVisit(accepted,letter), accepted);
  assert(inventory(freshCare(), accepted).includes('shell'));
  accepted.decor = arrange(accepted.decor,'shell',2);
  const reloaded = restoreIsland(JSON.stringify(accepted),freshCare());
  assert.equal(reloaded.decor[2],'shell');
  assert.deepEqual(reloaded.received[0].sender.decor,b.decor);
  const other = parse(deliver(reloaded.received[0].sender.id, reloaded, 'sail'));
  assert.equal(acceptVisit(b,other,31000).souvenirs.sail,31000);
  const again = acceptVisit(reloaded,parse(deliver(a.id,b,'shell')),40000);
  assert.equal(again.souvenirs.shell,21000);
  assert.equal(again.received.length,2);
});

test('anonymous and same-screen guests never share a return address', () => {
  const home = newIsland();
  const local = deliver(home.id,home,'lamp',true);
  assert.equal(local.sender,null);
  assert(acceptVisit(home,local).received[0].local);
  const anonymous = parse(deliver(home.id,null,'lamp'));
  assert.equal(anonymous.sender,null);
  assert.equal(visitStatus(home,anonymous),'new');
});

test('invalid links, duplicate decor and unavailable items cannot change the collection', () => {
  const home = newIsland();
  for (const hash of ['#kk-isle1.no',' #kk-isle1',' #invalid','#kk-isle1.0000000000.33---',
    '#kk-isle1.0000000000.99999','#kk-visit1.0000000000.1111111111.hidden',
    '#kk-visit1.0000000000.1111111111.lamp.0000000000.-----',
    '#kk-visit1.0000000000.1111111111.lamp.2222222222.-----?name=secret']) {
    assert.ok(!readPortal(hash) || readPortal(hash).type === 'invalid');
  }
  assert.equal(readPortal('#kk1-m-424'),null);
  const raw = JSON.stringify({...home,decor:['hold','hold','lamp','pinwheel','___'],received:[{}, null]});
  const care = discover(freshCare(),'hold',2000);
  const next = restoreIsland(raw,care);
  assert.deepEqual(next.decor,['hold',null,null,'pinwheel',null]);
  assert.deepEqual(next.received,[]);
  assert.deepEqual(restoreIsland('bad',freshCare()).received,[]);
});
