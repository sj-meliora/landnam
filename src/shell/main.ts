// 진입점. 코어 상태를 만들고, 시계와 저장, 그리기, 입력을 코어에 연결한다.

import { applyCommand, type Command } from '../core/command';
import { createInitialState, type GameState } from '../core/state';
import { createActors, updateActors, type Actors } from './actors';
import { loadArt } from './art';
import { clampZoom, clampCamera, scaleFor, toWorld, type Camera } from './camera';
import { watchCanvas, type Surface } from './canvas';
import { MS_PER_DAY, tick, withSpeed, type Clock } from './clock';
import { createFx, updateFx, type Fx } from './fx';
import { FOCUS_DOING, createHud, focusBlockedReason, focusEffect } from './hud';
import { watchPointer } from './input';
import { focusAt, sceneSeason } from './look';
import { startLoop } from './loop';
import { seasonOf } from '../core/calendar';
import { keepAwake } from './awake';
import { createAmbience } from './sound';
import { createScene, drawScene, pick, shiftLight, updateScene, type Scene } from './scene';
import { clearSave, loadSave, storeSave } from './storage';

const canvas = document.getElementById('game');
const ambience = createAmbience();
const hudRoot = document.getElementById('hud');
if (!(canvas instanceof HTMLCanvasElement) || !hudRoot) throw new Error('화면 요소를 찾을 수 없습니다.');

const params = new URLSearchParams(location.search);
/** 주소 끝에 ?dev를 붙이면 배속 조절 같은 개발용 기능이 보인다. */
const dev = params.has('dev');

const saved = loadSave();
let state: GameState = saved?.state ?? createInitialState();
let clock: Clock = { anchorMs: saved?.savedAt ?? Date.now(), speed: 1 };

let surface: Surface | null = null;
let scene: Scene | null = null;
let actors: Actors | null = null;
let fx: Fx | null = null;
let camera: Camera = { x: 0, y: 0 };
/** 손을 뗀 뒤에 화면이 미끄러지는 속도(CSS 픽셀/초). */
let glide = { x: 0, y: 0 };

/** 두 손가락으로 바꾸는 배율. 1이 기본이다. */
let zoom = 1;
/** 화면을 끌고 있는 동안에는 매 프레임을 그린다. */
let dragging = false;
let held = 0;
let skip = false;

function scale(): number {
  return surface && scene ? scaleFor(surface, scene.art.manifest, zoom) : 1;
}

function moveCamera(dx: number, dy: number): void {
  if (!surface || !scene) return;
  const s = scale();
  camera = clampCamera({ x: camera.x - dx / s, y: camera.y - dy / s }, surface, scene.art.manifest, s);
}

const hud = createHud(
  hudRoot,
  {
    onCommands: (commands) => apply(commands),
    onRestart: () => {
      clearSave();
      clock = { ...clock, anchorMs: Date.now() };
      commit(createInitialState());
    },
    onSound: () => ambience.toggle(),
    onSpeed: (speed) => {
      clock = withSpeed(speed, Date.now());
      hud.toast(`배속 ×${speed}`);
    },
    onSkip: (days) => {
      // 시계를 과거로 당겨서, 다음 진행 때 그만큼의 날이 지나게 한다.
      clock = { ...clock, anchorMs: clock.anchorMs - (days * MS_PER_DAY) / clock.speed };
      advanceClock();
    },
  },
  dev,
);

function refresh(): void {
  hud.update(state);
}

function save(): void {
  storeSave({ state, savedAt: clock.anchorMs });
}

/** 상태를 바꾸고, 저장하고, 화면을 고친다. */
function commit(next: GameState): void {
  if (next === state) return;
  state = next;
  save();
  refresh();
}

function apply(commands: readonly Command[]): void {
  const wasWaiting = state.pending !== null;
  let next = state;
  for (const command of commands) next = applyCommand(next, command);
  // 멈춘 지점을 넘겼으면 그 시각부터 다시 센다.
  if (wasWaiting && next.pending === null) clock = { ...clock, anchorMs: Date.now() };
  commit(next);
}

function advanceClock(): void {
  const ticked = tick(state, clock, Date.now());
  clock = ticked.clock;
  // 한꺼번에 여러 날이 지났으면 꺼 둔 동안 지난 것이므로 알려 준다.
  if (ticked.days >= 5 && clock.speed <= 3) hud.toast(`자리를 비운 동안 ${ticked.days}일이 지났다.`);
  commit(ticked.state);
}

watchCanvas(canvas, (next) => {
  surface = next;
  if (scene) zoom = clampZoom(zoom, next, scene.art.manifest);
  // 크기가 바뀌면 캔버스가 지워지므로, 다음 프레임은 거르지 않고 그린다.
  skip = true;
  moveCamera(0, 0);
});

