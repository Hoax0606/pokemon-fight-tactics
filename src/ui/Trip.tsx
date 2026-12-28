import type { Stage } from '../board/entrance'
import { PixelIcon } from './PixelIcon'

interface Props {
  stage: Stage | null
}

/** 다른 맵으로 옮기는 동안 화면을 덮는 볼과, 전투 시작을 알리는 글자 */
export function Trip({ stage }: Props) {
  return (
    <>
      <div className="trip" data-shut={stage === 'go' || stage === 'back'} aria-hidden="true">
        <i />
        <i />
        <b />
      </div>
      <div role="status">
        {stage === 'fight' && (
          <p className="fight-sign">
            <b>
              <PixelIcon name="ball" />
              배틀 시작!
            </b>
          </p>
        )}
      </div>
    </>
  )
}
