import { Fragment } from 'react'
import license from '../assets/types/LICENSE?raw'
import { CREDITS } from '../data/credits'
import { unitDef } from '../data/units'
import { LobbyDialog } from './LobbyDialog'

export const Credits = ({ onClose }: { onClose: () => void }) => (
  <LobbyDialog title="그림 제작자" className="credits" onClose={onClose}>
    <CreditsText />
  </LobbyDialog>
)

/** 시즌 정보 사이트도 같은 글을 쓴다. */
export function CreditsText() {
  return (
    <>
      <p>
        포켓몬 그림은{' '}
        <a href="https://sprites.pmdcollab.org/" target="_blank" rel="noreferrer">
          PMDCollab
        </a>
        에서 가져와 게임에 맞게 자르고 모았습니다. 이용 조건은{' '}
        <a href="https://creativecommons.org/licenses/by-nc/4.0/deed.ko" target="_blank" rel="noreferrer">
          CC BY-NC 4.0
        </a>
        과{' '}
        <a href="https://github.com/PMDCollab/SpriteCollab" target="_blank" rel="noreferrer">
          PMDCollab 조건
        </a>
        입니다. CHUNSOFT라고 적힌 것은 원작 게임의 그림이며, 위 조건으로 허락받은 것이 아닙니다.
        이자 받침대의 조각상은 나옹(CHUNSOFT)과 이브이, 피카츄, 미뇽, 루카리오, 따라큐 그림의 색을 금빛으로 바꾼 것입니다.
        그린 사람은 아래 목록에 있습니다.
      </p>
      <p>
        타입 아이콘은{' '}
        <a href="https://github.com/partywhale/pokemon-type-icons" target="_blank" rel="noreferrer">
          partywhale/pokemon-type-icons
        </a>
        에서 가져왔습니다.
      </p>
      <p>
        아이템 아이콘과 구체의 그림은{' '}
        <a href="https://github.com/msikma/pokesprite" target="_blank" rel="noreferrer">
          PokéSprite
        </a>
        에서, 파란 구체의 그림은{' '}
        <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noreferrer">
          PokeAPI
        </a>
        에서 가져왔습니다. 그림의 권리는 Nintendo, Creatures Inc., GAME FREAK Inc.에 있습니다.
      </p>
      <p>
        포켓몬의 울음소리는{' '}
        <a href="https://github.com/PokeAPI/cries" target="_blank" rel="noreferrer">
          PokeAPI
        </a>
        에서 가져온 원작 게임의 소리입니다. 소리의 권리는 The Pokémon Company에 있으며, 허락받은 것이 아닙니다.
        전투가 시작될 때의 소리는 Joth의{' '}
        <a href="https://opengameart.org/content/porkymon-battle-theme" target="_blank" rel="noreferrer">
          Porkymon Battle Theme
        </a>
        (CC0), 볼이 열리는 소리는 SubspaceAudio의{' '}
        <a href="https://opengameart.org/content/512-sound-effects-8-bit-style" target="_blank" rel="noreferrer">
          512 Sound Effects
        </a>
        (CC0)입니다.
      </p>
      <p>
        로비의 음악은 CleytonKauffman의{' '}
        <a href="https://opengameart.org/content/ice-cream-truck-theme" target="_blank" rel="noreferrer">
          Ice Cream Truck Theme
        </a>
        에 들어 있는 Childhood Flavors(CC0)를 느리고 길게 다시 엮은 것입니다. 준비 단계의 음악은 F_kaiba의{' '}
        <a href="https://opengameart.org/content/overworld-modern-loop" target="_blank" rel="noreferrer">
          Overworld modern loop
        </a>
        , 전투와 우승, 탈락의 음악은 cat2x의{' '}
        <a href="https://cat2x.itch.io/retro-rpg-music-pack" target="_blank" rel="noreferrer">
          Retro RPG Music Pack
        </a>
        (Fight 1, Fight 2, Battle Won, Battle Lost)입니다. F_kaiba와 cat2x의 음악은 이용 조건이{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        이며, 앞뒤를 자르고 크기를 맞췄습니다.
      </p>
      <p>
        트레이너 레드와 그린, 맵 태초마을은 원작의 인물과 장소를 보고 새로 그린 것입니다. 인물과 장소의 권리는 Nintendo, Creatures Inc., GAME FREAK Inc.에 있습니다.
      </p>
      <p>
        상점에서 파는 트레이너 일곱의 그림은{' '}
        <a href="https://github.com/Tuxemon/Tuxemon" target="_blank" rel="noreferrer">
          Tuxemon
        </a>
        의 그림을 보고 새로 그린 것입니다. 원본을 만든 사람은 Leo, Sanglorian, Kurt Stine, Pboop이며 이용 조건은{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko" target="_blank" rel="noreferrer">
          CC BY-SA 4.0
        </a>
        입니다. 선글라스, 꽃집 주인, 바닷가 소년의 원본은{' '}
        <a href="https://github.com/alphaonex86/CatchChallenger-datapack" target="_blank" rel="noreferrer">
          Catch Challenger
        </a>
        의 그림(CC BY)을 Sanglorian이 고친 것입니다. 모험가를 그린 사람의 이름은 원본에 적혀 있지 않습니다. 새로 그린 전신 그림과 얼굴 초상화의 이용 조건도 같은 <span className="keep">CC BY-SA 4.0</span>입니다.
      </p>
      <details>
        <summary>타입 아이콘 이용 조건 (MIT)</summary>
        <p lang="en">{license}</p>
      </details>
      <table>
        <thead>
          <tr>
            <th scope="col">포켓몬</th>
            <th scope="col">제작자</th>
            <th scope="col">이용 조건</th>
          </tr>
        </thead>
        <tbody>
          {CREDITS.map((c) => (
            <tr key={c.defId}>
              <td>{[...new Set(unitDef(c.defId).names)].join(', ')}</td>
              <td>{c.authors.join(', ')}</td>
              <td>{c.license.split(', ').map((l, i) => <Fragment key={l}>{i > 0 && ', '}<span className="keep">{l}</span></Fragment>)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
