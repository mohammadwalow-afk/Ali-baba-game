const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
function resize() { canvas.width = window.innerWidth || 800; canvas.height = window.innerHeight || 400; }
window.addEventListener('resize', resize); resize();

let gameStarted = false, gameEnded = false, cameraX = 0, hurtCooldown = 0;
const GRAVITY = 0.75, GROUND_OFFSET = 85;
const keys = { left: false, right: false, jump: false, attack: false };

// الصوت
let audioCtx = null, muted = false;
function playBeep(f1, f2, type, dur, vol = 0.15) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, audioCtx.currentTime);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) {}
}
document.getElementById('muteBtn').onclick = () => {
  muted = !muted;
  document.getElementById('muteBtn').innerText = muted ? '🔇' : '🔊';
};

// إزالة اللون الوردي وتحميل الصور
function cleanImg(img) {
  try {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
    const id = cx.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 160 && d[i+1] < 120 && d[i+2] > 140) d[i+3] = 0;
    cx.putImageData(id, 0, 0); return c;
  } catch (e) { return img; }
}

const sprites = {};
['bg1', 'bg2', 'bg3', 'bg4', 'hero', 'enemies', 'items'].forEach(name => {
  const img = new Image();
  img.src = `assets/${name}.png`;
  img.onload = () => sprites[name] = ['hero', 'enemies', 'items'].includes(name) ? cleanImg(img) : img;
  img.onerror = () => {
    const jpg = new Image(); jpg.src = `assets/${name}.jpg`;
    jpg.onload = () => sprites[name] = ['hero', 'enemies', 'items'].includes(name) ? cleanImg(jpg) : jpg;
  };
});

// التحكم
function bindBtn(id, k) {
  const b = document.getElementById(id);
  b.addEventListener('touchstart', e => { e.preventDefault(); keys[k] = true; }, { passive: false });
  b.addEventListener('touchend', e => { e.preventDefault(); keys[k] = false; }, { passive: false });
  b.onmousedown = () => keys[k] = true; b.onmouseup = () => keys[k] = false;
}
bindBtn('btnLeft', 'left'); bindBtn('btnRight', 'right'); bindBtn('btnJump', 'jump'); bindBtn('btnAttack', 'attack');

const player = { x: 150, y: 100, w: 95, h: 135, vx: 0, vy: 0, speed: 6.5, jump: -16, grounded: false, facing: 1, hp: 100, coins: 0, atk: false, atkT: 0, frame: 0, fT: 0 };
const platforms = [{ x: 550, yO: 210, w: 220, h: 25 }, { x: 900, yO: 290, w: 240, h: 25 }, { x: 1450, yO: 220, w: 260, h: 25 }, { x: 2100, yO: 250, w: 300, h: 25 }, { x: 2800, yO: 220, w: 250, h: 25 }];
const items = [{ x: 630, yO: 260, t: 'coin', got: false }, { x: 990, yO: 345, t: 'chest', got: false }, { x: 1550, yO: 270, t: 'coin', got: false }, { x: 2220, yO: 305, t: 'chest', got: false }, { x: 3950, yO: 150, t: 'chest', got: false }];
const enemies = [
  { x: 800, y: 0, w: 95, h: 135, vx: -2.2, min: 650, max: 1100, hp: 50, maxHp: 50, alive: true, row: 0 },
  { x: 1650, y: 0, w: 95, h: 135, vx: -2.5, min: 1400, max: 1900, hp: 75, maxHp: 75, alive: true, row: 1 },
  { x: 2450, y: 0, w: 95, h: 135, vx: -2.8, min: 2200, max: 2750, hp: 75, maxHp: 75, alive: true, row: 2 },
  { x: 3550, y: 0, w: 130, h: 165, vx: -2.2, min: 3300, max: 3850, hp: 150, maxHp: 150, alive: true, row: 4, boss: true }
];

function endGame(win) {
  if (gameEnded) return;
  gameEnded = true; gameStarted = false;
  document.getElementById('endTitle').innerText = win ? '🎉 انتصرت في المغامرة!' : '💀 انتهت طاقتك!';
  document.getElementById('endStats').innerText = `الذهب: ${player.coins}`;
  document.getElementById('endScreen').style.display = 'flex';
}

