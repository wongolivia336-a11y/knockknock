import React, { useEffect, useRef, useState } from 'react';
import { gestures } from './care.js';
import { gifts, spots, islandName, inventory, arrange, invitation, islandURL, deliver, visitStatus } from './archipelago.js';
import IslandArt from './IslandArt.jsx';

export const titleFor = kind => gestures[kind]?.badge || gifts[kind]?.badge || '小风车';
const soundFor = kind => gifts[kind]?.sound || ({feed:'feed',hold:'hold',listen:'listen',stroke:'stroke',pinwheel:'stroke'})[kind] || 'harbor';

export function Keepsake({kind}) {
  const marks = {
    pinwheel: <><path d="M31 30l1 29" stroke="#8e613b" strokeWidth="3" />
      <g className="is-spin">{['#f4744c','#ebb045','#619c94','#96badd'].map((fill,i)=>
        <g key={i} transform={'rotate('+(i*90)+' 31 29)'}><path d="M31 29L14 12L34 5L38 18Z" fill={fill}/>
        <path d="M31 29L14 12L29 15Z" fill="#fff5d7" opacity=".85"/></g>)}</g><circle cx="31" cy="29" r="4" fill="#ffec96"/></>,
    shell: <><path d="M24 53Q5 40 6 26q1-7 8-8q3-8 11-5q7-8 13-1q8-2 11 5q9 1 9 11t-19 24l-1 5H25Z" fill="#f6b194" stroke="#be7045" strokeWidth="1.7" />
      <path d="M30 46Q28 27 15 19M32 46L26 14M34 46L38 14M36 47Q40 32 49 18M37 47Q48 32 55 29M26 46Q24 37 8 28" stroke="#ffedce" strokeWidth="3" fill="none"/>
      <path d="M21 52Q34 45 42 52Q34 55 21 52" fill="#d78557"/></>,
    lamp: <><path d="M23 20Q24-1 32 6Q40-1 41 20" fill="none" stroke="#785533" strokeWidth="3"/>
      <path d="M20 22H44L48 49H16Z" fill="#ffcb71" stroke="#b56c40" strokeWidth="2"/>
      <path d="M16 21L24 12H40L48 21Z M13 54L17 48H47L51 54Z" fill="#b65636" stroke="#844831" strokeWidth="1.8"/>
      <circle cx="32" cy="36" r="9" fill="#fff4b8"/><path d="M31 45V26M18 35H46" stroke="#c68040" strokeWidth="1.8"/></>,
    sail: <><path d="M7 42H58L46 53H19Z" fill="#a95734" stroke="#94482d"/><path d="M30 38V7L54 38Z" fill="#f28f64" stroke="#b04a24" strokeWidth="1.8" />
      <path d="M26 16V38H9Z" fill="#fff5d6" stroke="#bb8b57" strokeWidth="1.8"/>
      <path d="M5 54Q13 50 21 54T37 54T52 54T61 54" fill="none" stroke="#6babae" strokeWidth="3" strokeLinecap="round"/></>,
  };
  return <svg className="kk-stamp is-keepsake" aria-hidden="true" viewBox="0 0 64 64" strokeLinejoin="round" strokeLinecap="round">{marks[kind]}</svg>;
}
const senderName = item => item.local ? '身边的朋友' : item.sender ? islandName(item.sender.id)+'的盒子' : '一只小盒子';
const Back = ({go,children='回到群岛'}) => <button className="kk-back" onClick={go}>‹　{children}</button>;
function IslandScene({ env, islands, Stamp, live, data = islands.home, ...extra }) {
  return <IslandArt decor={data.decor} night={env.night} Stamp={Stamp} pulse={live.state.pulse}
    onPet={() => islands.preview('hold')}
    onStamp={{ label:titleFor, choose:kind => islands.preview(soundFor(kind)) }} {...extra}/>;
}
function Pier({env,islands,actions,Stamp,live,Icon,Arrow}) {
  const {home,open} = islands;
  const [seen, setSeen] = useState('');
  const newest = home.received[0];
  const count = home.decor.filter(Boolean).length;
  const play = () => actions.startGame(700);
  const send = () => actions.ownLetter();
  const greet = kind => {islands.preview(soundFor(kind));setSeen(kind);};
  return <div className="is-pier">
    <div className="line is-heading">
      <h2>回声群岛</h2>
      <button className="kk-next" onClick={()=>open({type:'invite'})}><Icon name="post" size={17}/>邀请串门</button>
    </div>
    <IslandScene env={env} islands={islands} Stamp={Stamp} live={live} onGame={play} onLetter={send}
      onStamp={{label:titleFor,choose:greet}} onPet={()=>{setSeen('pet');islands.preview('hold');}}/>
    <div className="line is-place">
      <div><h3>我的小岛 <span>{islandName(home.id)}</span></h3>
        <small role="status">{seen ? seen === 'pet' ? (env.care.name || '小光团')+'在门前等你。' : titleFor(seen)+'也在回应你。' :
          count ? '岛上有 '+count+' 件装饰，点点看。' : '从成长图鉴带一枚贴纸来吧。'}</small>
      </div>
      <button className="is-soft" onClick={()=>open({type:'edit'})}>
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M4 13l-1 4 4-1L17 6l-3-3L4 13ZM11 6l3 3"/></svg>布置
      </button>
    </div>
    <button className="is-visitors" onClick={()=>open({type:'inbox'})}>
      <Stamp kind={newest?.kind || 'shell'}/>
      <span><strong>盒子来访{home.received.length > 0 && <em> · {home.received.length}</em>}</strong>
        <small>{newest ? senderName(newest)+'留下了'+titleFor(newest.kind) : '看看谁来过，也可以当面串门'}</small></span><Arrow/>
    </button>
    <div className="is-links">
      <button onClick={send}><Stamp kind="friend"/>声音明信片</button>
      <button onClick={play}><Stamp kind="game"/>灯塔接拍</button>
    </div>
  </div>;
}

