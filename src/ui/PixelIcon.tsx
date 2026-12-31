/** 도트 아이콘. 한 글자가 한 도트이고, 배경 마을과 같은 색을 쓴다. */
export const INK: Record<string, string> = { k: '#4a2c28', w: '#fffaea', y: '#f4c04c', o: '#c98a2c', r: '#e06848', b: '#5c90c0', c: '#98cce8', g: '#80c65c', s: '#c6c4c8', p: '#f6d0a4', n: '#9c6644', G: '#3f9650', d: '#16452c', l: '#c4ec7c' }
export const ICONS = {
  swords: ['kkk........kkk', 'kwsk......kswk', '.kwsk....kswk.', '..kwsk..kswk..', '...kwskkswk...', '....kwsswk....', '.....kswk.....', '.k..kswwsk..k.', '.kkkswkkwskkk.', '..kyokkkkoyk..', '..kkyk..kykk..', '.knkkk..kkknk.', 'knk........knk', 'kk..........kk'],
  ball: ['....kkkkkk....', '..kkrrrrrrkk..', '.krrwwrrrrrrk.', '.krwwrrrrrrrk.', 'krrrrrrrrrrrrk', 'krrrrkkkkrrrrk', 'kkkkkkwwkkkkkk', 'kwwwwkwwkwwwwk', 'kwwwwkkkkwwwwk', 'kwwwwwwwwwwwwk', '.kwwwwwwwwwwk.', '.kwwwwwwwwssk.', '..kkwwwwsskk..', '....kkkkkk....'],
  grass: ['....gg........', '.....gG....g..', '.....ggG..gg..', '.g...ggG..gG..', '.gg..ggG.ggG..', '..gG.ggGdggG.g', '..ggGdgGdggGgg', 'g.dggGgGdgGdgG', 'ggdlgGgGlgGdgG', 'dgGdlggGlgdggG', 'dggGdlgllgdgGd', 'ddggGllllggGdd', '.dgggGllGgggd.', '..dddddddddd..'],
  trophy: ['..kkkkkkkkkk..', 'kkkyyyyyyyykkk', 'kykywyyyyyykyk', 'kykywyyyyoykyk', 'kykywyyyyoykyk', '.kkywyyyyoykk.', '..kyywyyooyk..', '...kyyyyook...', '....kkookk....', '.....kook.....', '.....kyok.....', '...kkyyookk...', '...knnnnnnk...', '...kkkkkkkk...'],
  gift: ['..kkk....kkk..', '.kyyyk..kyyyk.', '.kyk.kkkk.kyk.', '.kkyykyykyykk.', 'kkkkkkyykkkkkk', 'krrrrkyykrrrrk', 'krrrrkyykrrrrk', 'kkkkkkyykkkkkk', '.krrrkyykrrrk.', '.krrrkyykrrrk.', '.krrrkyykrrrk.', '.krrrkyykrrrk.', '.kkkkkkkkkkkk.'],
}
export type IconName = keyof typeof ICONS

export function PixelIcon({ name }: { name: IconName }) {
  const rows = ICONS[name]
  return (
    <svg viewBox={`0 ${Math.floor((rows.length - 14) / 2)} 14 14`} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => c !== '.' && <path key={`${x},${y}`} fill={INK[c]} d={`M${x} ${y}h1v1h-1z`} />))}
    </svg>
  )
}
