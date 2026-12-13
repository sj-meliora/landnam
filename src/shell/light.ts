// 하늘빛의 흐름: 낮, 노을, 밤, 새벽이 천천히 돌아온다.
// 지켜보는 재미를 위한 것이고, 게임의 날짜와는 무관하다. (하루가 3초라서 날짜에 맞추면 깜빡인다.)

export interface Light {
  /** 장면에 곱하는 색 (0~255). 흰색이면 낮이다. */
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** 불빛이 도드라지는 정도 (0: 낮, 1: 한밤). */
  readonly night: number;
}

/** 하늘빛이 한 바퀴 도는 데 걸리는 시간(초). */
export const LIGHT_CYCLE = 300;

type Stop = readonly [at: number, r: number, g: number, b: number, night: number];

// 낮이 길고 밤은 짧다. 밤에도 장면이 잘 보이도록 너무 어둡게 하지 않는다.
const STOPS: readonly Stop[] = [
  [0.0, 255, 255, 255, 0],
  [0.5, 255, 255, 255, 0],
  [0.6, 255, 214, 170, 0.25],
  [0.68, 232, 150, 140, 0.6],
  [0.76, 118, 130, 190, 1],
  [0.88, 118, 130, 190, 1],
  [0.95, 240, 190, 180, 0.35],
  [1.0, 255, 255, 255, 0],
];

export function lightAt(time: number): Light {
  const t = (((time % LIGHT_CYCLE) + LIGHT_CYCLE) % LIGHT_CYCLE) / LIGHT_CYCLE;
  for (let i = 1; i < STOPS.length; i += 1) {
    const a = STOPS[i - 1]!;
    const b = STOPS[i]!;
    if (t <= b[0]) {
      const raw = (t - a[0]) / (b[0] - a[0]);
      const f = raw * raw * (3 - 2 * raw);
      const mix = (x: number, y: number): number => x + (y - x) * f;
      return { r: mix(a[1], b[1]), g: mix(a[2], b[2]), b: mix(a[3], b[3]), night: mix(a[4], b[4]) };
    }
  }
  return { r: 255, g: 255, b: 255, night: 0 };
}
