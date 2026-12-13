// 게임의 수치를 모아 둔 곳. 수치를 조정할 때에는 이 파일만 고친다.

export const RULES = {
  /** 시작할 때 가진 것. */
  start: {
    grain: 20,
    standingCrop: 300,
    pigs: 3,
    pigMeat: 30,
  },
  /** 식구가 하루에 먹는 식량. */
  householdFoodPerDay: 2,
  /** 밭일: 가을에 하루 동안 거두는 곡식. */
  harvestPerDay: 10,
  /** 낚시: 하루 동안 얻는 식량. */
  fishPerDay: 5,
  /** 낚시: 바다가 언 동안(한겨울부터 해빙까지) 하루 동안 얻는 식량. */
  fishPerDayIced: 2,
  /** 돼지 치기: 가을에 하루 동안 돼지 한 마리에 붙는 고기. */
  fattenPerDay: 0.5,
  /** 돼지 한 마리에서 나오는 고기의 상한과 하한. */
  pigMeatMax: 60,
  pigMeatMin: 10,
  /** 첫서리부터 파종까지 돼지 한 마리가 하루에 먹는 식량. */
  pigFeedPerDay: 0.5,
  /** 굶주린 날에 먹이를 못 받은 돼지 한 마리에서 빠지는 고기. */
  hungryPigMeatLossPerDay: 1,
  /** 무술. 등급은 쌓은 경험으로 정해지고, 떨어지지 않는다. */
  arms: {
    /** 등급에 오르는 데 필요한 경험. 등급이 오를수록 크게 늘어난다. */
    threshold: { bondi: 0, vigr: 60, drengr: 300, garpr: 900, kappi: 2500, hetja: 6000 },
    /** 익히는 방법마다 올라갈 수 있는 등급의 한계. */
    ceiling: {
      /** 혼자 하는 단련(말뚝). */
      solo: 'vigr',
      /** 실전(레이드). */
      combat: 'garpr',
      /** 상대가 있는 수련(윗등급과의 대련). */
      sparring: 'hetja',
    },
    /** 검술 연습: 굶주리지 않은 하루 동안 쌓이는 경험. */
    soloPerDay: 1,
  },
  /** 몸 상태. 일시적이며, 음수는 쇠약이고 양수는 날이 선 상태다. */
  condition: {
    min: -20,
    max: 20,
    /** 굶주린 날에 깎이는 양. */
    hungryLossPerDay: 1,
    /** 검술 연습: 굶주리지 않은 하루 동안 오르는 양. */
    practiceGainPerDay: 1,
    /** 연습을 쉰 날에 날이 무뎌지는 양. */
    sharpDecayPerDay: 0.25,
    /** 제대로 먹은 날에 쇠약에서 회복하는 양. */
    weakRecoveryPerDay: 0.5,
  },
} as const;
