// 코어 상태를 받아서 농장 장면을 조립하고 그린다. 누른 자리에 무엇이 있는지도 찾는다.

import { SEASON_DAY, seasonOf, type Season } from '../core/calendar';
import { LAYOUT, placeAt, type Place, type Plot } from '../core/layout';
import { RULES } from '../core/rules';
import type { Focus, GameState } from '../core/state';
import type { Surface } from './canvas';
import { gridToScreen, screenToTile, type Point, type View } from './iso';
import {
  HIGHLIGHT,
  NOTCH_CAPACITY,
  RACK_CAPACITY,
  contains,
  corners,
  drawFieldTile,
  drawHouse,
  drawPerson,
  drawPigsty,
  drawRack,
  drawSacks,
  drawYard,
  houseFaces,
  polygon,
  type Ctx,
  type FieldTile,
} from './sprites';

/** 포커스마다 일하는 곳. */
export const FOCUS_PLACE: Record<Focus, Place> = {
  field: 'field',
  fishing: 'rack',
  pigs: 'pigsty',
  sword: 'yard',
};

/** 곳마다 걸리는 포커스. 집에는 포커스가 없다. */
export function focusAt(place: Place): Focus | null {
  const found = (Object.keys(FOCUS_PLACE) as Focus[]).find((focus) => FOCUS_PLACE[focus] === place);
  return found ?? null;
}

interface Palette {
  readonly background: string;
  readonly groundA: string;
  readonly groundB: string;
  readonly edge: string;
  readonly shore: string;
  readonly sea: string;
}

const PALETTE: Record<Season, Palette> = {
  autumn: { background: '#33352a', groundA: '#8a9150', groundB: '#82894b', edge: '#5f6638', shore: '#b7a77a', sea: '#3f6f8f' },
  earlyWinter: { background: '#30332f', groundA: '#8d9172', groundB: '#86896c', edge: '#63664f', shore: '#aba383', sea: '#3d6680' },
  midwinter: { background: '#2c3238', groundA: '#e6ebee', groundB: '#dfe5e9', edge: '#b9c3c9', shore: '#d5dce0', sea: '#b9d3de' },
  thaw: { background: '#30332c', groundA: '#9aa07a', groundB: '#939972', edge: '#6b7054', shore: '#aba383', sea: '#3f6f8f' },
  sowing: { background: '#2f3b2a', groundA: '#6f9a4e', groundB: '#689349', edge: '#4d6f38', shore: '#b7a77a', sea: '#3f7f9f' },
  muster: { background: '#2f3b2a', groundA: '#6a9a45', groundB: '#639340', edge: '#4a6f33', shore: '#b7a77a', sea: '#3f7f9f' },
};

export function render(surface: Surface, view: View, state: GameState): void {
  const { ctx, width, height } = surface;
  const season = seasonOf(state.day);
  const palette = PALETTE[season];
  const snowy = season === 'midwinter';

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);

  drawGround(ctx, view, palette);
  drawField(ctx, view, state, season);

  const focusPlace = state.focus ? FOCUS_PLACE[state.focus] : null;
  if (focusPlace) polygon(ctx, corners(view, LAYOUT.places[focusPlace]), null, HIGHLIGHT, 2.5);

  // 뒤에 있는 것부터 그린다. 앞쪽 꼭짓점의 col과 row를 더한 값이 작을수록 뒤에 있다.
  const items: { depth: number; draw: () => void }[] = [];
  const add = (plot: Plot, draw: () => void): void => {
    items.push({ depth: plot.origin.col + plot.cols + plot.origin.row + plot.rows, draw });
  };
  const { house, pigsty, yard, rack } = LAYOUT.places;

  add(house, () => {
    drawHouse(ctx, view, house, snowy, Math.min(8, Math.ceil(state.meat / 20)));
    // 곡식 자루는 집의 앞쪽 벽 아래에 쌓는다.
    const at = gridToScreen(view, house.origin.col + 0.7, house.origin.row + house.rows + 0.55);
    drawSacks(ctx, view, at, Math.min(12, Math.ceil(state.grain / 30)));
  });
  add(pigsty, () => {
    const sizes = state.pigs.map(
      (pig) => (pig.meat - RULES.pigMeatMin) / (RULES.pigMeatMax - RULES.pigMeatMin),
    );
    drawPigsty(ctx, view, pigsty, sizes);
  });
  add(yard, () => {
    const notches = Math.floor((state.armsExperience / RULES.arms.threshold.vigr) * 6);
    drawYard(ctx, view, yard, Math.min(NOTCH_CAPACITY, notches), snowy);
  });
  add(rack, () => drawRack(ctx, view, rack, Math.min(RACK_CAPACITY, Math.ceil(state.fish / 12))));

  if (focusPlace) {
    const spot = WORK_SPOT[focusPlace];
    if (spot) {
      items.push({
        depth: spot.col + spot.row,
        draw: () => drawPerson(ctx, view, gridToScreen(view, spot.col, spot.row)),
      });
    }
  }

  items.sort((a, b) => a.depth - b.depth);
  for (const item of items) item.draw();
}

