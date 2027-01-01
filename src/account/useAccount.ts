import { useEffect, useSyncExternalStore } from 'react'
import { loadPlans, loadSettings, savePlans, saveSettings } from '../save/save'
import { SESSION, type Saved, createAccount } from './account'
import { PROJECT } from './config'

const has = (key: string) => {
  try {
    return localStorage.getItem(key) !== null
  } catch {
    return false
  }
}
const back = new URLSearchParams(`${location.search.slice(1)}&${location.hash.slice(1)}`)
let apply: (s: Saved) => void = () => {}

export const account = createAccount({
  enabled: !!PROJECT.url,
  session: has(SESSION),
  returning: back.has('code') || back.has('error'),
  failed: back.get('error_code') ?? back.get('error'),
  api: () => import('./client').then((m) => m.client),
  // 막힌 저장소는 읽기만 해도 예외가 나므로 쓸 때마다 부른다.
  store: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v), removeItem: (k) => localStorage.removeItem(k) },
  local: {
    read() {
      const { keys, trainer, wear } = loadSettings()
      return { keys, trainer, wear, plans: loadPlans() }
    },
    write(s) {
      saveSettings({ ...loadSettings(), keys: s.keys, trainer: s.trainer, wear: s.wear })
      savePlans(s.plans)
      apply(s)
    },
  },
  reload: () => location.reload(),
})
void account.start()
addEventListener('online', account.online)
addEventListener('storage', (e) => {
  if (e.key !== SESSION) return
  try {
    account.sessionChanged(JSON.parse(e.newValue ?? 'null')?.user?.id ?? null)
  } catch {
    account.sessionChanged(null)
  }
})

/** 계정에서 읽은 값이 오면 onApply 로 화면에 알린다. */
export function useAccount(onApply: (s: Saved) => void) {
  useEffect(() => {
    apply = onApply
  })
  return useSyncExternalStore(account.subscribe, account.view)
}
