# 시즌 1 포켓몬과 그림

2026-12-24 확인. 명단은 사용자가 정했다 (`tools/roster/season1.txt`).
63계열 130마리와 야생으로만 나오는 8마리(꼬렛, 구구, 깨비드릴조, 레트라, 골뱃, 딱구리, 피죤투, 갸라도스). 야생 8마리의 움직이는 그림은 모두 원작(CHUNSOFT) 것이다. 대기 · 걷기 · 공격 · 피격 그림이 모두 있고, 네 가지 모두 여덟 방향이다.

- 출처: https://github.com/PMDCollab/SpriteCollab (그림마다 있는 `credits.txt`)
- 그림 위치: `tools/roster/sprites/` (2026-12-26 부터 커밋한다. 시즌 1과 야생이 쓰는 것만 둔다)
- 얼굴 초상화: 같은 곳의 `portrait/<폴더>/Normal.png`. 폴더마다 `portrait.png` 와 `portrait-credits.txt` 로 받아 두고 `node tools/roster/sheets.mjs` 가 한 장으로 묶는다. 138장 가운데 **83장은 원작(CHUNSOFT) 그림이거나 원작이 제작자로 적힌 그림**이다
- 이자 받침대의 나옹 조각상: 같은 곳의 `sprite/0052` 대기 그림(원작, CHUNSOFT)을 금빛으로 바꾼 것 (`statue.png`)
- 시즌 패스의 따라큐 이로치 초상화: 같은 곳의 `portrait/0778/0000/0001/Normal.png` (Emmuffin, PMDCollab 2, `src/assets/shiny-mimikyu.png`)
- 시즌 패스의 꼬부기와 이상해씨 이로치 초상화: 같은 곳의 `portrait/0007/0000/0001`, `portrait/0001/0000/0001`의 `Normal.png` (ShyStarryRain, CC BY-NC 4.0, `src/assets/shiny-squirtle.png`, `src/assets/shiny-bulbasaur.png`). 파이리는 아래 이로치 묶음의 얼굴을 쓴다
- 이로치: 2027-01-01에 같은 곳의 목록을 보니 63계열 모두 네 가지 움직임의 이로치가 있다. 얼굴은 벼리짱만 없다. 파는 아홉 계열과 패스에서 주는 파이리 계열, 모두 스물세 마리는 받아서 눈으로 보았고, 장 수와 키가 원래와 같다. 펄기아는 원래와 색이 거의 같다. 폴더마다 `shiny/`에 두고 `node tools/roster/sheets.mjs`가 `src/assets/shiny/`에 묶는다 (1.2MB, 게임을 켤 때는 받지 않는다)
- 타입 아이콘: https://github.com/partywhale/pokemon-type-icons (MIT, `src/assets/types/LICENSE`). 최근 포켓몬 게임의 타입 아이콘을 팬이 다시 그린 것이다. 그린 파일은 자유롭게 쓸 수 있지만 **모양 자체는 원작의 것**이다
- 정리한 자료: `tools/roster/season1.json` (파일, 칸 크기, 장 수, 제작자)
- 우파는 팔데아 모습(`0194/0002`)을 쓴다. 토오는 팔데아 우파에서 진화한다

## 사용 조건

| 표시 | 뜻 |
|---|---|
| CC BY-NC 4.0 | 비영리로 쓰고, 제작자와 조건을 적고, 고쳤으면 고쳤다고 적는다 |
| PMDCollab 1 | 제작자를 적으면 쓸 수 있다 |
| PMDCollab 2 | 비영리로 쓰고 제작자를 적는다 |
| 적혀 있지 않음 | 원작 게임(CHUNSOFT) 그림이다. **사용 허락이 없다.** 그래도 공개할 때 그대로 쓰고, 문제가 되면 게임을 내린다 (2026-12-26 사용자 결정) |

팬이 그린 그림이라도 포켓몬 캐릭터의 권리는 따로 있다. 위 조건은 그림을 그린 사람의 허락만 뜻한다.

## 팬 그림만 있는 계열 (29)

