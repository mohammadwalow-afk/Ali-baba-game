const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==========================================
// 1. محرك المؤثرات الصوتية والموسيقى (Web Audio API)
// ==========================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmInterval = null;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    document.getElementById('muteBtn').innerText = this.muted ? '🔇' : '🔊';
  }

  // صوت القفز
  playJump() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(480, this.ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.18);
  }

  // صوت ضربة السيف (هواء + رنين)
  playSword() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(650, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(110, this.ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  // صوت جمع الذهب والكنوز
  playCoin() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.18, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.25);
    });
  }

  // صوت إصابة العدو
  playHitEnemy() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, this.ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.14);
  }

  // صوت تضرر البطل
  playHurt() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(130, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(70, this.ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  // صوت الفوز بالمغامرة
  playWin() {
    if (this.muted || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.12);
      gain.gain.setValueAtTime(0.22, this.ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + i * 0.12 + 0.4);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime + i * 0.12);
      osc.stop(this.ctx.currentTime + i * 0.12 + 0.4);
    });
  }

  // موسيقى خلفية شرقية خفيفة (مقام حجاز)
  startMusic() {
    if (this.bgmInterval) return;
    const hijazScale = [293.66, 311.13, 369.99, 392.00, 440.00, 466.16, 554.37, 587.33];
    let step = 0;
    this.bgmInterval = setInterval(() => {
      if (this.muted || !this.ctx || !gameStarted) return;
      const freq = hijazScale[step % hijazScale.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.35);
      step += (step % 3 === 0) ? 2 : 1;
    }, 420);
  }
}

const sound = new SoundEngine();
document.getElementById('muteBtn').addEventListener('click', () => sound.toggleMute());

// ==========================================
// 2. إزالة الخلفية الوردية (#FF00FF) وتحميل الصور
// ==========================================
function removeMagentaBackground(img) {
  const offCanvas = document.createElement('canvas');
  offCanvas.width = img.width;
  offCanvas.height = img.height;
  const offCtx = offCanvas.getContext('2d');
  offCtx.drawImage(img, 0, 0);

  const imgData = offCtx.getImageData(0, 0, offCanvas.width, offCanvas.height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r > 170 && g < 110 && b > 150) {
      data[i + 3] = 0;
    }
  }
  offCtx.putImageData(imgData, 0, 0);
  return offCanvas;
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
  img.src = src;
  img.onload = () => {
    sprites[key] = ['hero', 'enemies', 'items'].includes(key) ? removeMagentaBackground(img) : img;
  };
}

// ==========================================
// 3. الجزيئات والتأثيرات البصرية (Particles)
// ==========================================
let particles = [];
function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.8) * 7,
      life: 25 + Math.random() * 15,
      color,
      size: 3 + Math.random() * 4
    });
  }
}

// ==========================================
// 4. إعدادات الفيزياء والعالم
// ==========================================
const GRAVITY = 0.75;
const GROUND_OFFSET = 85;
let cameraX = 0;
let gameStarted = false;
let gameEnded = false;
let hurtCooldown = 0;

const keys = { left: false, right: false, jump: false, attack: false };

function bindTouch(id, keyName) {
  const btn = document.getElementById(id);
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

// عملات ذهبية وصناديق كنوز
const collectibles = [
  { x: 620, yOffset: 260, type: 'coin', collected: false },
  { x: 680, yOffset: 260, type: 'coin', collected: false },
  { x: 990, yOffset: 345, type: 'chest', collected: false }, // صندوق كنز فوق المنصة
  { x: 1550, yOffset: 270, type: 'coin', collected: false },
  { x: 2220, yOffset: 305, type: 'chest', collected: false }, // صندوق كنز
  { x: 2900, yOffset: 270, type: 'coin', collected: false },
  { x: 3950, yOffset: 150, type: 'chest', collected: false }  // كنز النهاية في الكهف
];

// أفخاخ أشواك أرضية
const traps = [
  { x: 1220, w: 80, h: 35 },
  { x: 2000, w: 80, h: 35 },
  { x: 2720, w: 80, h: 35 }
];

// الأعداء (مع شريط صحة لكل عدو)
const enemies = [
