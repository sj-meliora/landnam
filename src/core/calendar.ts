// 날짜와 계절의 고비. 게임의 0일째는 레이드에서 돌아온 840년 9월 1일이다.

/** 한 해 안에서 계절의 고비가 오는 날. 귀환한 날부터 센 날수다. */
export const SEASON_DAY = {
  /** 첫서리(10월 31일). 거두지 못한 곡식을 잃고, 돼지에게 먹이가 들기 시작한다. */
  firstFrost: 60,
  /** 한겨울(12월 20일). 바다가 얼어서 낚시의 수확이 준다. */
  midwinter: 110,
  /** 해빙(3월 1일). 낚시의 수확이 돌아온다. */
  thaw: 181,
  /** 파종(4월 15일). 밭일을 다시 할 수 있고, 돼지가 다시 스스로 먹는다. */
  sowing: 226,
  /** 소집(6월 1일). 평시가 끝난다. */
  muster: 273,
} as const;

export type Season = 'autumn' | 'earlyWinter' | 'midwinter' | 'thaw' | 'sowing' | 'muster';

export function seasonOf(day: number): Season {
  if (day < SEASON_DAY.firstFrost) return 'autumn';
  if (day < SEASON_DAY.midwinter) return 'earlyWinter';
  if (day < SEASON_DAY.thaw) return 'midwinter';
  if (day < SEASON_DAY.sowing) return 'thaw';
  if (day < SEASON_DAY.muster) return 'sowing';
  return 'muster';
}

export interface CalendarDate {
  readonly year: number;
  /** 1부터 12까지. */
  readonly month: number;
  readonly dayOfMonth: number;
}

const START_YEAR = 840;
/** 9월 1일은 그 해의 1월 1일부터 244일 뒤다 (840년은 윤년). */
const START_DAY_OF_YEAR = 244;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** 그 시대의 달력(율리우스력)은 4년마다 윤년이다. */
function isLeapYear(year: number): boolean {
  return year % 4 === 0;
}

/** 게임의 날수를 달력의 날짜로 바꾼다. */
export function dateOf(day: number): CalendarDate {
  let year = START_YEAR;
  let dayOfYear = START_DAY_OF_YEAR + Math.floor(day);
  for (;;) {
    const length = isLeapYear(year) ? 366 : 365;
    if (dayOfYear < length) break;
    dayOfYear -= length;
    year += 1;
  }
  let month = 0;
  for (;;) {
    const length = month === 1 && isLeapYear(year) ? 29 : MONTH_DAYS[month]!;
    if (dayOfYear < length) break;
    dayOfYear -= length;
    month += 1;
  }
  return { year, month: month + 1, dayOfMonth: dayOfYear + 1 };
}
