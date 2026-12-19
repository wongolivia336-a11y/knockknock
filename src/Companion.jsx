import React, { useRef, useState, useEffect } from 'react';
import SoundArt from './SoundArt.jsx';
import Harbor, { Keepsake, titleFor } from './Harbor.jsx';
import { gifts, spots } from './archipelago.js';
import { gestures, rhythmKind, todayKey } from './care.js';
import { formatGap } from './rhythm.js';
import presence from './journal-art/presence.png';
import hand from './journal-art/knock-hand.webp';
import touch from './journal-art/gentle-touch.webp';
import ear from './journal-art/listening-ear.webp';
import waiting from './journal-art/wait-hourglass.webp';
import island from './journal-art/island-marker.webp';
import letter from './journal-art/island-postcard.webp';

const tabs = { now: '今天', book: '手记', post: '群岛', grow: '成长' };
const stickers = { hold: touch, stroke: presence, listen: ear, duet: hand, catch: waiting, game: island, friend: letter };
const activities = { duet: '敲一敲', hold: '摸一摸', feed: '喂点光', listen: '听听看' };

function Stamp({ kind }) {
  if (kind === 'pinwheel' || gifts[kind]) return <Keepsake kind={kind}/>;
  if (kind === 'feed') return (
    <svg className="kk-stamp" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="19" fill="#ffefbe" stroke="#fffdf7" strokeWidth="4" />
      <path d="M34 15Q48 16 49 31Q49 47 31 49Q16 47 15 33Q14 17 34 15Z" stroke="#cf7d3b" strokeWidth="1.5" fill="#ffc96e"/>
      <path d="M19 29Q22 19 32 20Q22 23 22 33" stroke="#fff2bc" fill="#fff1a3" strokeWidth="1.5"/>
      <path d="M33 4l-1 6M49 15l3-4M55 31l5-1M49 48l5 5M32 54v6M16 49l-4 4M9 33H4M15 16l-4-4"
        stroke="#d4813c" strokeLinecap="round" strokeWidth="3" fill="none"/>
    </svg>
  );
  return <img className="kk-stamp" alt="" src={stickers[kind]} draggable="false" />;
}
function Arrow() {
  return <svg width="17" height="17" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10h13m-5-5 5 5-5 5"/></svg>;
}

function Art({ env, live, beats, ocean = false, arrived = beats.length === 3 }) {
  const { state, active } = live;
  return <SoundArt night={env.night} island={ocean} beats={beats} pulse={state.pulse}
    actor={state.actor} playing={active} arrived={arrived} />;
}

// The smaller touch surface also works when the 3D scene is above the fold.
function Presence({ env, live, actions }) {
  const { state, session } = live;
  const contact = useRef(null);
  useEffect(() => () => clearTimeout(contact.current?.timer), []);
  function down(e) {
    if (contact.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY, id: e.pointerId };
    contact.current = p;
    p.timer = setTimeout(() => { p.held = true; session.hold(); }, 430);
  }
  function move(e) {
    const p = contact.current;
    if (!p || p.id !== e.pointerId) return;
    const x = e.clientX - p.x, y = e.clientY - p.y;
    if (Math.hypot(x,y) < 14) return;
    if (!p.held) {
      clearTimeout(p.timer);
      p.held = true;
      session.hold();
    }
    session.stroke();
    const node = e.currentTarget;
    node.style.setProperty('--px', Math.max(-32, Math.min(32, x * .48)) + 'px');
    node.style.setProperty('--py', Math.max(-24, Math.min(24, y * .48)) + 'px');
  }
  function end(e, cancelled = false) {
    const p = contact.current;
    if (!p || p.id !== e.pointerId) return;
    clearTimeout(p.timer);
    contact.current = null;
    e.currentTarget.style.removeProperty('--px');
    e.currentTarget.style.removeProperty('--py');
    if (p.held) session.release(cancelled);
    else if (!cancelled) actions.knock();
  }
  const rhythm = state.beats.length && (session.mode !== 'idle' || state.phase !== 'idle');
  return (
    <button className="kk-presence" aria-label="轻敲、长按或滑动小光团" data-phase={state.phase}
      onPointerDown={down} onPointerMove={move} onPointerUp={e => end(e)}
      onPointerCancel={e => end(e,true)} onLostPointerCapture={e => end(e,true)}
      onClick={e => { if (e.detail === 0) actions.knock(); }} onContextMenu={e => e.preventDefault()}>
      <svg viewBox="0 0 300 220" aria-hidden="true" fill="none" className="kk-orbit">
        <g transform="rotate(-14 150 108)" stroke="currentColor">
          <ellipse cx="150" cy="108" rx="137" ry="64" opacity=".34" strokeDasharray="1 5" strokeLinecap="round" strokeWidth="1.4" />
          <path d="M14 117C25 167 140 193 233 158" opacity=".42" strokeWidth=".7" />
          <circle cx="29" cy="138" r="3.5" fill="var(--tint-b)" stroke="none"/>
          <circle cx="248" cy="63" r="5" fill="var(--tint-a)" stroke="none"/>
          <circle cx="248" cy="63" r="8.5" opacity=".33"/>
        </g>
        <path d="M51 54v12m-6-6h12M248 151v10m-5-5h10M80 34v6m-3-3h6" stroke="var(--pop)" strokeWidth="1.3" strokeLinecap="round"/>
      </svg>
      {rhythm ? <span className="kk-rings"><Art env={env} live={live} beats={state.beats} /></span> : null}
      <span className="kk-drift"><img src={presence} alt="" draggable="false"/></span>
      <span className="kk-particles" key={state.pulse} aria-hidden="true"><i/><i/><i/></span>
    </button>
  );
}

