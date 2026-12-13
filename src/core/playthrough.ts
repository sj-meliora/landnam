// 정해진 방침대로 한 해를 끝까지 돌려 본다. 수치를 조정하고 검증할 때 쓴다.

import { advance } from './advance';
import { applyCommand, type Command } from './command';
import { createInitialState, type GameState } from './state';

/** 멈춘 지점에서 무엇을 할지 정한다. 돌려준 명령을 차례로 적용한 뒤에 시간을 다시 흐르게 한다. */
export type Policy = (state: GameState) => readonly Command[];

/** 소집까지 진행한 상태를 돌려준다. 방침이 멈춘 지점을 넘기지 못하면 오류를 낸다. */
export function playThrough(policy: Policy, initial: GameState = createInitialState()): GameState {
  let state = initial;
  for (let stops = 0; stops < 1000; stops++) {
    if (state.pending === null) {
      state = advance(state, 10_000);
      continue;
    }
    if (state.pending.kind === 'muster') return state;

    const { kind } = state.pending;
    for (const command of policy(state)) state = applyCommand(state, command);
    const resumed = applyCommand(state, { type: 'resume' });
    if (resumed === state) {
      throw new Error(`${state.day}일째의 ${kind}에서 방침이 포커스를 정하지 못했다.`);
    }
    state = resumed;
  }
  throw new Error('한 해가 끝나지 않았다.');
}
