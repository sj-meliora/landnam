// 터치를 받아서 누른 점을 알려 준다. 마우스와 터치를 같은 방식(Pointer Events)으로 받는다.

/** 손가락이 이만큼(CSS 픽셀) 넘게 움직이면 누른 것으로 보지 않는다. */
const TAP_SLOP = 10;

export function watchTaps(canvas: HTMLCanvasElement, onTap: (x: number, y: number) => void): void {
  let start: { id: number; x: number; y: number } | null = null;

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!start || start.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    start = null;
    if (moved > TAP_SLOP) return;
    const rect = canvas.getBoundingClientRect();
    onTap(event.clientX - rect.left, event.clientY - rect.top);
  });

  canvas.addEventListener('pointercancel', () => {
    start = null;
  });
}
