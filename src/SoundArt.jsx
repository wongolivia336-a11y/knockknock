import React, { memo, useId } from 'react';
import './SoundArt.css';

const shore = 'M-6 116Q30 110 59 104Q86 96 117 102C146 108 157 109 175 116Q196 124 189 134Q172 145 102 151Q46 154 35 169T28 196L-8 197Z';
const meadow = 'M0 110Q55 98 89 96Q127 91 148 107Q176 114 186 125Q182 135 117 139Q29 148 28 174L0 192Z';
const tones = ['me', 'box', 'friend'];
const ink = who => tones.includes(who) ? 'var(--sa-' + who + ')' : 'currentColor';

// Batch the hundreds of little pen marks by ink density. Their positions never
// change on a re-render, even during the switch between a record and a letter.
function strokes(count, draw) {
  const paths = ['', '', '', ''];
  for (let i = 0; i < count; i++) {
    const [opacity, line] = draw(i);
    paths[opacity] += line;
  }
  return paths.map((d, i) => <path key={i} d={d} opacity={0.35 + i * 0.19} />);
}

function timbre(index, radius) {
  const count = Math.round(radius * 2.36);
  return strokes(count, n => {
    const angle = n / count * Math.PI * 2;
    const amplitude = (0.5 + 0.5 * Math.sin(3 * angle + 1.8 * index)) ** 3;
    const harmonic = (0.5 + 0.5 * Math.sin(9 * angle + index)) ** 3;
    const length = 2.6 + amplitude * 6.2 + harmonic * 4;
    const distance = radius + 2.7 * Math.sin(angle * 2 - 1.8 * index) + 1.54 * Math.cos(angle * 3 + index);
    const pair = r => (Math.cos(angle) * r).toFixed(2) + ' ' + (Math.sin(angle) * r).toFixed(2);
    return [Math.min(3, Math.floor(length / 3)), 'M' + pair(distance - length * .4) + 'l' + pair(length)];
  });
}

const radii = [34, 57, 92];
const rings = radii.map((radius, i) => timbre(i, radius));
const grass = strokes(88, i => {
  const x = 42 + i * 43 % 132;
  const y = 106 + Math.round((Math.sin(2.8 * i) + 1) * 14);
  return [i % 4, 'M' + x + ' ' + y + 'l' + (i % 3 - 1) + ' -' + (1 + i % 3)];
});
const reflections = strokes(53, i => [
  i % 4, 'M' + (39 + i * 53 % 190) + ' ' + (102 + i * 23 % 112) + 'h' + (2 + i % 14),
]);

// A gap is visible even when a tap is almost simultaneous with the last.
// Bound its width so a long pause cannot push the final echo beyond the dial.
function ringScale(beats, index) {
  if (index === 0) return 1;
  const gap = Math.max(0, beats[index].at - beats[index - 1].at);
  const radius = index === 1 ? 50 + Math.min(17, gap / 65) : 85 + Math.min(10, gap / 120);
  return radius / radii[index];
}

const Coast = memo(function Coast({ id, night }) {
  return (
    <g className="sa-coast">
      <rect width="280" height="104" fill={`url(#${id}-sky)`} />
      {night && <g fill="#fffadc">{Array.from({ length: 26 }, (_, i) =>
        <circle key={i} cx={42 + (i * 61) % 185} cy={12 + (i * 13) % 71} r={.4 + (i % 3) * .22} opacity={.35 + (i % 4) * .16} />
      )}</g>}
      <circle cx="181" cy="60" r="16" fill={night ? '#ffe4af' : '#f69058'} />
      <path d="M0 94Q56 84 78 89T132 88T180 92T225 85T300 78V114H0Z" fill={night ? '#4c5166' : '#b5b9a6'} />
      <path d="M142 99Q167 89 180 93T211 90Q223 83 234 86T280 80V107H140Z" fill={night ? '#394756' : '#8eaaa5'} />
      <path d="M0 98H280V230H0Z" fill={`url(#${id}-bay)`} />
      <g fill="none" stroke="#fffceb" strokeWidth=".8">
        <g opacity=".48">{reflections}</g>
        <path className="sa-glint" d="M169 102h19m-22 3h29m-21 3h11m-7 4h15m-19 4h7m10 5h9" />
        <path d={shore} transform="translate(3 5)" opacity=".86" />
        <path d={shore} transform="translate(9 10)" opacity=".46" />
      </g>
      <path d={shore} fill={night ? '#918479' : '#dac3a0'} />
      <path d={meadow} fill={night ? '#384d49' : '#8f9e72'} />
      <g stroke="#fff8be" strokeWidth=".8" opacity=".56" clipPath={`url(#${id}-field)`}>{grass}</g>
      <path d="M32 113V78q9 -12 16 9q7 -8 13 8q9 -4 14 12l-6 6Z" fill={night ? '#2d414a' : '#678972'} />
      <path d="M28 119V83q10 -6 13 6q12 -3 14 13q11 -1 15 12Z" fill={night ? '#233840' : '#507867'} />
      <path d="M116 109Q96 115 119 119T131 134" stroke="#fff4c8" fill="none" opacity=".7" strokeWidth="1.5" />
      <path d="M80 58q4 -2 7 2q1 -5 6 -6m0 -8q3 0 4 3q2 -4 5 -3" stroke={night ? '#ddd8ca' : '#254939'} fill="none" strokeLinecap="round" />
      <g transform="translate(102 54)">
        <path d="M12 55H31L24 19H17Z" fill={night ? '#c5b9a3' : '#fff6e2'} />
        <path d="M17 20L15 33L27 34L24 20ZM15 47h13l-2-7H16Z" fill="#ce603a" />
        <path d="M22 19H24L31 55H21Z" fill="#563c38" opacity=".19" />
        <path d="M14 20H28M21 7V2" stroke="#443d31" strokeWidth="1.5" />
        <path d="M14 10L21 5L28 10Z" fill="#a74f34" />
        <rect x="16" y="11" width="10" height="8" fill="#f6d58f" stroke="#5c574e" strokeWidth="1.5" />
        <path d="M19 55v-4a2 2 0 0 1 4 0v4" fill="#5c574e" />
        <circle className="sa-beacon" cx="21" cy="15" r="18" fill={`url(#${id}-lamp)`} />
      </g>
    </g>
  );
});

