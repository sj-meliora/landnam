import { describe, expect, it } from 'vitest';
import { LIGHT_CYCLE, lightAt } from './light';

describe('하늘빛', () => {
  it('시작할 때에는 낮이다', () => {
    expect(lightAt(0)).toEqual({ r: 255, g: 255, b: 255, night: 0 });
  });

  it('밤에는 푸르고 불빛이 도드라진다', () => {
    const night = lightAt(LIGHT_CYCLE * 0.8);
    expect(night.night).toBe(1);
    expect(night.b).toBeGreaterThan(night.r);
  });

  it('한 바퀴를 돌면 같은 빛으로 돌아온다', () => {
    expect(lightAt(LIGHT_CYCLE * 2.3)).toEqual(lightAt(LIGHT_CYCLE * 0.3));
  });

  it('빛은 끊기지 않고 이어진다', () => {
    for (let t = 0; t < LIGHT_CYCLE; t += 0.5) {
      const a = lightAt(t);
      const b = lightAt(t + 0.5);
      expect(Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)).toBeLessThan(12);
    }
  });
});
