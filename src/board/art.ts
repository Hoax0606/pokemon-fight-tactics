import type { TypeId, VitaminId } from '../game/types'

export const TYPE_COLORS: Record<TypeId, string> = {
  normal: '#a8a090', fire: '#e8643c', water: '#3f8fd8', grass: '#4fa648', electric: '#f0c02c', ice: '#74cbd6',
  fighting: '#c0453a', poison: '#9b55b0', ground: '#c99a55', flying: '#8aa5e6', psychic: '#ec6490', bug: '#98ae2c',
  rock: '#a58c56', ghost: '#6a5a9c', dragon: '#5a56d2', dark: '#54483f', steel: '#8b9db0', fairy: '#ea9ac6',
}

export const ITEM_COLORS: Record<VitaminId, string> = {
  hp: '#58c46a', atk: '#ef6a3a', def: '#d9b24a', spAtk: '#a06be0', spDef: '#e58fc0', atkSpeed: '#f4e04c', mana: '#4aa3f5', crit: '#e9eef2',
}
