import React, { memo, useId } from 'react';
import presence from './journal-art/presence.png';
import { spots } from './archipelago.js';

const shore = 'M43 136C38 125 57 119 78 114C94 104 108 99 125 101C145 102 152 95 173 97C197 98 227 99 240 113C252 123 282 125 280 139C279 152 250 149 240 156C220 169 190 172 167 169C129 167 120 174 95 162C78 155 46 156 43 136Z';
const water = Array.from({length: 93},(_,i) => {
  const y = 88 + (i*59 % 129), x = (i * 53 + i*i) % 319;
  return 'M' + x + ' ' + y + 'l' + (2 + i%10) + ' -.6';
}).join('');
const bushes = [[70,131,15],[89,121,11],[86,112,9],[224,120,10],[249,131,8],[100,151,6],[181,154,8]];
function Tree({x,y,h}) {
  return <g transform={'translate('+x+' '+y+')'}>
    <path d={'M0 4v-'+h} stroke="#664837" strokeWidth="2"/>
    <path d={'M0 -'+h+'Q-14 -6 -10 -4Q1 1 11 -4Q9 -19 0 -'+h} fill="var(--fir)" />
    <path d={'M0 -'+h+'Q-4 -13 0 -1L11 -4Q7 -24 0 -'+h} fill="#304e4a" opacity=".35"/>
  </g>;
}

// A panoramic extension of the lighthouse postcard, leaving five clearings
// around the house so physical touch targets stay apart on narrow devices.
const Panorama = memo(function Panorama({ night, sunSticker }) {
  const id = useId();
  return <svg aria-hidden="true" className="is-ink" viewBox="0 0 320 216" preserveAspectRatio="none">
    <defs>
      <linearGradient id={id+'sky'} x2="0" y2="1">
        <stop stopColor={night ? '#353e62' : '#a9cfd4'}/>
        <stop offset="1" stopColor={night ? '#dc9585' : '#fff2ce'}/>
      </linearGradient>
      <linearGradient id={id+'sea'} x2=".2" y2="1">
        <stop stopColor={night ? '#4e667e' : '#72adb9'}/>
        <stop offset="1" stopColor={night ? '#213650' : '#c6e2d6'}/>
      </linearGradient>
      <radialGradient id={id+'halo'}>
        <stop stopColor="#fff4bc" stopOpacity=".93"/>
        <stop offset="1" stopColor="#ffe5a0" stopOpacity="0"/>
      </radialGradient>
      <filter id={id+'paper'}><feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <rect width="320" height="95" fill={'url(#'+id+'sky)'}/>
    <circle cx="183" cy="41" r="52" fill={'url(#'+id+'halo)'} opacity=".68"/>
    {!sunSticker && <circle cx="183" cy="41" r="18" fill={night ? '#fff2cc' : '#ff9962'}/>}
    {night ? <g fill="#fffbe3">{Array.from({length:36},(_,i)=><circle key={i} cx={i*43%317} cy={4+i*17%66} r={.38+i%3*.3}/>)}</g> :
      <g fill="#fff8ec" opacity=".78"><path d="M-6 39h106q-9-8-21-6q-9-11-23-6q-13-23-40-4l-22 1Z"/>
        <path d="M208 55h136V31q-25-6-40 7q-14-6-25 2q-33-2-38 11Z"/></g>}
    <path d="M0 70Q47 51 75 71Q88 78 108 70Q144 58 164 74Q217 65 248 75Q292 54 320 61V95H0Z" fill={night?'#655e75':'#b2bca4'}/>
    <path d="M0 80Q30 70 64 81Q93 70 140 83L208 78Q259 64 283 78L320 72V96H0Z" fill={night?'#404f65':'#73959a'}/>
    <path d="M0 85H320V216H0Z" fill={'url(#'+id+'sea)'}/>
    <g fill="none" stroke="#faffef" strokeLinecap="round">
      <path d={water} strokeWidth=".95" opacity=".55"/>
      <path className="is-glint" d="M164 88h33m-28 4h22m-14 3h8m-19 3h23M12 116h20M269 184h23M84 195h35"/>
      <path stroke={night?'#fce9c5':'#4f5957'} strokeWidth="1.35" d="M103 39q5-2 8 3q3-6 8-6m8-11q3-1 5 2q1-4 5-4"/>
      <path d={shore} transform="translate(0 5)" strokeWidth="4" opacity=".66"/>
      <path d={shore} transform="translate(-8 9) scale(1.06 1)" opacity=".58"/>
    </g>
    <path d={shore} fill={night?'#806e68':'#e5b778'}/>
    <path d={shore} transform="translate(0 -5)" fill={night?'#a2917e':'#ffdfad'}/>
    <path d="M57 129Q66 108 95 110Q107 79 136 95Q167 108 188 99Q209 82 236 111Q276 132 239 139C216 145 219 158 177 153Q136 155 112 148Q63 144 57 129Z" fill={night?'#486354':'#a8bc79'}/>
    <path d="M131 123Q103 135 149 140T143 162" stroke={night?'#958777':'#f5daa7'} fill="none" strokeWidth="7" />
    <g fill={night?'#fed389':'#fff7c6'}>{Array.from({length:39},(_,i)=><circle key={i} cx={72+i*17%155} cy={115+i*59%27} r={i%2+.72} opacity=".77" />)}</g>
    <Tree x={92} y={119} h={38}/><Tree x={106} y={116} h={48}/><Tree x={235} y={119} h={39}/>
    {bushes.map(([x,y,r])=><g key={x}><circle cx={x} cy={y} r={r} fill="var(--fir)" /><circle cx={x+9} cy={y+1} r={r*.7} fill="var(--bush)" /></g>)}
    <g transform="translate(107 80)">
      <path d="M6 18L22 2L51 10L55 41H6Z" fill={night?'#827273':'#f7e4bc'}/>
      <path d="M39 17H58V41H39Z" fill="#ab8061" />
      <path d="M40 6V-6h7V6" fill="#874e39"/>
      <path d="M0 19L22 -3H43L62 19H39L22 3L6 19Z" fill="#c65c39"/>
      <path d="M22 -3L41 18H62L43 -3Z" fill="#df774b"/>
      <path d="M17 41V31a6 6 0 0 1 12 0v10Z" fill="#754b37"/>
      <path d="M43 25h9v8h-9Z" fill="#ffe49c"/>
      <path d="M47.5 25v8M43 29h9" stroke="#874a32" strokeWidth=".8"/>
      <circle cx="22" cy="15" r="4.6" fill="#ffdc7e" stroke="#ad6139" strokeWidth="1.5"/>
      <g className="is-smoke" fill="#fff9ed" opacity=".65"><circle cx="44" cy="-11" r="3"/><circle cx="39" cy="-17" r="4"/><circle cx="33" cy="-24" r="5"/></g>
    </g>
    <g transform="translate(200 52)">
      <path d="M-3 62L4 15H13L22 62Z" fill={night?'#c7c1aa':'#fff9df'}/>
      <path d="M3 24h12l2 9H2Zm-3 19h19l1.5 9H-1.5Z" fill="#d75839"/>
      <path d="M8 15H14L22 62H12Z" fill="#633d38" opacity=".22"/>
      <rect x="2" y="8" width="13" height="9" rx="1" fill="#ffeb92" stroke="#614137" strokeWidth="1.7"/>
      <path d="M0 8L8 1L17 8ZM0 18H17" fill="#a04732" stroke="#98442b" strokeWidth="1.8"/>
      <path d="M6 62v-6a3 3 0 0 1 6 0v6" fill="#634535"/>
      <circle className="is-flare" cx="8" cy="12" r="23" fill={'url(#'+id+'halo)'}/>
    </g>
    <path d="M136 160l-24 25h19l22-25" fill="#b8815b"/>
    <path d="M135 164h12m-17 5h12m-17 5h12m-17 5h12M115 185v-7m15 7v-7M149 165v-7" fill="none" stroke="#815b46" strokeWidth="1.7"/>
    <g className="is-boat" transform="translate(253 180)">
      <ellipse rx="25" ry="4" cy="5" fill="none" stroke="#f9fff9"/>
      <path d="M-15 0H16L10 6H-10Z" fill="#784637"/>
      <path d="M-3 -25L-3 -3H14Z" fill="#e56543"/>
      <path d="M-6 -17L-6 -3H-15Z" fill="#fff9e8"/>
    </g>
    <rect width="320" height="216" opacity=".33" filter={'url(#'+id+'paper)'} style={{mixBlendMode:'overlay'}}/>
  </svg>;
});