function Today(props) {
  const { env, live, actions, Wave, Icon } = props;
  const { care, progress, dateLabel, clock, preset } = env;
  const { state, session, ask, invited } = live;
  const busy = !['idle', 'replay', 'pairing'].includes(session.mode);
  const paired = state.beats.length === 3;
  const ready = state.title === '里面有人吗？';
  const hasName = !!care.name;
  const title = !ready ? state.title : hasName ? care.name + '，在吗？' :
    ask ? '它记得你的敲法' : progress.count > 0 ? '光又靠过来了' : state.title;
  const subtitle = ready && ask ? '要不要让它先敲，你来接最后一拍？' : state.note;
  const opening = session.mode === 'pairing';
  const options = [
    ['feed', '送它一粒暖光', () => actions.act('feed')],
    ['duet', '跟它合奏一次', actions.knock],
    ['hold', '按住光团，让它歇一会儿', () => actions.act('hold')],
    ['catch', '让它先敲，你来接一拍', actions.invite],
    ['stroke', '在光团上慢慢划一下', () => actions.act('stroke')],
    ['listen', '听听它呼吸的声音', () => actions.act('listen')],
    ['game', '和灯塔一起接拍', () => actions.changeTab('post')],
    ['friend', '捎一封声音明信片', () => actions.changeTab('post')],
  ];
  const tip = options.find(([kind]) => !care.discoveries[kind] && (kind !== 'catch' || ask))
    || ['game', '去群岛听听海的回声', () => actions.changeTab('post')];
  return (
    <div className="kk-today">
      <div className="kk-meta line">
        <span>{dateLabel(clock)}</span>
        <button className={props.reward ? 'kk-earned' : ''} onClick={() => actions.changeTab('grow')}>
          {props.reward ? <><Stamp kind={props.reward}/>收集了「{gestures[props.reward].badge}」</> :
            <><Icon name="grow" size={15}/>{progress.stage}</>}<span>›</span>
        </button>
      </div>
      <div className="kk-greeting" aria-live="polite">
        <h2 className={title.length > 10 ? 'kk-long-title' : ''}>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <Presence {...props}/>
      <div className="kk-light"><i/>{preset.subtitle}</div>
      <div className="kk-activities" role="group" aria-label="相处方式">
        {Object.entries(activities).map(([kind,label]) => {
          const tap = kind === 'duet';
          const text = !tap ? label : opening ? '再敲一下' : invited ? '接一拍' : label;
          return <button key={kind} disabled={busy && !(tap && invited)}
            data-current={tap ? opening || invited : state.phase === kind}
            onClick={tap ? actions.knock : () => actions.act(kind)}>
            <Stamp kind={kind}/><span>{text}</span>
          </button>;
        })}
      </div>
      <div className="kk-slip">
        {paired ? (
          <div className="kk-record">
            <Wave beats={state.beats} active={state.playing === 'today'} onPlay={() => actions.replay(state.beats,'today')} />
            <button className="kk-next" onClick={actions.invite}>让它先敲 <Arrow/></button>
          </div>
        ) : (
          <button className="kk-try" disabled={busy && !invited} onClick={opening || invited ? actions.knock : tip[2]}>
            <span><small>{invited ? '轮到你了' : opening ? '第一拍' : '今天试试'}</small>
            <strong>{invited ? '听完两声，接上最后一拍' : opening ? '再敲一下，听听里面' : tip[1]}</strong></span>
            <Arrow/>
          </button>
        )}
      </div>
    </div>
  );
}

