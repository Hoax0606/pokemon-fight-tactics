/** 이름으로 찾는 아이템 그림 */
export const ITEM_ART = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/items/*.png', { eager: true, import: 'default' })).map(([path, url]) => [path.split('/').at(-1)!.slice(0, -4), url]),
)
