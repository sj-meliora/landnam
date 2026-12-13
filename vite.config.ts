import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages의 배포 주소가 https://<사용자>.github.io/landnam/ 이므로 기준 경로를 맞춘다 (DP-3).
  base: '/landnam/',
  test: {
    include: ['src/**/*.test.ts'],
  },
});
