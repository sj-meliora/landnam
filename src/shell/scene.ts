// 구운 그림으로 장면을 조립해서 그리고, 누른 점이 어느 곳인지 찾는다.

import { seasonOf } from '../core/calendar';
import type { Focus, GameState } from '../core/state';
import { dogFrame, henFrame, kidFrame, KID_SCALE, manFrame, playground, penPoint, pigFrame, wifeFrame, type Actors } from './actors';
import { loadBackground, type Art, type Place, type Point, type SceneSeason } from './art';
import { toScreen, type Camera, type Viewport } from './camera';
import type { Surface } from './canvas';
import { drawAir, drawWater, drawWeather, type Fx } from './fx';
import { contains, convexHull } from './geometry';
import { lightAt } from './light';
import { FOCUS_PLACE, pigScale, placeSprites, sceneSeason } from './look';

/** 겹친 곳에서는 앞에 적힌 곳을 먼저 고른다. */
const PICK_ORDER: readonly Place[] = ['yard', 'pigsty', 'rack', 'field', 'house'];

const PLACE_LABEL: Record<Place, string> = { house: '집', field: '밭', rack: '덕장', pigsty: '돼지우리', yard: '수련장' };

export interface Scene {
  readonly art: Art;
  readonly hulls: Record<Place, Point[]>;
  /** 계절이 바뀔 때 앞 계절의 배경을 서서히 걷어 낸다. */
  season: SceneSeason;
  previous: SceneSeason | null;
  fade: number;
  /** 불러오는 중인 계절의 배경. */
  loading: SceneSeason | null;
}

export function createScene(art: Art, state: GameState): Scene {
  const hulls = {} as Record<Place, Point[]>;
  for (const place of PICK_ORDER) hulls[place] = convexHull(art.manifest.places[place].poly);
  // 그림을 불러오는 사이에 날짜가 넘어갔을 수 있으므로, 실제로 불러온 배경의 계절에서 시작한다.
  const loaded = (Object.keys(art.backgrounds) as SceneSeason[])[0] ?? sceneSeason(state.day);
  return { art, hulls, season: loaded, previous: null, fade: 1, loading: null };
}

/** 장면의 점 (x, y)에 있는 곳을 찾는다. 선착장과 그 앞의 배를 눌러도 덕장(낚시)이다. */
export function pick(scene: Scene, x: number, y: number): Place | null {
  for (const place of PICK_ORDER) if (contains(scene.hulls[place], x, y)) return place;
  const jetty = scene.art.manifest.sprites['jetty'];
  if (jetty && x >= jetty.x - 60 && x <= jetty.x + jetty.w + 260 && y >= jetty.y && y <= jetty.y + jetty.h) return 'rack';
  return null;
}

export function updateScene(scene: Scene, state: GameState, dt: number): void {
  const season = sceneSeason(state.day);
  const backgrounds = scene.art.backgrounds;
  if (season !== scene.season && scene.fade === 1) {
    if (backgrounds[season]) {
      scene.previous = scene.season;
      scene.season = season;
      scene.fade = 0;
    } else if (scene.loading === null) {
      // 새 계절의 배경은 필요해졌을 때 불러온다. 다 불러올 때까지는 앞 계절의 풍경이 남아 있다.
      scene.loading = season;
      loadBackground(season)
        .then((image) => {
          backgrounds[season] = image;
          scene.loading = null;
        })
        .catch(() => {
          // 통신이 끊겼으면 잠시 뒤에 다시 시도한다.
          window.setTimeout(() => {
            scene.loading = null;
          }, 5000);
        });
    }
  }
  if (scene.fade < 1) {
    scene.fade = Math.min(1, scene.fade + dt / 3);
    if (scene.fade === 1 && scene.previous) {
      // 지금 계절이 아닌 배경은 모두 놓아서 메모리를 돌려준다.
      // 불러오는 사이에 계절이 한 번 더 바뀌어서 쓰이지 못한 배경도 여기서 놓인다.
      for (const key of Object.keys(backgrounds) as SceneSeason[]) if (key !== scene.season) delete backgrounds[key];
      scene.previous = null;
    }
  }
}

function drawSprite(ctx: CanvasRenderingContext2D, scene: Scene, name: string): void {
  const rect = scene.art.manifest.sprites[name];
  const image = scene.art.images.get(name);
  if (rect && image) ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
}

