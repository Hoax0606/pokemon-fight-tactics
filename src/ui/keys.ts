/** 키를 바꿀 수 있는 기능. 글자가 아니라 자판 위치(code)로 저장해 한글 입력 상태에서도 된다. */
export const KEY_LABELS = {
  reroll: '상점 새로고침',
  buyXp: '경험치 구매',
  sell: '포켓몬 판매',
  swap: '보드·벤치 이동',
  prev: '이전 사람 보기',
  next: '다음 사람 보기',
  home: '내 보드로',
  plan: '팀 짜기',
  recipe: '아이템 조합표',
}
export type KeyAction = keyof typeof KEY_LABELS
export type Keys = Record<KeyAction, string>
export const KEY_ACTIONS = Object.keys(KEY_LABELS) as KeyAction[]

/** 팀 짜기와 조합표 말고는 롤토체스의 기본 키와 같다. */
export const DEFAULT_KEYS: Keys = {
  reroll: 'KeyD', buyXp: 'KeyF', sell: 'KeyE', swap: 'KeyW', prev: 'KeyQ', next: 'KeyR', home: 'Space', plan: 'KeyT', recipe: 'KeyC',
}
/** 롤토체스처럼 숫자 키로도 된다. 다른 기능에 쓰면 그 기능이 먼저다. */
const ALSO: Record<string, KeyAction> = { Digit1: 'prev', Digit2: 'home', Digit3: 'next' }

const SIGNS: Record<string, string> = {
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
}
const usable = (code: unknown) => typeof code === 'string' && (/^(Key[A-Z]|Digit\d|Space)$/.test(code) || Object.hasOwn(SIGNS, code))

export const keyName = (code: string) => SIGNS[code] ?? code.replace(/^(Key|Digit)/, '')

export const actionOf = (keys: Keys, code: string): KeyAction | null => KEY_ACTIONS.find((a) => keys[a] === code) ?? ALSO[code] ?? null

/** 쓸 수 없는 키면 null. 다른 기능이 쓰던 키면 서로 맞바꾼다. */
export function bind(keys: Keys, action: KeyAction, code: string): Keys | null {
  if (!usable(code)) return null
  const old = KEY_ACTIONS.find((a) => keys[a] === code)
  return { ...keys, ...(old && { [old]: keys[action] }), [action]: code }
}

export function loadKeys(saved: unknown): Keys {
  const s = saved as Keys | null
  const codes = KEY_ACTIONS.map((a) => s?.[a])
  return codes.every(usable) && new Set(codes).size === codes.length ? (Object.fromEntries(KEY_ACTIONS.map((a) => [a, s![a]])) as Keys) : DEFAULT_KEYS
}