| 계열 | 타입 | 제작자 · 조건 |
|---|---|---|
| 따라큐 | 고스트/페어리 | baronessfaron · PMDCollab 2 |
| 불켜미→램프라→샹델라 | 고스트/불꽃 | 불켜미: Emmuffin · PMDCollab 1<br>램프라: baronessfaron · PMDCollab 1, baronessfaron · CC BY-NC 4.0<br>샹델라: baronessfaron · PMDCollab 1 |
| 과사삭벌레→과미르→과미드라 | 풀/드래곤 | 과사삭벌레: Emmuffin · PMDCollab 1<br>과미르: Soulja · CC BY-NC 4.0<br>과미드라: Soulja · CC BY-NC 4.0, Emmuffin · CC BY-NC 4.0 |
| 에몽가 | 전기/비행 | baronessfaron · PMDCollab 1 |
| 두더류→몰드류 | 땅/강철 | 두더류: baronessfaron · CC BY-NC 4.0<br>몰드류: Soulja · CC BY-NC 4.0 |
| 동챙이→두까비→두빅굴 | 물/땅 | 동챙이: JFain · PMDCollab 1<br>두까비: JFain · PMDCollab 2<br>두빅굴: Soulja · CC BY-NC 4.0 |
| 꼬시레→갑주무사 | 벌레/물 | Soulja · CC BY-NC 4.0 |
| 냐오불→냐오히트→어흥염 | 불꽃/악 | 냐오불: Top_Kec · PMDCollab 1<br>냐오히트: baronessfaron · CC BY-NC 4.0, ◥θ┴θ◤ · CC BY-NC 4.0<br>어흥염: avalancheman · PMDCollab 1, G〜 · PMDCollab 2 |
| 폭거북스 | 불꽃/드래곤 | Emmuffin · PMDCollab 2 |
| 텅비드 | 바위/독 | Emmuffin · PMDCollab 1 |
| 파쪼옥→전툴라 | 벌레/전기 | 파쪼옥: baronessfaron · PMDCollab 1<br>전툴라: JFain · PMDCollab 1 |
| 마샤도 | 격투/고스트 | Dejais · PMDCollab 1, Dejais · CC BY-NC 4.0 |
| 타타륜 | 고스트/풀 | baronessfaron · PMDCollab 1 |
| 아마루스→아마루르가 | 바위/얼음 | 아마루스: Emmuffin · PMDCollab 1<br>아마루르가: Emmuffin · PMDCollab 1, Emmuffin · PMDCollab 2 |
| 활화르바→불카모스 | 벌레/불꽃 | 활화르바: baronessfaron · PMDCollab 2<br>불카모스: powercristal · PMDCollab 1, pi3.14 · CC BY-NC 4.0, Soulja · CC BY-NC 4.0 |
| 야도뇽→염뉴트 | 독/불꽃 | 야도뇽: baronessfaron · PMDCollab 1, Soulja · CC BY-NC 4.0<br>염뉴트: Soulja · CC BY-NC 4.0 |
| 골비람→골루그 | 땅/고스트 | Soulja · CC BY-NC 4.0 |
| 판짱→부란다 | 격투/악 | 판짱: baronessfaron · CC BY-NC 4.0<br>부란다: Soulja · CC BY-NC 4.0 |
| 사철록→바라철록 | 노말/풀 | 사철록: baronessfaron · PMDCollab 1<br>바라철록: baronessfaron · PMDCollab 1, baronessfaron · CC BY-NC 4.0 |
| 태우지네→다태우지네 | 불꽃/벌레 | Soulja · CC BY-NC 4.0 |
| 카르본→카디나르마 | 불꽃/에스퍼 | 카르본: Emmuffin · PMDCollab 1<br>카디나르마: Soulja · CC BY-NC 4.0 |
| 곤율랭→곤율거니 | 악/격투 | 곤율랭: Soulja · CC BY-NC 4.0<br>곤율거니: baronessfaron · PMDCollab 1, baronessfaron · PMDCollab 2 |
| 캡싸이→스코빌런 | 풀/불꽃 | 캡싸이: pi3.14 · CC BY-NC 4.0, Soulja · CC BY-NC 4.0<br>스코빌런: pi3.14 · PMDCollab 2, baronessfaron · PMDCollab 2, Soulja · CC BY-NC 4.0 |
| 우파→토오 | 독/땅 | 우파: Uni · CC BY-NC 4.0<br>토오: Katach314 · CC BY-NC 4.0 |
| 파치르돈 | 전기/얼음 | Soulja · CC BY-NC 4.0 |
| 마기아나 | 강철/페어리 | baronessfaron · PMDCollab 1 |
| 디안시 | 바위/페어리 | Emmuffin · PMDCollab 1 |
| 어리짱→벼리짱→두드리짱 | 페어리/강철 | 어리짱: JFain · PMDCollab 1<br>벼리짱: JFain · PMDCollab 1<br>두드리짱: Emmuffin · PMDCollab 2 |
| 게노세크트 | 벌레/강철 | Emboarger · PMDCollab 1 |

