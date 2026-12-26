import type { TypeId } from '../game/types'

export interface Personality {
  name: string
  /** reroll: 별 올리기, fast: 레벨 먼저, economy: 이자 먼저, balanced: 고르게 */
  style: 'reroll' | 'fast' | 'economy' | 'balanced'
  /** 평소에 남겨 두는 골드 */
  saveGold: number
  /** 밀어줄 타입이 정해지지 않았을 때 좋아하는 타입 */
  favorite: TypeId[]
}

/** 이름과 수치는 [임시]다. */
export const PERSONALITIES: Personality[] = [
  { name: '불씨', style: 'reroll', saveGold: 40, favorite: ['fire', 'fighting', 'dark'] },
  { name: '물결', style: 'balanced', saveGold: 30, favorite: ['water', 'ice', 'flying'] },
  { name: '새싹', style: 'economy', saveGold: 40, favorite: ['grass', 'bug', 'poison'] },
  { name: '번개', style: 'fast', saveGold: 50, favorite: ['electric', 'steel', 'flying'] },
  { name: '바위', style: 'balanced', saveGold: 30, favorite: ['rock', 'ground', 'steel'] },
  { name: '달빛', style: 'economy', saveGold: 40, favorite: ['psychic', 'fairy', 'ghost'] },
  { name: '이빨', style: 'fast', saveGold: 50, favorite: ['dragon', 'normal', 'dark'] },
]
