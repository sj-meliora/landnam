import { describe, expect, it } from 'vitest';
import type { Manifest, Point } from './art';
import { createActors, detourAround, directionOf, dogFrame, dogSpot, manFrame, penPoint, stepToward, updateActors } from './actors';

const place = (stand: Point) => ({ poly: [], label: stand, stand });
const manifest = {
  w: 4096, h: 2304, k: 100, sprites: {}, actors: {},
  places: { house: place([0, 0]), field: place([500, 1000]), rack: place([2000, 1900]), pigsty: place([2100, 900]), yard: place([1900, 1100]) },
  points: { pen: [[0, 100], [200, 100], [220, 0], [20, 0]], smoke: [], fire: [0, 0], boat: [0, 0], shore: [], door: [1800, 900], home: [1850, 1000] },
} as unknown as Manifest;

describe('directionOf', () => {
  it('화면의 오른쪽이 0, 위쪽이 2, 왼쪽이 4, 아래쪽이 6이다', () => {
    expect(directionOf(10, 0)).toBe(0);
    expect(directionOf(0, -10)).toBe(2);
    expect(directionOf(-10, 0)).toBe(4);
    expect(directionOf(0, 10)).toBe(6);
  });
});

describe('stepToward', () => {
  it('가까우면 목적지에 닿고, 멀면 그쪽으로 조금 간다', () => {
    const to: Point = [100, 0];
    expect(stepToward([95, 0], to, 10)).toBe(to);
    expect(stepToward([0, 0], to, 10)).toEqual([10, 0]);
  });

  it('화면의 세로 방향은 땅에서 두 배의 거리다', () => {
    expect(stepToward([0, 0], [0, 100], 10)).toEqual([0, 5]);
  });
});

describe('updateActors', () => {
  it('돼지의 수를 살림에 맞추고, 돼지는 우리 밖으로 나가지 않는다', () => {
    const actors = createActors(manifest);
    let seed = 1;
    const random = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 600; i += 1) updateActors(actors, manifest, 3, null, 0.1, random);
    expect(actors.pigs).toHaveLength(3);
    for (const pig of actors.pigs) {
      expect(pig.u).toBeGreaterThanOrEqual(0);
      expect(pig.u).toBeLessThanOrEqual(1);
      expect(pig.v).toBeGreaterThanOrEqual(0);
      expect(pig.v).toBeLessThanOrEqual(1);
    }
    updateActors(actors, manifest, 1, null, 0.1, random);
    expect(actors.pigs).toHaveLength(1);
  });

  it('포커스를 걸면 사람이 그 곳으로 걸어가서 일한다', () => {
    const actors = createActors(manifest);
    updateActors(actors, manifest, 0, 'fishing', 0.1);
    expect(manFrame(actors.man)).toMatch(/^man_walk_/);
    for (let i = 0; i < 600; i += 1) updateActors(actors, manifest, 0, 'fishing', 0.1);
    expect(actors.man.pos).toEqual(manifest.places.rack.stand);
    expect(manFrame(actors.man)).toMatch(/^man_fishing_/);
  });

  it('할 일이 없으면 문 앞에 서 있다', () => {
    const actors = createActors(manifest);
    updateActors(actors, manifest, 0, null, 0.1);
    expect(manFrame(actors.man)).toBe('man_idle_6');
  });
});

describe('penPoint', () => {
  it('우리의 네 귀퉁이를 잇는다', () => {
    expect(penPoint(manifest.points.pen, 0, 0)).toEqual([0, 100]);
    expect(penPoint(manifest.points.pen, 1, 1)).toEqual([220, 0]);
  });
});

describe('개', () => {
  it('주인이 일하러 가면 따라가서 곁에 앉는다', () => {
    const actors = createActors(manifest);
    for (let i = 0; i < 1200; i += 1) updateActors(actors, manifest, 0, 'field', 0.05);
    expect(actors.man.route).toEqual([]);
    expect(actors.dog.pos).toEqual(dogSpot(manifest, actors.man.pos, 'field'));
    expect(dogFrame(actors.dog)).toMatch(/^dog_\d_2$/);
  });

  it('돼지우리에는 따라 들어가지 않고 모닥불 곁에서 기다린다', () => {
    const actors = createActors(manifest);
    for (let i = 0; i < 1200; i += 1) updateActors(actors, manifest, 0, 'pigs', 0.05);
    expect(actors.dog.pos).toEqual([90, 35]);
  });
});

describe('detourAround', () => {
  it('막힌 곳을 지나는 길이면 옆으로 비켜 갈 자리를 준다', () => {
    const detour = detourAround([0, 0], [200, 0], [100, 5], 40);
    expect(detour).not.toBeNull();
    expect(detour![0]).toBeCloseTo(100);
    expect(detour![1]).toBeLessThan(-20);
  });

  it('막힌 곳에서 먼 길이면 그대로 간다', () => {
    expect(detourAround([0, 0], [200, 0], [100, 60], 40)).toBeNull();
    expect(detourAround([0, 0], [200, 0], [300, 0], 40)).toBeNull();
  });
});
