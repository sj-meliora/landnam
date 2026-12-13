import { describe, expect, it } from 'vitest';
import { SEASON_DAY } from '../core/calendar';
import { createInitialState } from '../core/state';
import { focusAt, pigScale, placeSprites, sceneSeason } from './look';

describe('placeSprites', () => {
  const start = createInitialState();

  it('가을에는 거둔 만큼 밭의 그림이 바뀐다', () => {
    expect(placeSprites(start)).toContain('field_h0');
    expect(placeSprites({ ...start, standingCrop: 150 })).toContain('field_h3');
    expect(placeSprites({ ...start, standingCrop: 0 })).toContain('field_h6');
  });

  it('겨울에는 밭의 그림이 없고, 봄에는 씨를 뿌린 만큼 이랑이 는다', () => {
    const winter = { ...start, day: SEASON_DAY.midwinter, standingCrop: 0 };
    expect(placeSprites(winter).some((name) => name.startsWith('field'))).toBe(false);
    const spring = { ...start, day: SEASON_DAY.sowing + 5, standingCrop: 0 };
    expect(placeSprites(spring).some((name) => name.startsWith('field'))).toBe(false);
    expect(placeSprites({ ...spring, sownDays: 5 })).toContain('field_s1');
    expect(placeSprites({ ...spring, sownDays: 40 })).toContain('field_s3');
  });

  it('쌓인 식량이 많을수록 높은 단계의 그림을 쓴다', () => {
    const rich = placeSprites({ ...start, grain: 1000, fish: 1000, meat: 1000 });
    expect(rich).toEqual(expect.arrayContaining(['sacks_6', 'fish_6', 'meat_4']));
    const poor = placeSprites({ ...start, grain: 0, fish: 10, meat: 0 });
    expect(poor).toContain('fish_1');
    expect(poor.some((name) => name.startsWith('sacks') || name.startsWith('meat'))).toBe(false);
  });

  it('무술을 익힐수록 수련장이 갖춰진다', () => {
    expect(placeSprites(start)).toContain('yard_0');
    expect(placeSprites({ ...start, armsExperience: 60 })).toContain('yard_2');
  });
});

describe('sceneSeason, focusAt, pigScale', () => {
  it('날짜에 맞는 계절의 배경을 고른다', () => {
    expect(sceneSeason(0)).toBe('autumn');
    expect(sceneSeason(SEASON_DAY.firstFrost)).toBe('winter');
    expect(sceneSeason(SEASON_DAY.thaw)).toBe('spring');
  });

  it('곳과 포커스를 잇는다', () => {
    expect(focusAt('rack')).toBe('fishing');
    expect(focusAt('house')).toBeNull();
  });

  it('살찐 돼지가 더 크다', () => {
    expect(pigScale(60)).toBeGreaterThan(pigScale(30));
    expect(pigScale(30)).toBeGreaterThan(pigScale(10));
  });
});
