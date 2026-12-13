// 장면에 생기를 주는 효과: 연기, 모닥불, 물결, 물고기가 만든 파문, 구름 그림자, 갈매기, 눈과 낙엽과 꽃잎.
// 지켜보는 재미를 위한 것이고, 게임의 계산과는 무관하다.

import type { Manifest, Point, SceneSeason } from './art';

interface Puff {
  x: number;
  y: number;
  age: number;
  life: number;
  drift: number;
  size: number;
}

interface Glint {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly speed: number;
  readonly offset: number;
}

interface Flake {
  x: number;
  y: number;
  readonly speed: number;
  readonly sway: number;
  readonly size: number;
}

/** 물고기가 수면을 건드려서 퍼지는 파문. */
interface Ring {
  x: number;
  y: number;
  age: number;
}

/** 화면이 비추는 장면의 범위. 이 밖의 효과는 그리지 않는다. */
export interface View {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** 앞바다로 들어와서 선착장 앞에 잠시 머물다가 돌아가는 배. */
export interface Ship {
  x: number;
  /** 가는 방향: 1이면 오른쪽(들어오는 길), -1이면 왼쪽(돌아가는 길). */
  heading: 1 | -1;
  /** 다음 배가 나타나기까지 남은 시간(초). 배가 떠 있는 동안에는 0이다. */
  wait: number;
  /** 선착장 앞에 머무는 남은 시간(초). */
  moored: number;
}

/** 배가 지나가는 빠르기(장면의 픽셀/초)와, 화면 밖으로 나가는 여유. */
const SHIP_SPEED = 34;
const SHIP_MARGIN = 800;

export interface Fx {
  readonly ship: Ship;
  readonly rings: Ring[];
  nextRing: number;
  readonly puffs: Puff[];
  readonly glints: readonly Glint[];
  readonly flakes: Flake[];
  spawn: number;
}

const RING_LIFE = 3.5;

/** 물가의 선에서 x 자리의 y를 구한다. */
function shoreY(shore: readonly Point[], x: number): number {
  for (let i = 1; i < shore.length; i += 1) {
    const a = shore[i - 1]!;
    const b = shore[i]!;
    if (x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / Math.max(1, b[0] - a[0]);
  }
  return shore[shore.length - 1]![1];
}

export function createFx(manifest: Manifest): Fx {
  const glints: Glint[] = [];
  for (let i = 0; i < 260; i += 1) {
    const x = Math.random() * manifest.w;
    const top = shoreY(manifest.points.shore, x) + 30;
    glints.push({
      x,
      y: top + Math.random() ** 1.4 * (manifest.h - top),
      w: 10 + Math.random() * 26,
      speed: 0.5 + Math.random() * 1.2,
      offset: Math.random() * 6.28,
    });
  }
  const flakes: Flake[] = [];
  for (let i = 0; i < 140; i += 1) {
    flakes.push({ x: Math.random(), y: Math.random(), speed: 0.05 + Math.random() * 0.07, sway: Math.random() * 6.28, size: 1 + Math.random() * 2 });
  }
  return { ship: { x: -SHIP_MARGIN, heading: 1, wait: 25, moored: 0 }, rings: [], nextRing: 2, puffs: [], glints, flakes, spawn: 0 };
}

export function updateFx(fx: Fx, manifest: Manifest, dt: number): void {
  const ship = fx.ship;
  if (ship.wait > 0) {
    ship.wait -= dt;
    if (ship.wait <= 0) {
      ship.wait = 0;
      ship.heading = 1;
      ship.x = -SHIP_MARGIN;
    }
  } else if (ship.moored > 0) {
    ship.moored -= dt;
    if (ship.moored <= 0) {
      ship.moored = 0;
      ship.heading = -1;
    }
  } else {
    // 선착장을 가로지르지 않도록, 그 앞에서 멈췄다가 온 길로 돌아간다.
    const stop = (manifest.sprites['jetty']?.x ?? manifest.w / 2) - 560;
    ship.x += ship.heading * SHIP_SPEED * dt;
    if (ship.heading === 1 && ship.x >= stop) {
      ship.x = stop;
      ship.moored = 40 + Math.random() * 40;
    } else if (ship.x < -SHIP_MARGIN) {
      ship.wait = 60 + Math.random() * 90;
    }
  }
  fx.spawn -= dt;
  if (fx.spawn <= 0) {
    fx.spawn = 0.22;
    for (const [index, source] of manifest.points.smoke.entries()) {
      if (index === 1 && Math.random() < 0.5) continue;
      fx.puffs.push({ x: source[0], y: source[1], age: 0, life: 5 + Math.random() * 3, drift: 10 + Math.random() * 14, size: 10 + Math.random() * 8 });
    }
    const fire = manifest.points.fire;
    fx.puffs.push({ x: fire[0], y: fire[1] - 14, age: 0, life: 2.5 + Math.random(), drift: 8 + Math.random() * 10, size: 5 + Math.random() * 4 });
  }
  for (const puff of fx.puffs) {
    puff.age += dt;
    puff.y -= (26 - puff.age * 2) * dt;
    puff.x += puff.drift * dt * (0.4 + puff.age * 0.25);
  }
  let keep = 0;
  for (const puff of fx.puffs) if (puff.age < puff.life) fx.puffs[keep++] = puff;
  fx.puffs.length = keep;
  fx.nextRing -= dt;
  if (fx.nextRing <= 0) {
    fx.nextRing = 1.5 + Math.random() * 4;
    const x = Math.random() * manifest.w;
    const top = shoreY(manifest.points.shore, x) + 90;
    if (top < manifest.h - 40) fx.rings.push({ x, y: top + Math.random() * (manifest.h - 40 - top), age: 0 });
  }
  for (const ring of fx.rings) ring.age += dt;
  while (fx.rings.length > 0 && fx.rings[0]!.age > RING_LIFE) fx.rings.shift();
  for (const flake of fx.flakes) {
    flake.y += flake.speed * dt;
    flake.x += Math.sin(flake.sway + flake.y * 9) * 0.01 * dt + 0.008 * dt;
    if (flake.y > 1) flake.y -= 1;
    if (flake.x > 1) flake.x -= 1;
  }
}

let waterTopCache: { shore: readonly Point[]; top: number } | null = null;
function waterTop(shore: readonly Point[]): number {
  if (waterTopCache?.shore !== shore) waterTopCache = { shore, top: Math.min(...shore.map((p) => p[1])) - 20 };
  return waterTopCache.top;
}

/** 물 위의 효과. 배경 바로 위, 선착장과 배의 아래에 그린다. */
export function drawWater(ctx: CanvasRenderingContext2D, fx: Fx, manifest: Manifest, time: number, season: SceneSeason, view: View): void {
  const shore = manifest.points.shore;
  // 물가의 가장 높은 곳보다 위만 비추고 있으면 물이 보이지 않는다.
  if (view.y1 < waterTop(shore)) return;
  ctx.save();
  // 물가로 밀려오는 잔물결
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let wave = 0; wave < 4; wave += 1) {
    const travel = (time * 9 + wave * 45) % 180;
    const alpha = Math.sin((travel / 180) * Math.PI) * (season === 'winter' ? 0.1 : 0.2);
    ctx.strokeStyle = `rgba(235, 247, 250, ${alpha})`;
    ctx.beginPath();
    for (const [index, p] of shore.entries()) {
      const y = p[1] + 200 - travel + Math.sin(index * 0.9 + wave * 2 + time * 0.6) * 5;
      if (index === 0) ctx.moveTo(p[0], y);
      else ctx.lineTo(p[0], y);
    }
    ctx.stroke();
  }
  // 물고기가 만든 파문 (바다가 언 한겨울에는 생기지 않는다)
  if (season !== 'winter') {
    ctx.lineWidth = 2;
    for (const ring of fx.rings) {
      if (ring.x < view.x0 - 60 || ring.x > view.x1 + 60 || ring.y < view.y0 - 40 || ring.y > view.y1 + 40) continue;
      const t = ring.age / RING_LIFE;
      for (let i = 0; i < 2; i += 1) {
        const grow = t - i * 0.18;
        if (grow <= 0) continue;
        ctx.strokeStyle = `rgba(240, 250, 252, ${(1 - t) * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, 8 + grow * 46, (8 + grow * 46) * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  // 반짝이는 윤슬
  ctx.fillStyle = '#ffffff';
  for (const glint of fx.glints) {
    if (glint.x < view.x0 - 40 || glint.x > view.x1 + 40 || glint.y < view.y0 || glint.y > view.y1) continue;
    const shine = Math.sin(time * glint.speed + glint.offset);
    if (shine < 0.55) continue;
    ctx.globalAlpha = (shine - 0.55) * (season === 'winter' ? 0.7 : 1.3);
    ctx.beginPath();
    ctx.ellipse(glint.x + Math.sin(time * 0.4 + glint.offset) * 6, glint.y, glint.w, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 땅 위의 효과. 물건과 사람을 다 그린 뒤에 그린다. */
export function drawAir(ctx: CanvasRenderingContext2D, fx: Fx, manifest: Manifest, time: number, view: View): void {
  ctx.save();
  // 모닥불의 일렁이는 빛
  const fire = manifest.points.fire;
  const flicker = 0.75 + Math.sin(time * 11) * 0.12 + Math.sin(time * 23.7) * 0.08;
  const glow = ctx.createRadialGradient(fire[0], fire[1], 0, fire[0], fire[1], 130 * flicker);
  glow.addColorStop(0, `rgba(255, 170, 60, ${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(fire[0] - 140, fire[1] - 140, 280, 280);
  for (let i = 0; i < 3; i += 1) {
    const sway = Math.sin(time * (7 + i * 3) + i) * 4;
    const height = 20 + Math.sin(time * (9 + i * 2.3) + i * 2) * 8;
    ctx.fillStyle = i === 1 ? 'rgba(255, 220, 120, 0.9)' : 'rgba(255, 130, 40, 0.8)';
    ctx.beginPath();
    ctx.moveTo(fire[0] - 9 + i * 9, fire[1] + 2);
    ctx.quadraticCurveTo(fire[0] - 12 + i * 9 + sway, fire[1] - height * 0.5, fire[0] - 9 + i * 9 + sway, fire[1] - height);
    ctx.quadraticCurveTo(fire[0] - 3 + i * 9, fire[1] - height * 0.4, fire[0] - 3 + i * 9, fire[1] + 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // 연기
  for (const puff of fx.puffs) {
    const t = puff.age / puff.life;
    ctx.globalAlpha = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * (1 - t) * 0.3;
    ctx.fillStyle = '#e9e6e0';
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.size * (1 + t * 3.2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 구름의 그림자
  for (let i = 0; i < 3; i += 1) {
    const span = manifest.w + 1800;
    const x = ((time * (14 + i * 5) + i * 1700) % span) - 900;
    const y = 300 + i * 760 + Math.sin(i * 2.1) * 200;
    if (x + 700 < view.x0 || x - 700 > view.x1 || y + 320 < view.y0 || y - 320 > view.y1) continue;
    const shade = ctx.createRadialGradient(x, y, 0, x, y, 700);
    shade.addColorStop(0, 'rgba(12, 20, 45, 0.2)');
    shade.addColorStop(1, 'rgba(12, 20, 45, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.45);
    ctx.translate(-x, -y);
    ctx.fillStyle = shade;
    ctx.fillRect(x - 700, y - 700, 1400, 1400);
    ctx.restore();
  }
  // 갈매기와 그 그림자
  for (let i = 0; i < 4; i += 1) {
    const a = time * (0.16 + i * 0.03) + i * 1.9;
    const cx = manifest.w * (0.25 + i * 0.17);
    const cy = manifest.h * 0.8;
    const x = cx + Math.cos(a) * (520 + i * 60);
    const y = cy + Math.sin(a * 1.3) * 190 - 60;
    const flap = Math.sin(time * 5 + i) * 7;
    ctx.fillStyle = 'rgba(0, 10, 25, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x + 50, y + 120, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4f6f7';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 15, y - flap);
    ctx.quadraticCurveTo(x - 6, y - 5, x, y);
    ctx.quadraticCurveTo(x + 6, y - 5, x + 15, y - flap);
    ctx.stroke();
  }
  ctx.restore();
}

/** 화면에 흩날리는 눈, 낙엽, 꽃잎. 화면의 좌표로 그린다. */
export function drawWeather(ctx: CanvasRenderingContext2D, fx: Fx, width: number, height: number, season: SceneSeason, heavy: boolean): void {
  const count = season === 'winter' ? (heavy ? fx.flakes.length : 70) : season === 'autumn' ? 14 : 9;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const flake = fx.flakes[i]!;
    const x = flake.x * width;
    const y = flake.y * height;
    if (season === 'winter') {
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, flake.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = season === 'spring' ? (i % 2 ? '#fbe9ee' : '#f6f1d8') : i % 2 ? '#d8892b' : '#c9622a';
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 2, flake.sway + flake.y * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
