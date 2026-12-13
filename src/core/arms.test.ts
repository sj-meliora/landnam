import { describe, expect, it } from 'vitest';
import { armsRankOf, canGainArms, gainArmsExperience } from './arms';
import { RULES } from './rules';

const { threshold } = RULES.arms;

describe('armsRankOf', () => {
  it('경험이 문턱에 닿으면 그 등급이 된다', () => {
    expect(armsRankOf(0)).toBe('bondi');
    expect(armsRankOf(threshold.vigr - 1)).toBe('bondi');
    expect(armsRankOf(threshold.vigr)).toBe('vigr');
    expect(armsRankOf(threshold.drengr)).toBe('drengr');
    expect(armsRankOf(threshold.garpr)).toBe('garpr');
    expect(armsRankOf(threshold.kappi)).toBe('kappi');
    expect(armsRankOf(threshold.hetja)).toBe('hetja');
    expect(armsRankOf(threshold.hetja * 10)).toBe('hetja');
  });
});

describe('gainArmsExperience', () => {
  it('익히는 방법의 한계까지만 는다', () => {
    expect(gainArmsExperience(0, 'solo', 10)).toBe(10);
    expect(gainArmsExperience(threshold.vigr - 3, 'solo', 10)).toBe(threshold.vigr);
    expect(gainArmsExperience(threshold.garpr - 3, 'combat', 10)).toBe(threshold.garpr);
    expect(gainArmsExperience(threshold.hetja - 3, 'sparring', 10)).toBe(threshold.hetja);
  });

  it('한계가 높은 방법은 낮은 방법이 막힌 뒤에도 는다', () => {
    expect(gainArmsExperience(threshold.vigr, 'combat', 80)).toBe(threshold.vigr + 80);
  });

  it('이미 한계를 넘은 경험은 줄지 않는다', () => {
    expect(gainArmsExperience(threshold.drengr, 'solo', 10)).toBe(threshold.drengr);
  });
});

describe('canGainArms', () => {
  it('한계에 닿으면 거짓이다', () => {
    expect(canGainArms(threshold.vigr - 1, 'solo')).toBe(true);
    expect(canGainArms(threshold.vigr, 'solo')).toBe(false);
    expect(canGainArms(threshold.vigr, 'combat')).toBe(true);
  });
});
