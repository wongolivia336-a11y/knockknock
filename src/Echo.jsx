import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Cube from './Cube.jsx';
import SoundArt from './SoundArt.jsx';
import { LIGHT_PRESETS, getLightPreset } from './lightPresets.js';
import { pair, memory, letterURL, readLetter, readBook, STORAGE } from './rhythm.js';
import { createSession } from './session.js';
import { makeSound } from './sound.js';
import './echo.css';

const actors = { me: '我', box: '它', friend: '朋友' };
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
  note: '轻敲方盒两下，等一等。',
  actor: 'box',
  pulse: 0,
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

function Wave({ beats, active, onPlay }) {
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
            {actors[a]}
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
    else if (h.held) session.release();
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

function CopyLink({ beats, returned }) {
  const [status, set] = useState('');
  const url = letterURL(location.href, beats);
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
      {status === 'copied' ? '已复制，发给朋友吧' : returned ? '复制回信链接' : '复制捎信链接'}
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
  const [state, set] = useState(initial);
  const [book, setBook] = useState(() => readBook(get(STORAGE)));
  const [saved, persisted] = useState(true);
  const [letter, setLetter] = useState(() => readLetter(location.hash));
  const [chosen, choose] = useState(null);
  const [tab, setTab] = useState(() => (letter ? 'post' : 'now'));
  const [recipient, reply] = useState(false);
  const [viewed, select] = useState(null);
  const [confirming, confirm] = useState(false);
  const hasOpened = useRef(false);
  const [session] = useState(() =>
    createSession({
      sound: makeSound(),
      change: (patch, pulse) => set((old) => ({ ...old, ...patch, pulse: old.pulse + (pulse ? 1 : 0) })),
      save: (entry) => {
        choose(null);
        setBook((items) => [entry, ...items].slice(0, 40));
      },
      complete: (beats) => {
        setLetter(beats);
        reply(true);
      },
    }),
  );
  const ask = memory(book);
  const chosenBeat = chosen || book.find((e) => e.beats[2].by !== 'friend')?.beats;
  const opening = letter || chosenBeat?.slice(0, 2) || [];
  const island = tab === 'post';
  const fromFriend = island && letter?.length === 2;
  const active = state.playing !== null;
  const invited = session.mode === 'catch' || session.mode === 'reply';
  const sending = letter?.length === 3;
  const replay = (beats, id) => {
    session.unlock();
    session.replay(beats, id);
  };

  function changeTab(next) {
    if (tab === next) return;
    if (session.mode === 'replay' || session.mode === 'reply' || session.mode === 'receiving')
      session.cancel();
    if (tab === 'post' && session.mode === 'idle' && letter)
      set((old) => ({ ...initial, pulse: old.pulse }));
    select(null);
    confirm(false);
    setTab(next);
  }
  function invite() {
    if (!ask) return;
    hasOpened.current = true;
    session.unlock();
    session.invite(pair(ask, 'box'));
  }
  function knock() {
    session.unlock();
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
    setLetter(null);
    reply(false);
    choose(beats);
    if (location.hash.startsWith('#kk1-'))
      history.replaceState(null, '', location.pathname + location.search);
    setTab('post');
  }
  function addReceived() {
    setBook((items) =>
      [{ date: Date.now(), beats: letter, title: '朋友补上了最后一拍' }, ...items].slice(0, 40),
    );
  }
  useEffect(() => {
    session.setHabit(book.filter((e) => e.beats[2].by !== 'friend').length);
    persisted(put(STORAGE, JSON.stringify(book)));
  }, [book, session]);
  useEffect(() => {
    session.setMuted(muted);
  }, [session, muted]);
  useEffect(() => {
    const hash = () => {
      if (location.hash && !location.hash.startsWith('#kk1-')) return;
      const item = readLetter(location.hash);
      session.cancel();
      reply(false);
      setLetter(item);
      if (item) setTab('post');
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

  // Offer a single remembered greeting on the next visit. The visual beats
  // work even if a browser hasn't unlocked audio yet.
  useEffect(() => {
    if (hasOpened.current) return;
    hasOpened.current = true;
    if (!ask || letter) return;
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

  const guide =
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
  const current = viewed || state;
  const beats = island ? opening : current.beats;
  const date = viewed?.date || clock;
  const replySaved = letter && book.some((e) => JSON.stringify(e.beats) === JSON.stringify(letter));
  const waiting = fromFriend && session.mode === 'receiving';
  const displayTitle = fromFriend
    ? '你收到两声敲门'
    : sending
      ? recipient
        ? '第三声，等你回寄'
        : '小船带回了第三声'
      : '寄两声给朋友';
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
              <PhysicalBox session={session} state={state} night={night} preset={preset} knock={knock} />
              <div className="caption">
                <strong id="guide" role="status">
                  {guide}
                </strong>
                <small>长按安抚　·　横拖转向</small>
                {ask && !island && (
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
            <section className="device" aria-label="随身手记">
              <div className="screen">
                <div className="status line">
                  <span>{timeLabel(clock)}</span>
                  <span>
                    <Icon name="signal" size={14} /> <Icon name="battery" size={21} />
                  </span>
                </div>
                <div className="phone-head line">
                  <span>{island ? '声音明信片' : dateLabel(date)}</span>
                  <span className="time">KNOCK  KNOCK</span>
                </div>
                {tab === 'book' ? (
                  <div className="content journal">
                    <h2>相处手记</h2>
                    <p>{saved ? '最近 40 段，只留在这台设备上。' : '无法本地保存，本次仍可回放。'}</p>
                    <div className="entries">
                      {!book.length && (
                        <div className="vacant">
                          <Icon name="book" size={35} />
                          <p>
                            等你们第一次有问有答，
                            <br />
                            就能在这里再听一遍。
                          </p>
                        </div>
                      )}
                      {book.map((e, i) => (
                        <div key={e.date} className="note">
                          <button
                            className="note-title"
                            onClick={() => {
                              changeTab('now');
                              select(e);
                            }}
                          >
                            <small className="time">
                              {dateLabel(e.date)}　{timeLabel(e.date)}
                            </small>
                            <span>{e.title}</span>
                          </button>
                          <button
                            className="disc"
                            aria-label={'回放第' + (i + 1) + '条手记'}
                            onClick={() => replay(e.beats, e.date)}
                          >
                            <Icon name={state.playing === e.date ? 'pause' : 'play'} size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    {book.length > 0 && (
                      <div className="delete">
                        {confirming ? (
                          <>
                            <button onClick={() => confirm(false)}>取消</button>
                            <button
                              onClick={() => {
                                session.cancel();
                                setBook([]);
                                choose(null);
                                select(null);
                                set(initial);
                                confirm(false);
                              }}
                            >
                              确认清空本机手记
                            </button>
                          </>
                        ) : (
                          <button onClick={() => confirm(true)}>清空手记</button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={'content scene' + (island ? ' letter' : '')}>
                    <h2>{island ? displayTitle : current.title}</h2>
                    <p>
                      {island
                        ? fromFriend
                          ? invited
                            ? '现在，接最后一下。'
                            : '听完两声，接最后一拍。'
                          : sending
                            ? '听听三声连起来的样子。'
                            : beats.length
                              ? '最后一拍，留给对方。'
                              : '等它回应过，再来装一封信。'
                        : viewed
                          ? '这段节奏，留在了手记里。'
                          : state.note}
                    </p>
                    <div className="art">
                      <SoundArt
                        night={night}
                        island={island}
                        beats={beats}
                        pulse={state.pulse}
                        actor={state.actor}
                        playing={active}
                        arrived={beats.length === 3}
                      />
                    </div>
                    {island ? (
                      <div className="post-actions">
                        {!beats.length ? (
                          <button className="post" onClick={() => changeTab('now')}>
                            去敲两下
                          </button>
                        ) : fromFriend ? (
                          <button className="post" disabled={waiting} onClick={knock}>
                            {invited
                              ? '敲一下，接上它'
                              : waiting
                                ? '听，第二声要来了'
                                : '听朋友的两声　▶'}
                          </button>
                        ) : (
                          <>
                            <div className="send-row">
                              <button
                                className="disc"
                                aria-label="试听明信片"
                                onClick={() => replay(beats, 'mail')}
                              >
                                <Icon name={active ? 'pause' : 'play'} size={14} />
                              </button>
                              {sending && !recipient ? (
                                <button className="post" disabled={replySaved} onClick={addReceived}>
                                  {replySaved ? '已收进手记' : '收进手记'}
                                </button>
                              ) : (
                                <CopyLink beats={beats} returned={recipient} />
                              )}
                            </div>
                          </>
                        )}
                        {letter ? (
                          <button className="link" onClick={() => ownLetter()}>
                            写自己的信
                          </button>
                        ) : beats.length > 0 ? (
                          <small>链接仅含节奏和音色，复制后自行发送。</small>
                        ) : null}
                      </div>
                    ) : invited ? (
                      <button className="knock" onClick={knock}>
                        接一拍
                      </button>
                    ) : beats.length > 1 ? (
                      <>
                        <Wave
                          beats={beats}
                          active={state.playing === 'now'}
                          onPlay={() => replay(beats, 'now')}
                        />
                        {viewed && (
                          <div className="history-controls">
                            <button
                              className="link"
                              onClick={() => {
                                session.cancel();
                                select(null);
                              }}
                            >
                              回到此刻
                            </button>
                            {beats[2]?.by !== 'friend' && (
                              <button
                                className="link"
                                onClick={() => {
                                  select(null);
                                  ownLetter(beats);
                                }}
                              >
                                捎出前两声 ↗
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <button className="knock" onClick={knock}>
                        <Icon name="logo" size={17} />
                        {session.mode === 'pairing' ? '再敲一下' : '轻敲一下'}
                      </button>
                    )}
                  </div>
                )}
                <nav className="tabs" aria-label="手机导航">
                  {Object.entries({ now: '此刻', book: '手记', post: '捎信' }).map(([name, label]) => (
                    <button
                      key={name}
                      aria-pressed={tab === name}
                      onClick={() => {
                        changeTab(name);
                        if (name === 'now') select(null);
                      }}
                    >
                      <Icon name={name} />
                      {label}
                    </button>
                  ))}
                </nav>
                <div className="dash" />
              </div>
            </section>
          </div>
        </main>
        <section id="light-scenes" className="palette">
          <div className="line">
            <h2>六种光场</h2>
            <small>换一种光，节奏还在。</small>
          </div>
          <div className="samples">
            {LIGHT_PRESETS.map((p) => (
              <button
                key={p.id}
                aria-pressed={preset.id === p.id}
                onClick={() => {
                  setPreset(p);
                  put(skinKey, p.id);
                  document.querySelector('.lab').scrollIntoView({ block: 'nearest' });
                }}
              >
                <span
                  style={{
                    background:
                      'radial-gradient(circle at 61% 72%, ' +
                      p.colors.core +
                      ', ' +
                      p.colors.blobs[1] +
                      ' 24%, transparent 62%),linear-gradient(150deg,' +
                      p.colors.top +
                      ', ' +
                      p.colors.bottom +
                      ')',
                  }}
                />
                {p.subtitle}
              </button>
            ))}
          </div>
        </section>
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
                href="https://github.com/wongolivia336-a11y/knockknock/tree/feat/knock-echo-island"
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