function drawActor(ctx: CanvasRenderingContext2D, scene: Scene, name: string, at: Point, scale = 1): void {
  const frame = scene.art.manifest.actors[name];
  const image = scene.art.images.get(name);
  if (!frame || !image) return;
  ctx.drawImage(image, at[0] - frame.ax * scale, at[1] - frame.ay * scale, frame.w * scale, frame.h * scale);
}

export function drawScene(
  surface: Surface,
  camera: Camera,
  scale: number,
  scene: Scene,
  actors: Actors,
  fx: Fx,
  state: GameState,
  time: number,
): void {
  const { ctx, width, height } = surface;
  const { manifest } = scene.art;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-camera.x, -camera.y);

  // 배경은 화면에 보이는 부분만 그린다.
  const x0 = Math.max(0, Math.floor(camera.x - width / scale / 2));
  const y0 = Math.max(0, Math.floor(camera.y - height / scale / 2));
  const w = Math.min(manifest.w - x0, Math.ceil(width / scale) + 2);
  const h = Math.min(manifest.h - y0, Math.ceil(height / scale) + 2);
  const behind = scene.previous ? scene.art.backgrounds[scene.previous] : undefined;
  const front = scene.art.backgrounds[scene.season];
  if (behind) ctx.drawImage(behind, x0, y0, w, h, x0, y0, w, h);
  ctx.globalAlpha = behind ? scene.fade : 1;
  if (front) ctx.drawImage(front, x0, y0, w, h, x0, y0, w, h);
  ctx.globalAlpha = 1;

  const view = { x0, y0, x1: x0 + w, y1: y0 + h };
  drawWater(ctx, fx, manifest, time, scene.season, view);
  drawSprite(ctx, scene, 'jetty');
  const boat = manifest.points.boat;
  const bob = Math.sin(time * 1.1) * 3;
  ctx.save();
  ctx.translate(boat[0], boat[1] + bob);
  ctx.rotate(Math.sin(time * 0.8) * 0.025);
  drawActor(ctx, scene, 'boat', [0, 0]);
  ctx.restore();

  // 앞바다에 들어오는 배. 바다가 어는 한겨울에는 다니지 않는다.
  const ship = fx.ship;
  if (ship.wait === 0 && seasonOf(state.day) !== 'midwinter' && manifest.actors['ship_0']) {
    const at: Point = [ship.x, manifest.h - 110 + Math.sin(time * 0.9) * 4];
    // 배가 지나간 자리에 남는 물살
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 247, 250, 0.35)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < (ship.moored > 0 ? 0 : 5); i += 1) {
      const back = at[0] - ship.heading * (200 + i * 90 + ((time * 40) % 90));
      ctx.globalAlpha = 1 - i / 5;
      ctx.beginPath();
      ctx.moveTo(back, at[1] + 6 - i * 3);
      ctx.lineTo(back - ship.heading * 46, at[1] + 6 - i * 3);
      ctx.moveTo(back, at[1] + 46 + i * 5);
      ctx.lineTo(back - ship.heading * 46, at[1] + 46 + i * 5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.rotate(Math.sin(time * 0.7) * 0.012);
    drawActor(ctx, scene, ship.heading === 1 ? 'ship_0' : 'ship_4', [0, 0]);
    ctx.restore();
  }

  for (const name of placeSprites(state)) drawSprite(ctx, scene, name);

  // 사람과 돼지는 화면의 위쪽(먼 쪽)부터 그려서 서로 가리게 한다.
  const drawn: { y: number; draw: () => void }[] = actors.pigs.map((pig, index) => {
    const at = penPoint(manifest.points.pen, pig.u, pig.v);
    const size = pigScale(state.pigs[index]?.meat ?? 30);
    return { y: at[1], draw: () => drawActor(ctx, scene, pigFrame(pig), at, size) };
  });
  const man = actors.man;
  const working = man.route.length === 0 && man.goal !== null;
  const lift = working ? Math.abs(Math.sin(time * 3)) * 1.5 : 0;
  const inPen = man.goal === 'pigs' && man.route.length === 0;
  const manDraw = { y: man.pos[1], draw: () => drawActor(ctx, scene, manFrame(man), [man.pos[0], man.pos[1] - lift]) };
  if (inPen) drawn.push(manDraw);
  drawn.sort((a, b) => a.y - b.y);
  for (const item of drawn) item.draw();
  drawSprite(ctx, scene, 'pen_front');

  // 우리 밖을 다니는 사람과 닭도 먼 쪽부터 그린다.
  const outside: { y: number; draw: () => void }[] = inPen ? [] : [manDraw];
  const coop = manifest.points.coop;
  if (coop) {
    for (const hen of actors.hens) {
      const at = penPoint(coop, hen.u, hen.v);
      outside.push({ y: at[1], draw: () => drawActor(ctx, scene, henFrame(hen), at) });
    }
  }
  const wife = actors.wife;
  if (manifest.points.rounds) outside.push({ y: wife.pos[1], draw: () => drawActor(ctx, scene, wifeFrame(wife), wife.pos) });
  const kid = actors.kid;
  const kidAt = penPoint(playground(manifest), kid.u, kid.v);
  outside.push({ y: kidAt[1], draw: () => drawActor(ctx, scene, kidFrame(kid), kidAt, KID_SCALE) });
  const dog = actors.dog;
  if (manifest.actors['dog_0_0']) outside.push({ y: dog.pos[1], draw: () => drawActor(ctx, scene, dogFrame(dog), dog.pos) });
  outside.sort((a, b) => a.y - b.y);
  for (const item of outside) item.draw();

  drawAir(ctx, fx, manifest, time, view);
  drawLight(ctx, scene, time + lightShift, x0, y0, w, h, time);
  ctx.restore();

  drawWeather(ctx, fx, width, height, scene.season, seasonOf(state.day) === 'midwinter');
  drawLabels(surface, camera, scale, scene, state.focus);
}

