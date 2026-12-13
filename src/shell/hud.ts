// 날짜와 수치의 표시, 시간이 멈췄을 때의 선택 창. 캔버스 위에 겹친 HTML 요소로 만든다 (DP-7).

import { armsRankOf, type ArmsRank } from '../core/arms';
import { dateOf, seasonOf, type Season } from '../core/calendar';
import type { Command } from '../core/command';
import { RULES } from '../core/rules';
import { canFocus, foodOf, type Decision, type Focus, type GameState } from '../core/state';
import type { Insets } from './iso';

/** 포커스를 걸었을 때 보여 주는 문장. */
export const FOCUS_DOING: Record<Focus, string> = {
  field: '밭일을 한다.',
  fishing: '낚시를 한다.',
  pigs: '돼지를 친다.',
  sword: '검술을 연습한다.',
};

const FOCUS_LABEL: Record<Focus, string> = {
  field: '밭일',
  fishing: '낚시',
  pigs: '돼지 치기',
  sword: '검술 연습',
};

const SEASON_LABEL: Record<Season, string> = {
  autumn: '가을',
  earlyWinter: '초겨울',
  midwinter: '한겨울',
  thaw: '해빙기',
  sowing: '봄',
  muster: '초여름',
};

const RANK_LABEL: Record<ArmsRank, string> = {
  bondi: '본디',
  vigr: '비그르',
  drengr: '드렝그',
  garpr: '가르프',
  kappi: '카피',
  hetja: '헤탸',
};

function conditionLabel(condition: number): string {
  if (condition <= -10) return '쇠약함';
  if (condition < 0) return '지침';
  if (condition === 0) return '보통';
  if (condition < 10) return '몸이 풀림';
  return '날이 섬';
}

/** 지금 그 포커스를 걸 수 없는 이유. 걸 수 있으면 null이다. */
export function focusBlockedReason(state: GameState, focus: Focus): string | null {
  if (state.pending?.kind === 'muster') return '소집되었다. 이제 떠나야 한다.';
  if (canFocus(state, focus)) return null;
  const season = seasonOf(state.day);
  if (focus === 'field') {
    return season === 'autumn' ? '거둘 곡식이 남아 있지 않다.' : '땅이 얼어서 밭일을 할 수 없다.';
  }
  if (focus === 'pigs') {
    return state.pigs.length === 0 ? '돼지가 없다.' : '돼지가 살찔 만큼 살쪘다.';
  }
  return '지금은 할 수 없다.';
}

interface PanelText {
  readonly title: string;
  readonly body: readonly string[];
}

function panelText(state: GameState, decision: Decision): PanelText {
  switch (decision.kind) {
    case 'homecoming':
      return {
        title: '집에 돌아왔다',
        body: [
          '레이드에서 돌아오니 밭의 곡식이 익어 있다. 다음 소집은 내년 초여름이다.',
          '첫서리가 내리기 전에 거두지 못한 곡식은 잃는다.',
        ],
      };
    case 'firstFrost':
      return {
        title: '첫서리가 내렸다',
        body: [
          '이제부터 봄까지 돼지에게 먹이를 줘야 한다. 한 마리가 하루에 식량 0.5를 먹는다.',
          '잡으면 훈제 고기가 되고, 남기면 봄에 새끼를 낳는다.',
        ],
      };
    case 'midwinter':
      return { title: '한겨울이다', body: ['바다가 얼었다. 얼음이 풀릴 때까지 낚시의 수확이 크게 준다.'] };
    case 'thaw':
      return { title: '얼음이 풀렸다', body: ['바다가 열려서 낚시의 수확이 돌아왔다.'] };
    case 'sowing':
      return {
        title: '씨를 뿌릴 때다',
        body: [
          '밭일을 다시 할 수 있다. 지금 뿌린 씨는 레이드에서 돌아온 뒤에 거둔다.',
          '돼지는 다시 숲에서 스스로 먹는다. 소집이 가까우니 몸을 만들어 둘 수도 있다.',
        ],
      };
    case 'focusDone':
      return {
        title: decision.focus === 'field' ? '곡식을 다 거뒀다' : '돼지가 살찔 만큼 살쪘다',
        body: ['다른 할 일을 골라야 한다.'],
      };
    case 'outOfFood':
      return {
        title: '식량이 떨어졌다',
        body: ['굶주리면 몸이 쇠약해지고 돼지도 여윈다. 돼지를 잡거나 낚시로 돌릴 수 있다.'],
      };
    case 'muster':
      return {
        title: '소집되었다',
        body: [
          '수장의 배가 떠날 채비를 한다. 출진은 아직 만들지 않았다.',
          `식량 ${Math.floor(foodOf(state))}, 돼지 ${state.pigs.length}마리, 무술 ${RANK_LABEL[armsRankOf(state.armsExperience)]}, 몸 상태 ${conditionLabel(state.condition)}.`,
          `씨를 뿌린 날 ${state.sownDays}일, 돼지를 돌본 날 ${state.pigCareDays}일, 굶주린 날 ${state.hungryDays}일.`,
        ],
      };
  }
}

