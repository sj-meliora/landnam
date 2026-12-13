// 실제 시각을 게임의 날수로 바꾼다 (DP-5). 코어는 시계를 모르고, 며칠을 진행할지만 받는다.

import { advance } from '../core/advance';
import type { GameState } from '../core/state';

/** 게임의 하루에 해당하는 실제 시간. 한 해가 실제 약 18분이다 (FR-3). */
export const MS_PER_DAY = 3_000;

/** 플레이어가 고를 수 있는 배속. */
export const PLAYER_SPEEDS: readonly number[] = [1, 3];

export interface Clock {
  /** 지금의 게임 날짜가 시작된 실제 시각(1970년부터 센 밀리초). */
  readonly anchorMs: number;
  /** 배속. 1이 기본 속도다. */
  readonly speed: number;
}

export interface Ticked {
  readonly state: GameState;
  readonly clock: Clock;
  /** 이번에 진행한 날수. */
  readonly days: number;
}

/**
 * 실제 시각이 nowMs일 때까지 지난 날수만큼 게임을 진행한다.
 * 앱을 켜 둔 동안에는 자주 불러서 하루씩 진행하고, 꺼 두었다가 다시 열었을 때에는 한 번에 여러 날을 진행한다.
 * 답을 기다리는 동안에는 시간이 쌓이지 않는다.
 */
export function tick(state: GameState, clock: Clock, nowMs: number): Ticked {
  // 기다리는 중이거나 폰의 시계가 뒤로 돌아갔으면, 지금 시각에서 다시 센다.
  if (state.pending !== null || nowMs < clock.anchorMs) {
    return { state, clock: { ...clock, anchorMs: nowMs }, days: 0 };
  }

  const msPerDay = MS_PER_DAY / clock.speed;
  const elapsed = Math.floor((nowMs - clock.anchorMs) / msPerDay);
  if (elapsed <= 0) return { state, clock, days: 0 };

  const next = advance(state, elapsed);
  // 멈추는 지점에 닿았으면 남은 시간은 버린다.
  const anchorMs = next.pending !== null ? nowMs : clock.anchorMs + elapsed * msPerDay;
  return { state: next, clock: { ...clock, anchorMs }, days: next.day - state.day };
}

/** 배속을 바꾼다. 바꾼 시각부터 새 속도로 센다. */
export function withSpeed(speed: number, nowMs: number): Clock {
  return { anchorMs: nowMs, speed };
}
