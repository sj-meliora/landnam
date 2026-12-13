import { defineConfig } from 'vitest/config';

// Node의 타입 정의를 따로 설치하지 않으려고, 필요한 만큼만 적는다.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

export default defineConfig({
  // GitHub Pages의 배포 주소가 https://<사용자>.github.io/landnam/ 이므로 기준 경로를 맞춘다 (DP-3).
  base: '/landnam/',
  define: {
    // 화면 구석에 적어서, 지금 보고 있는 것이 새로 배포한 판인지 알 수 있게 한다.
    // CI가 BUILD_ID에 릴리스의 이름과 같은 판 이름을 넣어 준다.
    __BUILD__: JSON.stringify(env['BUILD_ID'] ?? 'dev'),
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