function Journal({ env, live, actions, Wave, Icon }) {
  const [filter, setFilter] = useState('全部');
  const { viewed, state } = live;
  const { care, book, dateLabel, timeLabel, saved, clock } = env;
  const entries = [
    ...book.map(entry => ({ ...entry, kind: rhythmKind(entry.beats) })),
    ...care.entries,
  ].sort((a,b) => b.date - a.date);
  const category = item => item.kind === 'friend' ? '来信' : item.beats ? '合奏' : '相处';
  const list = entries.filter(item => filter === '全部' || category(item) === filter);
  const isToday = v => todayKey(v) === todayKey(clock);
  if (viewed) return (
    <div className="kk-detail">
      <button className="kk-back" onClick={() => { actions.cancel(); actions.select(null); }}>‹　相处手记</button>
      <h2>{viewed.title}</h2>
      <p>{dateLabel(viewed.date)}　{timeLabel(viewed.date)}</p>
      <div className="kk-illustration">
        <Art env={env} live={live} ocean={viewed.kind === 'friend'} beats={viewed.beats} />
      </div>
      <Wave beats={viewed.beats} returning={viewed.returning || viewed.title === '我接上了朋友的节奏'} active={state.playing === viewed.date}
        onPlay={() => actions.replay(viewed.beats, viewed.date)} />
      <p className="kk-intervals">前两拍相隔 {formatGap(viewed.beats[1].at)}，{formatGap(viewed.beats[2].at - viewed.beats[1].at)} 后有了回应。</p>
      {viewed.kind !== 'friend' && <button className="post" onClick={() => actions.ownLetter(viewed.beats)}>把前两拍寄给朋友</button>}
    </div>
  );
  return (
    <div className="kk-journal">
      <div className="kk-top"><h2>相处手记</h2><p>{saved ? '声音和小事，都留在这台设备上。' : '无法在本机保存，离开页面后会丢失。'}</p></div>
      <div className="kk-filters" role="group" aria-label="手记分类">
        {['全部','合奏','相处','来信'].map(label =>
          <button key={label} aria-pressed={label === filter}
            onClick={() => { actions.cancel(); setFilter(label); }}>{label}</button>)}
      </div>
      <div className="kk-entries" key={filter}>
        {!list.length && <div className="kk-empty">
          <Stamp kind={filter === '来信' ? 'friend' : 'catch'} />
          <h3>{filter === '来信' ? '海面还很安静' : '等一件小事发生'}</h3>
          <p>{filter === '来信' ? '和朋友接完第三拍，回信就留在这里。' : filter === '相处' ? '摸摸它，或是喂一粒光。' : '轻敲两下，收下第一段回应。'}</p>
          <button className="kk-next" onClick={() => actions.changeTab(filter === '来信' ? 'post' : 'now')}>
            {filter === '来信' ? '去群岛寄信' : '回到今天'} <Arrow/>
          </button>
        </div>}
        {list.map((item,i) => {
          const day = todayKey(item.date);
          const active = state.playing === item.date;
          return <React.Fragment key={item.date + '-' + item.kind}>
            {(!i || day !== todayKey(list[i-1].date)) && <div className="kk-date">{isToday(item.date) ? '今天' : dateLabel(item.date)}</div>}
            <div className="kk-entry">
              <Stamp kind={item.kind}/>
              {item.beats ? <>
                <button onClick={() => actions.select(item)}>
                  <strong>{item.title} <span>›</span></strong>
                  <small>{timeLabel(item.date)}　{category(item)} · {formatGap(item.beats.at(-1).at)}</small>
                </button>
                <button className="disc" onClick={() => actions.replay(item.beats, item.date)} aria-label={active ? '停止回放' : '回放这段节奏'}>
                  <Icon name={active ? 'pause' : 'play'} size={14}/>
                </button>
              </> : <div>
                <strong>{gestures[item.kind].title}</strong>
                <small>{timeLabel(item.date)}　{gestures[item.kind].note}</small>
              </div>}
            </div>
          </React.Fragment>;
        })}
        {!!list.length && <p className="kk-end">本机保留最近 40 段合奏和 60 件小事</p>}
      </div>
    </div>
  );
}

