import { CONFIG, roundKind } from '../data/config'
import { income, interest, streakGold } from '../game/economy'

/** 다음 라운드에 받을 골드. 이번 전투의 승패로 달라질 수 있다. */
export function IncomeText({ round, gold, streak }: { round: number; gold: number; streak: number }) {
  const [saved, run] = [interest(gold), streakGold(streak)]
  const total = income(round + 1, gold, streak)
  return (
    <>
      <b>다음 라운드 예상 +{total}</b>
      <span className="sum">
        {roundKind(round + 1) === 'item' ? (
          '아이템 라운드에는 수입이 없습니다'
        ) : (
          <>
            기본 +{total - saved - run} · 이자 +{saved}
            {run > 0 && ` · ${streak > 0 ? '연승' : '연패'} +${run}`}
          </>
        )}
      </span>
      {CONFIG.interestPer}골드를 모을 때마다 이자를 1골드 받습니다. 최대 {CONFIG.interestMax}골드
    </>
  )
}

export function InterestText({ name, gold }: { name?: string; gold: number }) {
  return (
    <>
      <b>
        {name && `${name} · `}이자 +{interest(gold)}
      </b>
      {CONFIG.interestPer}골드를 모을 때마다 이자를 1골드 받습니다. 최대 {CONFIG.interestMax}골드
    </>
  )
}

/** 보드 옆 이자 받침대에 마우스를 올리면 뜨는 설명 */
export function InterestTip({ name, gold, x, y, left }: { name: string; gold: number; x: number; y: number; left: boolean }) {
  return (
    <p className="interest-tip" role="tooltip" data-left={left} style={{ left: x, top: y }}>
      <InterestText name={name} gold={gold} />
    </p>
  )
}
