// 진입점. 코어 상태를 만들고, 그리기와 입력을 코어에 연결한다.

import { applyCommand } from '../core/command';
import { createInitialState } from '../core/state';
import { watchCanvas, type Surface } from './canvas';
import { watchTaps } from './input';
import { fitView, type View } from './iso';
import { createLoop } from './loop';
import { pick, render } from './render';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('캔버스를 찾을 수 없습니다.');

let state = createInitialState();
let surface: Surface | null = null;
let view: View | null = null;

const loop = createLoop(() => {
  if (surface && view) render(surface, view, state);
});

watchCanvas(canvas, (next) => {
  surface = next;
  view = fitView(state.cols, state.rows, next.width, next.height);
  loop.invalidate();
});

watchTaps(canvas, (x, y) => {
  if (!view) return;
  const next = applyCommand(state, { type: 'select', target: pick(view, state, x, y) });
  if (next === state) return;
  state = next;
  loop.invalidate();
});
