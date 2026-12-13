// 코어가 받는 명령과 그 처리.
// 껍데기는 상태를 직접 고치지 않고 명령을 보내며, 코어는 새 상태를 돌려준다.

import { canFocus, type Focus, type GameState } from './state';

export type Command =
  /** 포커스를 건다. 멈춰 있을 때에도, 시간이 흐를 때에도 할 수 있다. */
  | { readonly type: 'setFocus'; readonly focus: Focus }
  /** 고기가 많은 돼지부터 count마리를 잡아서 식량으로 바꾼다. */
  | { readonly type: 'slaughter'; readonly count: number }
  /** 답을 기다리는 지점을 넘기고 시간을 다시 흐르게 한다. 포커스가 걸려 있어야 한다. */
  | { readonly type: 'resume' };

/** 명령을 적용한 상태를 돌려준다. 바뀐 것이 없거나 할 수 없는 명령이면 받은 상태를 그대로 돌려준다. */
export function applyCommand(state: GameState, command: Command): GameState {
  switch (command.type) {
    case 'setFocus':
      return setFocus(state, command.focus);
    case 'slaughter':
      return slaughter(state, command.count);
    case 'resume':
      return resume(state);
  }
}

function setFocus(state: GameState, focus: Focus): GameState {
  if (state.pending?.kind === 'muster') return state;
  if (state.focus === focus || !canFocus(state, focus)) return state;
  return { ...state, focus };
}

function slaughter(state: GameState, count: number): GameState {
  if (state.pending?.kind === 'muster') return state;
  const n = Math.min(Math.floor(count), state.pigs.length);
  if (!(n > 0)) return state;

  const byMeat = [...state.pigs].sort((a, b) => b.meat - a.meat);
  const meat = byMeat.slice(0, n).reduce((sum, pig) => sum + pig.meat, 0);
  const next = { ...state, pigs: byMeat.slice(n), meat: state.meat + meat };
  // 돼지가 없어지면 돼지 치기는 더 할 수 없다.
  return next.focus && !canFocus(next, next.focus) ? { ...next, focus: null } : next;
}

function resume(state: GameState): GameState {
  if (state.pending === null || state.pending.kind === 'muster') return state;
  if (state.focus === null || !canFocus(state, state.focus)) return state;
  return { ...state, pending: null };
}
