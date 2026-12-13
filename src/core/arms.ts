// 무술의 등급. 기술은 자산과 달리 등급으로 오르고, 한 번 오르면 떨어지지 않는다 (FR-9).

import { RULES } from './rules';

/** 낮은 등급부터 차례로 적는다. 이름은 고대 노르드어에서 싸우는 사람을 부르는 말이다. */
export const ARMS_RANKS = ['bondi', 'vigr', 'drengr', 'garpr', 'kappi', 'hetja'] as const;

export type ArmsRank = (typeof ARMS_RANKS)[number];

/** 익히는 방법. 방법마다 올라갈 수 있는 등급의 한계가 다르다. */
export type ArmsSource = keyof typeof RULES.arms.ceiling;

/** 쌓은 경험에 해당하는 등급을 돌려준다. */
export function armsRankOf(experience: number): ArmsRank {
  let rank: ArmsRank = 'bondi';
  for (const candidate of ARMS_RANKS) {
    if (experience >= RULES.arms.threshold[candidate]) rank = candidate;
  }
  return rank;
}

/**
 * 어떤 방법으로 amount만큼 익혔을 때의 경험을 돌려준다.
 * 그 방법의 한계 등급에 닿으면 더 늘지 않는다. 이미 한계를 넘은 경험은 그대로 둔다.
 */
export function gainArmsExperience(experience: number, source: ArmsSource, amount: number): number {
  const ceiling = RULES.arms.threshold[RULES.arms.ceiling[source]];
  return Math.max(experience, Math.min(ceiling, experience + amount));
}

/** 그 방법으로 더 익힐 여지가 있는지 확인한다. */
export function canGainArms(experience: number, source: ArmsSource): boolean {
  return experience < RULES.arms.threshold[RULES.arms.ceiling[source]];
}
