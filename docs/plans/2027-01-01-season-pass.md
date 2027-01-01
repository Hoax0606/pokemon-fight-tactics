# 시즌 패스 구현 계획

**목표:** 판을 끝내면 경험치와 임무가 쌓이고, 로비, 패스 화면, 순위표에서 진짜 값을 본다. 보상 받기는 상점과 함께 만든다.

**구조:** 규칙 코드(`src/game`)는 사람이 한 일을 숫자로 세기만 한다. 판이 끝나면 그 숫자를 전적과 같은 길로 계정에 보내고, 경험치와 단계는 저장한 값으로 그때그때 계산한다. 임무와 XP의 숫자는 `src/data/pass.ts` 한 곳에 있다.

**설계:** `docs/specs/2027-01-01-season-pass-design.md`

## 지킬 것

- 새 라이브러리와 서버 표 변경은 없다. 실제 Supabase에 접속하지 않고 가짜 서버로 시험한다
- `src/game`, `src/data`에 `Date`, `Math.random`, `Math.pow`, `**`를 쓰지 않는다. 시각은 밖에서 넣어 준다
- 60단계, 단계마다 1,000 XP. 등수별 XP는 300, 270, 240, 215, 185, 160, 130, 100
- 기권한 판은 아무것도 세지 않는다. 탈락한 뒤 나가는 것은 기권이 아니다
- 화면에 조작법 안내 문구를 넣지 않는다. 상태를 색만으로 나타내지 않는다
- 작업마다 실패하는 시험을 먼저 쓰고, `npm run check`가 통과하면 끝난다. 커밋은 사용자가 말할 때 한다

## 놓치기 쉬운 경우

1. 저장은 됐는데 답을 못 받아 같은 판을 다시 보냄: XP가 두 번 더해지면 안 된다 (작업 4)
2. 탈락한 라운드에 한 일: 유닛이 풀로 돌아가기 전에 세어야 한다 (작업 1)
3. 업데이트 전에 시작한 판을 이어서 끝냄: 그 뒤에 한 일만 세고 오류가 없어야 한다 (작업 2)
4. 컴퓨터 시계를 뒤로 돌림: 이미 센 임무가 줄면 안 된다 (작업 3)
5. 손님으로 하다가 가입하거나, 이미 있는 계정으로 로그인함: 가입하면 옮기고, 있는 계정에는 섞지 않는다. 전적과 같다 (작업 4)

## 작업

### 1. 한 일 세기

**파일:** 새로 `src/game/tally.ts`, `src/game/tally.test.ts`. 고침 `src/game/types.ts`, `src/game/match.ts`

**만드는 것**

```ts
// types.ts. Player 에 did?: Tally 를 더한다. 사람에게만 있다.
export interface Tally {
  orbs: number; goldOrbs: number; items: number; xpBuys: number; rerolls: number
  /** 5코스트를 산 수, 2성과 3성을 만든 수, 4코스트와 5코스트를 3성으로 만든 수 */
  cost5: number; star2: number; star3: number; star3c4: number; star3c5: number
  /** 한 번에 가장 많았던 것: 연승, 켜진 시너지, 보드의 마릿수 */
  streak: number; spread: number; board: number
  /** 이긴 대전마다, 둘째 단계 이상으로 켜져 있던 타입 */
  wonWith: TypeId[][]
  /** 전투한 포켓몬과 켜 본 타입 */
  fought: string[]; types: TypeId[]
  /** 최고 단계를 켰다, 체력이 1~10이 된 적이 있다 */
  top: boolean; low: boolean
}
// tally.ts
export const newTally: () => Tally
export function afterCommand(did: Tally, before: Player, after: Player, cmd: Command): Tally
/** team 은 전투를 시작할 때의 팀, after 는 체력과 연승을 정산한 뒤 */
export function afterFight(did: Tally, team: Unit[], after: Player, won: boolean, pvp: boolean): Tally
/** 합쳐져 생긴 별과 완성품. given 은 완성된 채로 받은 아이템의 수 */
export function afterMerge(did: Tally, before: Pick<Player, 'units' | 'items'>, after: Pick<Player, 'units' | 'items'>, given?: number): Tally
```

