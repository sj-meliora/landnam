// 게임의 수치를 모아 둔 곳. 수치를 조정할 때에는 이 파일만 고친다.

export const RULES = {
  /** 시작할 때 가진 것. */
  start: {
    food: 20,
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
  /** 검술 연습: 하루 동안 느는 무술. */
  skillPerDay: 1,
  /** 굶주린 날에 줄어드는 무술과, 먹이를 못 받은 돼지 한 마리에서 빠지는 고기. */
  hungrySkillLossPerDay: 2,
  hungryPigMeatLossPerDay: 1,
} as const;