function Game({ env, live, actions, mail }) {
  const { practice } = mail;
  const { invited, session, state } = live;
  const gap = practice.beats[1].at;
  const waiting = session.mode === 'receiving';
  const done = practice.error != null;
  const count = done ? 3 : invited ? 2 : waiting ? state.beats.length : 0;
  const delta = !practice.error ? '刚好踩在拍子上' :
    (practice.error > 0 ? '晚了 ' : '早了 ') + Math.abs(practice.error) + ' 毫秒';
  const retryGap = gap === 700 ? 490 : gap === 490 ? 940 : 700;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prompt = reduced ? '按前两声的间隔轻敲。' : '圆环收拢时，轻敲一下。';
  const record = env.care.best == null ? '听见第二声后，按同样的拍子轻敲。' : '最好成绩 · 相差 ' + env.care.best + ' 毫秒';
  return <div className="kk-detail kk-game">
    <button className="kk-back" onClick={actions.stopGame}>‹　回到群岛</button>
    <h2>{done ? practice.matched ? '灯塔亮起来了' : '差一点就合拍了' : invited ? '轮到你了' : waiting ? '听灯塔敲两声' : '这次错过了'}</h2>
    <p>{done ? delta + (practice.matched ? '，小船靠岸了。' : '，再试一次？') : '照着前两拍的间隔，接上第三拍。'}</p>
    <div className={'kk-illustration' + (practice.matched ? ' kk-ashore' : '')}>
      <Art env={env} live={live} beats={practice.beats.slice(0, count)} ocean arrived={!!practice.matched}/>
    </div>
    <div className="kk-beat-mark" style={{ '--gap': gap + 'ms' }} aria-label={'已完成 ' + count + ' 拍'}>{[1,2,3].map(i =>
      <i key={i} className={count >= i ? 'lit' : invited && i === 3 ? 'blink' : ''}/>)}</div>
    <div className="kk-game-controls">
      {done ? <>
        <button className="post" onClick={() => actions.startGame(gap)}>再来一次</button>
        <button className="kk-alt" onClick={() => actions.startGame(retryGap)}>换个节奏</button>
      </> : <button className="post" disabled={waiting} onClick={actions.knock}>
        {invited ? '接一拍' : waiting ? '仔细听…' : '再听一次'}
      </button>}
    </div>
    <p className="kk-result" role="status">{invited ? prompt : record}</p>
  </div>;
}

