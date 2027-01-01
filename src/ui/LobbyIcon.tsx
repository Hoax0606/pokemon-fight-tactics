/** 로비 창들의 도트 그림. 한 칸이 한 도트이고, 뒤에 적은 색이 앞의 색을 덮는다. */
const ICONS = {
  crown: { size: 20, paths: [
    ['#2b1a14', 'M9 2h2v2h1v3h1v2h1V8h1V6h1V5h3v3h-1v9H2V8H1V5h3v1h1v2h1v1h1V7h1V4h1z'],
    ['#e8c25a', 'M9 4h2v3h1v3h3V8h1V6h2v2h-1v6H3V8H2V6h2v2h1v2h3V7h1z'],
    ['#c9962c', 'M3 15h14v1H3z'],
    ['#fff0b8', 'M9 5h1v4H9zM4 10h1v3H4z'],
    ['#d8452f', 'M9 11h2v2H9z'],
  ] },
  robot: { size: 20, paths: [
    ['#2b1a14', 'M9 1h2v3h5v2h2v2h1v5h-1v2h-2v3H4v-3H2v-2H1V8h1V6h2V4h5z'],
    ['#d8452f', 'M9 2h2v2H9z'],
    ['#c9ced8', 'M5 5h10v9H5z'],
    ['#fffaf0', 'M6 7h8v6H6z'],
    ['#3a6fb5', 'M7 8h2v2H7zM11 8h2v2h-2z'],
    ['#2b1a14', 'M8 11h4v1H8z'],
  ] },
  bolt: { size: 20, paths: [
    ['#2b1a14', 'M9 0h8v2h-1v2h-1v3h4v2h-2v2h-2v2h-2v2h-2v2H9v2H6v-3h1v-3h1v-1H3V9h1V7h2V4h1V2h2z'],
    ['#e8c25a', 'M10 1h5v2h-1v2h-1v3h4v1h-2v2h-2v2h-2v2H9v2H7v-2h1v-3h1v-2H5v-1h1V7h2V4h1V2h1z'],
  ] },
  trophy: { size: 20, paths: [
    ['#2b1a14', 'M4 1h12v2h3v6h-2v2h-3v2h-2v3h3v3H5v-3h3v-3H6v-2H3V9H1V3h3z'],
    ['#e8c25a', 'M5 2h10v8h-2v2H7v-2H5zM2 4h2v4H2zM16 4h2v4h-2zM9 13h2v3H9z'],
    ['#fff0b8', 'M7 3h2v6H7z'],
    ['#8d5531', 'M6 17h8v1H6z'],
  ] },
  badge: { size: 16, paths: [
    ['#052320', 'M1 3h14v9h-3v-1h-2v1H6v-1H4v1H1v-2h1V5H1z'],
    ['#ff6a5a', 'M2 4h12v6H2z'],
    ['#fff', 'M4 6h8v1H4zM5 8h6v1H5z'],
  ] },
  shiny: { size: 16, paths: [
    ['#052320', 'M4 2h4v3h1v2h3v4H9v2H8v3H4v-3H3v-2H0V7h3V5h1zM11 0h3v2h2v3h-2v2h-3V5H9V2h2z'],
    ['#ffcb1f', 'M5 3h2v3h1v2h3v2H8v2H7v3H5v-3H4v-2H1V8h3V6h1zM12 1h1v2h2v1h-2v2h-1V4h-2V3h2z'],
    ['#fff6c9', 'M5 5h1v3H3v1h3V8h1V5H6z'],
  ] },
  face: { size: 16, paths: [
    ['#052320', 'M1 1h14v14H1z'],
    ['#ffcb1f', 'M2 2h12v12H2z'],
    ['#052320', 'M3 3h10v10H3z'],
    ['#ff6a5a', 'M5 4h6v1h1v3H4V5h1z'],
    ['#fff', 'M4 9h8v2h-1v1H5v-1H4zM7 8h2v1H7z'],
  ] },
  statue: { size: 16, paths: [
    ['#052320', 'M4 0h3v2h2V0h3v8h2v5h1v3H1v-3h1V8h2z'],
    ['#ffcb1f', 'M5 1h1v2h4V1h1v8H5z'],
    ['#8a5a00', 'M6 4h1v1H6zM9 4h1v1H9zM7 6h2v1H7z'],
    ['#c9ced8', 'M3 9h10v4H3zM2 14h12v1H2z'],
    ['#fff', 'M3 9h10v1H3z'],
  ] },
  trainer: { size: 16, paths: [
    ['#052320', 'M5 0h6v1h2v2h2v3h-2v3h1v1h1v6H1v-6h1V9h1V3h1V1h1z'],
    ['#ff6a5a', 'M5 1h6v1h1v2H4V2h1zM4 4h10v1H4zM2 11h3v4H2zM11 11h3v4h-3z'],
    ['#ffe0c0', 'M4 5h8v4H4z'],
    ['#052320', 'M6 6h1v2H6zM9 6h1v2H9z'],
    ['#fff', 'M7 2h2v1H7zM5 10h6v5H5z'],
  ] },
  map: { size: 16, paths: [
    ['#052320', 'M0 2h5v1h6V2h5v12h-5v-1H5v1H0z'],
    ['#6fd06a', 'M1 3h4v10H1zM11 3h4v10h-4z'],
    ['#4fae58', 'M5 4h6v8H5z'],
    ['#f3dc9a', 'M2 10h4V9h3V7h3V5h2v1h-1v2h-3v2H7v1H2z'],
    ['#ff6a5a', 'M3 4h3v3H5v1H4V7H3z'],
  ] },
  check: { size: 10, paths: [['currentColor', 'M8 1h2v2H9v1H8v1H7v1H6v1H5v1H3V7H2V6H1V5H0V3h2v1h1v1h1V4h1V3h1V2h1V1z']] },
  close: { size: 10, paths: [
    ['#fff', 'M0 0h2v2h2v2h2V2h2V0h2v2H8v2H6v2h2v2h2v2H8V8H6V6H4v2H2v2H0V8h2V6h2V4H2V2H0z'],
  ] },
} satisfies Record<string, { size: number; paths: [fill: string, d: string][] }>
export type LobbyIconName = keyof typeof ICONS

/** width: 화면에서의 폭(px). 도트가 딱 떨어지게 size 의 배수로 준다. */
export function LobbyIcon({ name, width }: { name: LobbyIconName; width: number }) {
  const { size, paths } = ICONS[name]
  return (
    <svg width={width} height={width} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" aria-hidden="true">
      {paths.map(([fill, d]) => (
        <path key={fill + d} fill={fill} d={d} />
      ))}
    </svg>
  )
}
