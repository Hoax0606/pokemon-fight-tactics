/** Supabase 프로젝트의 주소와 공개 키. 공개해도 되는 값이고, 데이터는 권한 규칙이 지킨다 (supabase/schema.sql). 비우면 로그인이 없는 게임이 된다. */
const LIVE = { url: 'https://gbngmvtdniqjvcvymkeb.supabase.co', key: 'sb_publishable_QI782eiwgm7xkKGgTnhjpg_w1gPMBnS' }
const NONE = { url: '', key: '' }

/** 자동 검사는 진짜 서버를 부르지 않는다. login.mjs 만 가짜 주소를 켠다. */
const fake = () => (localStorage.getItem('pft:e2e-login') ? { url: 'https://account.invalid', key: 'test' } : NONE)

export const PROJECT = import.meta.env.MODE === 'e2e' ? fake() : LIVE
