import { UNITS, unitDef } from '../data/units'
import type { Star } from '../game/types'
import type { Anim } from './player'
import json from './sheets.json'
import shinyJson from './shinySheets.json'

/** 그림판 x, y, 너비, 높이, 몸 가운데에서 왼쪽 끝까지, 땅에서 위쪽 끝까지 */
type Row = [x: number, y: number, w: number, h: number, left: number, top: number]
interface Clip {
  /** 장마다 끝나는 시각(1/60초) */
  ends: number[]
  /** 앞, 오른앞, 오른쪽, 오른뒤, 뒤 */
  rows: Row[]
}
export interface Sheet {
  size: [number, number]
  /** 앞을 보고 선 키(px) */
  tall: number
  /** 방향마다 몸 가운데에서 그림 한가운데까지(px). 꼬리나 날개로 치우친 만큼이다. */
  mid: number[]
  idle: Clip
  walk: Clip
  attack: Clip
  hurt: Clip
}

export interface Cell {
  x: number
  y: number
  w: number
  h: number
  left: number
  top: number
  flip: boolean
}

const byName = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]))
export const SHEET_URLS = byName(import.meta.glob<string>('../assets/sprites/*.png', { eager: true, query: '?url', import: 'default' }))
/** 이로치. 게임을 켤 때 받지 않고, 켜 둔 것과 상점에서 누른 것만 받는다. 얼굴은 <번호>-face 다. */
export const SHINY_URLS = byName(import.meta.glob<string>('../assets/shiny/*.png', { eager: true, query: '?url', import: 'default' }))
/** 시즌 패스의 금 조각상. 28px 칸이고, 처음부터 있는 나옹은 SHEET_URLS.statue 로 20px 이다. */
export const STATUE_URLS = byName(import.meta.glob<string>('../assets/statues/*.png', { eager: true, query: '?url', import: 'default' }))
const SHEETS = json as unknown as Record<string, Sheet>
const SHINY_SHEETS = shinyJson as unknown as Record<string, Sheet>
/** 얼굴 초상화 그림판. 폴더 이름 순서로 한 줄에 12칸씩 있다. */
export const FACE = 40
const FACE_COLS = 12
const FACE_IDS = Object.keys(SHEETS).sort()
export const FACE_SIZE = [FACE_COLS * FACE, Math.ceil(FACE_IDS.length / FACE_COLS) * FACE]
export function faceAt(dex: string): [x: number, y: number] {
  const i = FACE_IDS.indexOf(dex)
  return [(i % FACE_COLS) * FACE, Math.floor(i / FACE_COLS) * FACE]
}
/** 한 번만 하는 동작이 끝나야 하는 시간(초). 전투 재생의 동작 길이와 맞춘다. */
export const ONCE = { attack: 0.4, hurt: 0.2 }
const PAD = 1

export const sheetOf = (defId: string, star: Star): Sheet => SHEETS[unitDef(defId).dex[star - 1]]
/** 그림의 주소와 장면. 이로치 그림이 없으면 원래 것 */
export function formOf(defId: string, star: Star, shiny = false): { url: string; sheet: Sheet } {
  const dex = unitDef(defId).dex[star - 1]
  return shiny && SHINY_SHEETS[dex] ? { url: SHINY_URLS[dex], sheet: SHINY_SHEETS[dex] } : { url: SHEET_URLS[dex], sheet: SHEETS[dex] }
}
/** 그 계열들의 모든 단계의 이로치 그림. 명단에 없는 이름은 넘어간다. */
export const shinyUrls = (ids: string[]): string[] => [...new Set(UNITS.filter((u) => ids.includes(u.id)).flatMap((u) => u.dex.flatMap((d) => SHINY_URLS[d] ?? [])))]

/** 0은 앞(아래), 거기서 오른쪽으로 돌아 7은 왼앞이다. */
export const dirOf = (x: number, z: number): number => (Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8

/** 파치리스의 꼬리와 깨비드릴조 · 스왈로의 날개는 머리보다 훨씬 높이 올라온다. 체력바를 그 끝에 바짝 붙여야 떠 보이지도 가리지도 않는다. */
const CLOSE = new Set(['0417', '0022', '0277'].flatMap((d) => [SHEETS[d], SHINY_SHEETS[d]]))
/** 땅에서 체력바까지(px). 보고 있는 방향으로 서 있는 동안 가장 높은 곳의 바로 위다. 높이 뛰는 포켓몬은 체력바까지 떠오르지 않게 막는다. */
export function barTop(s: Sheet, dir: number): number {
  const top = s.idle.rows[dir > 4 ? 8 - dir : dir][5]
  return CLOSE.has(s) ? top - 2 : Math.min(top, s.tall + 5) + 3
}

/** 도트 하나의 크기. 비율을 지키되 너무 작은 포켓몬은 키우고, 별로 커져도 뒤 칸을 가리지 않게 막는다. */
export const unitSize = ({ tall }: Sheet, grow: number): number => Math.min(1.2, Math.max(0.63, tall * 0.0316) * grow) / tall

/** out 을 주면 새 객체를 만들지 않고 거기에 적는다. */
export function frameAt(sheet: Sheet, anim: Anim, dir: number, seconds: number, out = {} as Cell): Cell {
  const { ends, rows } = sheet[anim === 'faint' ? 'hurt' : anim]
  const total = ends[ends.length - 1]
  const at =
    anim === 'idle' || anim === 'walk' ? (Math.max(0, seconds) * 60) % total
    : anim === 'faint' ? total
    : (seconds / ONCE[anim]) * total
  const found = ends.findIndex((end) => at < end)
  const n = found < 0 ? ends.length - 1 : found
  const flip = dir > 4
  const [x, y, w, h, left, top] = rows[flip ? 8 - dir : dir]
  out.x = x + n * (w + PAD)
  out.y = y
  out.w = w
  out.h = h
  out.left = flip ? -(left + w) : left
  out.top = top
  out.flip = flip
  return out
}