export interface HudHandlers {
  /** 명령을 차례로 적용한다. */
  readonly onCommands: (commands: readonly Command[]) => void;
  readonly onRestart: () => void;
  /** 아래는 개발용 기능이다. */
  readonly onSpeed: (speed: number) => void;
  readonly onSkip: (days: number) => void;
}

export interface Hud {
  /** 상태에 맞게 고치고, 글자와 선택 창이 차지하는 높이를 돌려준다. */
  update(state: GameState): Insets;
  /** 잠깐 보였다가 사라지는 알림을 띄운다. */
  toast(text: string): void;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(label: string, onClick: () => void, disabled = false): HTMLButtonElement {
  const node = element('button', 'hud-button', label);
  node.type = 'button';
  node.disabled = disabled;
  node.addEventListener('click', onClick);
  return node;
}

export function createHud(root: HTMLElement, handlers: HudHandlers, dev: boolean): Hud {
  const top = element('div', 'hud-top');
  const dateLine = element('div', 'hud-date');
  const storeLine = element('div', 'hud-line');
  const bodyLine = element('div', 'hud-line');
  top.append(dateLine, storeLine, bodyLine);

  const toastBox = element('div', 'hud-toast');
  const bottom = element('div', 'hud-bottom');
  const panel = element('div', 'hud-panel');
  bottom.append(panel);
  root.append(top, toastBox, bottom);

  if (dev) {
    const bar = element('div', 'hud-dev');
    for (const speed of [1, 10, 60]) bar.append(button(`×${speed}`, () => handlers.onSpeed(speed)));
    bar.append(button('+1일', () => handlers.onSkip(1)));
    bar.append(button('+10일', () => handlers.onSkip(10)));
    bar.append(button('초기화', () => handlers.onRestart()));
    bottom.append(bar);
  }

  /** 첫서리 때 잡기로 고른 돼지의 수. */
  let slaughterCount = 0;
  let panelKey = '';
  let toastTimer: number | undefined;

  const drawPanel = (state: GameState): void => {
    const decision = state.pending;
    panel.replaceChildren();
    panel.hidden = decision === null;
    if (decision === null) return;

    const text = panelText(state, decision);
    panel.append(element('div', 'hud-title', text.title));
    for (const paragraph of text.body) panel.append(element('p', 'hud-text', paragraph));

    const actions = element('div', 'hud-actions');

    if (decision.kind === 'muster') {
      actions.append(button('처음부터 다시', handlers.onRestart));
      panel.append(actions);
      return;
    }

    if (decision.kind === 'firstFrost' && state.pigs.length > 0) {
      const count = Math.min(slaughterCount, state.pigs.length);
      const byMeat = [...state.pigs].sort((a, b) => b.meat - a.meat);
      const meat = byMeat.slice(0, count).reduce((sum, pig) => sum + pig.meat, 0);
      const stepper = element('div', 'hud-stepper');
      stepper.append(
        button('−', () => {
          slaughterCount = Math.max(0, count - 1);
          drawPanel(state);
        }, count === 0),
        element('span', 'hud-count', `${count}마리를 잡는다 (고기 +${meat})`),
        button('+', () => {
          slaughterCount = Math.min(state.pigs.length, count + 1);
          drawPanel(state);
        }, count === state.pigs.length),
      );
      panel.append(stepper);
    }

    if (decision.kind === 'outOfFood' && state.pigs.length > 0) {
      const fattest = Math.max(...state.pigs.map((pig) => pig.meat));
      actions.append(
        button(`돼지 한 마리를 잡는다 (고기 +${fattest})`, () =>
          handlers.onCommands([{ type: 'slaughter', count: 1 }]),
        ),
      );
    }

    // 돼지를 다 잡기로 했다면 돼지 치기로는 넘어갈 수 없다.
    const killsAll = decision.kind === 'firstFrost' && slaughterCount >= state.pigs.length;
    const ready =
      state.focus !== null && canFocus(state, state.focus) && !(killsAll && state.focus === 'pigs');
    panel.append(
      element(
        'p',
        'hud-hint',
        ready
          ? `${FOCUS_DOING[state.focus!]} 다른 일을 하려면 장면에서 그 곳을 누른다.`
          : '밭, 덕장, 돼지우리, 말뚝 중에서 할 일을 눌러서 고른다.',
      ),
    );

    const label = decision.kind === 'homecoming' ? '시작한다' : '계속한다';
    actions.append(
      button(
        label,
        () => {
          const commands: Command[] = [];
          if (decision.kind === 'firstFrost' && slaughterCount > 0) {
            commands.push({ type: 'slaughter', count: slaughterCount });
          }
          commands.push({ type: 'resume' });
          handlers.onCommands(commands);
        },
        !ready,
      ),
    );
    panel.append(actions);
  };

  return {
    update(state) {
      const date = dateOf(state.day);
      const working = state.focus ? `${FOCUS_LABEL[state.focus]} 중` : '할 일 없음';
      dateLine.textContent = `${date.year}년 ${date.month}월 ${date.dayOfMonth}일 · ${SEASON_LABEL[seasonOf(state.day)]} · ${working}`;
      storeLine.textContent = `곡식 ${Math.floor(state.grain)} · 생선 ${Math.floor(state.fish)} · 고기 ${Math.floor(state.meat)} · 돼지 ${state.pigs.length}마리`;
      const toNext = RULES.arms.threshold.vigr - state.armsExperience;
      const progress = toNext > 0 ? ` (비그르까지 ${toNext}일)` : '';
      bodyLine.textContent = `무술 ${RANK_LABEL[armsRankOf(state.armsExperience)]}${progress} · 몸 상태 ${conditionLabel(state.condition)}${state.hungry ? ' · 굶주림' : ''}`;

      // 선택 창은 내용이 바뀔 때에만 다시 만든다. 그래야 누르는 도중에 버튼이 사라지지 않는다.
      const kind = state.pending?.kind ?? 'none';
      if (!panelKey.startsWith(`${kind}|`)) slaughterCount = 0;
      const key = `${kind}|${state.day}|${state.focus}|${state.pigs.length}`;
      if (key !== panelKey) {
        panelKey = key;
        drawPanel(state);
      }

      const height = root.clientHeight;
      const bottomTop = bottom.getBoundingClientRect().top;
      return {
        top: top.getBoundingClientRect().bottom,
        bottom: Math.max(0, height - bottomTop),
      };
    },

    toast(text) {
      toastBox.textContent = text;
      toastBox.classList.add('visible');
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toastBox.classList.remove('visible'), 2500);
    },
  };
}
