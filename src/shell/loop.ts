// 게임 루프. 장면이 살아 움직이도록 화면이 갱신될 때마다 그린다.

/** 한 번에 넘길 수 있는 가장 긴 시간(초). 탭이 가려졌다가 돌아왔을 때 움직임이 튀지 않게 한다. */
const MAX_STEP = 0.1;

export function startLoop(frame: (dt: number, time: number) => void): void {
  let last = performance.now();
  const tick = (now: number): void => {
    const dt = Math.min(MAX_STEP, (now - last) / 1000);
    last = now;
    frame(dt, now / 1000);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