function Islands(props) {
  const { env, live, actions, mail, Wave, CopyLink } = props;
  const { fromFriend, writing, sending, recipient, replySaved, opening, practice } = mail;
  if (practice) return <Game {...props}/>;
  const { session, invited, state } = live;
  const waiting = session.mode === 'receiving';
  const empty = !opening.length;
  const received = sending && !recipient;
  if (!fromFriend && !sending && !writing) return <Harbor {...props} Arrow={Arrow} Stamp={Stamp}/>;
  return (
    <div className="kk-detail kk-mail">
      <button className="kk-back" onClick={actions.closeMail}>‹　回到群岛</button>
      <h2>{fromFriend ? '你收到两声敲门' : received ? '小船带回了第三声' : sending ? '第三声，等你回寄' : '寄两声给朋友'}</h2>
      <p>{fromFriend ? '听完前两拍，用自己的节奏回一声。' : received ? '听听朋友在什么时候接上了你。' : sending ? '把这段合奏带回海的另一边。' : empty ? '先和它敲出一段节奏吧。' : '选用这段合奏的前两拍。'}</p>
      <div className="kk-illustration">
        <Art env={env} live={live} beats={fromFriend && waiting ? state.beats : opening} ocean/>
      </div>
      {!empty && !fromFriend && <Wave beats={opening} returning={recipient} active={state.playing === 'mail'} onPlay={() => actions.replay(opening,'mail')}/>}
      <div className="kk-mail-actions">
        {empty ? <button className="post" onClick={() => actions.changeTab('now')}>去敲两下</button>
          : fromFriend ? <button className="post" disabled={waiting} onClick={actions.knock}>
            {invited ? '接一拍' : waiting ? '听…' : '听朋友的两拍'}
          </button>
          : received ? <button className="post" disabled={replySaved} onClick={actions.addReceived}>{replySaved ? '已收进手记' : '收进手记'}</button>
          : <CopyLink beats={opening} returned={sending} />}
        {!!writing && !empty && <button className="kk-next" onClick={() => actions.changeTab('book')}>从手记换一段 <Arrow/></button>}
        <small>{empty || fromFriend || received ? '只交换敲击间隔，不录音。' : '链接只含节奏。复制后自行发送。'}</small>
      </div>
    </div>
  );
}

function Growth({ env, actions, islands, Icon }) {
  const { care, progress, dateLabel, saved, book } = env;
  const {home,open} = islands;
  const [visits, showVisits] = useState(false);
  const [selected, setSelected] = useState(null);
  const collection = visits ? gifts : gestures;
  const unlocked = visits ? home.souvenirs : care.discoveries;
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const confirmation = useRef(null);
  useEffect(() => {
    if (confirm) confirmation.current?.scrollIntoView({ block: 'nearest' });
  }, [confirm]);
  const latest = Object.keys(unlocked).sort((a,b) => unlocked[b]-unlocked[a])[0];
  const focus = selected || latest || (visits ? 'shell' : 'duet');
  const date = unlocked[focus];
  const position = home.decor.indexOf(focus);
  function useStamp() {
    if (date) return open({type:'edit',kind:focus});
    if (visits) return open({type:'invite'});
    if (focus === 'friend') return actions.ownLetter();
    if (focus === 'game') return open();
    actions.changeTab('now');
    if (focus === 'catch' && book.some(entry=>entry.beats[2].by !== 'friend')) actions.invite();
  }
  const rhythms = book.filter(e => rhythmKind(e.beats) !== 'friend');
  const gap = rhythms[0]?.beats[1].at;
  const { trait } = env;
  return <div className="kk-growth">
    <div className="kk-top line">
      <h2>成长图鉴</h2>
      <span>相处了 {care.days.length} 天</span>
    </div>
    <div className="kk-name">
      <img src={presence} alt="" draggable="false" />
      {edit ? <form onSubmit={e => {
        e.preventDefault();
        actions.rename(e.currentTarget.elements.petName.value.trim());
        setEdit(false);
      }}>
        <input autoFocus name="petName" aria-label="小伙伴的名字" maxLength={8} placeholder="取个名字" defaultValue={care.name}
          onKeyDown={e => { if(e.key === 'Escape') setEdit(false); }} />
        <button type="submit">保存</button>
      </form> : <div>
        <button onClick={() => setEdit(true)}><strong>{care.name || '小光团'}</strong><span>{care.name ? '改名' : '取个名字'}</span></button>
        <p>{progress.stage} {env.trait.label && ' · '+env.trait.label}</p>
      </div>}
    </div>
    <div className="is-progress" aria-label={'已收集 '+progress.count+' 枚相处贴纸'}>
      {Object.keys(gestures).map((k,i)=><i key={k} className={i<progress.count?'earned':''}/>)}
    </div>
    <div className="kk-album">
      <div className="is-album-tabs" role="group" aria-label="收藏分类">
        <button aria-pressed={!visits} onClick={()=>{showVisits(false);setSelected(null);}}>相处贴纸 <span>{progress.count}/8</span></button>
        <button aria-pressed={visits} onClick={()=>{showVisits(true);setSelected(null);}}>来访礼物 <span>{Object.keys(home.souvenirs).length}/3</span></button>
      </div>
      <div className={'kk-collection'+(visits?' is-gift-album':'')}>
        {Object.entries(collection).map(([kind, item]) =>
          <button key={kind} aria-pressed={focus === kind} data-earned={!!unlocked[kind]}
            data-placed={home.decor.includes(kind)}
            aria-label={item.badge + (unlocked[kind] ? '，已收集' : '，待发现') + (home.decor.includes(kind) ? '，已上岛' : '')}
            onClick={() => setSelected(kind)}>
            <Stamp kind={kind}/><span>{item.badge}</span>
          </button>)}
      </div>
      <div className="is-selected" aria-live="polite">
        <div><strong>{titleFor(focus)}{position>=0 && ' · '+spots[position].title}</strong>
          <small>{date ? dateLabel(date)+' · '+(visits ? '第一次收到' : gestures[focus].title)
            : visits ? '朋友来串门时可以送你。' : gestures[focus].hint}</small></div>
        <button className="is-soft" onClick={useStamp}>{date ? position>=0 ? '换位置' : '放上岛' : visits ? '邀请' : '去试试'}</button>
      </div>
      {visits && <button className="is-history" onClick={()=>open({type:'inbox'})}>
        <Icon name="post" size={17}/>查看盒子来访<span>›</span>
      </button>}
    </div>
    <div className="kk-traits">
      <h3>它记住了什么</h3>
      <p>{trait.text}{gap ? '下次它先敲，两拍相隔 ' + formatGap(gap) + '。' : '敲两下，等它回应。下次见面它会学你的节奏。'}</p>
      <p>{progress.next ? '再收集 ' + progress.left + ' 枚贴纸，解锁「' + progress.next + '」。' : '八枚贴纸都在了。今天也来敲两下吧。'}</p>
    </div>
    <div className="kk-reset" ref={confirmation}>
      {!saved && <small>无法在本机保存，刷新后记录会丢失。</small>}
      {!confirm ? <button onClick={() => setConfirm(true)}>清空本机相处记录</button> :
        <div><p>名字、手记、小岛和礼物都会清空，旧邀请将失效。</p>
        <button onClick={() => setConfirm(false)}>取消</button>
        <button onClick={() => { actions.clear(); setConfirm(false); setSelected(null); setEdit(false); showVisits(false); }}>确认清空</button></div>}
    </div>
  </div>;
}
const pages = { now: Today, book: Journal, post: Islands, grow: Growth };

