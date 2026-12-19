import React, { useLayoutEffect, useRef } from 'react';
import { getLightPreset } from './lightPresets.js';
import { createRenderer } from './cubeSurface.js';

const { min, max, sin, cos, exp, abs } = Math;
const clamp = (x, low, high) => max(low, min(high, x));

// Per-field colour correction relative to the original amber diffuser.
const warmth = {
  'soft-signal': [0, 0, 0],
  'indie-builders': [-5, -14, -27],
  'quiet-current': [-99, -9, 84],
  'green-room': [-68, 3, 25],
  'late-night': [-43, -49, 85],
  'public-fire': [6, -48, -15],
};

const phases = {
  // Strength of attraction to the hand, radiance, approach time in seconds.
  idle:     [0, 1, .68],
  tap:      [.24, 1.12, .1],
  pause:    [.25, .66, .14],
  approach: [.89, .99, .23],
  answer:   [1, 1.16, .12],
  hold:     [.98, .88, .24],
  stroke:   [1, 1.14, .12],
  feed:     [.47, 1.32, .21],
  listen:   [.72, .78, .32],
  sleep:    [0, .13, .9],
};

// Project the finger to the nearest visible plane, then pull it beneath
// the diffuser. This also lets the light pass around the cube's side.
function underHand(point, yaw, elevation) {
  const x = ((point?.x ?? .5)-.5)*3.95;
  const y = (.493-(point?.y ?? .5))*3.95/1.13;
  const ax = sin(yaw), az = cos(yaw), by = sin(elevation), bz = cos(elevation);
  const u = x*az - y*ax*by, v = y*bz, w = -x*ax - y*az*by;
  const t = min((1-u)/(ax*bz), (1-v)/by, (1-w)/(az*bz));
  return [
    clamp((u+t*ax*bz)*.83, -.83, .83),
    clamp((v+t*by)*.83, -.81, .81),
    clamp((w+t*az*bz)*.83, -.58, .83),
  ];
}

function target(input, time, yaw, elevation, hovered) {
  const { phase, point, night, preset } = input;
  const { motion, optical } = preset;
  const [red, green, blue] = warmth[preset.id] || warmth['soft-signal'];
  const [attraction, power, ease] = phases[phase] || phases.idle;
  const [x, y, z] = underHand(point, yaw, elevation);
  const weight = (phase === 'idle' && hovered ? .14 : attraction) * (.66 + motion.followStrength*.36);
  const drift = motion.drift * (phase === 'sleep' ? .14 : 1);
  const rate = time * motion.speed;
  const restX = .62 + drift*sin(rate*.84);
  const restY = -.52 + drift*.78*sin(rate*1.34);
  const restZ = .64 + drift*.4*sin(rate*.57);
  const breath = .97 + motion.breathing*.27*sin(time*1.52);
  return {
    ease,
    light: {
      x: restX+(x-restX)*weight,
      y: restY+(y-restY)*weight,
      z: restZ+(z-restZ)*weight,
      power: power*breath*optical.intensity/.72,
      radius: optical.radius/1.12,
      night: night ? 1 : 0,
      red, green, blue,
    },
  };
}