function update() {
  if (!gameStarted || gameEnded) return;
  const groundY = canvas.height - GROUND_OFFSET;
  if (hurtCooldown > 0) hurtCooldown--;

  if (keys.left) { player.vx = -player.speed; player.facing = -1; }
  else if (keys.right) { player.vx = player.speed; player.facing = 1; }
  else player.vx = 0;

  if (keys.jump && player.grounded) { player.vy = player.jump; player.grounded = false; playBeep(180, 480, 'sine', 0.18); }
  if (keys.attack && !player.atk) { player.atk = true; player.atkT = 18; playBeep(650, 110, 'triangle', 0.15); }
  if (player.atk && --player.atkT <= 0) player.atk = false;

  player.vy += GRAVITY; player.x += player.vx; player.y += player.vy;
  if (player.x < 20) player.x = 20;
  if (player.x > 4250) endGame(true);

  player.grounded = false;
  if (player.y + player.h >= groundY) { player.y = groundY - player.h; player.vy = 0; player.grounded = true; }
  platforms.forEach(p => {
    const py = canvas.height - p.yO;
    if (player.vy >= 0 && player.x + player.w*0.7 > p.x && player.x + player.w*0.3 < p.x + p.w && player.y + player.h >= py && player.y + player.h <= py + p.h + player.vy) {
      player.y = py - player.h; player.vy = 0; player.grounded = true;
    }
  });

  if (Math.abs(player.vx) > 0 && ++player.fT > 6) { player.frame = (player.frame + 1) % 4; player.fT = 0; }
  else if (player.vx === 0) player.frame = 0;

  items.forEach(c => {
    const cy = canvas.height - c.yO;
    if (!c.got && player.x < c.x + 50 && player.x + player.w > c.x && player.y < cy + 50 && player.y + player.h > cy) {
      c.got = true; playBeep(987, 1318, 'sine', 0.2);
      player.coins += c.t === 'chest' ? 50 : 10;
      document.getElementById('coinText').innerText = `🪙 ${player.coins}`;
    }
  });

  enemies.forEach(en => {
    if (!en.alive) return;
    en.y = groundY - en.h; en.x += en.vx;
    if (en.x <= en.min || en.x >= en.max) en.vx *= -1;
    if (player.atk && player.atkT === 12 && Math.abs((player.x + player.w/2) - (en.x + en.w/2)) < 125 && Math.abs(player.y - en.y) < 85) {
      en.hp -= 25; playBeep(150, 45, 'sawtooth', 0.14);
      if (en.hp <= 0) {
        en.alive = false; player.coins += en.boss ? 100 : 25;
        document.getElementById('coinText').innerText = `🪙 ${player.coins}`;
        if (en.boss) setTimeout(() => endGame(true), 800);
      }
    }
    if (hurtCooldown === 0 && !player.atk && player.x + 25 < en.x + en.w - 25 && player.x + player.w - 25 > en.x + 25 && player.y + 20 < en.y + en.h) {
      player.hp = Math.max(0, player.hp - 12); hurtCooldown = 45; playBeep(130, 70, 'square', 0.2);
      document.getElementById('hpText').innerText = `❤️ ${Math.ceil(player.hp)}`;
      if (player.hp <= 0) endGame(false);
    }
  });

  cameraX = Math.max(0, player.x - canvas.width * 0.3);
  const names = ['السوق القديم', 'أسوار القلعة', 'القصر الذهبي', 'كهف الكنوز'];
  document.getElementById('stageText').innerText = names[Math.min(Math.floor(player.x / 1100), 3)];
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const groundY = canvas.height - GROUND_OFFSET;
  let hasBg = false;
  [sprites.bg1, sprites.bg2, sprites.bg3, sprites.bg4].forEach((bg, i) => {
    if (bg && bg.width > 0) {
      hasBg = true;
      const dx = i * 1100 - cameraX;
      if (dx + 1100 > 0 && dx < canvas.width) ctx.drawImage(bg, dx, 0, 1102, canvas.height);
    }
  });
  if (!hasBg) { ctx.fillStyle = '#4e342e'; ctx.fillRect(0, groundY, canvas.width, GROUND_OFFSET); }

  platforms.forEach(p => {
    ctx.fillStyle = '#8b5a2b'; ctx.fillRect(p.x - cameraX, canvas.height - p.yO, p.w, p.h);
    ctx.strokeStyle = '#d4af37'; ctx.strokeRect(p.x - cameraX, canvas.height - p.yO, p.w, p.h);
  });

  items.forEach(c => {
    if (c.got) return;
    const cx = c.x - cameraX, cy = canvas.height - c.yO;
    if (sprites.items && sprites.items.width > 0) {
      const cw = sprites.items.width / 8, ch = sprites.items.height / 4;
      ctx.drawImage(sprites.items, c.t === 'chest' ? cw*3 : 0, c.t === 'chest' ? ch : 0, cw, ch, cx, cy, 50, 50);
    } else { ctx.fillStyle = '#ffd700'; ctx.fillRect(cx, cy, 30, 30); }
  });

  enemies.forEach(en => {
    if (!en.alive) return;
    const ex = en.x - cameraX;
    ctx.fillStyle = '#ff1744'; ctx.fillRect(ex + 15, en.y - 12, (en.w - 30) * (en.hp / en.maxHp), 7);
    if (sprites.enemies && sprites.enemies.width > 0) {
      const ew = sprites.enemies.width / 8, eh = sprites.enemies.height / 6;
      ctx.save();
      if (en.vx > 0) { ctx.translate(ex + en.w, en.y); ctx.scale(-1, 1); ctx.drawImage(sprites.enemies, ew, en.row*eh, ew, eh, 0, 0, en.w, en.h); }
      else ctx.drawImage(sprites.enemies, ew, en.row*eh, ew, eh, ex, en.y, en.w, en.h);
      ctx.restore();
    } else { ctx.fillStyle = '#e53935'; ctx.fillRect(ex, en.y, en.w, en.h); }
  });

  if (hurtCooldown % 6 < 3) {
    const px = player.x - cameraX;
    if (sprites.hero && sprites.hero.width > 0) {
      const hw = sprites.hero.width / 8, hh = sprites.hero.height / 4;
      let col = player.frame, row = Math.abs(player.vx) > 0 ? 1 : 0;
      if (!player.grounded) { row = 2; col = 1; }
      if (player.atk) { row = 2; col = 5; }
      ctx.save();
      if (player.facing === -1) { ctx.translate(px + player.w, player.y); ctx.scale(-1, 1); ctx.drawImage(sprites.hero, col*hw, row*hh, hw, hh, 0, 0, player.w, player.h); }
      else ctx.drawImage(sprites.hero, col*hw, row*hh, hw, hh, px, player.y, player.w, player.h);
      ctx.restore();
    } else { ctx.fillStyle = '#ffd700'; ctx.fillRect(px, player.y, player.w, player.h); }
  }
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
function startGameFlow() { if (!gameStarted) { gameStarted = true; loop(); } }
