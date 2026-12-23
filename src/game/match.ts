import { CONFIG } from '../data/config'
import { unitDef } from '../data/units'
import { gainXp, income } from './economy'
import { combine, equip } from './items'
import { Rng } from './rng'
import { newPool, rollShop } from './shop'
import type { Command, MatchState, Outcome, Player } from './types'
import { addUnit, copies, moveUnit, samePos, sellPrice } from './units'

const reject = (reason: string): Outcome => ({ ok: false, reason })

/** 이름이 7개면 0번이 사람, 8개면 모두 AI다. */
export function createMatch(seed: number, aiNames: string[]): MatchState {
  const rng = new Rng(seed)
  const names = aiNames.length === 7 ? [null, ...aiNames] : aiNames
  let pool = newPool()
  const players = names.map((ai, id): Player => {
    const rolled = rollShop(1, pool, [], rng)
    pool = rolled.pool
    return {
      id, human: ai === null, ai, hp: CONFIG.startHp, gold: income(1, 0, 0), level: 1, xp: 0, streak: 0,
      units: [], items: [], shop: rolled.shop, locked: false, lastOpponent: null, place: null,
    }
  })
  return { version: 1, rng: rng.seed, nextUid: 1, round: 1, phase: 'prep', players, pool, fights: [] }
}

/** 플레이어의 명령을 처리한다. 입력 상태는 바꾸지 않는다. */
export function apply(state: MatchState, playerId: number, cmd: Command): Outcome {
  const me = state.players[playerId]
  if (state.phase === 'over' || !me || me.place !== null) return reject('이미 끝난 판입니다')
  const done = (patch: Partial<Player>, rest: Partial<MatchState> = {}): Outcome => ({
    ok: true,
    state: { ...state, ...rest, players: state.players.map((p) => (p === me ? { ...p, ...patch } : p)) },
  })
  const fighting = state.phase === 'battle'
  const LOCKED = '전투 중에는 보드를 바꿀 수 없습니다'

  switch (cmd.t) {
    case 'buy': {
      const defId = me.shop[cmd.slot]
      if (!defId) return reject('빈 상점 칸입니다')
      const { cost } = unitDef(defId)
      if (me.gold < cost) return reject('골드가 부족합니다')
      const added = addUnit(me.units, defId, state.nextUid)
      if (!added) return reject('벤치가 가득 찼습니다')
      return done(
        {
          gold: me.gold - cost,
          units: added.units,
          items: [...me.items, ...added.spareItems],
          shop: me.shop.with(cmd.slot, null),
        },
        { nextUid: state.nextUid + 1 },
      )
    }
    case 'sell': {
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (!unit) return reject('없는 유닛입니다')
      if (fighting && unit.pos.zone === 'board') return reject(LOCKED)
      return done(
        {
          gold: me.gold + sellPrice(unit),
          units: me.units.filter((u) => u !== unit),
          items: [...me.items, ...unit.items],
        },
        { pool: { ...state.pool, [unit.defId]: state.pool[unit.defId] + copies(unit) } },
      )
    }
    case 'move': {
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (fighting && (cmd.to.zone === 'board' || unit?.pos.zone === 'board')) return reject(LOCKED)
      if (unit && samePos(unit.pos, cmd.to)) return done({})
      const units = moveUnit(me.units, cmd.uid, cmd.to, me.level)
      return typeof units === 'string' ? reject(units) : done({ units })
    }
    case 'reroll': {
      if (me.gold < CONFIG.rerollCost) return reject('골드가 부족합니다')
      const rng = new Rng(state.rng)
      const { shop, pool } = rollShop(me.level, state.pool, me.shop, rng)
      return done({ gold: me.gold - CONFIG.rerollCost, shop, locked: false }, { pool, rng: rng.seed })
    }
    case 'buyXp':
      if (me.level >= CONFIG.maxLevel) return reject('이미 최대 레벨입니다')
      if (me.gold < CONFIG.xpCost) return reject('골드가 부족합니다')
      return done({ gold: me.gold - CONFIG.xpCost, ...gainXp(me.level, me.xp, CONFIG.xpGain) })
    case 'toggleLock':
      return done({ locked: !me.locked })
    case 'combine': {
      const [a, b] = [me.items[cmd.a], me.items[cmd.b]]
      const made = cmd.a !== cmd.b && a && b ? combine(a, b) : null
      if (!made) return reject('합칠 수 없는 아이템입니다')
      return done({ items: [...me.items.filter((_, i) => i !== cmd.a && i !== cmd.b), made] })
    }
    case 'equip': {
      const item = me.items[cmd.item]
      const unit = me.units.find((u) => u.uid === cmd.uid)
      if (!item || !unit) return reject('장착할 수 없습니다')
      if (fighting && unit.pos.zone === 'board') return reject(LOCKED)
      const items = equip(unit.items, item)
      if (!items) return reject(`아이템은 ${CONFIG.maxItems}개까지 들 수 있습니다`)
      return done({
        items: me.items.filter((_, i) => i !== cmd.item),
        units: me.units.map((u) => (u === unit ? { ...u, items } : u)),
      })
    }
  }
}
