import { createContext, useContext } from 'react'
import { DEFAULT_KEYS, type KeyAction, type Keys, keyName } from './keys'

export const KeysContext = createContext<Keys | null>(DEFAULT_KEYS)

/** 지금 정해 둔 키를 보여 준다. 단축키를 껐으면(null) 아무것도 없다. */
export function Kbd({ of }: { of: KeyAction }) {
  const keys = useContext(KeysContext)
  return keys && <kbd>{keyName(keys[of])}</kbd>
}
