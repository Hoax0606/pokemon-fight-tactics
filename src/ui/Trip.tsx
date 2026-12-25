import type { Stage } from '../board/entrance'
import { PixelIcon } from './PixelIcon'

interface Props {
  stage: Stage | null
  foe: string
}

/** 다른 맵으로 옮기는 동안 화면을 덮는 볼과, 전투 시작을 알리는 글자 */
export function Trip({ stage, foe }: Props) {
  return (
    <>
      <div className="trip" data-shut={stage === 'go' || stage === 'back'} aria-hidden="true">
        <i />
        <i />
        <b />
        <p>{stage === 'back' || !foe ? '내 맵으로' : `${foe}의 맵으로`}</p>
      </div>
      {stage === 'fight' && (
        <p className="fight-sign" role="status">
          <b>
            <PixelIcon name="ball" />
            배틀 시작!
          </b>
          <span>나 대 {foe}</span>
        </p>
      )}
    </>
  )
}