**정한 것**
- `player.did`가 있는 플레이어만 센다. `createMatch`가 사람에게만 `newTally()`를 준다. 작업 6의 측정은 AI에게도 넣어 쓴다
- 별은 수의 차이로 센다: 만든 3성 = 3성 수의 차이, 만든 2성 = 2성 수의 차이 + 3 × 만든 3성. 사기, 줍기, `mergeAll`에서만 부른다. 팔기에서는 세지 않는다
- 완성한 아이템은 가방과 유닛에 있는 완성품 수의 차이로 센다. 별이 오르며 재료끼리 합쳐진 것도 세고, 구체에서 완성된 채로 나온 것은 뺀다
- `collect`는 `loose`가 아닌 구체만 센다. 5코스트를 한 번에 여러 장 사면 산 장수만큼 센다
- 전투는 `settle`에서 `fight.teams.a`로 센다. 사람은 늘 `a`다. 이긴 전투와 연승은 사람끼리 싸운 라운드만, 나머지는 야생 라운드도 센다

- [x] **실패하는 시험:** 구체를 줍고 거기서 나온 골드를 주우면 `orbs`는 1이다 / 같은 카드 세 장으로 `star2` 1, 아홉 장으로 `star2` 3과 `star3` 1 / 2성을 팔아도 줄거나 늘지 않는다 / 벤치에서 재료 둘을 합치거나 유닛에게 주어 합쳐지면 `items` 1 / 거절된 명령은 세지 않는다 / 진 전투는 `wonWith`가 그대로이고 `fought`는 는다 / 야생에 이겨도 `wonWith`는 그대로다 / 체력 10은 `low`, 0은 아니다 / **탈락한 라운드의 팀도 `fought`에 있다** / AI에게는 `did`가 없다
- [x] 구현하고 `npx vitest run src/game` 통과. 기존 판의 결과가 같은지는 `match.test.ts`가 본다

### 2. 판 저장과 끝난 판

**파일:** 고침 `src/save/save.ts`, `src/save/career.ts`, `src/useMatch.ts`와 그 시험

**만드는 것**

```ts
// career.ts
/** 방금 끝났거나 아직 못 보낸 판. did 가 없으면 기권했거나 패스 전의 판이다. */
export interface Done extends Game { did?: Tally }
export function checkDone(raw: unknown): Done[]
// tally.ts
/** 망가진 값은 0이나 빈 목록으로 읽는다. */
export function checkTally(raw: unknown): Tally
```

**정한 것**
- `MatchState.version`은 `1 | 2 | 3`이고 새 판은 3이다. `loadMatch`는 셋을 모두 읽고, 사람의 `did`를 `checkTally`로 채운다
- `useMatch`의 `ended`에 `did: next.players[HUMAN].did`를 넣는다. `givenUp`에는 넣지 않는다
- `addGames`는 `did`를 떼고 남긴다. 최근 20판에는 `at`, `place`, `team`만 있다

- [x] **실패하는 시험:** 2번 형식의 판을 읽어 끝까지 갈 수 있고 `did`는 0에서 시작한다 / 저장하고 읽으면 `did`가 같다 / `did`가 `null`이나 글자여도 판을 버리지 않는다 / 탈락과 우승에는 `did`가 있고 기권에는 없다 / `addGames` 뒤의 목록에 `did`가 없다
- [x] `save.test.ts:94`는 모르는 번호를 3으로 시험한다. 4로 바꾼다
- [x] 구현하고 `npx vitest run src/save src/useMatch` 통과

### 3. 패스 규칙

**파일:** 새로 `src/data/pass.ts`, `src/save/pass.ts`, `src/save/pass.test.ts`

**만드는 것**

```ts
// data/pass.ts
export interface Mission {
  id: string; text: string; xp: number; goal: number
  /** 이 판에서 얼마나 했나 */
  by: (did: Tally, place: number) => number
}
/** opened 는 시즌을 연 날 0시(한국 시각)의 ms. 사용자가 정할 때까지 테스트용으로 2026-12-28: 1798383600000 */
export const PASS: { season: 1; opened: number; levels: 60; levelXp: 1000; placeXp: number[] }
export const EVERY_WEEK: Mission      // 4판 하기, 2,000 XP
export const WEEKLY: Mission[][]      // 네 묶음, 묶음마다 넷
export const ONCE: Mission[]          // 열하나, 모두 20,000 XP
export type Reward = 'scale' | 'face' | 'title' | 'statue' | 'shiny' | 'trainer' | 'map' | 'last'
export function rewardAt(level: number): Reward

// save/pass.ts
export interface Pass { season: number; xp: number; counts: Record<string, number>; units: string[]; types: TypeId[] }
export const NO_PASS: Pass
export function checkPass(raw: unknown): Pass
export function addPass(p: Pass, games: Done[]): Pass
export function passXp(p: Pass): number
export function levelOf(xp: number): { level: number; into: number; extra: number }
export interface Row { id: string; text: string; xp: number; done: number; goal: number; left: number }
export function weeklyRows(p: Pass, now: number): Row[]
export function onceRows(p: Pass): Row[]
export interface Gain { xp: number; missions: string[]; from: number; to: number }
export function gainOf(before: Pass, after: Pass): Gain
```

