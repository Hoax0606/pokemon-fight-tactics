import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import { SYNERGIES } from '../data/synergies'
import { unitDef } from '../data/units'
import { CreditsText } from '../ui/Credits'
import logo from '../ui/logo-wide.png'
import { Items } from './Items'
import { List, type ListLook, One } from './Pokemon'
import { Synergy } from './Synergy'
import { ALL, type Route, routeOf } from './route'
import './site.css'

const NAMES = { pokemon: '포켓몬', synergy: '시너지', items: '아이템', credits: '그림 제작자' }
const titleOf = (r: Route) => (r.page === 'pokemon' && r.id ? unitDef(r.id).names[2] : r.page === 'synergy' && r.id ? `${SYNERGIES[r.id].name} 시너지` : NAMES[r.page])

function Site() {
  const [hash, setHash] = useState(location.hash)
  const [look, setLook] = useState<ListLook>({ ...ALL, skills: false })
  /** 포켓몬 목록에서 보던 자리. 링크로 돌아와도 거기로 간다. */
  const seen = useRef(0)
  /** 바로 앞에 보던 주소. 처음이면 없다. */
  const from = useRef<string>(null)
  const route = routeOf(hash)
  const list = route.page === 'pokemon' && !route.id

  useEffect(() => {
    history.scrollRestoration = 'manual'
    const go = () => setHash(location.hash)
    // 링크로 떠나기 전에 보던 자리를 방문 기록에 적어 둔다. 뒤로 가면 거기로 간다.
    const keep = (e: MouseEvent) => (e.target as Element).closest('a[href^="#"]') && history.replaceState({ y: scrollY }, '')
    addEventListener('hashchange', go)
    addEventListener('click', keep, true)
    return () => {
      removeEventListener('hashchange', go)
      removeEventListener('click', keep, true)
    }
  }, [])
  useEffect(() => {
    if (!list) return
    const keep = () => (seen.current = scrollY)
    addEventListener('scroll', keep, { passive: true })
    return () => removeEventListener('scroll', keep)
  }, [list])
  useLayoutEffect(() => {
    document.title = `${titleOf(route)} - PFT 시즌 1`
    const to = route.page === 'synergy' && route.id ? document.getElementById(route.id) : null
    const y: number | undefined = history.state?.y ?? (list ? seen.current : undefined)
    if (to && y === undefined) to.scrollIntoView()
    else scrollTo(0, y ?? 0)
    // 화면이 바뀌면 키보드와 화면 읽는 도구도 새 제목에서 시작한다. 돌아온 것이면 눌렀던 링크에서 이어 간다.
    if (from.current !== null) {
      const back = y === undefined ? null : [...document.querySelectorAll<HTMLElement>('main a')].find((a) => a.getAttribute('href') === from.current)
      ;(back ?? (to ?? document).querySelector<HTMLElement>('h1, h2'))?.focus({ preventScroll: true })
    }
    from.current = hash
  }, [hash])

  return (
    <>
      <header className="top">
        <a href="#/pokemon"><img src={logo} alt="Pokemon Fight Tactics 시즌 1 정보" /></a>
        <nav aria-label="메뉴">
          {(['pokemon', 'synergy', 'items'] as const).map((p) => <a key={p} href={`#/${p}`} aria-current={route.page === p ? 'page' : undefined}>{NAMES[p]}</a>)}
        </nav>
      </header>
      {route.page === 'synergy' ? <Synergy />
      : route.page === 'items' ? <Items />
      : route.page === 'credits' ? <main className="credits"><h1 tabIndex={-1}>그림 제작자</h1><CreditsText /><p>이 사이트의 글꼴은 <a href="https://github.com/orioncactus/pretendard" target="_blank" rel="noreferrer">Pretendard</a>이며 이용 조건은 SIL Open Font License 1.1입니다.</p></main>
      : route.id ? <One key={route.id} unit={unitDef(route.id)} />
      : <List look={look} set={setLook} />}
      <footer>
        <p>비공식, 비영리 팬게임입니다. Nintendo, Game Freak, The Pokémon Company와 관련이 없으며 이들의 승인을 받지 않았습니다.</p>
        <a className="link" href="#/credits">그림 제작자와 이용 조건</a>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Site />)
