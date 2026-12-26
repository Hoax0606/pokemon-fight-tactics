/** 시험용 단추(전투 시작, 2배속, 일시정지)를 보일지. `npm run dev` 와 자동 검사에서만 켜지고, 배포용 `npm run build` 에는 들어가지 않는다. */
export const TOOLS = import.meta.env.MODE !== 'production'
