import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DEFAULT_LIGHT_PRESET_ID, LIGHT_PRESETS, getLightPreset } from './lightPresets.js';
import './CoverWall.css';

// Keep both editions on the original form, light field and cover artwork.
const COVER_WALL = LIGHT_PRESETS;

function CoverPattern({ kind, id }) {
  if (!kind) return null;
  const maskId = `cover-mask-${id}`;
  const pattern = {
    rays: <><circle cx="150" cy="100" r="28" /><path d="M150 100 150 0M150 100 245 22M150 100 300 100M150 100 256 182M150 100 150 200M150 100 44 182M150 100 0 100M150 100 45 24" /></>,
    contours: <><path d="M-20 42c45-36 95-36 140 0s95 36 140 0 95-36 140 0" /><path d="M-20 68c45-36 95-36 140 0s95 36 140 0 95-36 140 0" /><path d="M-20 94c45-36 95-36 140 0s95 36 140 0 95-36 140 0" /><path d="M-20 120c45-36 95-36 140 0s95 36 140 0 95-36 140 0" /><path d="M-20 146c45-36 95-36 140 0s95 36 140 0 95-36 140 0" /><path d="M-20 172c45-36 95-36 140 0s95 36 140 0 95-36 140 0" /></>,
    waves: <><path d="M0 42c36-30 76-30 112 0s76 30 112 0 76-30 112 0" /><path d="M0 74c36-30 76-30 112 0s76 30 112 0 76-30 112 0" /><path d="M0 106c36-30 76-30 112 0s76 30 112 0 76-30 112 0" /><path d="M0 138c36-30 76-30 112 0s76 30 112 0 76-30 112 0" /><path d="M0 170c36-30 76-30 112 0s76 30 112 0 76-30 112 0" /></>,
    dots: <><path d="M0 0h300v200H0z" stroke="none" /><g>{Array.from({ length: 48 }, (_, index) => <circle key={index} cx={(index % 8) * 43 + 20} cy={Math.floor(index / 8) * 31 + 18} r="2.2" />)}</g></>,
    lens: <><ellipse cx="150" cy="100" rx="140" ry="45" /><ellipse cx="150" cy="100" rx="112" ry="36" /><ellipse cx="150" cy="100" rx="82" ry="27" /><ellipse cx="150" cy="100" rx="51" ry="17" /></>,
  }[kind];
  return <svg className="cover-pattern" viewBox="0 0 300 200" aria-hidden="true"><defs><radialGradient id={maskId} cx="50%" cy="50%" r="68%"><stop offset="0%" stopColor="black" /><stop offset="48%" stopColor="black" stopOpacity=".35" /><stop offset="82%" stopColor="white" /><stop offset="100%" stopColor="white" /></radialGradient><mask id={`${maskId}-mask`}><rect width="300" height="200" fill={`url(#${maskId})`} /></mask></defs><g mask={`url(#${maskId}-mask)`} fill="none" stroke="white" strokeWidth=".8" strokeOpacity=".34" strokeLinecap="round">{pattern}</g></svg>;
}

function CoverNoise({ cardRef }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = cardRef.current;
    if (!canvas || !host) return undefined;
    const draw = () => {
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
      const rect = host.getBoundingClientRect();
      const width = Math.max(1, Math.ceil(rect.width * dpr));
      const height = Math.max(1, Math.ceil(rect.height * dpr));
      canvas.width = width;
      canvas.height = height;
      const tile = document.createElement('canvas');
      tile.width = 128 * dpr;
      tile.height = 128 * dpr;
      const tileContext = tile.getContext('2d');
      const noise = tileContext.createImageData(tile.width, tile.height);
      for (let index = 0; index < noise.data.length; index += 4) {
        const value = Math.floor(Math.random() * 255);
        noise.data[index] = value;
        noise.data[index + 1] = value;
        noise.data[index + 2] = value;
        noise.data[index + 3] = 104;
      }
      tileContext.putImageData(noise, 0, 0);
      const context = canvas.getContext('2d');
      for (let x = 0; x < width; x += tile.width) {
        for (let y = 0; y < height; y += tile.height) context.drawImage(tile, x, y);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(host);
    return () => observer.disconnect();
  }, [cardRef]);
  return <canvas className="cover-noise" ref={canvasRef} aria-hidden="true" />;
}

function CoverCard({ cover, index, active, previewing, onPreviewStart, onPreviewEnd, onCommit, pulseKey }) {
  const cardRef = useRef(null);
  const motionRef = useRef({ x: 0, y: 0, vx: 0, vy: 0, targetX: 0, targetY: 0 });
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    let previous = performance.now();
    const tick = now => {
      const motion = motionRef.current;
      const dt = Math.min((now - previous) / 1000, 0.04);
      previous = now;
      const stiffness = 70;
      const damping = 2 * 0.86 * Math.sqrt(stiffness);
      motion.vx += (motion.targetX - motion.x) * stiffness * dt;
      motion.vy += (motion.targetY - motion.y) * stiffness * dt;
      motion.vx -= motion.vx * damping * dt;
      motion.vy -= motion.vy * damping * dt;
      motion.x += motion.vx * dt;
      motion.y += motion.vy * dt;
      if (cardRef.current && (Math.abs(motion.vx) + Math.abs(motion.vy) > .001 || motion.x !== motion.targetX || motion.y !== motion.targetY)) {
        if (Math.abs(motion.vx) + Math.abs(motion.vy) + Math.abs(motion.x-motion.targetX) + Math.abs(motion.y-motion.targetY) < .001) {
          motion.x = motion.targetX;
          motion.y = motion.targetY;
          motion.vx = motion.vy = 0;
        }
        cardRef.current.style.setProperty('--pointer-x', `${motion.x.toFixed(2)}px`);
        cardRef.current.style.setProperty('--pointer-y', `${motion.y.toFixed(2)}px`);
        cardRef.current.style.setProperty('--pattern-x', `${(-motion.x * 0.5).toFixed(2)}px`);
        cardRef.current.style.setProperty('--pattern-y', `${(-motion.y * 0.5).toFixed(2)}px`);
        cardRef.current.style.setProperty('--glow-x', `${50 + motion.x * 1.5}%`);
        cardRef.current.style.setProperty('--glow-y', `${50 + motion.y * 1.5}%`);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const onPointerMove = event => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    motionRef.current.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 20;
    motionRef.current.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 20;
  };
  const onPointerLeave = () => {
    motionRef.current.targetX = 0;
    motionRef.current.targetY = 0;
    setHovered(false);
    onPreviewEnd();
  };
  const commit = () => onCommit(cover.id);
  return <article ref={cardRef} className={`cover-card ${hovered ? 'is-hovered' : ''} ${active ? 'is-active' : ''} ${previewing ? 'is-previewing' : ''} ${pulseKey ? 'is-responding' : ''}`} style={{ '--cover-top': cover.colors.top, '--cover-bottom': cover.colors.bottom, '--blob-a': cover.colors.blobs[0], '--blob-b': cover.colors.blobs[1], '--blob-c': cover.colors.blobs[2], '--blob-d': cover.colors.blobs[3], '--delay': `${index * -2.4}s`, '--motion-duration': `${cover.motion.cycle}s` }} onPointerEnter={event => { if (event.pointerType !== 'touch') { setHovered(true); onPreviewStart(cover.id); } }} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onClick={commit} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); commit(); } }} role="button" tabIndex={0} aria-pressed={active} aria-label={`${cover.subtitle} · ${cover.title[0]} ${cover.title[1]}`}>
    <div className="cover-blob blob-a"></div><div className="cover-blob blob-b"></div><div className="cover-blob blob-c"></div><div className="cover-blob blob-d"></div>
    <CoverNoise cardRef={cardRef} />
    <CoverPattern kind={cover.pattern} id={cover.id} />
    <span className="cover-title">{cover.title[0]}<br />{cover.title[1]}</span><span className="cover-subtitle">{cover.subtitle}</span>
    <span className="cover-index">0{index + 1}</span>
    <span className="cover-state-dot" aria-hidden="true"></span>
    <span className="cover-cursor-glow"></span>
  </article>;
}

