# Pokemon Fight Tactics

롤토체스 방식의 포켓몬 오토배틀러입니다. PC 웹 브라우저에서 사람 1명이 AI 7명과 겨룹니다.

> **알파 버전입니다.** 한 판을 끝까지 할 수 있지만 빠진 기능이 많고, 규칙과 수치가 계속 바뀝니다.
>
> 비공식, 비영리 팬게임입니다. Nintendo, Game Freak, The Pokémon Company와 관련이 없으며 이들의 승인을 받지 않았습니다.

![전투 화면](docs/images/battle.png)

![로비 화면](docs/images/lobby.png)

## 지금 되는 것

- 시즌 1 포켓몬 63마리. 같은 포켓몬 세 마리를 모으면 별이 오릅니다
- 포켓몬마다 다른 기술과 효과
- 타입 시너지 18종, 아이템 조합, 야생 포켓몬 라운드
- 성격이 다른 AI 7명, 다른 사람의 보드 구경
- 하던 판 자동 저장, 바꿀 수 있는 단축키

아직 없는 것은 사람 대전과 배경음악, 그리고 울음소리 말고 다른 효과음입니다. 앞으로 할 일은 [docs/STATUS.md](docs/STATUS.md)에 있습니다.

## 실행하기

[Node.js](https://nodejs.org/) 22.12 이상이 필요합니다.

```bash
git clone https://github.com/Hoax0606/pokemon-fight-tactics.git
cd pokemon-fight-tactics
npm install
npm run dev
```

터미널에 나온 주소를 브라우저로 엽니다. 화면은 1280×720 이상에 맞췄습니다.

## 조작

| 조작 | 하는 일 |
|---|---|
| 끌어다 놓기 | 포켓몬 배치, 아이템 주기, 상점으로 끌어 팔기 |
| 우클릭 | 포켓몬 정보 보기 |
| `D` / `F` | 상점 새로고침 / 경험치 구매 |
| `E` / `W` | 포켓몬 판매 / 보드와 벤치 사이 이동 |
| `Q` / `R` / `Space` | 이전 사람 / 다음 사람 / 내 보드 보기 |
| `T` / `C` | 팀 짜기 / 아이템 조합표 |

단축키는 설정에서 바꿀 수 있습니다.

## 개발

TypeScript, React, Three.js(React Three Fiber), Vite, Vitest로 만듭니다.

| 명령 | 하는 일 |
|---|---|
| `npm run check` | 타입 검사와 단위 시험 |
| `npm run build` | 배포용 파일 만들기 |
| `npm run e2e` | 빌드한 게임을 브라우저로 조작하는 검사 (Chrome 필요) |

게임 규칙은 `src/game`, 수치는 `src/data`, AI는 `src/ai`에 있고 화면 코드와 나뉘어 있습니다. 왜 그렇게 정했는지는 [docs/DECISIONS.md](docs/DECISIONS.md)에 적습니다.

## 그림 출처와 권리

- **포켓몬 그림:** [PMDCollab SpriteCollab](https://sprites.pmdcollab.org/)에서 가져와 게임에 맞게 자르고 모았습니다. 팬이 그린 그림은 제작자마다 CC BY-NC 4.0 또는 PMDCollab 조건을 따릅니다.
- **원작 게임 그림:** 일부는 원작 게임(CHUNSOFT)의 그림이며, 위 조건으로 허락받은 것이 아닙니다.
- **타입 아이콘:** [partywhale/pokemon-type-icons](https://github.com/partywhale/pokemon-type-icons) (MIT)
- **트레이너 그림:** 일곱은 [Tuxemon](https://github.com/Tuxemon/Tuxemon)의 그림을 보고 새로 그렸습니다 (CC BY-SA 4.0). 그중 셋의 원본은 [Catch Challenger](https://github.com/alphaonex86/CatchChallenger-datapack)의 그림(CC BY)을 고친 것입니다. 만든 사람은 게임 안의 "제작자" 화면에 있습니다.
- **레드, 그린, 태초마을:** 원작의 인물과 장소를 보고 새로 그렸습니다. 인물과 장소의 권리는 Nintendo, Creatures Inc., GAME FREAK Inc.에 있고, 허락받은 것이 아닙니다.
- **아이템 아이콘과 구체:** [PokéSprite](https://github.com/msikma/pokesprite)에서, 파란 구체만 [PokeAPI](https://github.com/PokeAPI/sprites)에서 가져왔습니다. 그림의 권리는 Nintendo, Creatures Inc., GAME FREAK Inc.에 있습니다.
- **글꼴:** [Galmuri](https://github.com/quiple/galmuri) (OFL 1.1)

포켓몬별 제작자와 조건은 [docs/sprites.md](docs/sprites.md)와 게임 안의 "제작자" 화면에 있습니다. 포켓몬과 관련 이름, 캐릭터의 권리는 각 권리자에게 있습니다. 권리자가 요청하면 내리겠습니다.
