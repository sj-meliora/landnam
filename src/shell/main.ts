// 진입점. 코어 상태를 만들고, 시계와 저장, 그리기, 입력을 코어에 연결한다.

import { applyCommand, type Command } from '../core/command';
import { LAYOUT } from '../core/layout';
import { createInitialState, type GameState } from '../core/state';
import { watchCanvas, type Surface } from './canvas';
import { MS_PER_DAY, tick, withSpeed, type Clock } from './clock';
import { FOCUS_DOING, createHud, focusBlockedReason, focusEffect } from './hud';
import { watchTaps } from './input';
import { fitView, gridToScreen, type View } from './iso';
import { createLoop } from './loop';
import { focusAt, pick, render } from './render';
import { clearSave, loadSave, storeSave } from './storage';

const canvas = document.getElementById('game');
const hudRoot = document.getElementById('hud');
if (!(canvas instanceof HTMLCanvasElement) || !hudRoot) throw new Error('화면 요소를 찾을 수 없습니다.');

const params = new URLSearchParams(location.search);
/** 주소 끝에 ?dev를 붙이면 배속 조절 같은 개발용 기능이 보인다. */
const dev = params.has('dev');

const saved = loadSave();
let state: GameState = saved?.state ?? createInitialState();
let clock: Clock = { anchorMs: saved?.savedAt ?? Date.now(), speed: 1 };

/** 가로 화면에서 땅의 왼쪽 끝과 화면 사이에 남기는 여백. */
const LEFT_MARGIN = 20;

let surface: Surface | null = null;
let view: View | null = null;

const loop = createLoop(() => {
  if (surface && view) render(surface, view, state);
});

const hud = createHud(
  hudRoot,
  {
    onCommands: (commands) => apply(commands),
    onRestart: () => {
      clearSave();
      clock = { ...clock, anchorMs: Date.now() };
      commit(createInitialState());
    },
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

/** 화면의 크기가 바뀌면 땅의 위치를 다시 정한다. 글자와 선택 창은 장면 위에 겹치므로 자리를 비워 두지 않는다. */
function layout(): void {
  if (!surface) return;
  const fitted = fitView(LAYOUT.cols, LAYOUT.rows, surface.width, surface.height);
  // 가로 화면에서는 땅을 왼쪽에 붙여서, 오른쪽에 겹치는 선택 창이 장면을 덜 가리게 한다.
  const left = gridToScreen(fitted, 0, LAYOUT.rows).x;
  const shift = surface.width > surface.height ? Math.max(0, left - LEFT_MARGIN) : 0;
  view = { ...fitted, originX: fitted.originX - shift };
  loop.invalidate();
}

function refresh(): void {
  hud.update(state);
  loop.invalidate();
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
  layout();
  refresh();
});

watchTaps(canvas, (x, y) => {
  if (!view) return;
  const place = pick(view, x, y);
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
});

if (dev) {
  // 자동 확인 도구가 지금의 상태와 땅의 위치를 읽을 수 있게 한다.
  Object.assign(window, {
    landnam: {
      get state() {
        return state;
      },
      get view() {
        return view;
      },
    },
  });
}

window.setInterval(advanceClock, 250);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
  else advanceClock();
});
window.addEventListener('pagehide', save);

advanceClock();
refresh();
