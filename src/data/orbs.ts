import type { Cost, OrbLook } from '../game/types'

/** 한 스테이지에 나오는 구체 묶음. 재료 구체는 롤토체스처럼 파란 구체와 똑같이 보인다. */
export interface OrbSet {
  weight: number
  items: number
  grey?: number
  blue?: number
  gold?: number
}

/**
 * 스테이지 1 ~ 4의 구체 묶음과 확률. 롤토체스 시즌 19.2b와 같다 (2026-12-27 확인).
 * 우리에게 없는 유물이 드는 무지갯빛 구체(2%대) 줄만 뺐다. 5부터는 4와 같다.
 * 금색이 든 줄만 롤토체스의 3배로 올렸다.
 */
export const ORB_SETS: OrbSet[][] = [
  [
    { weight: 35, items: 3, grey: 3 },
    { weight: 35, items: 3, blue: 1 },
    { weight: 9, items: 2, grey: 3, blue: 1 },
    { weight: 9, items: 2, blue: 2 },
    { weight: 3, items: 5, grey: 3 },
    { weight: 3, items: 5, blue: 1 },
    { weight: 3, items: 4, blue: 1 },
    { weight: 2, items: 3, blue: 2 },
    { weight: 1, items: 3, grey: 5 },
  ],
  [
    { weight: 20, items: 3, grey: 1 },
    { weight: 17, items: 2, grey: 1 },
    { weight: 17, items: 2, blue: 1 },
    { weight: 15, items: 3, blue: 1 },
    { weight: 13, items: 2, grey: 2 },
    { weight: 5, items: 3, grey: 3 },
    { weight: 12, items: 2, grey: 1, gold: 1 },
    { weight: 4, items: 2, grey: 1, blue: 1 },
    { weight: 4, items: 2, blue: 2 },
    { weight: 3, items: 2, blue: 1, gold: 1 },
  ],
  [
    { weight: 20, items: 4, grey: 1 },
    { weight: 20, items: 4, grey: 2 },
    { weight: 17, items: 3, grey: 1, blue: 1 },
    { weight: 13, items: 3, grey: 3 },
    { weight: 13, items: 3, blue: 2 },
    { weight: 5, items: 4, blue: 1 },
    { weight: 4, items: 5, grey: 1 },
    { weight: 9, items: 3, grey: 1, gold: 1 },
    { weight: 2, items: 2, blue: 2 },
    { weight: 3, items: 3, blue: 1, gold: 1 },
    { weight: 0.75, items: 4, grey: 1, gold: 1 },
  ],
  [
    { weight: 18, items: 3, grey: 2 },
    { weight: 18, items: 3, grey: 1, blue: 1 },
    { weight: 18, items: 3, grey: 2, blue: 1 },
    { weight: 15, items: 4, grey: 1 },
    { weight: 13, items: 3, grey: 3 },
    { weight: 5, items: 5, grey: 1 },
    { weight: 4, items: 4, grey: 1, blue: 1 },
    { weight: 12, items: 3, grey: 1, gold: 1 },
    { weight: 3, items: 2, blue: 2 },
    { weight: 3, items: 3, blue: 2, gold: 1 },
  ],
]

/** 구체 하나에 든 것. units 는 나오는 포켓몬의 코스트다. */
export interface OrbLoot {
  weight: number
  gold?: number
  units?: Cost[]
  /** 재료 아이템 수 */
  items?: number
  /** 완성 아이템 수 */
  made?: number
  removers?: number
}

/**
 * 구체에 든 것과 확률. from 은 이 표를 쓰기 시작하는 스테이지다. 롤토체스 시즌 19.2b에서 가져왔다 (2026-12-27 확인).
 * 우리에게 없는 재조합기는 제거기로 바꾸고, 복제기 · 뒤집개 · 도적의 장갑 줄은 뺐다.
 */
export const ORB_LOOT: Record<OrbLook, { from: number; loot: OrbLoot[] }[]> = {
  grey: [
    { from: 1, loot: [{ weight: 48, units: [1, 1] }, { weight: 47, units: [2] }, { weight: 4, gold: 2, removers: 1 }] },
    { from: 3, loot: [{ weight: 49, units: [3] }, { weight: 46, gold: 1, units: [2] }, { weight: 4, gold: 3, removers: 1 }] },
  ],
  blue: [
    { from: 1, loot: [{ weight: 33, units: [3, 3] }, { weight: 31, gold: 3, units: [3] }, { weight: 31, units: [2, 2, 2] }, { weight: 2, gold: 6, removers: 1 }] },
    { from: 4, loot: [{ weight: 49, gold: 4, units: [4] }, { weight: 47, gold: 2, units: [3, 3] }, { weight: 3, gold: 8, removers: 1 }] },
  ],
  gold: [
    {
      from: 1,
      loot: [{ weight: 20, gold: 15 }, { weight: 18, made: 1 }, { weight: 15, gold: 6, units: [4, 4] }, { weight: 13, gold: 2, units: [3, 3, 3, 3] }, { weight: 3, gold: 5, units: [3, 3, 3] }],
    },
    {
      from: 4,
      loot: [{ weight: 21, gold: 13, units: [5] }, { weight: 21, gold: 2, items: 2 }, { weight: 16, gold: 10, units: [4, 4] }, { weight: 16, gold: 2, made: 1 }, { weight: 5, gold: 7, units: [5, 5] }],
    },
  ],
}
