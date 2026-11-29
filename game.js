const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// 1. محرك الأصوات
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmInterval = null;
  }
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  toggleMute() {
    this.muted = !this.muted;
    const btn = document.getElementById('muteBtn');
    if (btn) btn.innerText = this.muted ? '🔇' : '🔊';
  }
  playTone(freqStart, freqEnd, type, duration, vol = 0.2) {
    if (this.muted || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, this.ctx.currentTime);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, this.ctx.currentTime + duration);
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  }
  playJump() { this.playTone(180, 480, 'sine', 0.18); }
  playSword() { this.playTone(650, 110, 'triangle', 0.15); }
  playCoin() { this.playTone(987, 1318, 'sine', 0.2); }
  playHitEnemy() { this.playTone(150, 45, 'sawtooth', 0.14); }
  playHurt() { this.playTone(130, 70, 'square', 0.2); }
  playWin() { this.playTone(523, 1046, 'triangle', 0.5); }
  startMusic() {
    if (this.bgmInterval) return;
    const scale = [293.66, 311.13, 369.99, 392.00, 440.00, 466.16, 554.37, 587.33];
    let step = 0;
    this.bgmInterval = setInterval(() => {
      if (this.muted || !this.ctx || !gameStarted) return;
      this.playTone(scale[step % scale.length], null, 'sine', 0.35, 0.04);
      step += (step % 3 === 0) ? 2 : 1;
    }, 420);
  }
}

const sound = new SoundEngine();
const muteBtn = document.getElementById('muteBtn');
if (muteBtn) muteBtn.addEventListener('click', () => sound.toggleMute());

// 2. إزالة اللون الوردي بأمان تام دون إيقاف اللعبة
function processSprite(img) {
  try {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const cx = c.getContext('2d');
    cx.drawImage(img, 0, 0);
    const imgData = cx.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 165 && d[i + 1] < 115 && d[i + 2] > 145) d[i + 3] = 0;
    }
    cx.putImageData(imgData, 0, 0);
    return c;
  } catch (e) {
    return img; // العودة للصورة الأصلية في حال رفض المتصفح التعديل
  }
}

const rawAssets = {
  bg1: 'assets/bg1.png',
  bg2: 'assets/bg2.png',
  bg3: 'assets/bg3.png',
  bg4: 'assets/bg4.png',
  hero: 'assets/hero.png',
  enemies: 'assets/enemies.png',
  items: 'assets/items.png'
};

const sprites = {};
for (const [key, src] of Object.entries(rawAssets)) {
  const img = new Image();
  img.crossOrigin = 'Anonymous';
  img.src = src;
  img.onload = () => {
    sprites[key] = ['hero', 'enemies', 'items'].includes(key) ? processSprite(img) : img;
  };
}

// 3. الجزيئات والفيزياء
let particles = [];
function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.8) * 7,
      life: 25, color, size: 4
    });
  }
}

const GRAVITY = 0.75;
const GROUND_OFFSET = 85;
let cameraX = 0;
let gameStarted = false;
let gameEnded = false;
let hurtCooldown = 0;

const keys = { left: false, right: false, jump: false, attack: false };

function bindTouch(id, keyName) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyName] = true; });
  btn.addEventListener('touchend', (e) => { e.preventDefault(); keys[keyName] = false; });
  btn.addEventListener('mousedown', () => keys[keyName] = true);
  btn.addEventListener('mouseup', () => keys[keyName] = false);
}
bindTouch('btnLeft', 'left');
bindTouch('btnRight', 'right');
bindTouch('btnJump', 'jump');
bindTouch('btnAttack', 'attack');

window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyW') keys.jump = true;
  if (e.code === 'KeyZ' || e.code === 'Enter') keys.attack = true;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyW') keys.jump = false;
  if (e.code === 'KeyZ' || e.code === 'Enter') keys.attack = false;
});

const player = {
  x: 150, y: 100, width: 90, height: 130,
  vx: 0, vy: 0, speed: 6.5, jumpForce: -16,
  grounded: false, facing: 1, hp: 100, coins: 0,
  isAttacking: false, attackTimer: 0, frame: 0, frameTimer: 0
};

const platforms = [
  { x: 550, yOffset: 210, w: 220, h: 25 },
  { x: 900, yOffset: 290, w: 240, h: 25 },
  { x: 1450, yOffset: 220, w: 260, h: 25 },
  { x: 2100, yOffset: 250, w: 300, h: 25 },
  { x: 2800, yOffset: 220, w: 250, h: 25 }
];

const collectibles = [
  { x: 620, yOffset: 260, type: 'coin', collected: false },
  { x: 680, yOffset: 260, type: 'coin', collected: false },
  { x: 990, yOffset: 345, type: 'chest', collected: false },
  { x: 1550, yOffset: 270, type: 'coin', collected: false },
  { x: 2220, yOffset: 305, type: 'chest', collected: false },
  { x: 2900, yOffset: 270, type: 'coin', collected: false },
  { x: 3950, yOffset: 150, type: 'chest', collected: false }
];

