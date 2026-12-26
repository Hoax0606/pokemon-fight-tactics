import { createContext, useContext } from 'react'
import { DEFAULT_KEYS, type KeyAction, keyName } from './keys'

export const KeysContext = createContext(DEFAULT_KEYS)

/** 지금 정해 둔 키를 보여 준다. */
export function Kbd({ of }: { of: KeyAction }) {
  return <kbd>{keyName(useContext(KeysContext)[of])}</kbd>
}