/** 자동 확인 도구가 하늘빛의 때를 옮길 수 있게 한다. */
let lightShift = 0;
export function shiftLight(seconds: number): void {
  lightShift = seconds;
}

/** 하늘빛을 장면에 입히고, 어두울 때에는 모닥불과 문간의 불빛을 밝힌다. */
function drawLight(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  lightTime: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  time: number,
): void {
  const light = lightAt(lightTime);
  if (light.night <= 0.001 && light.r > 254) return;
  const { fire, door, smoke } = scene.art.manifest.points;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${light.r | 0}, ${light.g | 0}, ${light.b | 0})`;
  ctx.fillRect(x0, y0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const flicker = 0.85 + Math.sin(time * 9) * 0.08 + Math.sin(time * 21.3) * 0.06;
  const lamps: readonly (readonly [number, number, number, number])[] = [
    [fire[0], fire[1] - 10, 420 * flicker, 0.55],
    [door[0], door[1] - 50, 230, 0.4],
    ...smoke.slice(1).map((p) => [p[0] - 40, p[1] + 150, 160, 0.22] as const),
  ];
  for (const [x, y, radius, strength] of lamps) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgba(255, 176, 84, ${strength * light.night})`);
    glow.addColorStop(0.45, `rgba(255, 140, 50, ${strength * 0.35 * light.night})`);
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.6);
    ctx.translate(-x, -y);
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** 누를 수 있는 곳의 이름표. 화면의 좌표로 그려서 크기가 늘 같다. */
function drawLabels(surface: Surface, camera: Camera, scale: number, scene: Scene, focus: Focus | null): void {
  const { ctx, width, height } = surface;
  const view: Viewport = { width, height };
  ctx.save();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const place of PICK_ORDER) {
    if (place === 'house') continue;
    const at = scene.art.manifest.places[place].label;
    const p = toScreen(camera, view, scale, at[0], at[1]);
    if (p.x < -40 || p.x > width + 40 || p.y < -20 || p.y > height + 20) continue;
    const active = focus !== null && FOCUS_PLACE[focus] === place;
    const text = PLACE_LABEL[place];
    const w = ctx.measureText(text).width + 18;
    ctx.fillStyle = active ? 'rgba(255, 226, 150, 0.95)' : 'rgba(24, 20, 14, 0.62)';
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2, p.y - 11, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = active ? '#2a1e10' : '#f3ead6';
    ctx.fillText(text, p.x, p.y + 0.5);
  }
  ctx.restore();
}