**정한 것**
- 주 = `floor((at - opened) / 7일)`. 묶음 `s`가 열린 횟수는 주가 `s`보다 작으면 0, 아니면 `floor((주 - s) / 4) + 1`이다. "4판 하기"는 `주 + 1`이다
- 센 수는 `max(전의 수, min(열린 횟수 × goal, 전의 수 + 이번 판))`이다. `max`가 있어 시계를 뒤로 돌려도 줄지 않는다
- 받은 횟수는 `floor(센 수 / goal)`이고, XP는 판 XP에 임무마다 받은 횟수 × `xp`를 더한 것이다
- 63마리와 18타입 임무는 `counts` 대신 `units`, `types`의 길이로 본다. 나머지 한 번 임무의 열린 횟수는 늘 1이다
- `did`가 없거나 `opened`보다 먼저 끝난 판은 건너뛴다
- `Row`의 `done`은 지금 채우는 한 번의 진행이고, `left`는 아직 남은 횟수다. 모두 끝냈으면 `left` 0, `done`은 `goal`이다
- `extra`는 60단계를 넘긴 뒤 1,000 XP를 채운 횟수다. `level`은 60에서 멈춘다
- 임무의 글자와 숫자는 설계의 표를 그대로 옮긴다. `id`는 저장되므로 뒤에 바꾸지 않는다

- [x] **실패하는 시험:** 등수 여덟 가지의 XP / 주간 묶음마다 `EVERY_WEEK`까지 4,400, `ONCE`는 20,000 / 첫 주에 5판을 해도 "4판 하기"는 4에서 멈추고 둘째 주에 0/4부터다 / 5주째에 처음 하는 사람의 구슬 목표가 두 번 남았다 / 200개를 채우면 800 XP / 불꽃과 물을 함께 켜고 이긴 전투는 한 번으로 센다 / 시계를 뒤로 돌린 판을 더해도 줄지 않는다 / `did` 없는 판은 그대로다 / XP 999는 0단계, 1,000은 1단계, 62,500은 60단계에 `extra` 2 / 망가진 저장은 `NO_PASS`, 모르는 포켓몬과 임무는 버린다
- [x] 구현하고 `npx vitest run src/save` 통과

### 4. 계정과 손님

**파일:** 고침 `src/account/account.ts`, `src/account/account.test.ts`

**만드는 것:** `Data.pass: Pass`, `AccountView.pass: Pass`(못 보낸 판까지 더한 값), `finish(end: Omit<Done, 'at'>): Gain | null`. 기권이면 `null`이다. 손님의 것은 브라우저의 `pft:pass`에 둔다.

**정한 것**
- 전적을 읽고, 더하고, 옮기고, 지우는 모든 곳에서 패스도 함께 한다. 못 보낸 판은 `checkGames` 대신 `checkDone`으로 읽어 `did`를 잃지 않는다
- **두 번 더하지 않기:** 보낼 때 서버에서 읽은 전적의 `recent`에 같은 `at`이 있는 판은 패스에 더하지 않는다. 전적과 패스는 한 번에 저장되므로 둘은 늘 함께 있다
- `Gain`은 더하기 전과 뒤의 `view.pass`로 계산한다

- [x] **실패하는 시험:** 두 컴퓨터에서 한 판씩 하면 XP가 둘 다 더해진다 / **저장은 됐지만 답을 못 받고 다시 보내도 한 번만 더해진다** / 서버가 멈춘 동안 한 판도 `view.pass`에 보이고, 다시 켜도 남아 있다가 보내진다 / 손님의 패스가 가입하면 옮겨지고 브라우저에서 지워진다 / 이미 있는 계정으로 로그인하면 손님의 것이 섞이지 않는다 / 기권은 전적에만 남는다 / 패스가 없는 옛 계정을 읽으면 `NO_PASS`다
- [x] **크기 시험:** 최근 20판에 열 마리씩, 짠 팀 셋을 가득, 63마리와 18타입, 모든 임무의 수를 채운 `Data`가 16,384바이트를 넘지 않는다. 데이터베이스는 쉼표와 쌍점 뒤에 빈칸을 넣으므로 그만큼 더해 잰다. 넘으면 멈추고 사용자에게 묻는다
- [x] 구현하고 `npx vitest run src/account` 통과

### 5. 화면