export default function Cube({ phase='idle', point, pulse=0, night, preset, tilt }) {
  const canvasRef = useRef(null);
  const inputs = useRef(null);
  const signal = useRef(null);

  useLayoutEffect(() => {
    inputs.current = { phase, point, pulse, night, preset: preset || getLightPreset(), tilt };
    signal.current?.();
  }, [phase, point, pulse, night, preset, tilt]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let worker, buffer, renderHere;
    let raf, busy = false, onscreen = true, dirty = true;
    let clock = 0, lastFrame = 0, lastChange = 0, lastPulse = -1000;
    let sequence = inputs.current.pulse;
    let yaw = .406, elevation = .226, light;
    let fullWidth = 640;

    function present({ width, height, pixels }) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.putImageData(new ImageData(pixels, width, height), 0, 0);
      buffer = pixels.buffer;
      busy = false;
    }

    function fallback() {
      worker?.terminate();
      worker = null;
      busy = false;
      renderHere = createRenderer();
      wake();
    }

    // Show a small first pass before the worker module has downloaded.
    const initial = target(inputs.current, 0, yaw, elevation, false);
    present(createRenderer()({ width: 240, yaw, elevation, light: initial.light }));

    // Exactly one frame is ever in flight. Slower devices skip intermediate
    // state instead of queuing stale responses behind the user's gesture.
    try {
      worker = new Worker(new URL('./cube.worker.js', import.meta.url), { type:'module' });
      worker.onmessage = event => present(event.data);
      worker.onerror = fallback;
    } catch {
      fallback();
    }

    function wake() {
      dirty = true;
      if (!raf && onscreen && !document.hidden) raf = requestAnimationFrame(tick);
    }

    function tick(now) {
      raf = 0;
      if (!onscreen || document.hidden) return;
      const calm = reduced.matches;
      const { tilt, pulse: next, phase: current } = inputs.current;
      const resting = current === 'idle' || current === 'sleep';
      if (!calm || dirty || busy) raf = requestAnimationFrame(tick);
      if (busy || (calm && !dirty)) return;
      const active = now-lastChange < 950 || now-lastPulse < 900;
      const limit = active ? 0 : resting ? (current === 'sleep' ? 120 : 42) : 24;
      if (!dirty && now-lastFrame < limit) return;
      const dt = min(.1,(now-lastFrame)/1000);
      lastFrame = now;
      if (dirty) lastChange = now;
      dirty = false;
      if (next !== sequence) {
        lastPulse = now;
        sequence = next;
      }
      if (!calm) clock += dt;
      const response = (now-lastPulse)/1000;
      const kick = calm ? 0 : sin(response*21)*exp(-response*6.8);
      canvas.style.transform = abs(kick) > .001
        ? 'translateY('+(kick*1.8)+'px) rotate('+(kick*.56)+'deg)' : '';
      const wantedYaw = .406 + .38*clamp(tilt?.x || 0, -1, 1);
      const wantedElevation = .226 + .17*clamp(tilt?.y || 0, -1, 1);
      const ease = calm ? 1 : 1-exp(-dt/.075);
      const moving = abs(yaw-wantedYaw)+abs(elevation-wantedElevation) > .003;
      yaw = moving ? yaw+(wantedYaw-yaw)*ease : wantedYaw;
      elevation = moving ? elevation+(wantedElevation-elevation)*ease : wantedElevation;
      const hovered = !calm && canvas.parentElement?.matches(':hover');
      const desired = target(inputs.current, calm ? 0 : clock, yaw, elevation, hovered);
      if (!light || calm) light = desired.light;
      else for (const key of Object.keys(light)) {
        const tau = ['x','y','z','power'].includes(key) ? desired.ease : .27;
        light[key] += (desired.light[key]-light[key])*(1-exp(-dt/tau));
      }
      const glow = calm ? 0 : .4*exp(-response*7);
      const width = moving && !calm ? min(fullWidth,worker ? 355 : 270) : fullWidth;
      const job = { width, yaw, elevation, light: { ...light, power: light.power+glow }, buffer };
      busy = true;
      if (worker) {
        worker.postMessage(job, buffer ? [buffer] : []);
        buffer = undefined;
      } else present(renderHere(job));
    }

    function resize() {
      fullWidth = clamp(Math.round(canvas.clientWidth*max(1.36,window.devicePixelRatio)), 380, worker ? 900 : 660);
      wake();
    }
    const size = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      if (onscreen) wake();
    });
    size.observe(canvas);
    visibility.observe(canvas);
    reduced.addEventListener('change', wake);
    document.addEventListener('visibilitychange', wake);
    signal.current = wake;
    resize();
    return () => {
      signal.current = null;
      document.removeEventListener('visibilitychange', wake);
      reduced.removeEventListener('change', wake);
      size.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(raf);
      if (worker) {
        worker.onmessage = worker.onerror = null;
        worker.terminate();
      }
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" style={{
    position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none',
    transformOrigin:'50% 82%', display:'block',
  }} />;
}