export default function IslandArt({ decor, night, Stamp, editor, onGame, onLetter, onPet, onStamp, guest, pulse = 0, present }) {
  return <div className="is-scene" data-edit={!!editor} ref={editor?.surface}>
    <Panorama night={night} sunSticker={decor.slice(0,2).includes("feed")}/>
    {onGame && <button className="is-hot is-beacon" aria-label="和灯塔接拍" onClick={onGame}/>}
    {onLetter && <button className="is-hot is-ship" aria-label="托小船寄信" onClick={onLetter}/>}
    <button className="is-creature" aria-label="和岛上的光团打招呼" disabled={!onPet} onClick={onPet}>
      <img src={presence} alt="" draggable="false" key={pulse}/>
    </button>
    {guest && <span className="is-visitor"><img src={presence} alt="来串门的光团"/></span>}
    {spots.map(({x,y,title},i) => {
      const kind = decor[i];
      if (!editor && !kind) return null;
      const name = kind ? editor?.titleFor(kind) || onStamp?.label(kind) : '空位';
      return <button key={i} style={{left:x+'%',top:y+'%'}} data-spot={i} data-token={kind || undefined} data-pin={['hold','duet','listen'].includes(kind)}
        className={'is-position' + (kind ? ' filled' : '') + (editor?.current === kind && kind ? ' picked' : '') + (editor?.over === i ? ' over' : '')}
        aria-label={title+' · '+name} title={title+' · '+name}
        disabled={!editor && !onStamp}
        {...(editor ? editor.handlers(kind,i) : {onClick:()=>onStamp.choose(kind)})}>
        {kind ? <Stamp kind={kind}/> : <span>+</span>}
      </button>;
    })}
    {present && <span className="is-drop" key={present}><Stamp kind={present}/></span>}
  </div>;
}