**파일:** 고침 `src/ui/Pass.tsx`, `src/ui/Title.tsx`, `src/ui/Result.tsx`, `src/App.tsx`, `src/ui/styles.css`, `e2e/regress.mjs`

**만드는 것:** `PassCard`와 `Pass`가 `pass: Pass`를 받는다. `ResultScreen`이 `gain: Gain | null`을 받는다. `App`이 `account.finish`가 돌려준 `gain`을 들고 있다가 새 판을 시작할 때 지운다.

**정한 것**
- 로비 카드: 단계, 막대, "다음 레벨까지 n XP". "개발 중"을 뗀다. 60단계 뒤에는 "보너스까지 n XP"
- 보상은 여덟 칸씩 여덟 쪽이고 마지막 쪽은 네 칸이다. 처음 여는 쪽은 `floor(max(0, 단계 - 1) / 8)`이다. 앞뒤 단추에는 이름을 붙이고, 끝에서는 초점을 잃지 않게 `aria-disabled`로 둔다
- 보상 칸의 글자: "하트비늘 10", "프로필 얼굴", "칭호", "이자 조각상", "이로치", "시즌 트레이너", "시즌 맵", 60단계는 "따라큐 이로치". 닿은 단계는 "달성", 아니면 "잠김"이다. 화면 머리에 "보상 받기는 상점과 함께 열립니다"를 한 번 적는다. 받기 단추는 만들지 않는다
- 임무는 "주간 임무"와 "한 번 임무" 두 탭이다. 주간은 다섯 줄이 아니라 지금까지 열린 임무가 모두 나온다. 끝낸 줄은 아래로 내린다. 넘치면 목록 안에서 스크롤한다
- 밀린 임무는 "2번 남음"을 함께 적는다
- 순위표: 제목 줄 옆에 "+n XP", 끝낸 임무 이름은 두 개까지 적고 나머지는 "외 n개". 단계가 오르면 "Lv.3 달성". 기권한 판에는 순위표가 나오지 않으므로 따로 적지 않는다
- 예시 값과 `.pass-preview`, 쓰지 않게 된 보상 이름은 지운다

- [x] **실패하는 브라우저 검사:** 처음 들어온 손님은 0단계다 / 판을 끝내면 순위표의 XP와 로비의 XP가 같다 / 새로고침해도 남는다 / 보상 쪽을 키보드로 넘긴다 / 1280×720과 1920×1080에서 잘리거나 겹치지 않는다. 지금 `regress.mjs`가 보는 `.rewards .claim` 자리 검사는 뺀다
- [x] 구현하고 `npm run check`와 `npm run e2e` 통과
- [x] 두 크기로 로비, 패스 두 탭, 순위표를 찍어 직접 보고, 사용자에게 사진을 보여 준다

### 6. 임무 숫자 재기

**파일:** 새로 `src/pass.balance.test.ts`. `src/balance.test.ts` 처럼 `test.runIf(GAMES)` 로 평소에는 건너뛴다

- [x] AI 여덟의 판 40개를 `did`를 넣고 돌려, 임무마다 네 판에 끝내는 비율을 잰다
- [x] 주간 임무는 40~90%가 목표다. 벗어나면 `goal`만 고치고 설계의 표도 함께 고친다. 한 번 임무는 재기만 한다
- [x] AI는 구체를 `collect`로 줍지 않아 구슬 임무는 잴 수 없다. `drawOrbs`가 주는 구체의 수로 따로 계산한다. AI와 사람의 실력이 다르다는 것도 결과에 적는다

### 7. 검수와 문서

- [x] 저장 형식을 바꾸므로 위험도는 "매우 높음"이다. 검수를 4차까지 한다
- [x] 판이 도는 동안 세는 일이 늘었으므로 `docs/perf-results.md`의 방법으로 전투를 다시 잰다
- [x] `docs/STATUS.md`, `docs/DECISIONS.md`와 설계의 바뀐 곳을 고친다

## 이번에 만들지 않는 것

보상 받기와 받은 단계 저장, 하트비늘의 양, 이로치 그림, 칭호, 시즌 2로 넘어가는 처리. 앞의 넷은 상점과 함께, 마지막은 시즌 2를 만들 때 한다. 단계는 저장한 값으로 계산하므로 나중에 받기를 열어도 그전에 올린 단계가 그대로 인정된다.

`PASS.opened`는 사용자가 말하는 날로 바꾼다. 무슨 요일이든 그날부터 7일마다 다음 묶음이 열린다. 그때까지는 테스트용으로 2026-12-28을 쓴다.
