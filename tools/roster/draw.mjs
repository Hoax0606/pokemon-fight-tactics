// 포켓몬 계열을 뽑는 규칙. 명령(pick.mjs)과 화면(index.html)이 함께 쓴다.
export const KO = { fire: '불꽃', water: '물', grass: '풀', electric: '전기', fighting: '격투', dark: '악', flying: '비행', steel: '강철', rock: '바위', ground: '땅', normal: '노말', ice: '얼음', poison: '독', psychic: '에스퍼', ghost: '고스트', bug: '벌레', dragon: '드래곤', fairy: '페어리' }
export const NEED = Object.fromEntries(Object.keys(KO).map((t) => [t, 6]))
Object.assign(NEED, { fire: 10, water: 10, grass: 10, dragon: 5, fairy: 5 })
export const MUST = ['파이리', '꼬부기', '이상해씨', '피카츄', '미뇽', '따라큐']
export const SIZES = [60, 61, 62] // 앞에서부터 해 보고 타입이 다 차면 멈춘다

export const count = (team) => {
  const n = Object.fromEntries(Object.keys(KO).map((t) => [t, 0]))
  for (const l of team) for (const t of l.types) n[t]++
  return n
}
export const short = (team) => { const n = count(team); return Object.keys(KO).reduce((s, t) => s + Math.max(0, NEED[t] - n[t]), 0) }

/** 번호(no)와 고정(must)이 같으면 결과도 같다. */
export function draw(lines, must, no) {
  let seed = no
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  // 진화가 갈라지는 계열(이브이 등)은 한 갈래만 쓴다.
  const chains = Object.values(Object.groupBy(lines, (l) => l.chain))
  const rest = chains.map((g) => g[Math.floor(random() * g.length)]).filter((l) => !must.some((m) => m.chain === l.chain))
  // 아무거나 뽑아 놓고, 하나씩 바꿔 보며 모자란 타입을 줄인다.
  const pick = (size) => {
    let best = null
    const free = size - must.length
    for (let tries = 0; tries < 12; tries++) {
      const pool = rest.map((l) => [random(), l]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
      const team = [...must, ...pool.splice(0, Math.max(0, free))]
      let now = short(team)
      if (free > 0 && pool.length) for (let i = 0; i < 20000 && now; i++) {
        const a = must.length + Math.floor(random() * (team.length - must.length)), b = Math.floor(random() * pool.length)
        ;[team[a], pool[b]] = [pool[b], team[a]]
        const next = short(team)
        if (next <= now || random() < 0.002) now = next
        else [team[a], pool[b]] = [pool[b], team[a]]
      }
      if (!best || now < best.miss) best = { team, miss: now }
      if (!now) break
    }
    return best
  }
  let result
  for (const size of SIZES) { const r = pick(size); if (!result || r.miss < result.miss) result = r; if (!r.miss) break }
  return result.team
}
