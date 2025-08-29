// Arena Arcade - 2D Arena Shooter
// HTML5 Canvas game with juicy feedback and simple audio

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const overlayEl = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');
const muteBtn = document.getElementById('muteBtn');
const volSlider = document.getElementById('vol');
const shakeToggle = document.getElementById('shakeToggle');

// Resolution and sizing
let devicePixelRatioScaled = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
function resizeCanvas() {
  devicePixelRatioScaled = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * devicePixelRatioScaled);
  canvas.height = Math.floor(height * devicePixelRatioScaled);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  ctx.setTransform(devicePixelRatioScaled, 0, 0, devicePixelRatioScaled, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Input state
const keysDown = new Set();
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, down: false };
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
});
canvas.addEventListener('mousedown', () => { pointer.down = true; resumeAudio(); });
canvas.addEventListener('mouseup', () => { pointer.down = false; });
canvas.addEventListener('touchstart', (e) => {
  resumeAudio();
  if (e.touches.length > 0) {
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    pointer.x = t.clientX - rect.left;
    pointer.y = t.clientY - rect.top;
    pointer.down = true;
  }
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length > 0) {
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    pointer.x = t.clientX - rect.left;
    pointer.y = t.clientY - rect.top;
  }
}, { passive: true });
canvas.addEventListener('touchend', () => { pointer.down = false; }, { passive: true });
window.addEventListener('blur', () => { keysDown.clear(); pointer.down = false; });
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  keysDown.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === 'p') togglePause();
  if (!isRunning && (e.key === ' ' || e.key === 'Enter')) startGame();
});
window.addEventListener('keyup', (e) => { keysDown.delete(e.key.toLowerCase()); });

// Minimal WebAudio synth
let audioCtx = null;
function resumeAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function sfx({ type = 'square', freq = 440, dur = 0.08, vol = 0.2, slide = 0, attack = 0.005, decay = 0.1, pan = 0 }) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const panner = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, now);
  if (slide !== 0) oscillator.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), now + dur);
  const settingsVol = (window.__settings && !window.__settings.muted) ? (window.__settings.volume ?? 1) : 0;
  const finalVol = vol * settingsVol;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(finalVol, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(dur, decay));
  if (panner) {
    panner.pan.setValueAtTime(pan, now);
    oscillator.connect(gain).connect(panner).connect(audioCtx.destination);
  } else {
    oscillator.connect(gain).connect(audioCtx.destination);
  }
  oscillator.start(now);
  oscillator.stop(now + Math.max(dur, decay) + 0.02);
}

// Settings
function loadSettings() {
  try {
    const raw = localStorage.getItem('arena-arcade:settings');
    if (!raw) return { volume: 0.8, muted: false, shake: true };
    const parsed = JSON.parse(raw);
    return { volume: 0.8, muted: false, shake: true, ...parsed };
  } catch { return { volume: 0.8, muted: false, shake: true }; }
}
function saveSettings() {
  try { localStorage.setItem('arena-arcade:settings', JSON.stringify(window.__settings)); } catch {}
}
window.__settings = loadSettings();
if (volSlider) volSlider.value = String(window.__settings.volume);
if (muteBtn) muteBtn.setAttribute('aria-pressed', window.__settings.muted ? 'true' : 'false');
if (shakeToggle) shakeToggle.checked = !!window.__settings.shake;
if (muteBtn) muteBtn.addEventListener('click', () => { window.__settings.muted = !window.__settings.muted; muteBtn.setAttribute('aria-pressed', window.__settings.muted ? 'true' : 'false'); saveSettings(); });
if (volSlider) volSlider.addEventListener('input', (e) => { window.__settings.volume = Number(e.target.value); saveSettings(); });
if (shakeToggle) shakeToggle.addEventListener('change', (e) => { window.__settings.shake = !!e.target.checked; saveSettings(); });
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'v') { window.__settings.muted = !window.__settings.muted; if (muteBtn) muteBtn.setAttribute('aria-pressed', window.__settings.muted ? 'true' : 'false'); saveSettings(); }});

