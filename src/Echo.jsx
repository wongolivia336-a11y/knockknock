import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Cube from './Cube.jsx';
import { CARE_KEY, readCare, bond, discover, rhythmKind, resultFor, freshCare, temperament } from './care.js';
import Companion from './Companion.jsx';
import { ISLE_KEY, newIsland, restoreIsland, readPortal, acceptVisit } from './archipelago.js';
import { getLightPreset } from './lightPresets.js';
import { CoverWall, UnknownBoxScene } from './BoxScene.jsx';
import { pair, memory, letterURL, readLetter, readBook, STORAGE } from './rhythm.js';
import { createSession } from './session.js';
import { makeSound } from './sound.js';
import './echo.css';
import './companion.css';
import './islands.css';

const actors = { me: '我', box: '它', friend: '朋友' };
const answering = { me: '朋友', box: '朋友的盒子', friend: '我' };
const skinKey = 'knock-knock-light-skin-v1';
const get = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const put = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};
const dateLabel = (v) =>
  new Date(v).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
const timeLabel = (v) =>
  new Date(v).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
const initial = {
  phase: 'idle',
  title: '里面有人吗？',
  note: '轻敲两下，它会记住你停了多久。',
  actor: 'box',
  pulse: 0,
  feedback: { type: "idle", stamp: 0 },
  beats: [],
  playing: null,
};

function Icon({ name, size = 21 }) {
  const shapes = {
    logo: (
      <>
        <rect x="2" y="8" width="13" height="13" rx="4.5" transform="rotate(-8 8 14)" />
        <path d="M10 4Q19 2 20 11M11 1Q22 -1 23 10" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" />
      </>
    ),
    moon: <path d="M20 15A9 9 0 1 1 9 3a10 10 0 0 0 11 12z" />,
    now: (
      <>
        <circle cx="12" cy="12" r="8.8" />
        <circle cx="12" cy="12" r="4" strokeDasharray="2 3" />
      </>
    ),
    book: (
      <>
        <rect x="5" y="3" width="15" height="18" rx="2.5" />
        <path d="M3 7h4M3 12h4M3 17h4M10 8h6M10 12h4" />
      </>
    ),
    grow: <path d="M12 21v-7C12 7 16 4 22 4c0 6-4 10-10 10Zm0 3C5 17 2 14 2 8c6 0 10 3 10 9ZM7 21h10" />,
    post: <path d="M2 12L21 4L16 21L10 15L2 12ZM10 15L21 4M10 15l-1 5 4-2" />,
    play: <path d="M7 4L20 12L7 20Z" fill="currentColor" />,
    pause: <path strokeWidth="3" d="M8 5V19M16 5V19" />,
    audio: <path d="M3 10v4M8 6v12M13 3v18M18 8v8M22 11v2" />,
    mute: <path d="M3 10v4M8 6v12M13 3v18M17 10l5 5M22 10l-5 5" />,
    close: <path d="M6 6l12 12M6 18L18 6" />,
    signal: (
      <path fill="currentColor" stroke="none" d="M1 14h4v6H1zM7 11h4v9H7zM13 8h4v12h-4zM19 5h4v15h-4z" />
    ),
    battery: (
      <>
        <rect x="1" y="6" width="20" height="12" rx="3" />
        <rect x="3" y="8" width="16" height="8" fill="currentColor" stroke="none" rx="1.5" />
        <path d="M23 10v4" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  );
}

function Wave({ beats, active, onPlay, returning = false }) {
  const duration = beats.at(-1).at + 450;
  const bars = Array.from({ length: 36 }, (_, i) => {
    const t = (i * duration) / 36;
    const closest = beats.reduce((prev, b) =>
      Math.abs(t - b.at - 120) < Math.abs(t - prev.at - 120) ? b : prev,
    );
    const height = Math.exp(-Math.abs(t - closest.at - 120) / Math.max(88, duration / 35));
    return (
      <i
        key={i}
        style={{ height: 3 + 26 * height, '--d': t + 'ms' }}
        className={height > 0.095 ? closest.by : ''}
      />
    );
  });
  return (
    <>
      <button
        className={'play' + (active ? ' in' : '')}
        onClick={onPlay}
        aria-label={active ? '停止回放' : '回放这段节奏'}
      >
        <span className="disc">
          <Icon name={active ? 'pause' : 'play'} size={15} />
        </span>
        <span className="wave">{bars}</span>
        <span className="time">0:0{Math.ceil(duration / 1000)}</span>
      </button>
      <div className="legend">
        {[...new Set(beats.map((b) => b.by))].map((a) => (
          <span key={a} className={a}>
            {(returning ? answering : actors)[a]}
          </span>
        ))}
      </div>
    </>
  );
}

function PhysicalBox({ session, state, night, preset, knock }) {
  const [point, aim] = useState({ x: 0.61, y: 0.72 });
  const [tilt, rotate] = useState({ x: 0, y: 0 });
  const hand = useRef(null);
  function contact(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const norm = (p, length) => Math.max(0, Math.min(1, p / length));
    aim({
      x: norm(event.clientX - bounds.x, bounds.width),
      y: norm(event.clientY - bounds.y, bounds.height),
    });
  }
  function down(e) {
    if (hand.current || e.button !== 0) return;
    session.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    contact(e);
    const h = { x: e.clientX, y: e.clientY, id: e.pointerId };
    hand.current = h;
    h.timer = setTimeout(() => {
      h.held = true;
      session.hold();
    }, 430);
  }
  function move(e) {
    const h = hand.current;
    if (!h) {
      if (e.pointerType === 'mouse') contact(e);
      return;
    }
    if (h.id !== e.pointerId) return;
    const x = e.clientX - h.x,
      y = e.clientY - h.y;
    if (Math.hypot(x, y) > 7 && !h.held) {
      h.drag = true;
      clearTimeout(h.timer);
    }
    contact(e);
    if (h.held && Math.hypot(x, y) > 23) session.stroke();
    if (h.drag) {
      const bound = (n) => Math.max(-1, Math.min(1, n / 135));
      rotate({ x: bound(x), y: bound(y) });
    }
  }
  function up(e, cancelled = false) {
    const h = hand.current;
    if (!h || h.id !== e.pointerId) return;
    clearTimeout(h.timer);
    hand.current = null;
    if (h.drag) rotate({ x: 0, y: 0 });
    else if (h.held) session.release(cancelled);
    else if (!cancelled) knock();
  }
  useEffect(() => () => clearTimeout(hand.current?.timer), []);
  return (
    <button
      className="box"
      aria-label="轻敲方盒"
      aria-describedby="guide"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => up(e)}
      onLostPointerCapture={(e) => up(e, true)}
      onPointerCancel={(e) => up(e, true)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail === 0) knock();
      }}
    >
      <Cube
        phase={state.phase}
        point={point}
        pulse={state.pulse}
        night={night}
        preset={preset}
        tilt={tilt}
      />
    </button>
  );
}