export function CoverWall({ activePresetId, previewPresetId, onPreviewStart, onPreviewEnd, onCommit, pulseKey }) {
  return <section className="cover-wall" id="light-scenes" aria-label="六种光场"><div className="cover-wall-heading"><span className="eyebrow">六种光场 · 任选一种</span><h2>给盒子选一种此刻的光。</h2><p>悬停可以预览，点击后会缓慢过渡。它们是光的氛围，不是伙伴性格。</p></div><div className="cover-grid">{COVER_WALL.map((cover, index) => <CoverCard key={cover.id} cover={cover} index={index} active={activePresetId === cover.id} previewing={previewPresetId === cover.id} onPreviewStart={onPreviewStart} onPreviewEnd={onPreviewEnd} onCommit={onCommit} pulseKey={pulseKey} />)}</div></section>;
}

const BOX_VERTEX_SHADER = `
  varying vec3 vLocalPosition;
  varying vec3 vLocalNormal;
  varying vec3 vViewPosition;
  void main() {
    vLocalPosition = position;
    vLocalNormal = normal;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const BOX_FRAGMENT_SHADER = `
  precision highp float;
  uniform vec3 uBaseColor;
  uniform vec3 uAtmosphereColor;
  uniform float uAtmosphereStrength;
  uniform float uTime;
  uniform vec3 uObjectOffset;
  uniform vec3 uLightPositions[4];
  uniform vec3 uLightColors[4];
  uniform float uLightIntensities[4];
  uniform float uLightRadii[4];
  uniform float uIntensity;
  uniform float uSoftness;
  uniform float uGrain;
  uniform float uEdgeDiffusion;
  uniform vec3 uInteractionPosition;
  uniform vec3 uInteractionColor;
  uniform float uInteractionStrength;
  uniform vec4 uBreath;
  uniform float uDebugReveal;
  varying vec3 vLocalPosition;
  varying vec3 vLocalNormal;
  varying vec3 vViewPosition;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.7, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float softNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = smoothstep(0.0, 1.0, fract(p));
    return mix(mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
  }

  float fineNoise(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += softNoise(p) * amplitude;
      p = p * 2.03 + vec3(4.1, 1.7, 3.6);
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 p = vLocalPosition + uObjectOffset;
    vec3 n = normalize(vLocalNormal);
    vec3 key = normalize(vec3(-0.42, 0.86, 0.66));
    float diffuse = 0.74 + max(dot(n, key), 0.0) * 0.45;
    float lowFrequency = fineNoise(p * 1.18 + vec3(uTime * 0.018, -uTime * 0.011, uTime * 0.014));
    float mediumNoise = fineNoise(p * 3.4 + vec3(-uTime * 0.025, uTime * 0.018, uTime * 0.014));
    float microGrain = fineNoise(p * 13.0 + vec3(0.15, 0.45, 0.3));
    float surfaceWarp = (lowFrequency - 0.5) * 0.12 + (mediumNoise - 0.5) * 0.045;
    vec3 warpedPosition = p + vec3(surfaceWarp, surfaceWarp * 0.55, -surfaceWarp * 0.72);
    vec3 weightedField = vec3(0.0);
    float totalWeight = 0.0;
    vec3 dominantColor = vec3(1.0);
    float dominantContribution = 0.0;

    for (int i = 0; i < 4; i++) {
      vec3 delta = warpedPosition - uLightPositions[i];
      float distanceSquared = dot(delta, delta);
      float radius = uLightRadii[i] * 0.64;
      float edgeNoise = softNoise(warpedPosition * 2.4 + vec3(float(i) * 3.1, uTime * 0.018, float(i) * 1.7));
      float organicDistance = max(0.0, distanceSquared + (edgeNoise - 0.5) * uEdgeDiffusion * 0.075 * radius * radius);
      float halo = exp(-organicDistance / (2.0 * (radius * 1.28) * (radius * 1.28)));
      float coreRadius = radius * (0.34 + uSoftness * 0.16);
      float core = exp(-organicDistance / (2.0 * coreRadius * coreRadius));
      float wrap = mix(0.55, 0.92, max(dot(normalize(-delta + vec3(0.0001)), n), 0.0) * uEdgeDiffusion);
      float contribution = (core * 0.72 + halo * 0.52) * uLightIntensities[i] * wrap;
      weightedField += uLightColors[i] * contribution;
      totalWeight += contribution;
      if (contribution > dominantContribution) {
        dominantContribution = contribution;
        dominantColor = uLightColors[i];
      }
    }

    vec3 averageColor = weightedField / max(totalWeight, 0.0001);
    float averageLuma = dot(averageColor, vec3(0.299, 0.587, 0.114));
    vec3 fieldColor = clamp(mix(vec3(averageLuma), averageColor, 1.35), 0.0, 1.0);
    if (uBreath.a == 0.) fieldColor = mix(fieldColor, dominantColor, clamp(0.28 + dominantContribution * 0.46, 0.28, 0.68));
    float fieldAmount = min(0.92, 1.0 - exp(-totalWeight * (1.9 + uIntensity * 0.58)));
    vec3 interactionDelta = warpedPosition - uInteractionPosition;
    float interactionDistance = dot(interactionDelta, interactionDelta);
    float closeness = smoothstep(0.18, 0.82, uInteractionStrength);
    float interactionCoreRadius = mix(0.68, 0.3, closeness);
    float interactionHaloRadius = mix(1.46, 0.86, closeness);
    float interactionHalo = exp(-interactionDistance / (2.0 * interactionHaloRadius * interactionHaloRadius));
    float interactionCore = exp(-interactionDistance / (2.0 * interactionCoreRadius * interactionCoreRadius));
    float interactionAmount = (interactionHalo * mix(0.23, 0.34, closeness) + interactionCore * mix(0.32, 0.62, closeness)) * uInteractionStrength;
    float interactionMix = clamp(interactionAmount * (0.88 + uIntensity * 0.32), 0.0, 0.86);
    fieldColor = mix(fieldColor, uInteractionColor, interactionMix);
    fieldAmount = min(0.98, fieldAmount + interactionAmount * 0.42);

    vec3 viewDirection = normalize(vViewPosition);
    float edgeLight = pow(1.0 - max(dot(normalize(vLocalNormal), normalize(vec3(-0.1, 0.48, 0.86))), 0.0), 1.65);
    float grain = (microGrain - 0.5) * uGrain;
    vec3 atmosphere = mix(uBaseColor, uAtmosphereColor, uAtmosphereStrength * (0.5 + lowFrequency * 0.25));
    vec3 surfaceColor = atmosphere * (diffuse * 0.92 + (lowFrequency - 0.5) * 0.055 + edgeLight * 0.035);
    float fieldBlend = clamp(fieldAmount * (0.9 + uIntensity * 0.2), 0.0, 0.94);
    vec3 shell = vec3(0.86, 0.82, 0.76) * (0.88 + diffuse * 0.12);
    float opticalMix = clamp(0.42 + fieldAmount * 0.55, 0.42, 0.96);
    vec3 localFieldColor = clamp(weightedField * (0.9 + uIntensity * 0.4) + fieldColor * 0.5 + uInteractionColor * interactionAmount * 0.5, 0.0, 1.0);
    vec3 color = mix(surfaceColor * 1.04, localFieldColor, opticalMix);
    color = mix(color, mix(surfaceColor * 0.96, fieldColor, fieldBlend), 0.1 + fieldAmount * 0.08);
    color = mix(color, shell, 0.055 + edgeLight * 0.055);
    float sideFace = smoothstep(0.24, 0.92, max(n.x, 0.0));
    float topFace = smoothstep(0.24, 0.92, max(n.y, 0.0));
    color *= mix(vec3(1.0), vec3(0.84, 0.85, 0.86), sideFace);
    color *= mix(vec3(1.0), vec3(1.045, 1.025, 0.99), topFace);
    color += fieldColor * min(0.11, totalWeight * 0.15);
    color += clamp(weightedField * (0.14 + uIntensity * 0.1), 0.0, 0.28);
    color += fieldColor * 0.065 * mediumNoise;
    color += uInteractionColor * (interactionCore * 0.32 + interactionHalo * 0.065) * uInteractionStrength;
    color += vec3(grain);
    // The living core sits beneath the surface. Its falloff uses the
    // distance to the finger in box space, even when the shell rotates.
    if (uBreath.a > 0.) {
      // Light transmitted through the milky shell. Use the same four emitters
      // as the selected cover, so each cover keeps its own palette.
      float face = max(0., n.z);
      float diffuseGlow = 1. - exp(-3.4 * totalWeight);
      vec3 pigment = mix(fieldColor, averageColor, .17);
      color = mix(color, .155 + pigment * .96, diffuseGlow * .52);
      color += weightedField * .46;
      color *= .69 + .31 * face;
      // A soft rim catches the room light along the bevel.
      color += vec3(.065,.057,.052) * smoothstep(.09,.56,edgeLight);
      float pool = exp(-interactionDistance / .36);
      color += uBreath.rgb * uBreath.a * (pool * 1.32 + interactionCore * .52 + interactionHalo * .37);
      color += uBreath.a * vec3(.78,.67,.46) * pool * pool;
    }
    color += vec3(0.012, 0.01, 0.008) * (1.0 - max(dot(viewDirection, normalize(vLocalNormal)), 0.0));
    if (uDebugReveal > 0.5) {
      vec3 debugField = clamp(weightedField * (0.55 + uIntensity * 0.3) + fieldColor * (0.38 + fieldAmount * 0.8) + uInteractionColor * interactionAmount * 1.35, 0.0, 1.0);
      color = debugField;
    }
    gl_FragColor = vec4(color, 1.0);
    if (uBreath.a == 0.) {
      #include <tonemapping_fragment>
    } else {
      // A gentle highlight roll-off preserves the hue of the frosted diffuser.
      vec3 c = max(vec3(0.), color - .56);
      gl_FragColor.rgb = min(vec3(.56),color) + .46 * (1. - exp(-2.25 * c));
    }
    #include <colorspace_fragment>
  }
