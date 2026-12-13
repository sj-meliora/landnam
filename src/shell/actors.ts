// 장면 안에서 움직이는 사람과 돼지. 보기 좋으라고 움직일 뿐, 게임의 계산에는 관여하지 않는다.

import type { Focus } from '../core/state';
import type { Manifest, Point } from './art';
import { FOCUS_PLACE } from './look';

/** 화면의 세로 1픽셀은 땅의 안쪽으로 2픽셀만큼의 거리다(내려다보는 각도가 30도). */
const DEPTH = 2;

/** 움직이는 방향을 여덟 방향 중 하나로 바꾼다. 0이 화면의 오른쪽이고, 2가 화면의 안쪽(위)이다. */
export function directionOf(dx: number, dy: number): number {
  const angle = Math.atan2(-dy * DEPTH, dx);
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

/** from에서 to 쪽으로 땅 위의 거리 step만큼 옮긴다. 다다랐으면 to를 돌려준다. */
export function stepToward(from: Point, to: Point, step: number): Point {
  const dx = to[0] - from[0];
  const dy = (to[1] - from[1]) * DEPTH;
  const dist = Math.hypot(dx, dy);
  if (dist <= step || dist === 0) return to;
  return [from[0] + (dx / dist) * step, from[1] + ((dy / dist) * step) / DEPTH];
}

/** 네모난 터 안을 어슬렁거리는 짐승. 돼지와 닭이 이렇게 움직인다. */
export interface Roamer {
  /** 터 안의 자리. 0에서 1까지의 두 값이다. */
  u: number;
  v: number;
  targetU: number;
  targetV: number;
  rest: number;
  dir: number;
  moving: boolean;
  phase: number;
}

export interface Man {
  pos: Point;
  /** 거쳐 갈 자리들. 비어 있으면 다 온 것이다. */
  route: Point[];
  dir: number;
  goal: Focus | null;
  phase: number;
}

/** 정해진 길을 따라 집안일을 하러 다니는 식구. */
export interface Walker {
  pos: Point;
  /** 다음에 갈 자리의 순번. */
  next: number;
  rest: number;
  dir: number;
  moving: boolean;
  phase: number;
}

/** 주인을 따라다니는 개. */
export interface Dog {
  pos: Point;
  dir: number;
  moving: boolean;
  phase: number;
}

export interface Actors {
  readonly pigs: Roamer[];
  readonly hens: Roamer[];
  readonly man: Man;
  readonly wife: Walker;
  readonly dog: Dog;
  /** 마당에서 뛰노는 아이. 아버지의 그림을 줄여서 그린다. */
  readonly kid: Roamer;
}

const HEN_COUNT = 5;

export function createActors(manifest: Manifest): Actors {
  const rounds = manifest.points.rounds;
  return {
    pigs: [],
    hens: [],
    man: { pos: manifest.points.door, route: [], dir: 6, goal: null, phase: 0 },
    wife: { pos: rounds?.[2] ?? manifest.points.door, next: 3, rest: 4, dir: 6, moving: false, phase: 0 },
    dog: { pos: dogSpot(manifest, manifest.points.door, null), dir: 7, moving: false, phase: 0 },
    kid: { u: 0.5, v: 0.5, targetU: 0.5, targetV: 0.5, rest: 2, dir: 6, moving: false, phase: 0 },
  };
}

/**
 * from에서 to로 곧장 가는 길이 막힌 곳(center, 반지름 radius)을 지나면, 옆으로 비켜 갈 자리를 구한다.
 * 지나지 않으면 null이다. 거리는 땅의 거리로 잰다.
 */
export function detourAround(from: Point, to: Point, center: Point, radius: number): Point | null {
  const ax = from[0];
  const ay = from[1] * DEPTH;
  const dx = to[0] - ax;
  const dy = to[1] * DEPTH - ay;
  const cx = center[0] - ax;
  const cy = center[1] * DEPTH - ay;
  const length2 = dx * dx + dy * dy;
  if (length2 === 0) return null;
  const t = (cx * dx + cy * dy) / length2;
  if (t <= 0 || t >= 1) return null;
  const px = dx * t - cx;
  const py = dy * t - cy;
  const off = Math.hypot(px, py);
  if (off >= radius) return null;
  // 길이 중심을 정확히 지나면 길의 왼쪽으로 비킨다.
  const length = Math.sqrt(length2);
  const nx = off > 0.001 ? px / off : -dy / length;
  const ny = off > 0.001 ? py / off : dx / length;
  return [center[0] + nx * radius * 1.5, (center[1] * DEPTH + ny * radius * 1.5) / DEPTH];
}

/** 개가 머무르려는 자리. 주인의 곁이되, 선착장에서는 뒤에 앉고 돼지우리에는 들어가지 않는다. */
export function dogSpot(manifest: Manifest, man: Point, goal: Focus | null): Point {
  const k = manifest.k;
  if (goal === 'pigs') return [manifest.points.fire[0] + k * 0.9, manifest.points.fire[1] + k * 0.35];
  if (goal === 'fishing') return [man[0], man[1] - k * 0.6];
  return [man[0] - k * 0.55, man[1] + k * 0.2];
}

/** 우리 안의 자리(u, v)를 장면의 점으로 바꾼다. */
export function penPoint(pen: readonly Point[], u: number, v: number): Point {
  const [a, b, c, d] = pen as [Point, Point, Point, Point];
  const bottom: Point = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const top: Point = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
  return [bottom[0] + (top[0] - bottom[0]) * v, bottom[1] + (top[1] - bottom[1]) * v];
}

function newRoamer(random: () => number): Roamer {
  const u = random();
  const v = random();
  return { u, v, targetU: u, targetV: v, rest: random() * 3, dir: Math.floor(random() * 8), moving: false, phase: 0 };
}

export function updateActors(
  actors: Actors,
  manifest: Manifest,
  pigCount: number,
  focus: Focus | null,
  dt: number,
  random: () => number = Math.random,
): void {
  const { pigs, hens, man, wife } = actors;
  while (pigs.length < pigCount) pigs.push(newRoamer(random));
  pigs.length = Math.min(pigs.length, pigCount);
  roam(pigs, manifest.points.pen, manifest.k * 0.35, 5, dt, random);
  roam([actors.kid], playground(manifest), manifest.k * 1.7, 4, dt, random);
  if (manifest.points.coop) {
    while (hens.length < HEN_COUNT) hens.push(newRoamer(random));
    roam(hens, manifest.points.coop, manifest.k * 0.5, 2.5, dt, random);
  }

  const rounds = manifest.points.rounds;
  if (rounds && rounds.length > 1) {
    wife.phase += dt;
    if (!wife.moving) {
      wife.rest -= dt;
      if (wife.rest <= 0) wife.moving = true;
    } else {
      const target = rounds[wife.next % rounds.length]!;
      const moved = stepToward(wife.pos, target, manifest.k * 1.2 * dt);
      if (moved !== target) wife.dir = directionOf(target[0] - wife.pos[0], target[1] - wife.pos[1]);
      wife.pos = moved;
      if (moved === target) {
        wife.next = (wife.next + 1) % rounds.length;
        wife.moving = false;
        wife.rest = 3 + random() * 6;
      }
    }
  }

  if (man.goal !== focus) {
    man.goal = focus;
    const target = focus ? manifest.places[FOCUS_PLACE[focus]].stand : manifest.points.door;
    const home = manifest.points.home;
    const far = Math.hypot(target[0] - man.pos[0], (target[1] - man.pos[1]) * DEPTH) > manifest.k * 6;
    // 멀리 갈 때에는 마당의 갈림길을 거쳐서 길을 따라 걷는 것처럼 보이게 한다.
    const legs = far ? [home, target] : [target];
    // 모닥불을 가로지르는 길이면 옆으로 돌아간다.
    man.route = [];
    let from = man.pos;
    for (const leg of legs) {
      const detour = detourAround(from, leg, manifest.points.fire, manifest.k * 0.9);
      if (detour) man.route.push(detour);
      man.route.push(leg);
      from = leg;
    }
  }
  man.phase += dt;
  const next = man.route[0];
  if (next) {
    const moved = stepToward(man.pos, next, manifest.k * 1.5 * dt);
    if (moved !== next) man.dir = directionOf(next[0] - man.pos[0], next[1] - man.pos[1]);
    man.pos = moved;
    if (moved === next) man.route.shift();
  }

  // 개는 주인과 조금 떨어지면 따라가고, 곁에 오면 앉는다.
  const dog = actors.dog;
  dog.phase += dt;
  const spot = dogSpot(manifest, man.pos, man.goal);
  const gap = Math.hypot(spot[0] - dog.pos[0], (spot[1] - dog.pos[1]) * DEPTH);
  if (!dog.moving && gap > manifest.k * 0.9) dog.moving = true;
  if (dog.moving) {
    const moved = stepToward(dog.pos, spot, manifest.k * 1.9 * dt);
    if (moved === spot) dog.moving = false;
    else dog.dir = directionOf(spot[0] - dog.pos[0], spot[1] - dog.pos[1]);
    dog.pos = moved;
  }
}

/** 짐승들이 터 안에서 쉬다가 다른 자리로 옮겨 가게 한다. */
function roam(herd: Roamer[], quad: readonly Point[], speed: number, pause: number, dt: number, random: () => number): void {
  for (const animal of herd) {
    animal.phase += dt;
    if (!animal.moving) {
      animal.rest -= dt;
      if (animal.rest <= 0) {
        animal.targetU = random();
        animal.targetV = random();
        animal.moving = true;
      }
      continue;
    }
    const from = penPoint(quad, animal.u, animal.v);
    const to = penPoint(quad, animal.targetU, animal.targetV);
    const next = stepToward(from, to, speed * dt);
    if (next === to) {
      animal.u = animal.targetU;
      animal.v = animal.targetV;
      animal.moving = false;
      animal.rest = 1 + random() * pause;
      continue;
    }
    animal.dir = directionOf(to[0] - from[0], to[1] - from[1]);
    // 터는 평행사변형이라서, 움직인 비율만큼 (u, v)를 옮기면 된다.
    const total = Math.hypot(to[0] - from[0], (to[1] - from[1]) * DEPTH);
    const moved = Math.hypot(next[0] - from[0], (next[1] - from[1]) * DEPTH) / total;
    animal.u += (animal.targetU - animal.u) * moved;
    animal.v += (animal.targetV - animal.v) * moved;
  }
}

/** 걸음은 네 박자다: 한 발을 내딛고, 두 발을 모으고, 다른 발을 내딛고, 다시 모은다. 모은 모습은 서 있는 그림을 쓴다. */
function walkFrame(who: 'man' | 'wife', dir: number, beat: number): string {
  const step = Math.floor(beat) % 4;
  return step % 2 === 1 ? `${who}_idle_${dir}` : `${who}_walk_${dir}_${step / 2}`;
}

/** 지금 사람을 그릴 그림의 이름. */
export function manFrame(man: Man): string {
  if (man.route.length > 0) return walkFrame('man', man.dir, man.phase * 6.8);
  if (man.goal === null) return 'man_idle_6';
  const pose = man.goal;
  const speed = pose === 'sword' ? 2.2 : pose === 'fishing' ? 0.5 : 1.4;
  return `man_${pose}_${Math.floor(man.phase * speed) % 2}`;
}

export function pigFrame(pig: Roamer): string {
  return `pig_${pig.dir}_${pig.moving ? Math.floor(pig.phase * 4) % 2 : 0}`;
}

/** 닭은 걷지 않을 때 모이를 쫀다. */
export function henFrame(hen: Roamer): string {
  if (hen.moving) return `hen_${hen.dir}_${Math.floor(hen.phase * 6) % 2}`;
  return `hen_${hen.dir}_${Math.floor(hen.phase * 2.5) % 3 === 0 ? 2 : 0}`;
}

/** 아이가 뛰노는 터: 마당 갈림길의 흙바닥. 모닥불과는 떨어져 있다. */
export function playground(manifest: Manifest): Point[] {
  const [x, y] = manifest.points.home;
  const k = manifest.k;
  return [
    [x - k * 1.2, y + k * 0.75],
    [x + k * 0.5, y + k * 0.75],
    [x + k * 0.5, y + k * 0.05],
    [x - k * 1.2, y + k * 0.05],
  ];
}

/** 아이의 그림은 아버지의 그림을 이만큼 줄인 것이다. */
export const KID_SCALE = 0.6;

export function kidFrame(kid: Roamer): string {
  return kid.moving ? walkFrame('man', kid.dir, kid.phase * 9) : `man_idle_${kid.dir}`;
}

/** 개는 걷지 않을 때 앉아 있다. */
export function dogFrame(dog: Dog): string {
  return `dog_${dog.dir}_${dog.moving ? Math.floor(dog.phase * 6) % 2 : 2}`;
}

export function wifeFrame(wife: Walker): string {
  return wife.moving ? walkFrame('wife', wife.dir, wife.phase * 6.4) : `wife_idle_${wife.dir}`;
}
