import { describe, expect, it } from 'vitest';
import { LAYOUT, isOnPlot, placeAt, type Place } from './layout';

describe('LAYOUT', () => {
  it('모든 곳이 땅 안에 있고 바다와 겹치지 않는다', () => {
    for (const plot of Object.values(LAYOUT.places)) {
      expect(plot.origin.col).toBeGreaterThanOrEqual(0);
      expect(plot.origin.row).toBeGreaterThanOrEqual(0);
      expect(plot.origin.col + plot.cols).toBeLessThanOrEqual(LAYOUT.seaFromCol);
      expect(plot.origin.row + plot.rows).toBeLessThanOrEqual(LAYOUT.rows);
    }
  });

  it('곳끼리 서로 겹치지 않는다', () => {
    const owners = new Map<string, Place>();
    for (const [place, plot] of Object.entries(LAYOUT.places) as [Place, (typeof LAYOUT.places)[Place]][]) {
      for (let col = plot.origin.col; col < plot.origin.col + plot.cols; col++) {
        for (let row = plot.origin.row; row < plot.origin.row + plot.rows; row++) {
          const key = `${col},${row}`;
          expect(owners.get(key), `${key}에 ${owners.get(key)}와 ${place}가 겹친다`).toBeUndefined();
          owners.set(key, place);
        }
      }
    }
  });
});

describe('placeAt', () => {
  it('칸에 놓인 곳을 돌려준다', () => {
    expect(placeAt(LAYOUT, { col: 1, row: 1 })).toBe('house');
    expect(placeAt(LAYOUT, { col: 3, row: 7 })).toBe('field');
    expect(placeAt(LAYOUT, { col: 7, row: 6 })).toBe('rack');
  });

  it('빈 칸과 바다, 땅 바깥은 null이다', () => {
    expect(placeAt(LAYOUT, { col: 0, row: 0 })).toBeNull();
    expect(placeAt(LAYOUT, { col: 9, row: 3 })).toBeNull();
    expect(placeAt(LAYOUT, { col: -1, row: 2 })).toBeNull();
  });
});

describe('isOnPlot', () => {
  it('자리가 차지하는 칸만 참이다', () => {
    const { house } = LAYOUT.places;
    expect(isOnPlot(house, { col: 1, row: 1 })).toBe(true);
    expect(isOnPlot(house, { col: 3, row: 2 })).toBe(true);
    expect(isOnPlot(house, { col: 4, row: 2 })).toBe(false);
    expect(isOnPlot(house, { col: 3, row: 3 })).toBe(false);
  });
});
