import { describe, expect, it } from 'vitest';
import { applyCommand } from '../core/command';
import { SEASON_DAY } from '../core/calendar';
import { createInitialState, type GameState } from '../core/state';
import { MS_PER_DAY, tick, withSpeed, type Clock } from './clock';

const clock: Clock = { anchorMs: 1_000_000, speed: 1 };

function running(): GameState {
  const focused = applyCommand(createInitialState(), { type: 'setFocus', focus: 'fishing' });
  return applyCommand(focused, { type: 'resume' });
}

describe('tick', () => {
  it('하루가 다 지나기 전에는 아무것도 바꾸지 않는다', () => {
    const state = running();
    const ticked = tick(state, clock, clock.anchorMs + MS_PER_DAY - 1);
    expect(ticked.state).toBe(state);
    expect(ticked.clock).toBe(clock);
    expect(ticked.days).toBe(0);
  });

  it('지난 날수만큼 진행하고, 하루에 못 미친 시간은 다음으로 넘긴다', () => {
    const ticked = tick(running(), clock, clock.anchorMs + MS_PER_DAY * 3.5);
    expect(ticked.state.day).toBe(3);
    expect(ticked.days).toBe(3);
    expect(ticked.clock.anchorMs).toBe(clock.anchorMs + MS_PER_DAY * 3);

    const later = tick(ticked.state, ticked.clock, clock.anchorMs + MS_PER_DAY * 4);
    expect(later.state.day).toBe(4);
  });

  it('오래 꺼 두었다가 열면 다음 멈추는 지점까지만 진행하고, 남은 시간은 버린다', () => {
    const now = clock.anchorMs + MS_PER_DAY * 5000;
    const ticked = tick(running(), clock, now);
    expect(ticked.state.day).toBe(SEASON_DAY.firstFrost);
    expect(ticked.state.pending).toEqual({ kind: 'firstFrost' });
    expect(ticked.clock.anchorMs).toBe(now);
  });

  it('답을 기다리는 동안에는 시간이 쌓이지 않는다', () => {
    const waiting = createInitialState();
    const now = clock.anchorMs + MS_PER_DAY * 100;
    const ticked = tick(waiting, clock, now);
    expect(ticked.state).toBe(waiting);
    expect(ticked.clock.anchorMs).toBe(now);

    // 답한 뒤에는 그 시각부터 다시 센다.
    const resumed = running();
    expect(tick(resumed, ticked.clock, now + MS_PER_DAY - 1).state.day).toBe(0);
    expect(tick(resumed, ticked.clock, now + MS_PER_DAY).state.day).toBe(1);
  });

  it('폰의 시계가 뒤로 돌아가면 그 시각부터 다시 센다', () => {
    const state = running();
    const ticked = tick(state, clock, clock.anchorMs - 60_000);
    expect(ticked.state).toBe(state);
    expect(ticked.clock.anchorMs).toBe(clock.anchorMs - 60_000);
  });

  it('배속을 올리면 같은 시간에 더 많은 날이 지난다', () => {
    const fast = withSpeed(10, clock.anchorMs);
    expect(tick(running(), fast, clock.anchorMs + MS_PER_DAY).state.day).toBe(10);
  });
});