function Definitions({ id, night }) {
  return (
    <defs>
      <clipPath id={id + '-dial'}><circle cx="140" cy="112" r="104" /></clipPath>
      <clipPath id={id + '-field'}><path d={meadow} /></clipPath>
      <linearGradient id={id + '-sky'} x2="0" y2="1">
        <stop stopColor={night ? '#455571' : '#f1e3c6'} />
        <stop offset="1" stopColor={night ? '#9e827a' : '#fff7dc'} />
      </linearGradient>
      <linearGradient id={id + '-bay'} x2=".34" y2="1">
        <stop stopColor={night ? '#526b80' : '#94b9bd'} />
        <stop offset="1" stopColor={night ? '#2f4553' : '#c3d9ce'} />
      </linearGradient>
      <radialGradient id={id + '-lamp'}>
        <stop stopColor="#fffdeb" />
        <stop offset=".33" stopColor="#ffce65" stopOpacity=".92" />
        <stop offset="1" stopColor="#ffb473" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={id + '-fog'}>
        <stop stopColor="#fff6c9" stopOpacity=".97" />
        <stop offset=".23" stopColor="#ffaf65" stopOpacity=".67" />
        <stop offset=".46" stopColor="#da9c86" stopOpacity=".35" />
        <stop offset=".85" stopColor={night ? '#96b7c4' : '#70a8ad'} stopOpacity=".17" />
        <stop offset="1" stopColor="#96b7c4" stopOpacity="0" />
      </radialGradient>
      <filter id={id + '-paper'}>
        <feTurbulence type="fractalNoise" baseFrequency=".74" numOctaves="3" stitchTiles="stitch" />
      </filter>
    </defs>
  );
}

export default function SoundArt({ night, island, beats = [], pulse, actor, playing, arrived }) {
  const id = useId();
  const lamp = `url(#${id}-lamp)`;
  const signal = actor === 'box' || actor === 'friend';

  return (
    <svg className="kk-sound-art" viewBox="0 0 280 224" aria-hidden="true"
      data-night={!!night} data-island={!!island} data-arrived={!!arrived} data-playing={!!playing}>
      <Definitions id={id} night={night} />
      <g clipPath={`url(#${id}-dial)`}>
        <g className="sa-fog">
          <circle cx="140" cy="112" r="107" fill={`url(#${id}-fog)`} opacity={beats.length ? .82 : .64} />
          <circle className="sa-glow" cx="132" cy="118" r="39" fill={lamp} />
        </g>
        <Coast id={id} night={night} />
        <rect className="sa-paper" x="34" y="6" width="212" height="212" filter={`url(#${id}-paper)`} />
        {island && signal && pulse > 0 &&
          <circle key={pulse} className="sa-flash" cx="123" cy="69" r="32" fill={lamp} />}
      </g>
      <g className="sa-surface" fill="none">
        <g className="sa-guides" stroke="currentColor" strokeDasharray="1 4">
          {radii.map((r, i) => i >= beats.length && <circle key={r} r={r} />)}
          <circle r="75" />
        </g>
        <g className="sa-voice" strokeWidth="1.28" strokeLinecap="round">
          {beats.slice(0, 3).map((beat, i) =>
            <g key={i} className="sa-ring" stroke={ink(beat.by)} style={{ transform: `scale(${ringScale(beats, i)})` }}>
              {rings[i]}
            </g>
          )}
          <circle r="4" fill="#fffbe7" />
        </g>
        <g className="sa-wake" stroke="#fffbed" strokeWidth="4">
          <circle r="41" /><circle r="67" opacity=".7" /><circle r="92" opacity=".42" />
        </g>
        {pulse > 0 && <circle className="sa-hit" key={pulse} r="88"
          stroke={island ? '#fffef2' : ink(actor)} strokeWidth={island ? 6 : 2} />}
      </g>
      <g className="sa-sail">
        <g className="sa-boat">
          <path d="M-4 -3L-4 -23L11 -4Z" fill="#d75029" />
          <path d="M-7 -2L-7 -17L-16 -3Z" fill="#fffbe8" />
          <path d="M-17 0H14L8 5H-11Z" fill="#65422f" />
          <path d="M-15 1H12" stroke="#ffe9cb" />
        </g>
      </g>
    </svg>
  );
}
