// 코어가 받는 명령과 그 처리.
// 껍데기는 상태를 직접 고치지 않고 명령을 보내며, 코어는 새 상태를 돌려준다.

import { isInside, isOnBuilding, type GameState, type Target } from './state';

/** target이 null이면 아무것도 없는 곳을 눌렀다는 뜻이다. */
export type Command = { readonly type: 'select'; readonly target: Target | null };

/** 명령을 적용한 상태를 돌려준다. 바뀐 것이 없으면 받은 상태를 그대로 돌려준다. */
export function applyCommand(state: GameState, command: Command): GameState {
  switch (command.type) {
    case 'select':
      return select(state, command.target);
  }
}

function select(state: GameState, target: Target | null): GameState {
  const next = normalize(state, target);
  return sameTarget(state.selected, next) ? state : { ...state, selected: next };
}

/** 땅 바깥의 칸은 선택을 푸는 것으로, 집이 놓인 칸은 집을 고른 것으로 바꾼다. */
function normalize(state: GameState, target: Target | null): Target | null {
  if (target === null || target.kind !== 'tile') return target;
  if (!isInside(state, target.tile)) return null;
  if (isOnBuilding(state.house, target.tile)) return { kind: 'house' };
  return target;
}

function sameTarget(a: Target | null, b: Target | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === 'tile' && b.kind === 'tile') {
    return a.tile.col === b.tile.col && a.tile.row === b.tile.row;
  }
  return a.kind === b.kind;
}