`;

function createLightStyle(preset) {
  return {
    id: preset.id,
    atmosphereColor: new THREE.Color(preset.colors.core),
    colors: preset.colors.blobs.map(color => new THREE.Color(color)),
    intensities: preset.blobMotions.map((blob, index) => preset.optical.intensity * (0.76 + blob.scale * 0.16) * (index === 0 ? 1 : 0.9)),
    radii: preset.blobMotions.map(blob => preset.optical.radius * (0.68 + blob.scale * 0.18)),
    motion: { ...preset.motion },
    optical: { ...preset.optical },
    blobs: preset.blobMotions.map(blob => ({ ...blob })),
  };
}

function cloneLightStyle(style) {
  return {
    id: style.id,
    atmosphereColor: style.atmosphereColor.clone(),
    colors: style.colors.map(color => color.clone()),
    intensities: [...style.intensities],
    radii: [...style.radii],
    motion: { ...style.motion },
    optical: { ...style.optical },
    blobs: style.blobs.map(blob => ({ ...blob })),
  };
}

function blendLightStyle(from, to, amount, target) {
  target.id = to.id;
  target.atmosphereColor.copy(from.atmosphereColor).lerp(to.atmosphereColor, amount);
  for (let index = 0; index < 4; index += 1) {
    target.colors[index].copy(from.colors[index]).lerp(to.colors[index], amount);
    target.intensities[index] = THREE.MathUtils.lerp(from.intensities[index], to.intensities[index], amount);
    target.radii[index] = THREE.MathUtils.lerp(from.radii[index], to.radii[index], amount);
    target.blobs[index].u = THREE.MathUtils.lerp(from.blobs[index].u, to.blobs[index].u, amount);
    target.blobs[index].v = THREE.MathUtils.lerp(from.blobs[index].v, to.blobs[index].v, amount);
    target.blobs[index].depth = THREE.MathUtils.lerp(from.blobs[index].depth, to.blobs[index].depth, amount);
    target.blobs[index].driftX = THREE.MathUtils.lerp(from.blobs[index].driftX, to.blobs[index].driftX, amount);
    target.blobs[index].driftY = THREE.MathUtils.lerp(from.blobs[index].driftY, to.blobs[index].driftY, amount);
    target.blobs[index].scale = THREE.MathUtils.lerp(from.blobs[index].scale, to.blobs[index].scale, amount);
    target.blobs[index].speed = THREE.MathUtils.lerp(from.blobs[index].speed, to.blobs[index].speed, amount);
  }
  Object.keys(target.motion).forEach(key => { target.motion[key] = THREE.MathUtils.lerp(from.motion[key], to.motion[key], amount); });
  Object.keys(target.optical).forEach(key => { target.optical[key] = THREE.MathUtils.lerp(from.optical[key], to.optical[key], amount); });
}

function createBoxMaterial(baseColor, objectOffset, lightField) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseColor) },
      uAtmosphereColor: lightField.uAtmosphereColor,
      uAtmosphereStrength: lightField.uAtmosphereStrength,
      uObjectOffset: { value: objectOffset },
      uTime: lightField.uTime,
      uLightPositions: lightField.uLightPositions,
      uLightColors: lightField.uLightColors,
      uLightIntensities: lightField.uLightIntensities,
      uLightRadii: lightField.uLightRadii,
      uIntensity: lightField.uIntensity,
      uSoftness: lightField.uSoftness,
      uGrain: lightField.uGrain,
      uEdgeDiffusion: lightField.uEdgeDiffusion,
      uInteractionPosition: lightField.uInteractionPosition,
      uInteractionColor: lightField.uInteractionColor,
      uInteractionStrength: lightField.uInteractionStrength,
      uBreath: lightField.uBreath,
      uDebugReveal: lightField.uDebugReveal,
    },
    vertexShader: BOX_VERTEX_SHADER,
    fragmentShader: BOX_FRAGMENT_SHADER,
  });
}

export function UnknownBoxScene({ feedback, onTouch, activePresetId, previewPresetId, pace = 1.62, session, fallback }) {
  const mountRef = useRef(null);
  const debugPanelRef = useRef(null);
  const feedbackRef = useRef(feedback);
  const tempo = useRef(1.62);
  useEffect(() => { tempo.current = pace; }, [pace]);
  const touchRef = useRef(onTouch);
  const [failed, setFailed] = useState(false);
  const styleRef = useRef(createLightStyle(getLightPreset(activePresetId || DEFAULT_LIGHT_PRESET_ID)));
  const transitionRef = useRef(null);
  const debugEnabled = import.meta.env.DEV && new URLSearchParams(window.location.search).get('lightDebug') === '1';
  const debugFieldOnly = debugEnabled && new URLSearchParams(window.location.search).get('lightDebugField') === '1';

  useEffect(() => { feedbackRef.current = feedback; }, [feedback]);
  useEffect(() => { touchRef.current = onTouch; }, [onTouch]);
  useEffect(() => {
    const target = createLightStyle(getLightPreset(previewPresetId || activePresetId || DEFAULT_LIGHT_PRESET_ID));
    const from = cloneLightStyle(styleRef.current);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    transitionRef.current = { from, to: target, elapsed: 0, duration: reduced ? 0 : 1.55 };
  }, [activePresetId, previewPresetId]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;
    let renderer;
    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const cameraTarget = new THREE.Vector3(0, 0.16, 0);
      // Keep the broad interactive face nearly frontal, with only a slight top view.
      const cameraDirection = new THREE.Vector3(0.65, 1.42, 8.3).normalize();
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.debug.checkShaderErrors = import.meta.env.DEV;
      mount.appendChild(renderer.domElement);

      const stage = new THREE.Group();
      scene.add(stage);
      const lightPositions = Array.from({ length: 4 }, () => new THREE.Vector3());
      const lightColors = Array.from({ length: 4 }, () => new THREE.Vector3());
      const lightField = {
        uTime: { value: 0 },
        uAtmosphereColor: { value: new THREE.Color() },
        uAtmosphereStrength: { value: 0.12 },
        uLightPositions: { value: lightPositions },
        uLightColors: { value: lightColors },
        uLightIntensities: { value: [0, 0, 0, 0] },
        uLightRadii: { value: [1, 1, 1, 1] },
        uIntensity: { value: 0.7 },
        uSoftness: { value: 0.8 },
        uGrain: { value: 0.018 },
        uEdgeDiffusion: { value: 0.46 },
        uInteractionPosition: { value: new THREE.Vector3(0.08, 0.05, 0.54) },
        uInteractionColor: { value: new THREE.Color('#e5b8bc') },
        uInteractionStrength: { value: 0.2 },
        uBreath: { value: new THREE.Vector4(0, 0, 0, 0) },
        uDebugReveal: { value: debugFieldOnly ? 1 : 0 },
      };
      const boxOffset = new THREE.Vector3(0, 0, 0);
      const boxMaterial = createBoxMaterial('#F1EAE1', boxOffset, lightField);
      const box = new THREE.Mesh(new RoundedBoxGeometry(3.8, 3.35, 2.45, 18, 0.4), boxMaterial);
      box.position.set(0, 0.04, 0);
      // Keep the approved geometry; give the hero object a little more visual presence.
      box.scale.setScalar(1.12);
      box.userData.kind = 'box';
      stage.add(box);
      stage.updateMatrixWorld(true);

      const debugCoreMarker = debugEnabled ? new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 16, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthTest: false, depthWrite: false }),
      ) : null;
      const debugHaloMarker = debugEnabled ? new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, depthTest: false, depthWrite: false, wireframe: true }),
      ) : null;
      const debugHitMarker = debugEnabled ? new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 14, 8),
        new THREE.MeshBasicMaterial({ color: 0x62b48c, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }),
      ) : null;
      if (debugCoreMarker && debugHaloMarker && debugHitMarker) {
        debugCoreMarker.renderOrder = 100;
        debugHaloMarker.renderOrder = 99;
        debugHitMarker.renderOrder = 101;
        debugCoreMarker.visible = false;
        debugHaloMarker.visible = false;
        debugHitMarker.visible = false;
        stage.add(debugCoreMarker, debugHaloMarker, debugHitMarker);
      }

      const shadowMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {},
        vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `varying vec2 vUv; void main(){float d=distance(vUv,vec2(.5)); float a=smoothstep(.52,.05,d)*.16; gl_FragColor=vec4(.23,.21,.19,a);}`,
      });
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 1.7), shadowMaterial);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(0, -1.5, 0.1);
      stage.add(shadow);

      const glowMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color('#e7aa88') }, uStrength: { value: 0.12 } },
        vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv; void main(){float d=distance(vUv,vec2(.5)); float a=smoothstep(.5,.02,d)*uStrength; gl_FragColor=vec4(uColor,a);}`,
      });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.95, 1.55), glowMaterial);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(0, -1.49, 0.08);
      stage.add(glow);

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const interactionTarget = new THREE.Vector3(0.08, 0.05, 0.54);
      const interactionPosition = interactionTarget.clone();
      const interactionVelocity = new THREE.Vector3();
      let observedFeedbackStamp = feedbackRef.current.stamp;
      const localPoint = new THREE.Vector3();
      const localNormal = new THREE.Vector3(0, 0, 1);
      const boxHalfExtents = new THREE.Vector3(1.9, 1.675, 1.225);
      const pointerState = {
        isOverBox: false,
        isPressed: false,
        isDragging: false,
        pressedOnBox: false,
        inputKind: 'mouse',
        gestureMode: 'idle',
        pointerId: null,
        hasRaycastHit: false,
        lastHitPoint: new THREE.Vector3(0.08, 0.05, 0.54),
        lastMoveAt: 0,
      };
      const targetWithDrift = new THREE.Vector3();
      const restingLight = new THREE.Vector3();
      const rotationTarget = session ? new THREE.Vector2(.115, -.193) : new THREE.Vector2(0, 0);
      const rotationPosition = rotationTarget.clone();
      const dragStartClient = new THREE.Vector2();
      const dragStartRotation = new THREE.Vector2();
      let leaveTimer = 0;
      let holdTimer = 0;
      let holding = false;
      const releaseHold = (cancelled = false) => {
        window.clearTimeout(holdTimer);
        if (holding) session.release(cancelled);
        holding = false;
      };
      let pointerProximity = 0;
      let hoverAmount = 0;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const pointerToBox = event => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObject(box, false);
        pointerState.lastMoveAt = performance.now();
        pointerState.hasRaycastHit = hits.length > 0;
        if (!hits.length) {
          pointerProximity = 0;
          if (pointerState.isOverBox) {
            window.clearTimeout(leaveTimer);
            leaveTimer = window.setTimeout(() => { pointerState.isOverBox = false; }, 420);
          }
          return false;
        }

        window.clearTimeout(leaveTimer);
        const hit = hits[0];
        box.worldToLocal(localPoint.copy(hit.point));
        if (hit.face?.normal) localNormal.copy(hit.face.normal).normalize();
        else localNormal.copy(localPoint).normalize();
        // Keep the virtual source just inside the surface that was actually hit.
        // All five consumers now share box-local coordinates: raycast, target,
        // animated blobs, and the fragment shader's vLocalPosition.
        interactionTarget.copy(localPoint).addScaledVector(localNormal, -0.14);
        interactionTarget.x = THREE.MathUtils.clamp(interactionTarget.x, -boxHalfExtents.x + 0.08, boxHalfExtents.x - 0.08);
        interactionTarget.y = THREE.MathUtils.clamp(interactionTarget.y, -boxHalfExtents.y + 0.08, boxHalfExtents.y - 0.08);
        interactionTarget.z = THREE.MathUtils.clamp(interactionTarget.z, -boxHalfExtents.z + 0.08, boxHalfExtents.z - 0.08);
        pointerState.lastHitPoint.copy(localPoint);
        pointerState.isOverBox = true;
        pointerProximity = 1;
        return true;
      };
      const onPointerEnter = event => {
        if (event.pointerType !== 'touch') pointerToBox(event);
      };
      const onPointerMove = event => {
        if (pointerState.isPressed && event.pointerId !== pointerState.pointerId) return;
        if (event.pointerType === 'touch' && !pointerState.isPressed) return;
        window.clearTimeout(leaveTimer);
        if (pointerState.isPressed) {
          const rect = renderer.domElement.getBoundingClientRect();
          const deltaX = event.clientX - dragStartClient.x;
          const deltaY = event.clientY - dragStartClient.y;
          if (holding) {
            if (pointerToBox(event) && Math.hypot(deltaX,deltaY) > 23) session.stroke();
            return;
          }
          if (Math.hypot(deltaX, deltaY) > 7) window.clearTimeout(holdTimer);
          if (pointerState.inputKind === 'touch' && pointerState.gestureMode === 'pending' && Math.hypot(deltaX, deltaY) > 7) {
            if (Math.abs(deltaY) >= Math.abs(deltaX)) {
              pointerState.gestureMode = 'scroll';
              pointerState.isPressed = false;
              pointerState.pressedOnBox = false;
              onPointerLeave();
              return;
            }
            pointerState.gestureMode = pointerState.pressedOnBox ? 'drag' : 'other';
            if (pointerState.gestureMode === 'drag') {
              pointerState.isDragging = true;
              renderer.domElement.setPointerCapture?.(event.pointerId);
            }
          } else if (pointerState.inputKind !== 'touch' && !pointerState.isDragging && Math.hypot(deltaX, deltaY) > 5) {
            pointerState.isDragging = true;
            window.clearTimeout(holdTimer);
          }
          if (pointerState.gestureMode === 'scroll') return;
          pointerToBox(event);
          if (pointerState.isDragging && pointerState.pressedOnBox) {
            rotationTarget.y = THREE.MathUtils.clamp(dragStartRotation.y + (deltaX / rect.width) * 1.25, -0.72, 0.72);
            rotationTarget.x = THREE.MathUtils.clamp(dragStartRotation.x - (deltaY / rect.height) * 0.58, -0.32, 0.32);
          }
          return;
        }
        pointerToBox(event);
      };
      const onPointerLeave = () => {
        pointerProximity = 0;
        pointerState.hasRaycastHit = false;
        window.clearTimeout(leaveTimer);
        leaveTimer = window.setTimeout(() => { pointerState.isOverBox = false; }, 420);
      };
      const onPointerDown = event => {
        if (pointerState.isPressed || (event.button !== undefined && event.button !== 0)) return;
        pointerState.isPressed = true;
        pointerState.isDragging = false;
        pointerState.inputKind = event.pointerType === 'touch' ? 'touch' : 'mouse';
        pointerState.gestureMode = pointerState.inputKind === 'touch' ? 'pending' : 'mouse';
        pointerState.pointerId = event.pointerId;
        pointerState.pressedOnBox = pointerToBox(event);
        if (session && pointerState.pressedOnBox) {
          holdTimer = window.setTimeout(() => {
            if (!pointerState.isPressed || pointerState.isDragging) return;
            holding = true;
            session.hold();
          }, 430);
        }
        dragStartClient.set(event.clientX, event.clientY);
        dragStartRotation.copy(rotationTarget);
        if (pointerState.inputKind !== 'touch') renderer.domElement.setPointerCapture?.(event.pointerId);
      };
      const onPointerUp = event => {
        if (event.pointerId !== pointerState.pointerId) return;
        const wasHeld = holding;
        releaseHold();
        const touchMoved = pointerState.inputKind === 'touch'
          && Math.hypot(event.clientX - dragStartClient.x, event.clientY - dragStartClient.y) > 7;
        const wasTap = pointerState.gestureMode !== 'scroll'
          && !touchMoved
          && pointerState.pressedOnBox
          && !pointerState.isDragging
          && pointerToBox(event);
        const capturedPointerId = pointerState.pointerId;
        pointerState.isPressed = false;
        pointerState.isDragging = false;
        pointerState.pressedOnBox = false;
        pointerState.gestureMode = 'idle';
        pointerState.pointerId = null;
        if (capturedPointerId !== null && renderer.domElement.hasPointerCapture?.(capturedPointerId)) {
          renderer.domElement.releasePointerCapture(capturedPointerId);
        }
        if (touchMoved && pointerState.inputKind === 'touch') onPointerLeave();
        if (wasTap && !wasHeld) touchRef.current();
      };
      const onPointerCancel = event => {
        if (event.pointerId !== pointerState.pointerId) return;
        releaseHold(true);
        const wasTouch = pointerState.inputKind === 'touch';
        const capturedPointerId = pointerState.pointerId;
        pointerState.isPressed = false;
        pointerState.isDragging = false;
        pointerState.pressedOnBox = false;
        pointerState.gestureMode = 'idle';
        pointerState.pointerId = null;
        if (capturedPointerId !== null && renderer.domElement.hasPointerCapture?.(capturedPointerId)) {
          renderer.domElement.releasePointerCapture(capturedPointerId);
        }
        if (wasTouch) onPointerLeave();
      };
      renderer.domElement.addEventListener('pointerenter', onPointerEnter);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerleave', onPointerLeave);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerCancel);
      renderer.domElement.addEventListener('lostpointercapture', onPointerCancel);

      let raf = 0;
      const timer = new THREE.Timer();
      let breathPhase = 0;
      const animate = () => {
        timer.update();
        const delta = Math.min(timer.getDelta(), 0.04);
        const elapsed = timer.getElapsed();
        const styleTransition = transitionRef.current;
        if (styleTransition) {
          styleTransition.elapsed += delta;
          const raw = styleTransition.duration === 0 ? 1 : Math.min(styleTransition.elapsed / styleTransition.duration, 1);
          const eased = raw * raw * (3 - 2 * raw);
          blendLightStyle(styleTransition.from, styleTransition.to, eased, styleRef.current);
          if (raw >= 1) transitionRef.current = null;
        }
        const style = styleRef.current;
        const motion = style.motion;
        const cycleTime = elapsed * ((Math.PI * 2) / Math.max(motion.cycle, 1)) * (reducedMotion ? 0 : motion.speed);
        const feedbackAge = (Date.now() - feedbackRef.current.stamp) / 1000;
        const interactionType = feedbackRef.current.type;
        if (feedbackRef.current.stamp !== observedFeedbackStamp) {
          observedFeedbackStamp = feedbackRef.current.stamp;
          if (!pointerState.hasRaycastHit) {
            const focus = {
              knock: [0, 0, 0.62], wait: [-0.42, 0.34, 0.52], touch: [0.4, -0.2, 0.66],
              listen: [0.02, 0.42, 0.46], feed: [0, -0.28, 0.68], reply: [0, 0.04, 0.58],
            }[interactionType];
            if (focus) interactionTarget.set(...focus);
            pointerProximity = Math.max(pointerProximity, 0.56);
          }
        }
        const recentlyApproached = pointerState.isOverBox;
        const hoverTarget = recentlyApproached ? 1 : 0;
        hoverAmount = THREE.MathUtils.damp(hoverAmount, hoverTarget, recentlyApproached ? 8 : 4.5, delta);
        const knockCollapse = feedbackRef.current.type === 'knock' ? Math.max(0, 1 - Math.abs(feedbackAge - 0.28) / 0.52) : 0;
        for (let index = 0; index < 4; index += 1) {
          const blob = style.blobs[index];
          const phase = cycleTime * blob.speed + blob.phase;
          const turbulence = motion.turbulence;
          const driftX = Math.sin(phase * 1.07 + index * 0.7) * blob.driftX * (1 + turbulence * 0.4);
          const driftY = Math.cos(phase * 0.83 + index * 0.42) * blob.driftY * (1 + turbulence * 0.3);
          const flow = Math.sin(cycleTime * 0.43 + blob.phase * 1.7) * turbulence * 0.08;
          lightPositions[index].set((blob.u - 0.5) * 2.62 + driftX + flow, (blob.v - 0.5) * 2.52 + driftY, -0.08 + blob.depth * 0.84 + Math.sin(phase * 0.62) * turbulence * 0.1);
          if (session) lightPositions[index].z += .56;
          if (index === 0) lightPositions[index].lerp(interactionPosition, THREE.MathUtils.clamp(motion.followStrength * (0.3 + hoverAmount * 0.32), 0, 0.62));
          if (feedbackRef.current.type === 'knock' && feedbackAge > 0.78) lightPositions[index].x += (index === 0 ? -1 : 0.35) * Math.min((feedbackAge - 0.78) * 0.38, 0.36);
          lightColors[index].set(style.colors[index].r, style.colors[index].g, style.colors[index].b);
          lightField.uLightIntensities.value[index] = style.intensities[index] * (0.94 + Math.sin(phase * 0.5) * motion.breathing * 0.08) * (1 - knockCollapse * 0.72);
          lightField.uLightRadii.value[index] = style.radii[index] * (1 + Math.sin(phase * 0.38) * motion.breathing * 0.08) * (1 - knockCollapse * 0.3);
        }

        targetWithDrift.copy(interactionTarget);
        if (!recentlyApproached) {
          if (!reducedMotion) {
            targetWithDrift.x += Math.sin(elapsed * 0.34 * motion.speed) * motion.drift * 0.45;
            targetWithDrift.y += Math.cos(elapsed * 0.26 * motion.speed) * motion.drift * 0.28;
            targetWithDrift.z += Math.sin(elapsed * 0.2 * motion.speed) * motion.drift * 0.2;
          }
        }
        if (session && !recentlyApproached && !holding) {
          const settle = Math.min(1, Math.max(0, (feedbackAge - 1.45) / 2.4));
          const clock = reducedMotion ? 0 : elapsed * motion.speed;
          targetWithDrift.lerp(restingLight.set(
            Math.sin(clock * .6) * .46 - .16,
            Math.cos(clock * .86) * .26 + .1,
            .99 + .055 * Math.sin(clock * 1.42)
          ), settle);
        }
        const stiffness = (holding ? 180 : 70) * Math.max(0.42, motion.followStrength);
        const damping = 2 * 0.86 * Math.sqrt(stiffness);
        interactionVelocity.addScaledVector(targetWithDrift.sub(interactionPosition), stiffness * delta);
        interactionVelocity.multiplyScalar(Math.exp(-damping * delta));
        interactionPosition.addScaledVector(interactionVelocity, delta);
        const responseShape = {
          knock: [0.68, 1.02, 0.88], wait: [0.16, 1.38, 0.62], touch: [0.1, 0.82, 0.96],
          stroke: [.04, .8, .78], listen: [0.14, 1.28, 0.76], feed: [0.08, 1.12, 0.92], reply: [motion.responseDelay, 1.08, 0.58],
        }[interactionType] || [motion.responseDelay, 1.15, 0.48];
        const responseProgress = feedbackAge > responseShape[0] ? Math.min((feedbackAge - responseShape[0]) / responseShape[1], 1) : 0;
        const responsePulse = Math.sin(responseProgress * Math.PI);
        const approachStrength = hoverAmount * (0.32 + pointerProximity * 0.42);
        lightField.uInteractionPosition.value.copy(interactionPosition);
        lightField.uInteractionColor.value.copy(style.colors[0]);
        lightField.uInteractionStrength.value = THREE.MathUtils.clamp(approachStrength + responsePulse * responseShape[2] + (interactionType === 'knock' ? 0.08 : 0), 0, 1.35);
        let lean = 0;
        if (session) {
          const age = Math.max(0, feedbackAge);
          const wave = (life) => age < life ? Math.sin(Math.PI * age/life) : 0;
          const contact = interactionType === 'touch' || interactionType === 'stroke';
          const beat = interactionType === 'knock' || interactionType === 'reply';
          const food = interactionType === 'feed', ear = interactionType === 'listen';
          const rise = food ? wave(1.55) : 0;
          const breath = ear ? wave(2.15) : 0;
          const tap = beat ? wave(interactionType === 'reply' ? .76 : .33) : 0;
          const follow = contact ? (holding ? 1 : wave(1.55)) : 0;
          breathPhase += delta * tempo.current;
          const calm = reducedMotion ? .5 : .5 + .5*Math.sin(breathPhase);
          const strength = .21 + .17*calm + .18*hoverAmount + .61*follow +
            (interactionType === 'reply' ? .88 : .45)*tap + 1.1*rise +
            breath*(.27+.48*Math.sin(age*3.1)**2);
          const core = lightField.uBreath.value;
          if (food) core.set(1,.49,.045,strength);
          else if (ear) core.set(.09,.53,.7,strength);
          else if (contact) core.set(1,.22,.09,strength);
          else if (interactionType === 'reply') core.set(1,.52,.17,strength);
          else core.set(.97,.54,.18,strength);
          if (age > 2.15) {
            const mix = Math.min(1, (age - 2.15) * .9);
            const warmth = style.colors[1];
            core.x += (warmth.r * .68 + .34 - core.x) * mix;
            core.y += (warmth.g * .68 + .24 - core.y) * mix;
            core.z += (warmth.b * .68 + .13 - core.z) * mix;
          }
          if (rise) {
            lightField.uInteractionPosition.value.set(.6*Math.sin(age*3.9), 1.48 - age*1.46, 1.04);
          }
          if (ear && breath && !pointerState.isPressed) {
            lightField.uInteractionPosition.value.set(Math.sin(age*3.1)*.74,.08,1);
          }
          if (!reducedMotion && !pointerState.isDragging) {
            lean = -.014*tap + .034*rise - .015*follow + .007*breath;
            stage.position.y = .014*calm + .032*rise + .032*tap;
          }
        }
        lightField.uAtmosphereColor.value.copy(style.atmosphereColor);
        lightField.uAtmosphereStrength.value = 0.055 + style.optical.intensity * 0.045;
        lightField.uIntensity.value = style.optical.intensity;
        lightField.uSoftness.value = style.optical.softness;
        lightField.uGrain.value = style.optical.grain;
        lightField.uEdgeDiffusion.value = style.optical.edgeDiffusion;
        lightField.uTime.value = reducedMotion ? 0 : elapsed;
        if (debugEnabled) {
          debugCoreMarker.position.copy(interactionPosition);
          debugHaloMarker.position.copy(interactionPosition);
          debugHitMarker.position.copy(pointerState.lastHitPoint);
          debugCoreMarker.visible = true;
          debugHaloMarker.visible = true;
          debugHitMarker.visible = pointerState.hasRaycastHit;
          if (debugPanelRef.current && elapsed - (debugPanelRef.current.dataset.lastPaint || 0) > 0.08) {
            debugPanelRef.current.dataset.lastPaint = String(elapsed);
            debugPanelRef.current.textContent = [
              `Raycast Hit: ${pointerState.hasRaycastHit}`,
              `Pointer Local: ${pointerState.lastHitPoint.x.toFixed(3)} / ${pointerState.lastHitPoint.y.toFixed(3)} / ${pointerState.lastHitPoint.z.toFixed(3)}`,
              `Light Target: ${interactionTarget.x.toFixed(3)} / ${interactionTarget.y.toFixed(3)} / ${interactionTarget.z.toFixed(3)}`,
              `Light Current: ${interactionPosition.x.toFixed(3)} / ${interactionPosition.y.toFixed(3)} / ${interactionPosition.z.toFixed(3)}`,
              `Interaction Strength: ${lightField.uInteractionStrength.value.toFixed(3)}`,
              `Light Radius: ${lightField.uLightRadii.value[0].toFixed(3)}`,
              `Light Intensity: ${lightField.uLightIntensities.value[0].toFixed(3)}`,
              `Animation Time: ${lightField.uTime.value.toFixed(2)}`,
              `WebGL: ${renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1'} / programs ${renderer.info.programs.length}`,
            ].join('\n');
          }
        }
        if (reducedMotion) {
          // Direct manipulation remains available when decorative motion is reduced.
          rotationPosition.copy(rotationTarget);
        } else {
          rotationPosition.x = THREE.MathUtils.lerp(rotationPosition.x, rotationTarget.x, 1 - Math.exp(-4.8 * delta));
          rotationPosition.y = THREE.MathUtils.lerp(rotationPosition.y, rotationTarget.y, 1 - Math.exp(-4.8 * delta));
        }
        stage.rotation.x = rotationPosition.x + lean;
        stage.rotation.y = rotationPosition.y;
        // Leave room for the diagonal silhouette during a drag.
        if (session) {
          const tilt = Math.max(0, Math.abs(rotationPosition.x) - .1);
          const turn = Math.max(0, Math.abs(rotationPosition.y) - .16);
          stage.scale.setScalar(1 - tilt * .32 - turn * .12);
        }
        glowMaterial.uniforms.uColor.value.copy(style.colors[0]);
        glowMaterial.uniforms.uStrength.value = 0.06 + style.optical.intensity * 0.06;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(animate);
      };
      animate();

      const onResize = () => {
        renderer.setSize(mount.clientWidth, mount.clientHeight);
        const aspect = mount.clientWidth / Math.max(mount.clientHeight, 1);
        camera.aspect = Math.max(aspect, 0.1);
        const compactDesktopColumn = window.innerWidth > 700 && window.innerWidth <= 1100 && aspect < 1.45;
        const compactMobileStage = window.innerWidth <= 700 && aspect < 1.45;
        cameraTarget.x = compactMobileStage ? 0.18 : 0;
        cameraTarget.y = compactDesktopColumn ? -0.82 : 0.16;
        // Keep a consistent world-space framing while allowing the near face to
        // read slightly larger than the far edges, as it would in a real view.
        const viewHeight = compactDesktopColumn ? 6.2 : compactMobileStage ? 6.2 : aspect > 1.7 ? 4.7 : aspect < 1.45 ? 5.1 : 4.7;
        // The journal has a narrower column than the course page. Fit the
        // same frontal face and keep enough room to drag it on a small phone.
        const framing = session ? Math.max(4.85, 5.52 / camera.aspect) : viewHeight;
        if (session) cameraTarget.set(0, .045, 0);
        const distance = framing / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
        camera.position.copy(cameraTarget).addScaledVector(cameraDirection, distance);
        camera.lookAt(cameraTarget);
        camera.updateProjectionMatrix();
      };
      window.addEventListener('resize', onResize);
      onResize();
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(leaveTimer);
        window.removeEventListener('resize', onResize);
        renderer.domElement.removeEventListener('pointerenter', onPointerEnter);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
        renderer.domElement.removeEventListener('lostpointercapture', onPointerCancel);
        window.clearTimeout(holdTimer);
        box.geometry.dispose();
        shadow.geometry.dispose();
        glow.geometry.dispose();
        timer.dispose();
        boxMaterial.dispose();
        debugCoreMarker?.geometry.dispose();
        debugCoreMarker?.material.dispose();
        debugHaloMarker?.geometry.dispose();
        debugHaloMarker?.material.dispose();
        debugHitMarker?.geometry.dispose();
        debugHitMarker?.material.dispose();
        shadowMaterial.dispose();
        glowMaterial.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      };
    } catch (error) {
      console.warn('Three.js scene unavailable', error);
      setFailed(true);
      return undefined;
    }
  }, []);

  if (failed) {
    if (fallback) return fallback;
    return <div className="scene-fallback"><div className="fallback-box" aria-hidden="true"></div><span>当前设备不支持 WebGL，已切换为纯 CSS 盒体预览</span></div>;
  }
  return <div className="scene-host" ref={mountRef} {...(session && {
    role: 'button', tabIndex: 0, 'aria-label': '轻敲方盒', 'aria-describedby': 'guide',
    onKeyDown: event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) onTouch();
    },
    onClick: event => { if (event.detail === 0) onTouch(); },
    onContextMenu: event => event.preventDefault(),
  })}>{debugEnabled && <pre className="light-debug-panel" ref={debugPanelRef} />}</div>;
}
