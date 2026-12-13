import { describe, expect, it } from 'vitest';
import type { Point } from './art';
import { contains, convexHull } from './geometry';

describe('convexHull', () => {
  it('안쪽의 점을 버리고 바깥의 점만 남긴다', () => {
    const points: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10], [5, 5], [3, 7]];
    const hull = convexHull(points);
    expect(hull).toHaveLength(4);
    expect(hull).not.toContainEqual([5, 5]);
  });
});

describe('contains', () => {
  const square: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10]];

  it('안의 점은 참이고 밖의 점은 거짓이다', () => {
    expect(contains(square, 5, 5)).toBe(true);
    expect(contains(square, 15, 5)).toBe(false);
    expect(contains(square, 5, -1)).toBe(false);
  });

  it('볼록한 도형으로 감싼 뒤에도 원래의 점들이 안에 있다', () => {
    const points: Point[] = [[0, 0], [8, 1], [9, 6], [2, 9], [4, 4]];
    const hull = convexHull(points);
    expect(contains(hull, 4, 4)).toBe(true);
    expect(contains(hull, 5, 5)).toBe(true);
    expect(contains(hull, 20, 20)).toBe(false);
  });
});
