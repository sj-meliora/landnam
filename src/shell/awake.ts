// 지켜보는 게임이라서, 손을 대지 않아도 화면이 꺼지지 않게 한다 (Screen Wake Lock).
// 지원하지 않는 브라우저에서는 아무 일도 하지 않는다.

export function keepAwake(): void {
  if (!('wakeLock' in navigator)) return;
  let lock: WakeLockSentinel | null = null;
  const acquire = (): void => {
    if (lock !== null || document.visibilityState !== 'visible') return;
    navigator.wakeLock
      .request('screen')
      .then((sentinel) => {
        lock = sentinel;
        // 앱이 화면에서 사라지면 브라우저가 잠금을 풀어 버리므로, 돌아왔을 때 다시 건다.
        sentinel.addEventListener('release', () => {
          lock = null;
        });
      })
      .catch(() => undefined);
  };
  document.addEventListener('visibilitychange', acquire);
  // 브라우저에 따라 사용자가 화면을 한 번 건드린 뒤에야 허락하므로, 첫 터치에도 시도한다.
  document.addEventListener('pointerdown', acquire);
  acquire();
}
