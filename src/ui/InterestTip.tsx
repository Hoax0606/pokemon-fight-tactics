import { CONFIG } from '../data/config'
import { interest } from '../game/economy'

export function InterestText({ name, gold }: { name?: string; gold: number }) {
  return (
    <>
      <b>
        {name && `${name} · `}이자 +{interest(gold)}
      </b>
      {CONFIG.interestPer}골드를 모을 때마다 다음 라운드에 1골드를 더 받습니다. 최대 {CONFIG.interestMax}골드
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