function CopyLink({ beats, returned, href, label, copied }) {
  const [status, set] = useState('');
  const url = href || letterURL(location.href, beats);
  useEffect(() => set(''), [url]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      set('copied');
    } catch {
      set('manual');
    }
  }
  return status === 'manual' ? (
    <label className="manual">
      选中并复制链接
      <input readOnly value={url} onFocus={(e) => e.target.select()} autoFocus />
    </label>
  ) : (
    <button className="post" onClick={copy}>
      {status === 'copied' ? (copied || '已复制，发给朋友吧') : label || (returned ? '复制回信链接' : '复制捎信链接')}
    </button>
  );
}

function clockNow() {
  return Date.now();
}
function useClock() {
  const [clock, set] = useState(clockNow);
  useEffect(() => {
    const t = setInterval(() => set(clockNow()), 15000);
    return () => clearInterval(t);
  }, []);
  return clock;
}
function App() {
  const clock = useClock();
  const [night, setNight] = useState(() => get('kk.night') === 'yes');
  const [muted, setMuted] = useState(() => get('kk.mute') === 'yes');
  const [preset, setPreset] = useState(() => getLightPreset(get(skinKey)));
  const [preview, setPreview] = useState(null);
  const [state, set] = useState(initial);
  const [book, setBook] = useState(() => readBook(get(STORAGE)));
  const [care, setCare] = useState(() => readCare(get(CARE_KEY), book));
  const [home, setHome] = useState(() => restoreIsland(get(ISLE_KEY), care));
  const [port, setPort] = useState(() => readPortal(location.hash) || { type: 'home' });
  const [islandSaved, islandPersisted] = useState(true);
  const [practice, setPractice] = useState(null);
  const [writing, setWriting] = useState(false);
  const [saved, persisted] = useState(true);
  const [letter, setLetter] = useState(() => readLetter(location.hash));
  const [chosen, choose] = useState(null);
  const [tab, setTab] = useState(() => (letter || port.type !== 'home' ? 'post' : 'now'));
  const [recipient, reply] = useState(false);
  const [viewed, select] = useState(null);
  function note(kind, date = Date.now(), log = true) {
    setCare(old => discover(old, kind, date, log));
  }
  const hasOpened = useRef(false);
  const [session] = useState(() =>
    createSession({
      sound: makeSound(),
      change: (patch, pulse) => {
        const feedback = pulse && {
          type: ({ hold: 'touch', answer: 'reply', tap: 'knock' })[patch.phase] || patch.phase,
          stamp: Date.now(),
        };
        set((old) => ({
          ...old, ...patch, feedback: feedback || old.feedback,
          pulse: old.pulse + (pulse ? 1 : 0),
        }));
      },
      care: note,
      save: (entry) => {
        const kind = rhythmKind(entry.beats);
        note(kind, entry.date, false);
        if (kind === 'friend') entry = { ...entry, returning: true };
        choose(null);
        setBook((items) => [entry, ...items].slice(0, 40));
      },
      complete: (beats, demo) => {
        if (demo) {
          const result = resultFor(beats);
          setPractice({ beats, ...result });
          setCare(old => ({ ...old, best: Math.min(old.best ?? Infinity, Math.abs(result.error)) }));
          if (result.matched) note('game');
          return;
        }
        setLetter(beats);
        reply(true);
      },
    }),
  );
  const ask = memory(book);
  const chosenBeat = chosen || book.find((e) => e.beats[2].by !== 'friend')?.beats;
  const opening = practice?.beats || letter || chosenBeat?.slice(0, 2) || [];
  const island = tab === 'post';
  const fromFriend = island && !practice && letter?.length === 2;
  const active = state.playing !== null;
  const invited = session.mode === 'catch' || session.mode === 'reply';
  const sending = !practice && letter?.length === 3;
  const replay = (beats, id) => {
    session.unlock();
    session.replay(beats, id);
  };

  function openIsland(destination = { type: 'home' }) {
    session.cancel();
    set(initial);
    setPractice(null);
    setLetter(null);
    setWriting(false);
    reply(false);
    select(null);
    if (readPortal(location.hash) || location.hash.startsWith('#kk1-'))
      history.replaceState(null, '', location.pathname + location.search);
    setPort(destination);
    setTab('post');
  }
  function changeTab(next) {
    if (tab === next) return;
    if (session.mode !== 'idle' || tab === 'post' || next === 'now') {
      session.cancel();
      set(initial);
    }
    setPractice(null);
    setWriting(false);
    select(null);
    setTab(next);
  }
  function startGame(gap) {
    const beats = pair(gap, 'box');
    session.unlock();
    setPractice({ beats });
    session.invite(beats, true, true);
  }
  function stopGame() {
    session.cancel();
    setPractice(null);
    set(initial);
  }
  function act(kind) {
    session.unlock();
    session.interact(kind);
  }
  function invite() {
    if (!ask) return;
    hasOpened.current = true;
    session.unlock();
    session.invite(pair(ask, 'box'));
  }
  function knock() {
    session.unlock();
    if (island && practice) {
      if (session.mode === 'reply') session.tap();
      else if (session.mode !== 'receiving') startGame(practice.beats[1].at);
      return;
    }
    if (fromFriend) {
      if (session.mode === 'reply') session.tap();
      else if (session.mode !== 'receiving') session.invite(opening, true);
      return;
    }
    select(null);
    if (tab !== 'now') changeTab('now');
    session.tap();
  }
  function ownLetter(beats = null) {
    session.cancel();
    select(null);
    setPractice(null);
    setWriting(true);
    setLetter(null);
    reply(false);
    choose(beats);
    setPort({ type: 'home' });
    if (readPortal(location.hash) || location.hash.startsWith('#kk1-'))
      history.replaceState(null, '', location.pathname + location.search);
    setTab('post');
  }
  function addReceived() {
    note('friend', Date.now(), false);
    setBook((items) =>
      [{ date: Date.now(), beats: letter, title: '朋友补上了最后一拍' }, ...items].slice(0, 40),
    );
  }
  useEffect(() => {
    session.setHabit(book.filter((e) => e.beats[2].by !== 'friend').length);
    const rhythmSaved = put(STORAGE, JSON.stringify(book));
    const careSaved = put(CARE_KEY, JSON.stringify(care));
    persisted(rhythmSaved && careSaved);
  }, [book, care, session]);
  useEffect(() => {
    const updated = JSON.stringify(home);
    islandPersisted(get(ISLE_KEY) === updated || put(ISLE_KEY, updated));
  }, [home]);
  useEffect(() => {
    // Invitation and return links can open a second tab on the same device.
    const refresh = (event) => {
      if (event.key !== ISLE_KEY || !event.newValue) return;
      const latest = readCare(get(CARE_KEY), readBook(get(STORAGE)));
      const next = restoreIsland(event.newValue, latest);
      if (next.id === home.id) setHome(next);
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [home.id]);
  useEffect(() => {
    session.setMuted(muted);
  }, [session, muted]);
  useEffect(() => {
    const hash = () => {
      const destination = readPortal(location.hash);
      if (location.hash && !destination && !location.hash.startsWith('#kk1-')) return;
      setPort(destination || { type: 'home' });
      const item = readLetter(location.hash);
      session.cancel();
      reply(false);
      set(initial);
      setPractice(null);
      setWriting(false);
      select(null);
      setLetter(item);
      if (item || destination) setTab('post');
    };
    function visibility() {
      if (document.hidden) {
        if (session.mode !== 'idle' && session.mode !== 'replay') set(initial);
        session.cancel();
      }
    }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('hashchange', hash);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('hashchange', hash);
      session.dispose();
    };
  }, [session]);

  useEffect(() => {
    if (!['isle','visit','invalid'].includes(port.type) || window.innerWidth > 655) return;
    const frame = requestAnimationFrame(() => {
      document.querySelector('.device')?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [port]);

  // Offer a single remembered greeting on the next visit. The visual beats
  // work even if a browser hasn't unlocked audio yet.
  useEffect(() => {
    if (hasOpened.current) return;
    hasOpened.current = true;
    if (!ask || letter || port.type !== 'home') return;
    let timer;
    function abort() {
      clearTimeout(timer);
    }
    function greet() {
      if (!document.hidden && session.mode === 'idle') session.invite(pair(ask, 'box'));
    }
    timer = setTimeout(greet, 1370);
    window.addEventListener('pointerdown', abort, { once: true });
    window.addEventListener('keydown', abort, { once: true });
    return () => {
      abort();
      window.removeEventListener('pointerdown', abort);
      window.removeEventListener('keydown', abort);
    };
  }, []);

  function clear() {
    session.cancel();
    setBook([]);
    setCare(freshCare());
    setHome(newIsland());
    choose(null);
    select(null);
    set(initial);
    setPractice(null);
    setLetter(null);
    reply(false);
    setWriting(false);
    setPort({ type: 'home' });
    if (readPortal(location.hash) || location.hash.startsWith('#kk1-'))
      history.replaceState(null, '', location.pathname + location.search);
  }
  const progress = bond(care);
  const trait = temperament(care, book);
  const guide =
    island && !practice && ['isle','local','visit'].includes(port.type) && state.phase === 'idle' ? '岛上的礼物，也有自己的声音。' :
    island && practice && session.mode === 'idle' ? (practice.matched ? '合上拍子了。' : '再试一回？') :
    state.phase === 'stroke' ? '光追上了你的指尖。' :
    state.phase === 'listen' ? '听它呼吸，一长一短。' :
    state.phase === 'feed' ? '一小粒光，收到了。' :
    state.phase === 'hold'
      ? '光留在手边了。'
      : invited
        ? '轮到你了，敲一下。'
        : session.mode === 'pairing'
          ? '再敲一下。'
          : session.mode === 'thinking'
            ? '嘘，等一会儿。'
            : session.mode === 'receiving' || session.mode === 'opening'
              ? '先听两声。'
              : fromFriend
                ? '点一下，听朋友捎来的两声。'
                : island && opening.length
                  ? '听，海面上也有回声。'
                  : '敲两下，等它回一声。';
  const replySaved = letter && book.some((e) => JSON.stringify(e.beats) === JSON.stringify(letter));
  const audioLabel = muted ? '开启声音' : '静音';
  return (
    <div className={'shell' + (night ? ' dark' : '')} onPointerDownCapture={() => session.unlock()}>
      <div className="wrap">
        <header id="experience">
          <div className="brand">
            <Icon name="logo" size={28} />
            <h1>KNOCK KNOCK</h1>
          </div>
          <nav className="site-nav">
            <a href="#light-scenes">六种光场</a>
            <a href="#product-idea">Robot with Care</a>
          </nav>
          <div className="tools">
            <button
              title={audioLabel}
              aria-label={audioLabel}
              className="sound"
              onClick={() => {
                session.setMuted(!muted);
                if (muted) session.unlock();
                setMuted(!muted);
                put('kk.mute', muted ? 'no' : 'yes');
              }}
            >
              <Icon name={muted ? 'mute' : 'audio'} />
            </button>
            <div className="switch" role="group" aria-label="光线">
              {['白天', '入夜'].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={night === !!i}
                  onClick={() => {
                    setNight(!!i);
                    put('kk.night', i ? 'yes' : 'no');
                  }}
                >
                  <Icon name={i ? 'moon' : 'sun'} size={16} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </header>
        <main className="stage">
          <div className="desk">
            <section className="lab" aria-label="方盒">
              <UnknownBoxScene
                onTouch={knock} pace={trait.pace} session={session} feedback={state.feedback}
                activePresetId={preset.id} previewPresetId={preview}
                fallback={<PhysicalBox session={session} state={state} night={night}
                  preset={preview ? getLightPreset(preview) : preset} knock={knock} />}
              />
              <div className="caption">
                <strong id="guide" role="status">
                  {guide}
                </strong>
                <small>长按安抚　·　按住轻抚　·　横拖转向</small>
                {ask && !island && session.mode === 'idle' && (
                  <button
                    className="again"
                    onClick={() => {
                      changeTab('now');
                      select(null);
                      invite();
                    }}
                  >
                    让它先敲 ↗
                  </button>
                )}
              </div>
            </section>
            <Companion
              env={{ clock, night, saved: saved && islandSaved, preset, care, progress, trait, book, timeLabel, dateLabel }}
              islands={{ home, port, open: openIsland, decorate: decor => setHome(old => ({ ...old, decor })),
                preview: kind => { session.unlock(); session.preview(kind); },
                receive: item => setHome(old => acceptVisit(old, item)) }}
              live={{ state, session, viewed, ask, active, invited }}
              mail={{ letter, opening, fromFriend, sending, recipient, replySaved, writing, practice }}
              actions={{ knock, act, invite, changeTab, replay, select, ownLetter, addReceived, clear,
                startGame, stopGame, cancel: session.cancel, rename: name => setCare(old => ({ ...old, name })),
                closeMail: () => { ownLetter(); setWriting(false); set(initial); } }}
              tab={tab} Icon={Icon} Wave={Wave} CopyLink={CopyLink}
            />
          </div>
        </main>
        <CoverWall
          activePresetId={preset.id} previewPresetId={preview}
          onPreviewStart={setPreview} onPreviewEnd={() => setPreview(null)}
          pulseKey={state.phase === 'answer'}
          onCommit={(id) => {
            setPreview(null);
            setPreset(getLightPreset(id));
            put(skinKey, id);
            document.querySelector('.lab')?.scrollIntoView({ block: 'center' });
          }}
        />
        <footer id="product-idea">
          <div>
            <h2>Robot with Care</h2>
            <small>课程设计　/　网页延展</small>
          </div>
          <div>
            <p>我把手放在盒子的一边。里面的动静停了。过了一会儿，那团光挪过来，贴着手心待了一会儿。</p>
            <p>
              课上，我们把动物的模样藏了起来。只凭这一点动静，人会愿意留下来照顾它吗？在这个网页里，我们试着让它记住两声敲门之间的停顿。下次回来，也许你会听见自己的敲法。
            </p>
            <small>网页以合成声音和光模拟回应。浏览器可能需要先轻触页面才能播放声音。</small>
            <div className="links">
              <a
                href="https://github.com/wongolivia336-a11y/knockknock/tree/codex/knock-studio"
                target="_blank"
                rel="noreferrer"
              >
                GitHub ↗
              </a>
              {import.meta.env.MODE !== 'embedded' && <a href="?edition=classic">初版体验 ↗</a>}
              <a href="#experience">回到方盒 ↑</a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
