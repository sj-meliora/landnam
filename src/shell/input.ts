// 터치를 받아서 누름과 끌기를 구분해 알려 준다. 마우스와 터치를 같은 방식(Pointer Events)으로 받는다.

/** 손가락이 이만큼(CSS 픽셀) 넘게 움직이면 누른 것이 아니라 끈 것으로 본다. */
const TAP_SLOP = 10;

export interface PointerHandlers {
  readonly onTap: (x: number, y: number) => void;
  /** 끄는 동안 움직인 만큼을 알려 준다. */
  readonly onDrag: (dx: number, dy: number) => void;
  /** 손을 뗐을 때의 속도(CSS 픽셀/초)를 알려 준다. */
  readonly onDragEnd: (vx: number, vy: number) => void;
  /** 두 손가락을 벌리거나 오므린 비율과, 두 손가락의 가운데 자리를 알려 준다. */
  readonly onPinch: (factor: number, x: number, y: number) => void;
}

export function watchPointer(canvas: HTMLCanvasElement, handlers: PointerHandlers): void {
  let active: { id: number; startX: number; startY: number; x: number; y: number; t: number; dragging: boolean } | null = null;
  let vx = 0;
  let vy = 0;
  /** 화면에 닿아 있는 손가락들. 두 개가 되면 끌기를 멈추고 벌림을 잰다. */
  const touches = new Map<number, { x: number; y: number }>();
  let spread = 0;
  const measure = (): { spread: number; x: number; y: number } => {
    const [a, b] = [...touches.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { spread: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const lift = (event: PointerEvent): void => {
    // 두 손가락 조작이 끝났으면 끌기도 끝난 것으로 알린다.
    if (touches.size === 2 && touches.has(event.pointerId)) handlers.onDragEnd(0, 0);
    touches.delete(event.pointerId);
    // 세 손가락에서 둘이 남으면 남은 쌍의 벌림을 새로 잰다. 그러지 않으면 배율이 한 번에 튄다.
    if (touches.size === 2) spread = measure().spread;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  canvas.addEventListener('pointerdown', (event) => {
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2) {
      // 두 번째 손가락이 닿으면 누름도 끌기도 아니다.
      active = null;
      spread = measure().spread;
      handlers.onDragEnd(0, 0);
      return;
    }
    if (!event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    active = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      t: event.timeStamp,
      dragging: false,
    };
    vx = 0;
    vy = 0;
    handlers.onDragEnd(0, 0);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2) {
      const now = measure();
      if (spread > 0 && now.spread > 0) {
        const rect = canvas.getBoundingClientRect();
        handlers.onPinch(now.spread / spread, now.x - rect.left, now.y - rect.top);
      }
      spread = now.spread;
      return;
    }
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (!active.dragging) {
      if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) <= TAP_SLOP) return;
      active.dragging = true;
    }
    const dt = Math.max(1, event.timeStamp - active.t) / 1000;
    // 속도는 조금씩 섞어서 마지막 한 번의 떨림에 흔들리지 않게 한다.
    vx = vx * 0.6 + (dx / dt) * 0.4;
    vy = vy * 0.6 + (dy / dt) * 0.4;
    active.x = event.clientX;
    active.y = event.clientY;
    active.t = event.timeStamp;
    handlers.onDrag(dx, dy);
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!active || active.id !== event.pointerId) return;
    const wasDragging = active.dragging;
    const idle = event.timeStamp - active.t > 80;
    active = null;
    if (wasDragging) {
      handlers.onDragEnd(idle ? 0 : vx, idle ? 0 : vy);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    handlers.onTap(event.clientX - rect.left, event.clientY - rect.top);
  });

  canvas.addEventListener('pointercancel', () => {
    if (active) handlers.onDragEnd(0, 0);
    active = null;
  });
}
