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
  coin: { size: 16, paths: [
    ['#052320', 'M5 1h6v1h2v2h1v2h1v4h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1V6h1V4h1V2h2z'],
    ['#ffcb1f', 'M5 2h6v2h2v2h1v4h-1v2h-2v2H5v-2H3v-2H2V6h1V4h2z'],
    ['#fff2a8', 'M5 4h2v1H6v1H5v2H4V6h1z'],
    ['#c98a00', 'M7 5h2v6H7z'],
  ] },
  emote: { size: 16, paths: [
    ['#052320', 'M2 1h12v1h1v10h-1v1H8v1H6v1H4v-2H2v-1H1V2h1z'],
    ['#fff', 'M2 2h12v10H7v1H5v-1H2z'],
    ['#052320', 'M4 5h2v2H4zM10 5h2v2h-2zM5 9h1v1h4V9h1v1h-1v1H6v-1H5z'],
  ] },
  shard: { size: 16, paths: [
    ['#052320', 'M4 2h8v1h1v2h1v2h-1v2h-1v2h-1v2h-1v2H6v-2H5v-2H4V9H3V7H2V5h1V3h1z'],
    ['#46f0dd', 'M4 3h8v2h1v2h-1v2h-1v2h-1v2H6v-2H5V9H4V7H3V5h1z'],
    ['#b9fff4', 'M5 4h3v2H5z'],
    ['#12a7a0', 'M8 7h4v2h-1v2h-1v2H8z'],
  ] },
  chest: { size: 16, paths: [
    ['#052320', 'M2 3h12v1h1v10H1V4h1z'],
    ['#c97a3d', 'M2 4h12v3H2zM2 9h12v4H2z'],
    ['#ffcb1f', 'M2 7h12v2H2zM7 6h2v5H7z'],
    ['#e8a868', 'M2 4h12v1H2z'],
  ] },
  deco: { size: 16, paths: [
    ['#052320', 'M4 2h8v2h2v2h1v4h-1v2h-2v2H4v-2H2v-2H1V6h1V4h2z'],
    ['#8a6bff', 'M4 3h8v2h2v6h-2v2H4v-2H2V5h2z'],
    ['#c7b8ff', 'M6 6h4v4H6z'],
  ] },
  badge: { size: 16, paths: [
    ['#052320', 'M1 3h14v9h-3v-1h-2v1H6v-1H4v1H1v-2h1V5H1z'],
    ['#ff6a5a', 'M2 4h12v6H2z'],
    ['#fff', 'M4 6h8v1H4zM5 8h6v1H5z'],
  ] },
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