/** 일하는 사람이 서는 자리. 그 곳의 그림에 가려지지 않도록 앞쪽에 둔다. */
const WORK_SPOT: Partial<Record<Place, { col: number; row: number }>> = {
  field: { col: 4.4, row: 6 },
  rack: { col: 7.6, row: 7.4 },
  pigsty: { col: 6, row: 2.4 },
  yard: { col: 5.6, row: 4.6 },
};

function drawGround(ctx: Ctx, view: View, palette: Palette): void {
  for (let row = 0; row < LAYOUT.rows; row++) {
    for (let col = 0; col < LAYOUT.cols; col++) {
      const plot: Plot = { origin: { col, row }, cols: 1, rows: 1 };
      let fill = (col + row) % 2 === 0 ? palette.groundA : palette.groundB;
      if (col >= LAYOUT.seaFromCol) fill = palette.sea;
      else if (col === LAYOUT.seaFromCol - 1) fill = palette.shore;
      polygon(ctx, corners(view, plot), fill, col >= LAYOUT.seaFromCol ? null : palette.edge);
    }
  }
}

/** 밭의 칸을 가을에는 뒤쪽부터 거두고, 봄에는 뒤쪽부터 씨를 뿌린다. */
function drawField(ctx: Ctx, view: View, state: GameState, season: Season): void {
  const { field } = LAYOUT.places;
  const total = field.cols * field.rows;
  const standing = Math.ceil((state.standingCrop / RULES.start.standingCrop) * total);
  const sowingDays = SEASON_DAY.muster - SEASON_DAY.sowing;
  const sown = Math.ceil((state.sownDays / sowingDays) * total);

  for (let index = 0; index < total; index++) {
    const col = field.origin.col + (index % field.cols);
    const row = field.origin.row + Math.floor(index / field.cols);
    let kind: FieldTile;
    if (season === 'autumn') kind = index >= total - standing ? 'crop' : 'stubble';
    else if (season === 'midwinter') kind = 'snow';
    else if (season === 'sowing' || season === 'muster') kind = index < sown ? 'sown' : 'fallow';
    else kind = 'stubble';
    drawFieldTile(ctx, view, col, row, kind);
  }
}

/**
 * 화면의 점에 그려진 곳을 돌려준다. 아무것도 없으면 null이다.
 * 집은 뒤쪽의 칸을 가리므로, 집의 그림을 먼저 확인하고 그다음에 땅의 칸을 확인한다.
 */
export function pick(view: View, x: number, y: number): Place | null {
  const point: Point = { x, y };
  if (houseFaces(view, LAYOUT.places.house, false).some((face) => contains(face.points, point))) {
    return 'house';
  }
  const onGround = placeAt(LAYOUT, screenToTile(view, x, y));
  if (onGround) return onGround;

  // 덕장과 말뚝, 울타리는 땅 위로 솟아 있다. 솟은 부분을 눌러도 그 곳으로 친다.
  const below = placeAt(LAYOUT, screenToTile(view, x, y + view.tileH * 0.7));
  return below === 'rack' || below === 'yard' || below === 'pigsty' ? below : null;
}