// Utilities
const TAU = Math.PI * 2;
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function rand(min, max) { return Math.random() * (max - min) + min; }
function randInt(min, max) { return Math.floor(rand(min, max)); }
function len2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx*dx + dy*dy; }
function angle(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Game state
let isRunning = false;
let isPaused = false;
let lastTime = 0;
let accumulator = 0;
const fixedDt = 1 / 120; // physics tick
let score = 0;
let highScore = Number(localStorage.getItem('arena-arcade:highscore') || '0');
let timeAlive = 0;

const world = { width: () => canvas.clientWidth, height: () => canvas.clientHeight };

const player = {
  x: world.width() / 2,
  y: world.height() / 2,
  r: 14,
  speed: 260,
  vx: 0,
  vy: 0,
  angle: 0,
  fireCooldown: 0,
  fireRate: 9, // bullets per second
  spread: 0,
  shield: 0,
  hp: 3,
  dashCooldown: 0,
  dashTimer: 0,
  invulnTimer: 0,
  lastMoveX: 1,
  lastMoveY: 0
};

const bullets = [];
const enemies = [];
const particles = [];
const powerups = [];
const enemyBullets = [];

let enemySpawnTimer = 0;
let enemySpawnInterval = 1.2;
let difficulty = 0; // increases over time

let shake = 0;
let comboMultiplier = 1;
let comboTimer = 0;
const comboMax = 5;

function resetGame() {
  score = 0;
  timeAlive = 0;
  difficulty = 0;
  enemySpawnTimer = 0;
  enemySpawnInterval = 1.2;
  bullets.length = 0;
  enemies.length = 0;
  particles.length = 0;
  powerups.length = 0;
  enemyBullets.length = 0;
  player.x = world.width() / 2;
  player.y = world.height() / 2;
  player.vx = 0; player.vy = 0;
  player.fireCooldown = 0;
  player.fireRate = 9;
  player.spread = 0;
  player.shield = 0;
  player.hp = 3;
  player.dashCooldown = 0;
  player.dashTimer = 0;
  player.invulnTimer = 0;
  player.lastMoveX = 1; player.lastMoveY = 0;
  comboMultiplier = 1; comboTimer = 0;
}

function spawnEnemy() {
  const margin = 40;
  const side = randInt(0, 4);
  let x = 0, y = 0;
  if (side === 0) { x = -margin; y = rand(0, world.height()); }
  if (side === 1) { x = world.width() + margin; y = rand(0, world.height()); }
  if (side === 2) { x = rand(0, world.width()); y = -margin; }
  if (side === 3) { x = rand(0, world.width()); y = world.height() + margin; }
  const typeRoll = Math.random();
  if (typeRoll < 0.65) {
    enemies.push({ x, y, r: 12, hp: 1, speed: 80 + difficulty * 6, type: 'chaser', t: 0 });
  } else if (typeRoll < 0.88) {
    enemies.push({ x, y, r: 16, hp: 3, speed: 60 + difficulty * 4, type: 'brute', t: 0 });
  } else if (typeRoll < 0.97) {
    enemies.push({ x, y, r: 10, hp: 1, speed: 140 + difficulty * 8, type: 'runner', t: 0 });
  } else {
    enemies.push({ x, y, r: 13, hp: 2, speed: 70 + difficulty * 5, type: 'shooter', t: 0, shootCd: Math.random() * 1.0 + 0.4 });
  }
}

function spawnPowerup() {
  const kinds = ['rapid', 'shield', 'spread'];
  const kind = kinds[randInt(0, kinds.length)];
  powerups.push({ x: rand(40, world.width()-40), y: rand(40, world.height()-40), r: 10, kind, t: 0 });
}

let powerupTimer = 10;

function fireBullet() {
  const angleToPointer = angle(player.x, player.y, pointer.x, pointer.y);
  const speed = 580;
  const count = player.spread > 0 ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const jitter = (player.spread > 0 ? (i - 1) * 0.12 : 0) + rand(-0.03, 0.03);
    const a = angleToPointer + jitter;
    bullets.push({ x: player.x + Math.cos(a) * (player.r + 4), y: player.y + Math.sin(a) * (player.r + 4), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 4, life: 1.2 });
  }
  sfx({ type: 'square', freq: 880, dur: 0.06, vol: 0.12, slide: -300, attack: 0.003, decay: 0.08, pan: clamp((player.x - world.width()/2)/(world.width()/2), -1, 1) });
}

function tryDash(mx, my) {
  if (player.dashCooldown > 0 || player.dashTimer > 0) return false;
  const dirX = (mx || player.lastMoveX);
  const dirY = (my || player.lastMoveY);
  const mag = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / mag, ny = dirY / mag;
  player.vx += nx * 900;
  player.vy += ny * 900;
  player.dashTimer = 0.14;
  player.invulnTimer = 0.18;
  player.dashCooldown = 0.9;
  emitParticles(player.x, player.y, 'rgba(59, 130, 246, 0.8)', 26);
  sfx({ type: 'sawtooth', freq: 180, dur: 0.08, vol: 0.22, slide: -150 });
  shake = Math.min(12, shake + 4);
  return true;
}

function emitParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU);
    const sp = rand(50, 220);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.25, 0.6), r: rand(1, 3), color });
  }
}

function update(dt) {
  // difficulty increase over time
  timeAlive += dt;
  difficulty += dt * 0.25;
  enemySpawnInterval = clamp(1.2 - difficulty * 0.05, 0.35, 1.2);
  enemySpawnTimer -= dt;
  if (enemySpawnTimer <= 0) { spawnEnemy(); enemySpawnTimer = enemySpawnInterval; }

  powerupTimer -= dt;
  if (powerupTimer <= 0) { spawnPowerup(); powerupTimer = rand(12, 20); }

  // input (keyboard)
  const up = keysDown.has('w') || keysDown.has('arrowup');
  const down = keysDown.has('s') || keysDown.has('arrowdown');
  const left = keysDown.has('a') || keysDown.has('arrowleft');
  const right = keysDown.has('d') || keysDown.has('arrowright');
  let mx = (right?1:0) - (left?1:0);
  let my = (down?1:0) - (up?1:0);

  // input (gamepad)
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && pads[0];
  let shootPress = false;
  let dashPress = false;
  if (gp && gp.connected) {
    const gx = gp.axes[0] || 0; const gy = gp.axes[1] || 0;
    const rx = gp.axes[2] || 0; const ry = gp.axes[3] || 0;
    if (Math.hypot(gx, gy) > 0.2) { mx = gx; my = gy; }
    if (Math.hypot(rx, ry) > 0.25) {
      pointer.x = player.x + rx * 200;
      pointer.y = player.y + ry * 200;
    }
    const a = gp.buttons[0]?.pressed; // A
    const rt = gp.buttons[7]?.value > 0.3;
    shootPress = a || rt;
    dashPress = gp.buttons[1]?.pressed || gp.buttons[4]?.pressed; // B or LB
  }

  const mag = Math.hypot(mx, my) || 1;
  mx /= mag; my /= mag;
  player.vx = mx * player.speed;
  player.vy = my * player.speed;
  if (Math.hypot(mx, my) > 0.01) { player.lastMoveX = mx; player.lastMoveY = my; }

  // dash
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.dashTimer = Math.max(0, player.dashTimer - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  const dashKey = keysDown.has('shift') || keysDown.has(' ');
  if (dashKey || dashPress) tryDash(mx, my);
  player.x = clamp(player.x + player.vx * dt, player.r, world.width() - player.r);
  player.y = clamp(player.y + player.vy * dt, player.r, world.height() - player.r);
  player.angle = angle(player.x, player.y, pointer.x, pointer.y);

  // shooting
  player.fireCooldown -= dt;
  const desiredRate = player.fireRate;
  const interval = 1 / desiredRate;
  const fireHeld = pointer.down || shootPress;
  if (fireHeld && player.fireCooldown <= 0) {
    fireBullet();
    player.fireCooldown = interval;
  }

  // bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.x < -20 || b.x > world.width()+20 || b.y < -20 || b.y > world.height()+20 || b.life <= 0) {
      bullets.splice(i, 1);
    }
  }

  // enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.t += dt;
    const a = angle(e.x, e.y, player.x, player.y);
    const speed = e.speed;
    e.x += Math.cos(a) * speed * dt;
    e.y += Math.sin(a) * speed * dt;
    if (e.type === 'shooter') {
      e.shootCd -= dt;
      if (e.shootCd <= 0) {
        const ea = angle(e.x, e.y, player.x, player.y) + rand(-0.06, 0.06);
        const sp = 220 + difficulty * 6;
        enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(ea) * sp, vy: Math.sin(ea) * sp, r: 4, life: 3 });
        e.shootCd = clamp(1.2 - difficulty * 0.05, 0.4, 1.2);
        sfx({ type: 'square', freq: 260, dur: 0.05, vol: 0.12 });
      }
    }

    // collide with player
    const rsum = e.r + player.r;
    if (len2(e.x, e.y, player.x, player.y) <= rsum * rsum) {
      enemies.splice(i, 1);
      if (player.invulnTimer > 0) {
        emitParticles(player.x, player.y, 'rgba(96, 165, 250, 0.5)', 8);
      } else if (player.shield > 0) {
        player.shield -= 1;
        emitParticles(player.x, player.y, 'rgba(96, 165, 250, 0.9)', 18);
        sfx({ type: 'sawtooth', freq: 260, dur: 0.09, vol: 0.18, slide: -120 });
      } else {
        player.hp -= 1;
        shake = Math.min(12, shake + 6);
        emitParticles(player.x, player.y, 'rgba(239, 68, 68, 0.9)', 24);
        sfx({ type: 'square', freq: 110, dur: 0.12, vol: 0.2 });
        if (player.hp <= 0) {
          endGame();
          return;
        }
      }
    }
  }

  // bullet vs enemy collisions
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      const rsum = e.r + b.r;
      if (len2(e.x, e.y, b.x, b.y) <= rsum * rsum) {
        bullets.splice(j, 1);
        e.hp -= 1;
        emitParticles(b.x, b.y, 'rgba(250, 204, 21, 0.9)', 10);
        sfx({ type: 'triangle', freq: 420, dur: 0.04, vol: 0.12, slide: -100 });
        if (e.hp <= 0) {
          enemies.splice(i, 1);
          const gain = e.type === 'brute' ? 20 : e.type === 'runner' ? 12 : e.type === 'shooter' ? 16 : 8;
          comboTimer = 2.2;
          comboMultiplier = Math.min(comboMax, comboMultiplier + 0.2);
          score += Math.round(gain * comboMultiplier);
          shake = Math.min(12, shake + (e.type === 'brute' ? 8 : 4));
          emitParticles(e.x, e.y, 'rgba(147, 197, 253, 0.9)', e.type === 'brute' ? 36 : 20);
          sfx({ type: 'sawtooth', freq: 220, dur: 0.08, vol: 0.18, slide: -200 });
        }
        break;
      }
    }
  }

  // enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    eb.life -= dt;
    const rsum = eb.r + player.r;
    if (len2(eb.x, eb.y, player.x, player.y) <= rsum * rsum) {
      enemyBullets.splice(i, 1);
      if (player.invulnTimer > 0) {
        emitParticles(player.x, player.y, 'rgba(96, 165, 250, 0.5)', 6);
      } else if (player.shield > 0) {
        player.shield -= 1;
        emitParticles(player.x, player.y, 'rgba(96, 165, 250, 0.9)', 12);
        sfx({ type: 'sawtooth', freq: 260, dur: 0.09, vol: 0.18, slide: -120 });
      } else {
        player.hp -= 1;
        shake = Math.min(12, shake + 4);
        emitParticles(player.x, player.y, 'rgba(239, 68, 68, 0.9)', 18);
        sfx({ type: 'square', freq: 110, dur: 0.12, vol: 0.2 });
        if (player.hp <= 0) { endGame(); return; }
      }
      continue;
    }
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      const rs = eb.r + b.r;
      if (len2(eb.x, eb.y, b.x, b.y) <= rs * rs) {
        enemyBullets.splice(i, 1);
        bullets.splice(j, 1);
        emitParticles(b.x, b.y, 'rgba(252, 165, 165, 0.9)', 8);
        sfx({ type: 'triangle', freq: 500, dur: 0.03, vol: 0.1 });
        break;
      }
    }
    if (eb.x < -24 || eb.x > world.width()+24 || eb.y < -24 || eb.y > world.height()+24 || eb.life <= 0) {
      enemyBullets.splice(i, 1);
    }
  }

  // powerups
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.t += dt;
    // idle float
    const rsum = p.r + player.r;
    if (len2(p.x, p.y, player.x, player.y) <= rsum * rsum) {
      powerups.splice(i, 1);
      if (p.kind === 'rapid') {
        player.fireRate = Math.min(16, player.fireRate + 4);
      } else if (p.kind === 'shield') {
        player.shield = Math.min(3, player.shield + 1);
      } else if (p.kind === 'spread') {
        player.spread = Math.min(1, player.spread + 1);
      }
      emitParticles(p.x, p.y, 'rgba(16, 185, 129, 0.9)', 18);
      sfx({ type: 'sine', freq: 900, dur: 0.12, vol: 0.18, slide: -600 });
    }
  }

  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  // screenshake decay
  const shakeOn = window.__settings && window.__settings.shake !== false;
  shake = Math.max(0, shake - dt * 12);
  if (!shakeOn) shake = 0;

  // combo decay
  comboTimer -= dt;
  if (comboTimer <= 0) comboMultiplier = Math.max(1, comboMultiplier - dt * 0.5);
}