// A touch gesture after a drag may not synthesize a click. Handle that tap
// here and cancel its native click before replacing the editor with the pier.
function Finish({ done }) {
  const button = useRef(null);
  useEffect(() => {
    const node = button.current;
    let start;
    const begin = event => { start = event.touches.length === 1 ? event.touches[0] : null; };
    const end = event => {
      const point = event.changedTouches[0];
      if (!event.cancelable || !start || point.identifier !== start.identifier) return;
      const moved = Math.hypot(point.clientX-start.clientX,point.clientY-start.clientY);
      start = null;
      event.preventDefault();
      if (moved < 10) done();
    };
    node.addEventListener('touchstart',begin,{passive:true});
    node.addEventListener('touchend',end,{passive:false});
    return () => {
      node.removeEventListener('touchstart',begin);
      node.removeEventListener('touchend',end);
    };
  },[done]);
  return <button ref={button} className="kk-next is-finish" onClick={done}>完成</button>;
}

function Workshop({env, islands, Stamp, live, actions}) {
  const { home, port, open, decorate, preview } = islands;
  const tray = inventory(env.care, home);
  const locked = [...Object.keys(gestures), ...Object.keys(gifts)].filter(kind => !tray.includes(kind));
  const initial = tray.includes(port.kind) ? port.kind : tray.find(k => !home.decor.includes(k)) || tray[0];
  const [choice, select] = useState(initial);
  const [undo, stash] = useState([]);
  const [hint, hintAt] = useState('');
  const [ghost, drag] = useState(null);
  const surface = useRef(null);
  const hand = useRef(null);
  const current = tray.includes(choice) ? choice : tray[0];
  const at = home.decor.indexOf(current);
  const selectItem = kind => { select(kind); hintAt(''); };
  function change(next, text) {
    stash(old => [home.decor,...old].slice(0,20));
    decorate(next);
    hintAt(text);
  }
  function place(kind,i) {
    const previous = home.decor[i];
    if (previous === kind) {selectItem(kind);return;}
    const moving = home.decor.includes(kind);
    select(kind);
    const message = !previous ? titleFor(kind)+'放在了'+spots[i].title :
      moving ? '两枚贴纸交换了位置' : titleFor(previous)+'已收回贴纸册';
    change(arrange(home.decor,kind,i),message);
    preview(soundFor(kind));
  }
  function remove() {
    change(home.decor.map(k => k === current ? null : k), titleFor(current)+'已收回贴纸册');
  }
  function reverse() {
    if (!undo.length) return;
    decorate(undo[0]);
    stash(undo.slice(1));
    hintAt('已撤销上一次布置');
  }
  function closest(x,y) {
    const rect = surface.current.getBoundingClientRect();
    const dx = x-rect.left, dy = y-rect.top;
    let result = -1, best = Math.max(34,rect.width*.145);
    spots.forEach((s,i)=>{
      const d = Math.hypot(dx-rect.width*s.x/100,dy-rect.height*s.y/100);
      if (d < best) {result=i;best=d;}
    });
    return result;
  }
  function handlers(kind,index) {
    const slot = index !== undefined;
    const tap = () => slot ? place(current,index) : selectItem(kind);
    const reset = () => { hand.current = null; drag(null); };
    return {
      onClick(e) { if (e.detail === 0) tap(); },
      onPointerDown(e) {
        if (e.button !== 0 || hand.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        hand.current = {id:e.pointerId,x:e.clientX,y:e.clientY,kind};
      },
      onPointerMove(e) {
        const p=hand.current;
        if (!p?.kind || p.id !== e.pointerId || (!p.moved && Math.hypot(e.clientX-p.x,e.clientY-p.y)<7)) return;
        p.moved=true;
        const panel = surface.current.closest('.kk-page');
        const frame = panel.getBoundingClientRect();
        drag({ kind:p.kind, x:e.clientX-frame.left, y:e.clientY-frame.top+panel.scrollTop, target:closest(e.clientX,e.clientY) });
      },
      onPointerUp(e) {
        const p=hand.current;
        if (p?.id !== e.pointerId) return;
        reset();
        if (!p.moved) return tap();
        const target = closest(e.clientX,e.clientY);
        if (target !== -1) place(p.kind,target);
        else {select(p.kind);hintAt('松手时对准岛上的圆圈');}
      },
      onPointerCancel:reset,
      onLostPointerCapture(e) { if(hand.current?.id === e.pointerId) reset(); },
      onContextMenu(e) { e.preventDefault(); },
    };
  }
  return <div className="is-work">
    <div className="line is-heading"><h2>布置小岛</h2><Finish done={()=>open()}/></div>
    <IslandScene env={env} islands={islands} live={live} Stamp={Stamp}
      onPet={null} editor={{current,handlers,titleFor,surface,over:ghost?.target}}/>
    <div className="line is-tools"><strong>{titleFor(current)}</strong>
      <button disabled={at < 0} onClick={remove}>收回</button>
      <button disabled={!undo.length} onClick={reverse}>↶ 撤销</button>
    </div>
    <p role="status" className="is-guide">{!env.saved ? '只能在本次浏览中保留布置。' :
      hint || (at >= 0 ? '点圆圈换位置，或直接拖动岛上的贴纸。' : '选好贴纸，点岛上的圆圈放下。也可以拖动。')}</p>
    <div className="is-shelf">
      {tray.map(kind => <button key={kind} aria-pressed={current === kind} aria-label={titleFor(kind)} data-used={home.decor.includes(kind)} {...handlers(kind)}>
        <Stamp kind={kind}/></button>)}
      {locked.map(kind => <button key={kind} className="is-locked" aria-label={titleFor(kind)+'，待发现'}
        onClick={()=>hintAt(gestures[kind]?.hint || '邀请朋友来串门，收下一份'+titleFor(kind)+'。')}>
        <Stamp kind={kind}/>
      </button>)}
    </div>
    <div className="line is-shelf-foot">
      <small>{home.decor.filter(Boolean).length} / 5 个位置{env.saved && ' · 自动保存'}</small>
      <button className="kk-next" onClick={()=>actions.changeTab('grow')}>去收集贴纸 ›</button>
    </div>
    {ghost && <div className="is-ghost" style={{left:ghost.x,top:ghost.y}}><Stamp kind={ghost.kind}/></div>}
  </div>;
}

function Invitation({islands, CopyLink, ...props}) {
  const {home, open} = islands;
  return <div className="is-dialog">
    <Back go={()=>open()}/>
    <h2>邀请盒子来串门</h2>
    <p>朋友可以看看你的布置，留下一件小礼物。</p>
    <IslandScene {...props} islands={islands}/>
    <div className="is-actions">
      <CopyLink href={islandURL(location.href,invitation(home))} label="复制小岛邀请" copied="已复制，发给朋友吧"/>
      <button className="is-soft" onClick={()=>open({ type:'local' })}>当面串门 · 把屏幕交给朋友</button>
    </div>
    <small>链接只带岛号和此刻的布置。朋友要把来访链接发回来，你才能收下礼物。</small>
  </div>;
}

function Visitor(props) {
  const { islands, Stamp, CopyLink } = props;
  const { home, port, open } = islands;
  const [chosen, choose] = useState('shell');
  const [attach, setAttach] = useState(true);
  const [parcel, setParcel] = useState(null);
  const guestIsland = port.type === 'local' ? home : port;
  const local = home.id === guestIsland.id;
  function send() {
    const item = deliver(guestIsland.id, attach ? home : null, chosen, local);
    islands.preview(soundFor(chosen));
    if (local) open(item);
    else setParcel(item);
  }
  return <div className="is-dialog">
    <Back go={()=>open()}>{local ? '结束当面串门' : '回我的小岛'}</Back>
    <h2>{parcel ? '礼物准备好了' : '来'+islandName(guestIsland.id)+'串门'}</h2>
    <p>{parcel ? '把来访链接发给岛主，等对方亲手收下。' : '摸摸小光团，选一件礼物留给岛主。'}</p>
    <IslandScene {...props} data={guestIsland} guest present={chosen}/>
    {parcel ? <>
      <div className="is-actions">
        <CopyLink href={islandURL(location.href,parcel)} label="复制来访链接" copied="已复制，请发给岛主"/>
        <button className="kk-next" onClick={()=>setParcel(null)}>换一件礼物</button>
      </div>
      <small>{parcel.sender ? '附上了你的小岛布置，岛主可以来回访。' : '只捎去礼物，不附上你的小岛。'}</small>
    </> : <>
      <div className="is-gifts" role="group" aria-label="选一件来访礼物">
        {Object.entries(gifts).map(([kind, gift]) =>
          <button key={kind} aria-pressed={chosen===kind}
            onClick={()=>{choose(kind);islands.preview(gift.sound);}}>
            <Stamp kind={kind}/>{gift.badge}
          </button>)}
      </div>
      {local ? <p className="is-gift-note">{gifts[chosen].note}</p> :
        <label className="is-attach"><input type="checkbox" checked={attach} onChange={e=>setAttach(e.target.checked)}/>附上我的小岛布置，邀请对方回访</label>}
      <button className="post" onClick={send}>{local ? '留下'+titleFor(chosen) : '生成来访链接'}</button>
    </>}
  </div>;
}

function Arrival(props) {
  const { islands, Stamp } = props;
  const {home, port, open, receive} = islands;
  const status = visitStatus(home,port);
  if (status === 'wrong') return <div className="is-dialog">
    <Back go={()=>open()}/><h2>{port.type === 'invalid' ? '这封邀请没能读完' : '礼物寄去了另一座岛'}</h2>
    <p>{port.type === 'invalid' ? '请让朋友重新复制完整链接。' : '请用发出邀请的浏览器和设备打开来访链接。'}</p>
    <IslandScene {...props}/>
    <button className="post" onClick={()=>open()}>回我的小岛</button>
  </div>;
  const entry = home.received.find(item=>item.ticket === port.ticket);
  const gift = entry || port;
  const back = () => open(entry ? {type:'inbox'} : undefined);
  return <div className="is-dialog">
    <Back go={back}>{entry ? '盒子来访' : '回到群岛'}</Back>
    <h2>{entry ? titleFor(gift.kind)+'已收下' : gift.local ? '请把屏幕交还岛主' : '有盒子来串门了'}</h2>
    <p>{senderName(gift)}带来了{titleFor(gift.kind)}。</p>
    <IslandScene {...props} guest present={gift.kind}/>
    <div className="is-arrival"><Stamp kind={gift.kind}/><span>{gifts[gift.kind].note}</span></div>
    {entry ? <div className="is-actions">
      <button className="post" onClick={()=>open({type:'edit',kind:gift.kind})}>用{titleFor(gift.kind)}布置小岛</button>
      <button className="kk-next" onClick={()=>gift.sender ? open(invitation(gift.sender)) : open({type:'inbox'})}>{gift.sender ? '去'+islandName(gift.sender.id)+'回访 ›' : '查看来访记录 ›'}</button>
    </div> : <>
      <button className="post" onClick={()=>{receive(gift);islands.preview(soundFor(gift.kind));}}>收下{titleFor(gift.kind)}</button>
      <small>{home.souvenirs[gift.kind] ? '已有这款礼物，这次相遇会记在来访记录里。' : '收下后，可以在成长图鉴里找到它。'}</small>
    </>}
  </div>;
}

function Inbox({islands, Stamp, Arrow, env}) {
  const {home,open} = islands;
  return <div className="is-inbox">
    <Back go={()=>open()}/><div className="line">
      <h2>盒子来访</h2><button className="kk-next" onClick={()=>open({type:'invite'})}>邀请串门 ›</button>
    </div>
    {home.received.length ? <>
      <p>点开礼物，可以布置小岛，也可以去回访。</p>
      <div className="is-arrivals">
        {home.received.map(item=><button className="is-visitors" key={item.ticket} onClick={()=>open(item)}>
          <Stamp kind={item.kind}/><span><strong>{senderName(item)} · {titleFor(item.kind)}</strong>
          <small>{env.dateLabel(item.date)}　{env.timeLabel(item.date)} {item.sender?' · 可回访':''}</small></span><Arrow/>
        </button>)}
        <small>在这台设备上保留最近 60 次来访。</small>
      </div>
    </> : <div className="is-empty">
      <Stamp kind="friend"/>
      <h3>第一位客人会带来什么？</h3>
      <p>把小岛邀请发给朋友。打开朋友发回的来访链接，收下礼物，它就会留在这里。</p>
      <button className="post" onClick={()=>open({type:'invite'})}>邀请朋友来串门</button>
    </div>}
    <button className="is-local" onClick={()=>open({type:'local'})}>身边有朋友？试试当面串门 ›</button>
  </div>;
}

export default function Harbor(props) {
  const {port} = props.islands;
  const View = ({edit:Workshop,invite:Invitation,local:Visitor,isle:Visitor,inbox:Inbox,visit:Arrival,invalid:Arrival})[port.type] || Pier;
  return <View key={port.type + (port.id || port.ticket || '')} {...props}/>;
}
