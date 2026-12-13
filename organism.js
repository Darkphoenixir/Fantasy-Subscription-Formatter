let motionAnimate = null;
import('https://cdn.jsdelivr.net/npm/motion@15.0.2/+esm')
  .then(function (motionModule) { motionAnimate = motionModule.animate || null; })
  .catch(function () { /* Canvas and CSS motion remain available offline. */ });

(function () {
  'use strict';

  const stage = document.getElementById('organism-stage');
  const canvas = document.getElementById('organism-canvas');
  if (!stage || !canvas) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const $ = function (id) { return document.getElementById(id); };
  const TAU = Math.PI * 2;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const smooth = function (a, b, v) {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const ease = function (a, b, dt, k) { return lerp(a, b, 1 - Math.exp(-dt * k)); };
  const random = function (a, b) { return a + Math.random() * (b - a); };
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const palettes = {
    crimson: { hot: '#ff3f5d', bright: '#ff8798', mid: '#b51b3a', deep: '#310b1a', shadow: '#090408', pale: '#f7d9de', mote: '#e84b68' },
    ember: { hot: '#ff8742', bright: '#ffc18b', mid: '#a9471d', deep: '#35180c', shadow: '#090604', pale: '#ffe2c4', mote: '#e58b53' },
    violet: { hot: '#c18bff', bright: '#e2c5ff', mid: '#7137b3', deep: '#211034', shadow: '#07040b', pale: '#f1ddff', mote: '#b77ae8' },
    bone: { hot: '#d8c9c0', bright: '#fff2e7', mid: '#8c7773', deep: '#342c2c', shadow: '#090808', pale: '#fff8ed', mote: '#c5b1aa' }
  };

  const config = {
    palette: 'crimson',
    personality: 'curious',
    motion: 1,
    autoSleep: true
  };

  try {
    const saved = JSON.parse(localStorage.getItem('fantasy-organism-v1') || '{}');
    if (palettes[saved.palette]) config.palette = saved.palette;
    if (['watchful', 'curious', 'gentle'].includes(saved.personality)) config.personality = saved.personality;
    if (Number.isFinite(saved.motion)) config.motion = clamp(saved.motion, .2, 1.5);
    if (typeof saved.autoSleep === 'boolean') config.autoSleep = saved.autoSleep;
  } catch (_) {}

  const state = {
    time: 0,
    mode: 'OBSERVING',
    event: 'AWAITING STIMULUS',
    impression: 'Curious. Patient.',
    modeUntil: 0,
    lastActivity: performance.now(),
    lastPointer: 0,
    lastHud: 0,
    nextSaccade: 1.4,
    blinkAt: 4.2,
    blinkPhase: -1,
    blinkDuration: .24,
    blink: 0,
    gazeX: 0,
    gazeY: 0,
    gazeVX: 0,
    gazeVY: 0,
    targetX: -.04,
    targetY: 0,
    lookX: 0,
    lookY: 0,
    focus: .18,
    arousal: .08,
    input: 0,
    curiosity: .24,
    stimulus: 0,
    pupil: .34,
    sleep: 0,
    squint: 0,
    heart: 0,
    heartPhase: 0,
    glitch: 0,
    charge: 0,
    drag: false,
    forcedSleep: false,
    pointerX: 0,
    pointerY: 0
  };

  let width = 1;
  let height = 1;
  let dpr = 1;
  let frameId = 0;
  let lastFrame = 0;
  let lastHud = 0;
  let lastInputLength = 0;
  let lastEventToken = 0;
  let toastObserver = null;
  let resizeObserver = null;
  const particles = [];
  const waves = [];
  const filaments = [];
  const glyphs = [];
  const stageRect = function () { return stage.getBoundingClientRect(); };

  function saveConfig() {
    try { localStorage.setItem('fantasy-organism-v1', JSON.stringify(config)); } catch (_) {}
  }

  function syncControls() {
    if ($('organism-personality')) $('organism-personality').value = config.personality;
    if ($('organism-palette')) $('organism-palette').value = config.palette;
    if ($('organism-motion')) $('organism-motion').value = String(config.motion);
    if ($('organism-autosleep')) $('organism-autosleep').checked = config.autoSleep;
    stage.dataset.palette = config.palette;
  }

  function resize() {
    const rect = stageRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    buildGlyphs();
  }

  function buildGlyphs() {
    glyphs.length = 0;
    const count = width < 600 ? 42 : 88;
    for (let i = 0; i < count; i++) {
      glyphs.push({
        x: random(0, width),
        y: random(0, height),
        speed: random(2, 10),
        phase: random(0, TAU),
        char: ['.', ':', ';', '+', '*', '/', '∴', '∵', '0', '1'][Math.floor(random(0, 10))],
        size: random(7, 11),
        alpha: random(.07, .24)
      });
    }
    filaments.length = 0;
    for (let i = 0; i < 18; i++) {
      filaments.push({ angle: i / 18 * TAU, phase: random(0, TAU), length: random(.18, .5), width: random(.7, 1.5) });
    }
  }

  function eyeGeometry() {
    const cx = width * .705 + Math.sin(state.time * .72) * 2.8 * config.motion;
    const cy = height * .52 + Math.sin(state.time * .51) * 3.5 * config.motion + state.sleep * 13;
    const rx = Math.min(width * .255, 265);
    const ry = rx * .385;
    const gx = state.gazeX * rx * .32;
    const gy = state.gazeY * ry * .34;
    return { cx: cx, cy: cy, rx: rx, ry: ry, ix: cx + gx, iy: cy + gy, ir: ry * .88 };
  }

  function addWave(x, y, power, kind) {
    if (waves.length > 16) waves.shift();
    waves.push({ x: x, y: y, age: 0, life: 1.35, power: power || 1, kind: kind || 'out' });
  }

  function burst(x, y, amount, power) {
    const total = amount || 22;
    const strength = power || 1;
    for (let i = 0; i < total && particles.length < 180; i++) {
      const angle = random(0, TAU);
      const speed = random(24, 118) * strength;
      const life = random(.45, 1.45);
      particles.push({
        x: x, y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: life, max: life,
        size: random(.7, 2.1),
        char: Math.random() > .68 ? ['+', 'x', '/', '∴'][Math.floor(random(0, 4))] : ''
      });
    }
  }

  function localPoint(event) {
    const rect = stageRect();
    return {
      x: clamp(event.clientX - rect.left, 0, rect.width),
      y: clamp(event.clientY - rect.top, 0, rect.height)
    };
  }

  function lookAt(x, y) {
    const g = eyeGeometry();
    state.targetX = clamp((x - g.cx) / (g.rx * .95), -1, 1);
    state.targetY = clamp((y - g.cy) / (g.ry * 1.6), -.8, .8);
  }

  function lookAtElement(element) {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const stage = stageRect();
    lookAt(rect.left + rect.width / 2 - stage.left, rect.top + rect.height / 2 - stage.top);
  }

  function wake() {
    state.lastActivity = performance.now();
    state.forcedSleep = false;
    state.sleep = Math.min(state.sleep, .45);
    state.stimulus = Math.max(state.stimulus, .2);
    if (state.blinkPhase < 0 && state.sleep > .35) state.blinkAt = state.time + .12;
    stage.classList.remove('is-sleeping');
  }

  function setMode(mode, event, impression, duration) {
    state.mode = mode;
    state.event = event || mode;
    state.impression = impression || 'Observing. Remembering.';
    state.modeUntil = state.time + (duration || 3.2);
    $('organism-mode').textContent = mode;
    $('organism-event').textContent = state.event;
    $('organism-impression').textContent = state.impression;
    const token = ++lastEventToken;
    if (duration !== 0) {
      window.setTimeout(function () {
        if (token !== lastEventToken || state.forcedSleep) return;
        if (state.time >= state.modeUntil) {
          state.mode = 'OBSERVING';
          stage.classList.remove('is-recognized', 'is-thinking');
          state.event = 'VISUAL / MONITORING';
          state.impression = 'Curious. Patient.';
          $('organism-mode').textContent = state.mode;
          $('organism-event').textContent = state.event;
          $('organism-impression').textContent = state.impression;
        }
      }, Math.max(500, (duration || 3.2) * 1000 + 200));
    }
  }

  function stimulate(type, detail) {
    const g = eyeGeometry();
    const center = { x: g.cx, y: g.cy };
    wake();

    stage.classList.remove('is-recognized');
    if (type !== 'thinking') stage.classList.remove('is-thinking');

    if (type === 'curiosity') {
      state.stimulus = Math.max(state.stimulus, .36);
      state.curiosity = Math.max(state.curiosity, .72);
      state.input = Math.max(state.input, .28);
      state.focus = Math.max(state.focus, .46);
      setMode('CURIOUS', 'INPUT / INVESTIGATING', 'Something has arrived.', 2.4);
      if (detail && detail.element) lookAtElement(detail.element);
      burst(center.x, center.y, 4, .35);
    } else if (type === 'thinking') {
      state.stimulus = 1;
      state.charge = 1;
      state.focus = .96;
      state.arousal = .82;
      state.pupil = .19;
      state.squint = .4;
      setMode('PROCESSING', 'PATTERN / SYNTHESIS', 'Hold still. I am reading.', 4);
      stage.classList.add('is-thinking');
      addWave(center.x, center.y, .9, 'in');
      burst(center.x, center.y, 14, .7);
      if (window.gsap && !reducedMotion) {
        window.gsap.fromTo(stage, { '--organism-charge': 0 }, { '--organism-charge': 1, duration: .45, yoyo: true, repeat: 1, ease: 'sine.inOut' });
      }
    } else if (type === 'recognized') {
      const count = detail && Number(detail.count) || 0;
      state.stimulus = 1;
      state.focus = .98;
      state.arousal = .92;
      state.pupil = .38;
      state.squint = .08;
      setMode('RECOGNIZED', 'PATTERN / ACQUIRED', count + ' record' + (count === 1 ? '' : 's') + ' recognized.', 4.4);
      stage.classList.remove('is-thinking');
      stage.classList.add('is-recognized');
      addWave(center.x, center.y, 1.15);
      addWave(center.x, center.y, .65);
      burst(center.x, center.y, Math.min(46, 18 + count), 1.05);
      blink(true);
      if (window.gsap && !reducedMotion) {
        window.gsap.fromTo(stage, { boxShadow: '0 0 0 rgba(255,50,85,0)' }, { boxShadow: '0 0 55px rgba(255,50,85,.24)', duration: .28, yoyo: true, repeat: 1, ease: 'sine.inOut' });
      }
    } else if (type === 'uncertain') {
      state.stimulus = .82;
      state.glitch = .6;
      state.focus = .64;
      state.pupil = .24;
      setMode('UNCERTAIN', 'SIGNAL / INCOMPLETE', 'I found fragments. Not enough to assume.', 4);
      stage.classList.remove('is-thinking');
      addWave(center.x, center.y, .8, 'in');
      burst(center.x, center.y, 12, .55);
      if (window.gsap && !reducedMotion) window.gsap.fromTo(stage, { x: 0 }, { x: -3, duration: .045, repeat: 5, yoyo: true, clearProps: 'x' });
    } else if (type === 'copy') {
      state.stimulus = .62;
      setMode('ACKNOWLEDGED', 'CONTACT / MEMORY TRANSFER', 'A clean impression has been copied.', 2.6);
      blink(true);
      addWave(center.x, center.y, .7);
      burst(center.x, center.y, 10, .55);
    } else if (type === 'export') {
      state.stimulus = .78;
      setMode('RELEASING', 'SUMMARY / EXPORTED', 'A structured impression leaves the archive.', 3);
      addWave(center.x, center.y, 1);
      burst(center.x, center.y, 18, .72);
    } else if (type === 'clear') {
      state.input = 0;
      state.focus = .18;
      state.arousal = .12;
      state.stimulus = .25;
      setMode('RESETTING', 'INPUT / RELEASED', 'The surface is quiet again.', 2.2);
      addWave(center.x, center.y, .6, 'in');
    } else if (type === 'scan') {
      state.focus = Math.max(state.focus, .62);
      state.stimulus = Math.max(state.stimulus, .24);
      setMode('SCANNING', 'RESULTS / SEARCHING', 'Following the signal.', 1.8);
      if (detail && detail.element) lookAtElement(detail.element);
    } else if (type === 'touch') {
      state.stimulus = Math.max(state.stimulus, .55);
      state.curiosity = Math.max(state.curiosity, .58);
      addWave(detail && detail.x != null ? detail.x : center.x, detail && detail.y != null ? detail.y : center.y, .7);
      burst(detail && detail.x != null ? detail.x : center.x, detail && detail.y != null ? detail.y : center.y, 10, .65);
    } else if (type === 'pulse') {
      state.stimulus = 1;
      state.arousal = .95;
      setMode('ALERT', 'MANUAL / PULSE', 'A little more awake now.', 2.8);
      addWave(center.x, center.y, 1.15);
      burst(center.x, center.y, 30, 1);
      blink(true);
    } else if (type === 'overload') {
      state.glitch = 1;
      state.stimulus = 1;
      state.arousal = 1;
      setMode('OVERLOAD', 'SENSORY / SATURATION', 'Too many signals at once.', 3);
      addWave(center.x, center.y, 1, 'in');
      burst(center.x, center.y, 44, 1.2);
    }
  }

  function blink(force) {
    if (force) {
      state.blinkPhase = 0;
      state.blinkDuration = .22;
      state.blinkAt = state.time + 4;
    } else if (state.blinkPhase < 0) {
      state.blinkAt = state.time;
    }
  }

  function sleepToggle() {
    if (state.forcedSleep || state.sleep > .5) {
      state.forcedSleep = false;
      wake();
      setMode('AWAKE', 'WAKE / RECEIVED', 'I am here.', 2);
    } else {
      state.forcedSleep = true;
      state.targetX = 0;
      state.targetY = .2;
      setMode('HIBERNATING', 'SLEEP / ENTERED', 'Leave a little silence.', 0);
      stage.classList.add('is-sleeping');
    }
  }

  function updateBlink(dt) {
    if (state.blinkPhase < 0 && state.time >= state.blinkAt) {
      state.blinkPhase = 0;
      state.blinkDuration = random(.18, .31);
      const personality = config.personality === 'watchful' ? .8 : (config.personality === 'gentle' ? 1.35 : 1);
      state.blinkAt = state.time + random(3.1, 6.8) * personality * (1 + state.focus * .55);
      if (Math.random() < .14) state.blinkAt = state.time + .55;
    }
    if (state.blinkPhase >= 0) {
      state.blinkPhase += dt / state.blinkDuration;
      const p = clamp(state.blinkPhase, 0, 1);
      state.blink = p < .42 ? smooth(0, .42, p) : 1 - smooth(.42, 1, p);
      if (p >= 1) {
        state.blinkPhase = -1;
        state.blink = 0;
      }
    }
  }

  function update(dt, now) {
    state.time += dt;
    const idle = (now - state.lastActivity) / 1000;
    const personality = config.personality;
    const moving = now - state.lastPointer < 1500;
    const sleepTarget = state.forcedSleep || (config.autoSleep && idle > 58) ? 1 : (config.autoSleep && idle > 34 ? .42 : 0);
    state.sleep = ease(state.sleep, sleepTarget, dt, sleepTarget > state.sleep ? .42 : 2.2);
    state.stimulus = ease(state.stimulus, 0, dt, 1.7);
    state.charge = ease(state.charge, 0, dt, 2.6);
    state.glitch = ease(state.glitch, 0, dt, 1.5);
    state.curiosity = ease(state.curiosity, personality === 'watchful' ? .13 : (personality === 'gentle' ? .2 : .25), dt, .24);
    state.focus = ease(state.focus, moving ? .7 : .16, dt, moving ? 2.4 : .7);
    state.arousal = ease(state.arousal, .08 + state.stimulus * .62 + (moving ? .08 : 0) - state.sleep * .18, dt, state.stimulus > .2 ? 5 : 1.3);
    state.input = ease(state.input, 0, dt, 1.2);
    state.squint = ease(state.squint, state.focus * .16 + state.sleep * .18, dt, 3.8);
    const targetPupil = clamp(.35 + state.arousal * .1 - state.focus * .12 - state.sleep * .04, .16, .52);
    state.pupil = ease(state.pupil, targetPupil, dt, 4.6);

    if (state.sleep > .82) {
      state.targetX = 0;
      state.targetY = .2;
      stage.classList.add('is-sleeping');
      if (state.mode !== 'HIBERNATING' && state.mode !== 'PROCESSING') {
        state.mode = 'DROWSY';
        $('organism-mode').textContent = 'DROWSY';
        $('organism-impression').textContent = 'The archive is dreaming.';
      }
    } else {
      stage.classList.remove('is-sleeping');
    }

    if (!moving && !state.forcedSleep && state.time > state.nextSaccade) {
      const range = personality === 'watchful' ? .42 : (personality === 'gentle' ? .22 : .58);
      state.targetX = random(-range, range);
      state.targetY = random(-.3, .3);
      if (Math.random() < .22) { state.targetX = 0; state.targetY = 0; }
      state.nextSaccade = state.time + random(1.3, 4.2);
      if (Math.random() < .18) blink(false);
    }

    const spring = moving ? 118 : (personality === 'watchful' ? 82 : 54);
    const damping = moving ? 21 : 15;
    state.gazeVX += (state.targetX - state.gazeX) * spring * dt - state.gazeVX * damping * dt;
    state.gazeVY += (state.targetY - state.gazeY) * spring * dt - state.gazeVY * damping * dt;
    state.gazeX += state.gazeVX * dt;
    state.gazeY += state.gazeVY * dt;

    state.heartPhase += dt * (.9 + state.arousal * .8);
    const phase = (state.heartPhase % 1);
    state.heart = Math.exp(-Math.pow((phase - .12) / .055, 2)) * .82 + Math.exp(-Math.pow((phase - .25) / .06, 2)) * .31;

    if (state.modeUntil && state.time > state.modeUntil && state.mode !== 'HIBERNATING' && state.mode !== 'PROCESSING') {
      state.mode = 'OBSERVING';
      state.event = 'VISUAL / MONITORING';
      state.impression = 'Curious. Patient.';
      $('organism-mode').textContent = state.mode;
      $('organism-event').textContent = state.event;
      $('organism-impression').textContent = state.impression;
      state.modeUntil = 0;
    }
    updateBlink(dt);
    updateParticles(dt);
    updateWaves(dt);
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vx += Math.sin(p.y * .012 + state.time) * 5 * dt;
      p.vy -= 4 * dt;
      p.x += p.vx * dt * config.motion;
      p.y += p.vy * dt * config.motion;
    }
  }

  function updateWaves(dt) {
    for (let i = waves.length - 1; i >= 0; i--) {
      waves[i].age += dt;
      if (waves[i].age >= waves[i].life) waves.splice(i, 1);
    }
  }

  function drawBackground() {
    ctx.clearRect(0, 0, width, height);
    const g = eyeGeometry();
    const palette = palettes[config.palette];
    const glow = ctx.createRadialGradient(g.cx, g.cy, 4, g.cx, g.cy, g.rx * 2.5);
    glow.addColorStop(0, palette.deep + '99');
    glow.addColorStop(.38, palette.mid + '22');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = .4;
    ctx.strokeStyle = palette.mid + '33';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const spacing = 42;
    for (let x = 0; x < width; x += spacing) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = 0; y < height; y += spacing) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < glyphs.length; i++) {
      const p = glyphs[i];
      const x = (p.x + Math.sin(state.time * .13 + p.phase) * 8 + width) % width;
      const y = (p.y - state.time * p.speed * .22 + height * 2) % height;
      const dist = Math.hypot((x - g.cx) / g.rx, (y - g.cy) / g.ry);
      if (dist < 1.35) continue;
      ctx.globalAlpha = p.alpha * (1 - state.sleep * .7) * (reducedMotion ? .25 : 1);
      ctx.fillStyle = palette.mote;
      ctx.fillText(p.char, x, y);
    }
    ctx.restore();
  }

  function eyePath(x, y, rx, ry, openness) {
    ctx.beginPath();
    const upper = ry * 1.15 * openness * (1 + state.arousal * .06);
    const lower = ry * .88 * openness;
    ctx.moveTo(x - rx, y);
    ctx.bezierCurveTo(x - rx * .46, y - upper, x + rx * .46, y - upper, x + rx, y);
    ctx.bezierCurveTo(x + rx * .43, y + lower, x - rx * .43, y + lower, x - rx, y);
    ctx.closePath();
  }

  function drawFilaments(g, palette) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < filaments.length; i++) {
      const f = filaments[i];
      const angle = f.angle + Math.sin(state.time * .16 + f.phase) * .08;
      const startX = g.cx + Math.cos(angle) * g.rx * 1.02;
      const startY = g.cy + Math.sin(angle) * g.ry * 1.3;
      const endX = g.cx + Math.cos(angle) * g.rx * (1.22 + f.length * .38);
      const endY = g.cy + Math.sin(angle) * g.ry * (1.9 + f.length);
      const bend = Math.sin(state.time * .8 + f.phase) * 11 * config.motion;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(startX + Math.cos(angle + 1.2) * bend, startY + Math.sin(angle + 1.2) * bend, endX - Math.cos(angle) * 14, endY - Math.sin(angle) * 12, endX, endY);
      ctx.strokeStyle = palette.hot;
      ctx.globalAlpha = .09 + state.arousal * .12;
      ctx.lineWidth = f.width;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(endX, endY, 1.3 + state.heart, 0, TAU);
      ctx.fillStyle = palette.bright;
      ctx.globalAlpha = .18 + state.heart * .24;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEye() {
    const g = eyeGeometry();
    const palette = palettes[config.palette];
    const motion = reducedMotion ? 0 : config.motion;
    const open = clamp((1 - state.blink) * (1 - state.sleep * .985) * (1 - state.squint * .24), .018, 1);
    const pulse = state.heart * .012 * motion + state.stimulus * .008;
    const rx = g.rx * (1 + pulse);
    const ry = g.ry * (1 + pulse * 1.5);
    const irisR = g.ir * (1 + state.heart * .018 * motion);
    const pupilR = irisR * state.pupil;

    drawFilaments(g, palette);

    ctx.save();
    eyePath(g.cx, g.cy, rx, ry, open);
    ctx.shadowColor = palette.hot;
    ctx.shadowBlur = 24 + state.arousal * 26;
    ctx.fillStyle = '#12070d';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.clip();

    const sclera = ctx.createLinearGradient(g.cx, g.cy - ry, g.cx, g.cy + ry);
    sclera.addColorStop(0, '#3b1623');
    sclera.addColorStop(.42, '#d0a2a5');
    sclera.addColorStop(.58, '#8e4555');
    sclera.addColorStop(1, '#210b13');
    ctx.fillStyle = sclera;
    ctx.fillRect(g.cx - rx, g.cy - ry * 1.4, rx * 2, ry * 2.8);

    const iris = ctx.createRadialGradient(g.ix - irisR * .24, g.iy - irisR * .32, irisR * .04, g.ix, g.iy, irisR);
    iris.addColorStop(0, palette.pale);
    iris.addColorStop(.18, palette.bright);
    iris.addColorStop(.47, palette.hot);
    iris.addColorStop(.78, palette.mid);
    iris.addColorStop(1, palette.deep);
    ctx.beginPath();
    ctx.arc(g.ix, g.iy, irisR, 0, TAU);
    ctx.fillStyle = iris;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(g.ix, g.iy, irisR * .98, 0, TAU);
    ctx.clip();
    for (let i = 0; i < 150; i++) {
      const a = i / 150 * TAU + state.time * .018 * motion;
      const inner = pupilR * (1.12 + .04 * Math.sin(i * 3.7));
      const outer = irisR * (.72 + .22 * Math.sin(i * 12.989) * Math.sin(i * 4.31));
      ctx.beginPath();
      ctx.moveTo(g.ix + Math.cos(a) * inner, g.iy + Math.sin(a) * inner);
      ctx.lineTo(g.ix + Math.cos(a) * outer, g.iy + Math.sin(a) * outer);
      ctx.strokeStyle = i % 5 === 0 ? palette.pale : palette.deep;
      ctx.globalAlpha = (i % 5 === 0 ? .33 : .23) + state.arousal * .12;
      ctx.lineWidth = i % 5 === 0 ? 1.25 : .55;
      ctx.stroke();
    }
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * TAU + state.time * .025 * motion;
      const r = irisR * (.68 + .12 * Math.sin(i * 2.1));
      ctx.fillStyle = palette.pale;
      ctx.globalAlpha = .25 + .2 * Math.sin(i * 8.1);
      ctx.beginPath();
      ctx.arc(g.ix + Math.cos(a) * r, g.iy + Math.sin(a) * r, i % 3 === 0 ? 1.5 : .8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    const pupil = ctx.createRadialGradient(g.ix - pupilR * .3, g.iy - pupilR * .35, pupilR * .05, g.ix, g.iy, pupilR * 1.18);
    pupil.addColorStop(0, '#020103');
    pupil.addColorStop(.75, '#080207');
    pupil.addColorStop(1, palette.deep);
    ctx.beginPath();
    ctx.arc(g.ix, g.iy, pupilR, 0, TAU);
    ctx.fillStyle = pupil;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(g.ix, g.iy, pupilR * 1.06, 0, TAU);
    ctx.strokeStyle = palette.bright;
    ctx.globalAlpha = .72;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const glintX = g.ix - irisR * .28;
    const glintY = g.iy - irisR * .34;
    const glint = ctx.createRadialGradient(glintX, glintY, 0, glintX, glintY, irisR * .2);
    glint.addColorStop(0, 'rgba(255,250,245,.96)');
    glint.addColorStop(.22, 'rgba(255,222,226,.58)');
    glint.addColorStop(1, 'rgba(255,180,190,0)');
    ctx.fillStyle = glint;
    ctx.fillRect(glintX - irisR * .2, glintY - irisR * .2, irisR * .4, irisR * .4);

    ctx.beginPath();
    ctx.ellipse(g.ix + irisR * .29, g.iy + irisR * .34, irisR * .045, irisR * .07, -.4, 0, TAU);
    ctx.fillStyle = 'rgba(255,238,236,.82)';
    ctx.fill();

    ctx.restore();

    ctx.save();
    eyePath(g.cx, g.cy, rx, ry, open);
    ctx.strokeStyle = palette.hot;
    ctx.lineWidth = 2.1 + state.arousal * .8;
    ctx.globalAlpha = .92;
    ctx.shadowColor = palette.hot;
    ctx.shadowBlur = 14 + state.arousal * 18;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.moveTo(g.cx - rx * .93, g.cy - 1);
    ctx.bezierCurveTo(g.cx - rx * .44, g.cy - ry * 1.32 * open, g.cx + rx * .44, g.cy - ry * 1.32 * open, g.cx + rx * .93, g.cy - 1);
    ctx.strokeStyle = palette.bright;
    ctx.globalAlpha = .25 + state.focus * .23;
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let i = 0; i < 17; i++) {
      const u = -1 + i / 8;
      if (Math.abs(u) > .92) continue;
      const x = g.cx + u * rx;
      const y = g.cy - ry * open * (1 - u * u) * 1.1;
      const lash = (i % 2 ? 1 : .7) * (5 + state.arousal * 3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + u * 2, y - lash);
      ctx.strokeStyle = palette.hot;
      ctx.globalAlpha = .4;
      ctx.lineWidth = .8;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(g.cx - rx * .8, g.cy + ry * .1);
    ctx.bezierCurveTo(g.cx - rx * .35, g.cy + ry * 1.05 * open, g.cx + rx * .35, g.cy + ry * 1.05 * open, g.cx + rx * .8, g.cy + ry * .1);
    ctx.strokeStyle = palette.mid;
    ctx.globalAlpha = .68;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(g.cx, g.cy);
    ctx.rotate(state.time * .035 * motion);
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * TAU;
      const inner = rx * 1.08;
      const outer = inner + (i % 6 === 0 ? 8 : 3);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner * .52);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer * .52);
      ctx.strokeStyle = palette.hot;
      ctx.globalAlpha = i % 6 === 0 ? .28 : .12;
      ctx.lineWidth = i % 6 === 0 ? 1 : .6;
      ctx.stroke();
    }
    ctx.restore();

    if (state.glitch > .02 && !reducedMotion) {
      ctx.save();
      ctx.globalAlpha = state.glitch * .24;
      ctx.fillStyle = palette.hot;
      for (let i = 0; i < 4; i++) {
        const y = g.cy + random(-ry, ry);
        ctx.fillRect(g.cx - rx * 1.2, y, rx * 2.4, random(1, 3));
      }
      ctx.restore();
    }
  }

  function drawWaves() {
    const palette = palettes[config.palette];
    for (let i = 0; i < waves.length; i++) {
      const wave = waves[i];
      const p = clamp(wave.age / wave.life, 0, 1);
      const radius = (wave.kind === 'in' ? 1 - p : p) * Math.min(width, height) * .52 + 6;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, radius, 0, TAU);
      ctx.strokeStyle = palette.hot;
      ctx.globalAlpha = (1 - p) * .42 * wave.power;
      ctx.lineWidth = 1 + (1 - p) * 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, radius * .94, 0, TAU);
      ctx.strokeStyle = palette.bright;
      ctx.globalAlpha = (1 - p) * .12;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles() {
    const palette = palettes[config.palette];
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = alpha * .8;
      ctx.fillStyle = palette.bright;
      if (p.char) {
        ctx.font = '10px ui-monospace, monospace';
        ctx.fillText(p.char, p.x, p.y);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSynapticTrace() {
    if (state.focus < .08) return;
    const g = eyeGeometry();
    const palette = palettes[config.palette];
    const x = g.cx + state.gazeX * g.rx * .42;
    const y = g.cy + state.gazeY * g.ry * .65;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.cx - g.rx * .8, g.cy + g.ry * .9);
    ctx.quadraticCurveTo(g.cx - g.rx * .25, g.cy + g.ry * 1.6, x, y + g.ry * .45);
    ctx.strokeStyle = palette.hot;
    ctx.globalAlpha = .08 + state.focus * .11;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function render() {
    drawBackground();
    drawSynapticTrace();
    drawEye();
    drawWaves();
    drawParticles();
  }

  function updateTelemetry(now) {
    if (now - lastHud < 140) return;
    lastHud = now;
    const focus = Math.round(state.focus * 100);
    const arousal = Math.round(state.arousal * 100);
    const input = Math.round(state.input * 100);
    $('organism-focus').style.width = focus + '%';
    $('organism-arousal').style.width = arousal + '%';
    $('organism-input').style.width = input + '%';
    $('organism-focus-value').textContent = String(focus).padStart(2, '0');
    $('organism-arousal-value').textContent = String(arousal).padStart(2, '0');
    $('organism-input-value').textContent = String(input).padStart(2, '0');
    $('organism-clock').textContent = new Date().toLocaleTimeString([], { hour12: false });
  }

  function frame(now) {
    if (document.hidden) {
      lastFrame = now;
      frameId = requestAnimationFrame(frame);
      return;
    }
    const dt = lastFrame ? clamp((now - lastFrame) / 1000, .001, .05) : 1 / 60;
    lastFrame = now;
    const scale = reducedMotion ? .08 : config.motion;
    update(dt * scale, now);
    render();
    updateTelemetry(now);
    frameId = requestAnimationFrame(frame);
  }

  function onPointerMove(event) {
    const point = localPoint(event);
    const dx = point.x - state.pointerX;
    const dy = point.y - state.pointerY;
    state.pointerX = point.x;
    state.pointerY = point.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) {
      state.lastPointer = performance.now();
      wake();
      lookAt(point.x, point.y);
      state.focus = Math.max(state.focus, .3);
      if (!reducedMotion && Math.hypot(dx, dy) > 34 && Math.random() < .08) {
        const g = eyeGeometry();
        burst(g.ix, g.iy, 1, .2);
      }
    }
  }

  function onInput(event) {
    const target = event.target;
    if (!target || !['raw-input', 'result-search'].includes(target.id)) return;
    wake();
    const value = String(target.value || '');
    const length = value.length;
    const delta = Math.abs(length - lastInputLength);
    lastInputLength = length;
    state.lastActivity = performance.now();
    state.input = clamp(state.input + Math.max(.12, Math.min(.55, delta / 90)), 0, 1);
    state.curiosity = Math.max(state.curiosity, .68);
    state.stimulus = Math.max(state.stimulus, .22);
    if (target.id === 'raw-input') {
      setMode('CURIOUS', 'KEYSTROKES / RECEIVED', length ? 'I can sense a pattern forming.' : 'The feed is empty.', 2.2);
    } else {
      setMode('SCANNING', 'QUERY / FOLLOWING', 'Searching the visible metadata.', 1.6);
    }
    lookAtElement(target);
  }

  function onFocus(event) {
    const target = event.target;
    if (!target || !['raw-input', 'result-search'].includes(target.id)) return;
    wake();
    lookAtElement(target);
    state.focus = Math.max(state.focus, .62);
  }

  function onDocumentClick(event) {
    const target = event.target.closest('button, [data-filter], select');
    if (!target) return;
    if (target.id === 'organism-panel-toggle' || target.id === 'organism-panel-close') return;

    if (target.id === 'example-btn' || target.id === 'paste-btn' || target.id === 'load-file-btn') {
      stimulate('curiosity', { element: $('raw-input') });
      return;
    }
    if (target.hasAttribute('data-filter') || target.id === 'sort-by') {
      stimulate('scan', { element: $('results-panel') });
      return;
    }
    if (target.id === 'organism-blink') {
      blink(true);
      stimulate('touch');
      return;
    }
    if (target.dataset.organismAction) {
      const action = target.dataset.organismAction;
      if (action === 'blink') blink(true);
      else if (action === 'sleep') sleepToggle();
      else stimulate(action);
      return;
    }
    const point = localPoint({ clientX: event.clientX || 0, clientY: event.clientY || 0 });
    if (stage.contains(target)) stimulate('touch', point);
  }

  function onParsed(event) {
    const detail = event.detail || {};
    stage.classList.remove('is-thinking');
    if (detail.count > 0) stimulate('recognized', detail);
    else stimulate('uncertain');
  }

  function bindControls() {
    const toggle = $('organism-panel-toggle');
    const panel = $('organism-panel');
    const close = $('organism-panel-close');
    toggle.addEventListener('click', function () {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) {
        wake();
        setMode('ATTENDING', 'CONTROL / OPEN', 'You may change my temperament.', 1.5);
        if (window.gsap && !reducedMotion) window.gsap.fromTo(panel, { opacity: 0, x: 12, scale: .98 }, { opacity: 1, x: 0, scale: 1, duration: .24, ease: 'power2.out' });
      }
    });
    close.addEventListener('click', function () {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    });

    $('organism-personality').addEventListener('change', function (event) {
      config.personality = event.target.value;
      saveConfig();
      stimulate('curiosity');
    });
    $('organism-palette').addEventListener('change', function (event) {
      config.palette = palettes[event.target.value] ? event.target.value : 'crimson';
      stage.dataset.palette = config.palette;
      saveConfig();
      stimulate('pulse');
    });
    $('organism-motion').addEventListener('input', function (event) {
      config.motion = clamp(Number(event.target.value) || 1, .2, 1.5);
      saveConfig();
    });
    $('organism-autosleep').addEventListener('change', function (event) {
      config.autoSleep = event.target.checked;
      if (!config.autoSleep) wake();
      saveConfig();
    });

  }

  function bindTheme() {
    const button = $('theme-toggle');
    if (!button) return;
    let theme = 'dark';
    try { theme = localStorage.getItem('fantasy-theme') || 'dark'; } catch (_) {}
    document.documentElement.dataset.theme = theme === 'bone' ? 'bone' : 'dark';
    button.addEventListener('click', function () {
      const next = document.documentElement.dataset.theme === 'bone' ? 'dark' : 'bone';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('fantasy-theme', next); } catch (_) {}
      button.setAttribute('aria-label', next === 'bone' ? 'Switch to dark appearance' : 'Switch to light appearance');
      if (motionAnimate) motionAnimate(button, { rotate: [0, 180, 360], scale: [1, .88, 1] }, { duration: .48, easing: 'ease-out' });
      stimulate('touch');
    });
  }

  function bindMotionEnhancements() {
    document.querySelectorAll('.button, .top-link, .filter-button, .organism-control-button, .copy-row-button').forEach(function (button) {
      button.addEventListener('pointerdown', function () {
        if (motionAnimate && !reducedMotion) {
          motionAnimate(button, { scale: [1, .965, 1], y: [0, 1, 0] }, { duration: .28, easing: 'ease-out' });
        }
      });
      button.addEventListener('pointerenter', function () {
        if (motionAnimate && !reducedMotion) {
          motionAnimate(button, { scale: [1, 1.018] }, { duration: .18, easing: 'ease-out' });
        }
      });
    });
  }

  function bindEvents() {
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', function (event) {
      if (!stage.contains(event.target)) return;
      const point = localPoint(event);
      wake();
      addWave(point.x, point.y, .65);
      burst(point.x, point.y, 8, .5);
    }, { passive: true });
    document.addEventListener('input', onInput);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('click', onDocumentClick, true);
    window.addEventListener('fantasy:analyze-start', function () { stimulate('thinking'); });
    window.addEventListener('fantasy:analyze-complete', onParsed);
    window.addEventListener('fantasy:copy', function () { stimulate('copy'); });
    window.addEventListener('fantasy:export', function () { stimulate('export'); });
    window.addEventListener('fantasy:clear', function () { stimulate('clear'); });
    window.addEventListener('fantasy:filter', function () { stimulate('scan', { element: $('results-panel') }); });
    document.addEventListener('dragover', function (event) {
      if (!stage.contains(event.target) && !$('raw-input').contains(event.target)) return;
      wake();
      state.drag = true;
      state.stimulus = Math.max(state.stimulus, .48);
      setMode('CURIOUS', 'MATERIAL / APPROACHING', 'A new fragment is approaching.', 1.5);
    });
    document.addEventListener('drop', function () {
      state.drag = false;
      stimulate('curiosity', { element: $('raw-input') });
    });
    document.addEventListener('dragleave', function () { state.drag = false; });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        lastFrame = 0;
        wake();
      }
    });
    window.addEventListener('resize', resize);
    window.addEventListener('pagehide', function () { cancelAnimationFrame(frameId); });
  }

  function introMotion() {
    if (!window.gsap || reducedMotion) return;
    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(stage, { opacity: 0, y: 18, scale: .992 }, { opacity: 1, y: 0, scale: 1, duration: .72 })
      .fromTo('.organism-identity, .organism-status', { opacity: 0, y: -7 }, { opacity: 1, y: 0, duration: .38, stagger: .08 }, '-=.36')
      .fromTo('.organism-copy > *', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .44, stagger: .08 }, '-=.28')
      .fromTo('.organism-telemetry, .organism-readout', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .4, stagger: .08 }, '-=.24');
  }

  function boot() {
    syncControls();
    resize();
    bindControls();
    bindTheme();
    bindMotionEnhancements();
    bindEvents();
    introMotion();
    frameId = requestAnimationFrame(frame);
    setMode('OBSERVING', 'VISUAL / MONITORING', 'Curious. Patient.', 0);
  }

  window.FantasyOrganism = {
    stimulate: stimulate,
    blink: function () { blink(true); },
    sleep: sleepToggle,
    wake: wake,
    getState: function () {
      return { mode: state.mode, focus: state.focus, arousal: state.arousal, sleep: state.sleep };
    }
  };

  boot();
})();