function draw() {
  // background
  const w = world.width();
  const h = world.height();
  ctx.save();
  // apply shake
  if (shake > 0) {
    ctx.translate(rand(-shake, shake), rand(-shake, shake));
  }
  // vignette backdrop
  ctx.fillStyle = '#0b0f1a';
  ctx.fillRect(0, 0, w, h);
  // subtle grid
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1;
  const gridSize = 40;
  ctx.beginPath();
  for (let x = 0; x <= w; x += gridSize) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y <= h; y += gridSize) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // draw powerups
  for (const p of powerups) {
    const t = p.t * 4;
    const bounce = Math.sin(t) * 2;
    ctx.save();
    ctx.translate(p.x, p.y + bounce);
    if (p.kind === 'rapid') ctx.fillStyle = '#f59e0b';
    else if (p.kind === 'shield') ctx.fillStyle = '#60a5fa';
    else ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.stroke();
    ctx.restore();
  }

  // draw bullets
  ctx.fillStyle = '#fde047';
  for (const b of bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
  }

  // draw enemies
  for (const e of enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.type === 'chaser') ctx.fillStyle = '#ef4444';
    if (e.type === 'brute') ctx.fillStyle = '#f97316';
    if (e.type === 'runner') ctx.fillStyle = '#a855f7';
    if (e.type === 'shooter') ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // draw enemy bullets
  ctx.fillStyle = '#fca5a5';
  for (const eb of enemyBullets) {
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.r, 0, TAU);
    ctx.fill();
  }

  // draw particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // draw player
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  ctx.fillStyle = '#93c5fd';
  ctx.beginPath();
  ctx.arc(0, 0, player.r, 0, TAU);
  ctx.fill();
  // barrel
  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(6, -4, player.r + 2, 8);
  // shield pips
  if (player.shield > 0) {
    ctx.strokeStyle = 'rgba(96,165,250,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, player.r + 6, 0, TAU * (player.shield / 3));
    ctx.stroke();
  }
  ctx.restore();

  // HUD
  ctx.save();
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '600 16px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${score}`, 16, 26);
  ctx.fillStyle = 'rgba(229, 231, 235, 0.7)';
  ctx.fillText(`BEST ${highScore}`, 16, 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#60a5fa';
  ctx.fillText(`HP ${player.hp}`, world.width() - 16, 26);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(`FIRE ${player.fireRate.toFixed(0)} /s`, world.width() - 16, 48);
  // combo + dash HUD
  ctx.textAlign = 'center';
  if (comboMultiplier > 1.01) {
    ctx.fillStyle = '#fde047';
    ctx.fillText(`COMBO x${comboMultiplier.toFixed(1)}`, world.width() / 2, 26);
    const barW = 160, barH = 6, x = world.width()/2 - barW/2, y = 34;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x, y, barW, barH);
    ctx.fillStyle = '#f59e0b';
    const pct = clamp(comboTimer / 2.2, 0, 1);
    ctx.fillRect(x, y, barW * pct, barH);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93c5fd';
  const dc = 1 - clamp(player.dashCooldown / 0.9, 0, 1);
  ctx.fillText(`DASH ${Math.round(dc*100)}%`, 16, world.height() - 16);
  ctx.restore();

  ctx.restore();
}

