// 게임 루프. 장면이 바뀌었을 때에만 다시 그린다 (DP-2 비고).

export interface Loop {
  /** 다음 화면 갱신 때 다시 그리도록 요청한다. 여러 번 불러도 한 번만 그린다. */
  invalidate(): void;
}

export function createLoop(draw: () => void): Loop {
  let scheduled = false;
  return {
    invalidate() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        draw();
      });
    },
  };
}