export default function Companion(props) {
  const { tab, Icon, env } = props;
  const [reward, rewardWith] = useState(null);
  const discoveries = env.care.discoveries;
  const prior = useRef(discoveries);
  useEffect(() => {
    const added = Object.keys(discoveries).find(k => !prior.current[k]);
    prior.current = discoveries;
    if (added) rewardWith(added);
    else if (!Object.keys(discoveries).length) rewardWith(null);
  }, [discoveries]);
  useEffect(() => {
    if (!reward) return;
    const timer = setTimeout(() => rewardWith(null), 4350);
    return () => clearTimeout(timer);
  }, [reward]);
  const Page = pages[tab];
  const { preset, timeLabel, clock } = env;
  return <section className="device" aria-label="随身手记">
    <div className="screen" style={{ '--breathing': (Math.PI * 2 / env.trait.pace) + 's', '--tint-a': preset.colors.top, '--tint-b': preset.colors.bottom, '--core': preset.colors.core }}>
      <div className="status line">
        <span>{timeLabel(clock)}</span>
        <span><Icon name="signal" size={14}/> <Icon name="battery" size={21}/></span>
      </div>
      <div className="kk-page" key={tab+':'+(tab==='post' ? props.islands.port.type : '')}><Page {...props} reward={reward}/></div>
      <nav className="tabs" aria-label="随身手记导航">
        {Object.entries(tabs).map(([id, label]) =>
          <button key={id} aria-pressed={id === tab} onClick={() => props.actions.changeTab(id)}>
            <Icon name={id} size={22}/>{label}
          </button>)}
      </nav>
      <div className="dash" />
    </div>
  </section>;
}
