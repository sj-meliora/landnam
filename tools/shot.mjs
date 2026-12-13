// 폰 크기의 화면으로 게임을 띄워서 한 장 찍는다. 고친 것을 눈으로 확인할 때 쓴다.
// 쓰는 법: node tools/shot.mjs [결과.png] [주소 뒤에 붙일 것, 예: "?dev"] [찍기 전에 기다릴 초]
// 먼저 `npm run build`로 dist를 만들어 두어야 한다.
import { createRequire } from 'node:module';
import { preview } from 'vite';

// playwright는 저장소가 아니라 작업 환경에 설치되어 있다.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');

const [out = 'shot.png', query = '', wait = '3'] = process.argv.slice(2);
const PORT = 4179;

const server = await preview({ preview: { port: PORT, strictPort: true } });
try {
  const browser = await chromium.launch();
  // 가로로 든 폰의 화면 크기. 사람에게 보여 줄 그림이면 SHOT_SCALE=2로 찍는다.
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: Number(process.env.SHOT_SCALE ?? 1),
    hasTouch: true,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(`http://localhost:${PORT}/landnam/${query}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(Number(wait) * 1000);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(errors.length === 0 ? `${out}: 오류 없음` : `${out}: 오류 ${errors.length}건\n${errors.join('\n')}`);
  process.exitCode = errors.length === 0 ? 0 : 1;
} finally {
  await server.close();
}