## 원작 그림이 있는 계열 (34)

원작 그림은 75마리다.

| 계열 | 타입 | 제작자 · 조건 |
|---|---|---|
| 쏘드라→시드라→킹드라 | 물/드래곤 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 파이리→리자드→리자몽 | 불꽃/비행 | 파이리: 원작(CHUNSOFT) · 적혀 있지 않음<br>리자드: 원작(CHUNSOFT) · 적혀 있지 않음<br>리자몽: 원작(CHUNSOFT) · 적혀 있지 않음, Emboarger · PMDCollab 1 |
| 꼬부기→어니부기→거북왕 | 물 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 이상해씨→이상해풀→이상해꽃 | 풀/독 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 피츄→피카츄→라이츄 | 전기 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 미뇽→신뇽→망나뇽 | 드래곤/비행 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 라프라스 | 물/얼음 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 갈모매→패리퍼 | 물/비행 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 펄기아 | 물/드래곤 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 릴링→릴리요 | 바위/풀 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 선인왕→밤선인 | 풀/악 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 모다피→우츠동→우츠보트 | 풀/독 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 뚜벅쵸→냄새꼬→아르코 | 풀 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 이어롤→이어롭 | 노말 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 깜까미 | 악/고스트 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 뿔카노→코뿌리→거대코뿌리 | 땅/바위 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 포푸니→포푸니라 | 악/얼음 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 노라키→신비록 | 노말/에스퍼 | 노라키: 원작(CHUNSOFT) · 적혀 있지 않음<br>신비록: VOID · CC BY-NC 4.0 |
| 뽀뽀라→루주라 | 얼음/에스퍼 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 불꽃숭이→파이숭이→초염몽 | 불꽃/격투 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 가보리→갱도라→보스로라 | 강철/바위 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 콘팡→도나리 | 벌레/독 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 별가사리→아쿠스타 | 물/에스퍼 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 테일로→스왈로 | 노말/비행 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 요가랑→요가램 | 격투/에스퍼 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 물짱이→늪짱이→대짱이 | 물/땅 | 물짱이: 원작(CHUNSOFT) · 적혀 있지 않음<br>늪짱이: 원작(CHUNSOFT) · 적혀 있지 않음<br>대짱이: 원작(CHUNSOFT) · 적혀 있지 않음, Emmuffin · PMDCollab 1 |
| 페라페 | 노말/비행 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 야돈→야도란 | 물/에스퍼 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 리오르→루카리오 | 격투/강철 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 눈쓰개→눈설왕 | 풀/얼음 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 이브이→님피아 | 페어리 | 이브이: 원작(CHUNSOFT) · 적혀 있지 않음<br>님피아: baronessfaron · CC BY-NC 4.0 |
| 에레키드→에레브→에레키블 | 전기 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 파치리스 | 전기 | 원작(CHUNSOFT) · 적혀 있지 않음 |
| 폴리곤→폴리곤2→폴리곤Z | 노말 | 원작(CHUNSOFT) · 적혀 있지 않음 |

## 게임에 적을 제작자 (15명)

avalancheman, baronessfaron, Dejais, Emboarger, Emmuffin, G〜, JFain, Katach314, pi3.14, powercristal, Soulja, Top_Kec, Uni, VOID, ◥θ┴θ◤