function loop(ts) {
  if (!isRunning || isPaused) { lastTime = ts; requestAnimationFrame(loop); return; }
  let dt = Math.min(0.05, (ts - lastTime) / 1000 || 0);
  lastTime = ts;
  accumulator += dt;
  while (accumulator >= fixedDt) {
    update(fixedDt);
    accumulator -= fixedDt;
  }
  draw();
  requestAnimationFrame(loop);
}

function startGame() {
  overlayEl.classList.add('hidden');
  resumeAudio();
  resetGame();
  isRunning = true;
}
function endGame() {
  isRunning = false;
  isPaused = false;
  highScore = Math.max(highScore, score);
  localStorage.setItem('arena-arcade:highscore', String(highScore));
  const panelHtml = `
    <div class="panel">
      <h1>GAME OVER</h1>
      <p>Score ${score} ｜ Best ${highScore}</p>
      <button id="startBtn">リスタート</button>
    </div>
  `;
  overlayEl.innerHTML = panelHtml;
  overlayEl.classList.remove('hidden');
  const newBtn = document.getElementById('startBtn');
  newBtn.addEventListener('click', startGame);
}
function togglePause() {
  if (!isRunning) return;
  isPaused = !isPaused;
  if (isPaused) {
    overlayEl.classList.remove('hidden');
    overlayEl.querySelector('.panel p')?.remove();
    const panel = overlayEl.querySelector('.panel');
    if (panel) {
      const p = document.createElement('p');
      p.textContent = '一時停止中 - Pで再開';
      panel.insertBefore(p, panel.querySelector('button'));
    }
  } else {
    overlayEl.classList.add('hidden');
  }
}

// Wire start button
startBtn.addEventListener('click', startGame);

requestAnimationFrame((ts) => { lastTime = ts; requestAnimationFrame(loop); });
