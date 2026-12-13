// 캔버스를 화면 크기와 화소 밀도에 맞춘다.

export interface Surface {
  readonly ctx: CanvasRenderingContext2D;
  /** CSS 픽셀 단위의 크기. 그리는 코드는 이 단위만 쓴다. */
  readonly width: number;
  readonly height: number;
}

/**
 * 캔버스의 크기가 바뀔 때마다(처음 한 번, 화면 회전, 창 크기 변경) onResize를 부른다.
 * 캔버스의 실제 화소 수는 화소 밀도만큼 키우고, 좌표계는 CSS 픽셀로 맞춘다.
 */
export function watchCanvas(canvas: HTMLCanvasElement, onResize: (surface: Surface) => void): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D를 쓸 수 없습니다.');

  const resize = (): void => {
    // 화소 밀도가 아주 높은 폰에서는 그릴 화소가 너무 많아지므로 상한을 둔다.
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize({ ctx, width, height });
  };

  new ResizeObserver(resize).observe(canvas);
  // 창을 화소 밀도가 다른 모니터로 옮기면 크기는 그대로인데 밀도만 바뀐다.
  window.addEventListener('resize', resize);
  resize();
}
