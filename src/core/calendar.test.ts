import { describe, expect, it } from 'vitest';
import { SEASON_DAY, dateOf, seasonOf } from './calendar';

describe('dateOf', () => {
  it('0일째는 840년 9월 1일이다', () => {
    expect(dateOf(0)).toEqual({ year: 840, month: 9, dayOfMonth: 1 });
  });

  it('계절의 고비는 정해 둔 날짜에 온다', () => {
    expect(dateOf(SEASON_DAY.firstFrost)).toEqual({ year: 840, month: 10, dayOfMonth: 31 });
    expect(dateOf(SEASON_DAY.midwinter)).toEqual({ year: 840, month: 12, dayOfMonth: 20 });
    expect(dateOf(SEASON_DAY.thaw)).toEqual({ year: 841, month: 3, dayOfMonth: 1 });
    expect(dateOf(SEASON_DAY.sowing)).toEqual({ year: 841, month: 4, dayOfMonth: 15 });
    expect(dateOf(SEASON_DAY.muster)).toEqual({ year: 841, month: 6, dayOfMonth: 1 });
  });

  it('해가 바뀌고 윤년을 지나도 맞는다', () => {
    expect(dateOf(121)).toEqual({ year: 840, month: 12, dayOfMonth: 31 });
    expect(dateOf(122)).toEqual({ year: 841, month: 1, dayOfMonth: 1 });
    // 844년은 윤년이다. 844년 2월 29일은 840년 9월 1일부터 1276일 뒤다.
    expect(dateOf(1276)).toEqual({ year: 844, month: 2, dayOfMonth: 29 });
    expect(dateOf(1277)).toEqual({ year: 844, month: 3, dayOfMonth: 1 });
  });
});

describe('seasonOf', () => {
  it('고비가 오는 날부터 다음 철이다', () => {
    expect(seasonOf(0)).toBe('autumn');
    expect(seasonOf(SEASON_DAY.firstFrost - 1)).toBe('autumn');
    expect(seasonOf(SEASON_DAY.firstFrost)).toBe('earlyWinter');
    expect(seasonOf(SEASON_DAY.midwinter)).toBe('midwinter');
    expect(seasonOf(SEASON_DAY.thaw)).toBe('thaw');
    expect(seasonOf(SEASON_DAY.sowing)).toBe('sowing');
    expect(seasonOf(SEASON_DAY.muster)).toBe('muster');
  });
});