const traps = [
  { x: 1220, w: 80, h: 35 },
  { x: 2000, w: 80, h: 35 },
  { x: 2720, w: 80, h: 35 }
];

const enemies = [
  { x: 800, y: 0, w: 90, h: 130, vx: -2.2, minX: 650, maxX: 1100, hp: 50, maxHp: 50, alive: true, row: 0 },
  { x: 1650, y: 0, w: 95, h: 135, vx: -2.5, minX: 1400, maxX: 1900, hp: 75, maxHp: 75, alive: true, row: 1 },
  { x: 2450, y: 0, w: 95, h: 135, vx: -2.8, minX: 2200, maxX: 2750, hp: 75, maxHp: 75, alive: true, row: 2 },
  { x: 3550, y: 0, w: 130, h: 165, vx: -2.2, minX: 3300, maxX: 3850, hp: 150, maxHp: 150, alive: true, row: 4, isBoss: true }
];

function endGame(win) {
  if (gameEnded) return;
  gameEnded = true;
  gameStarted = false;
  if (win) sound.playWin();
  document.getElementById('endTitle').innerText = win ? '🎉 انتصرت وحصلت على كنز علي بابا!' : '💀 انتهت طاقتك!';
  document.getElementById('endStats').innerText = `الذهب المجموع: ${player.coins} قطعة ذهبية`;
  document.getElementById('endScreen').style.display = 'flex';
}

function update() {
  if (!gameStarted || gameEnded) return;
  const groundY = canvas.height - GROUND_OFFSET;
  if (hurtCooldown > 0) hurtCooldown--;

  if (keys.left) { player.vx = -player.speed; player.facing = -1; }
  else if (keys.right) { player.vx = player.speed; player.facing = 1; }
  else { player.vx = 0; }

  if (keys.jump && player.grounded) {
    player.vy = player.jumpForce;
    player.grounded = false;
    sound.playJump();
    spawnParticles(player.x + player.width / 2, groundY, '#d7b899', 8);
  }

  if (keys.attack && !player.isAttacking) {
    player.isAttacking = true;
    player.attackTimer = 18;
    sound.playSword();
  }
  if (player.isAttacking) {
    player.attackTimer--;
    if (player.attackTimer <= 0) player.isAttacking = false;
  }

  player.vy += GRAVITY;
  player.x += player.vx;
  player.y += player.vy;

  if (player.x < 20) player.x = 20;
  if (player.x > 4250) endGame(true);

  player.grounded = false;
  if (player.y + player.height >= groundY) {
    player.y = groundY - player.height;
    player.vy = 0;
    player.grounded = true;
  }

  platforms.forEach(p => {
    const py = canvas.height - p.yOffset;
    if (player.vy >= 0 && player.x + player.width * 0.7 > p.x && player.x + player.width * 0.3 < p.x + p.w &&
        player.y + player.height >= py && player.y + player.height <= py + p.h + player.vy) {
      player.y = py - player.height;
      player.vy = 0;
      player.grounded = true;
    }
  });

  if (Math.abs(player.vx) > 0) {
    player.frameTimer++;
    if (player.frameTimer > 6) { player.frame = (player.frame + 1) % 4; player.frameTimer = 0; }
  } else { player.frame = 0; }

  collectibles.forEach(c => {
    if (c.collected) return;
    const cy = canvas.height - c.yOffset;
    if (player.x < c.x + 50 && player.x + player.width > c.x && player.y < cy + 50 && player.y + player.height > cy) {
      c.collected = true;
      sound.playCoin();
      player.coins += c.type === 'chest' ? 50 : 10;
      spawnParticles(c.x + 25, cy + 25, '#ffd700', 15);
      document.getElementById('coinText').innerText = `🪙 الذهب: ${player.coins}`;
    }
  });

  traps.forEach(t => {
    const ty = groundY - t.h;
    if (hurtCooldown === 0 && player.x + 30 < t.x + t.w && player.x + player.width - 30 > t.x && player.y + player.height > ty + 10) {
      player.hp = Math.max(0, player.hp - 15);
      hurtCooldown = 45;
      player.vy = -10;
      sound.playHurt();
      document.getElementById('hpText').innerText = `❤️ الصحة: ${Math.ceil(player.hp)}`;
      if (player.hp <= 0) endGame(false);
    }
  });

  enemies.forEach(en => {
    if (!en.alive) return;
    en.y = groundY - en.h;
    en.x += en.vx;
    if (en.x <= en.minX || en.x >= en.maxX) en.vx *= -1;

    if (player.isAttacking && player.attackTimer === 12 &&
        Math.abs((player.x + player.width / 2) - (en.x + en.w / 2)) < 125 && Math.abs(player.y - en.y) < 85) {
      en.hp -= 25;
      sound.playHitEnemy();