watchPointer(canvas, {
  onTap: (x, y) => {
    if (!surface || !scene) return;
    const at = toWorld(camera, surface, scale(), x, y);
    const place = pick(scene, at.x, at.y);
    if (place === null) return;
    const focus = focusAt(place);
    if (focus === null) {
      hud.toast('집 안은 아직 들어갈 수 없다.');
      return;
    }
    const blocked = focusBlockedReason(state, focus);
    if (blocked) {
      hud.toast(blocked);
      return;
    }
    hud.toast(`${FOCUS_DOING[focus]} ${focusEffect(state, focus)}`);
    apply([{ type: 'setFocus', focus }]);
  },
  onDrag: (dx, dy) => {
    dragging = true;
    moveCamera(dx, dy);
  },
  onDragEnd: (vx, vy) => {
    dragging = false;
    glide = { x: vx, y: vy };
  },
  onPinch: (factor, x, y) => {
    if (!surface || !scene) return;
    // 두 손가락 사이에 있던 장면의 점이 그 자리에 머물도록 화면을 함께 옮긴다.
    const before = toWorld(camera, surface, scale(), x, y);
    zoom = clampZoom(zoom * factor, surface, scene.art.manifest);
    const after = toWorld(camera, surface, scale(), x, y);
    camera = { x: camera.x + before.x - after.x, y: camera.y + before.y - after.y };
    dragging = true;
    moveCamera(0, 0);
  },
});

startLoop((dt, time) => {
  if (!surface || !scene || !actors || !fx) return;
  if (glide.x !== 0 || glide.y !== 0) {
    moveCamera(glide.x * dt, glide.y * dt);
    const slow = Math.exp(-dt * 4.5);
    glide = Math.hypot(glide.x, glide.y) < 8 ? { x: 0, y: 0 } : { x: glide.x * slow, y: glide.y * slow };
  }
  // 화면을 끌고 있지 않을 때에는 한 프레임씩 걸러서 그린다. 풍경은 천천히 움직이므로 티가 나지 않고, 폰이 덜 뜨거워진다.
  const panning = dragging || glide.x !== 0 || glide.y !== 0;
  held += dt;
  skip = !skip && !panning;
  if (skip) return;
  const step = held;
  held = 0;
  updateScene(scene, state, step);
  updateActors(actors, scene.art.manifest, state.pigs.length, state.focus, step);
  updateFx(fx, scene.art.manifest, step);
  drawScene(surface, camera, scale(), scene, actors, fx, state, time);

  // 소리는 화면이 비추는 곳을 따른다: 바닷가에서는 파도가, 모닥불 곁에서는 불이 크게 들린다.
  const { manifest } = scene.art;
  const fire = manifest.points.fire;
  const reach = surface.width / scale() / 2;
  const season = seasonOf(state.day);
  ambience.mix({
    sea: Math.min(1, Math.max(0, (camera.y / manifest.h - 0.35) / 0.4)) * (season === 'midwinter' ? 0.25 : 1),
    fire: Math.max(0, 1 - Math.hypot(camera.x - fire[0], (camera.y - fire[1]) * 2) / (reach * 1.3)),
    wind: season === 'midwinter' ? 1 : season === 'earlyWinter' ? 0.6 : 0.2,
  });
});

loadArt(sceneSeason(state.day), (done) => hud.loading(done))
  .then((art) => {
    scene = createScene(art, state);
    actors = createActors(art.manifest);
    fx = createFx(art.manifest);
    const home = art.manifest.points.home;
    camera = { x: home[0], y: home[1] };
    moveCamera(0, 0);
    hud.loading(null);
    hud.toast('끌어서 둘러보고, 두 손가락으로 넓히거나 당겨 본다.');
  })
  .catch((error: unknown) => {
    hud.toast(error instanceof Error ? error.message : '그림을 불러오지 못했습니다.');
  });

if (dev) {
  // 자동 확인 도구가 지금의 상태와 화면의 위치를 읽을 수 있게 한다.
  Object.assign(window, {
    landnam: {
      get state() {
        return state;
      },
      get camera() {
        return camera;
      },
      get scale() {
        return scale();
      },
      get places() {
        return scene?.art.manifest.places;
      },
      get man() {
        return actors?.man;
      },
      shiftLight,
      get ship() {
        return fx?.ship;
      },
    },
  });
}

window.setInterval(advanceClock, 250);
document.addEventListener('visibilitychange', () => {
  ambience.pause(document.visibilityState === 'hidden');
  if (document.visibilityState === 'hidden') save();
  else advanceClock();
});
window.addEventListener('pagehide', save);

keepAwake();
advanceClock();
refresh();
