import json from './credits.json'
import { RATTATA, UNITS } from './units'

const LICENSES: Record<string, string> = {
  'CC_BY-NC_4': 'CC BY-NC 4.0',
  PMDCollab_1: 'PMDCollab 1',
  PMDCollab_2: 'PMDCollab 2',
  Unspecified: '원작 게임 그림',
}

export interface Credit {
  defId: string
  authors: string[]
  source: string
  license: string
}

/** 그림 제작자와 이용 조건. credits.json 은 tools/roster/sheets.mjs 가 만든다. */
export const CREDITS: Credit[] = [...UNITS, RATTATA].map((u) => {
  const by = (json as unknown as Record<string, [author: string, license: string][]>)[u.names[2]]
  return {
    defId: u.id,
    authors: [...new Set(by.map(([author]) => author))],
    source: 'https://sprites.pmdcollab.org/',
    license: [...new Set(by.map(([, license]) => LICENSES[license] ?? license))].join(', '),
  }
})
