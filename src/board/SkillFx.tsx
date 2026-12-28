import { useFrame } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { type Icon, ICON_NAMES, iconTexture } from './fxIcons'
import type { At } from './Particles'
import { CAMERA_TILT, calm } from './UnitSprite'

/** 그리는 방법. 가운데 기준, 발끝 기준, 두 점을 잇기, 바닥에 눕기 */
const [CENTER, FOOT, SPAN, FLAT] = [0, 1, 2, 3]
/** 그리는 방법에 더하면 유닛 뒤로 간다. */
const BACK = 4
/** 순서는 셰이더의 shape 와 같다. */
const SHAPES = {
  flame: FOOT, bolt: SPAN, beam: SPAN, burst: CENTER, charge: CENTER, splash: FOOT, rock: CENTER, orb: CENTER, slash: CENTER, ice: FOOT,
  cloud: CENTER, dome: CENTER, whip: SPAN, lance: SPAN, gust: CENTER, bubble: FOOT, icon: CENTER, ring: FLAT, crack: FLAT, web: FLAT, pool: FLAT,
  trunk: FOOT, crown: FOOT, vines: FOOT, frost: FOOT, wings: FOOT,
}
export type Shape = Exclude<keyof typeof SHAPES, 'icon'> | Icon
const NAMES = Object.keys(SHAPES)
/** 어두운 테두리, 중간, 밝은 색, 가장 뜨거운 색 */
const PALETTES = {
  normal: ['#5a5348', '#b3a88f', '#e6dcc0', '#fffdf2'],
  fire: ['#7c1f16', '#e2512a', '#ffa03a', '#fff0a8'],
  water: ['#173f8a', '#2f7fd6', '#7cc8f4', '#f2fcff'],
  grass: ['#1d5136', '#3f9a48', '#8fd45c', '#f0ffc0'],
  electric: ['#a8600c', '#f2b41e', '#ffe85a', '#fffef0'],
  ice: ['#2a6a94', '#5cb8dc', '#b4ecf8', '#ffffff'],
  fighting: ['#6a1a1c', '#c8402e', '#f28a50', '#fff0d0'],
  poison: ['#43195e', '#9340b4', '#d080e4', '#fbe2ff'],
  ground: ['#4a2f22', '#8a5c38', '#c99a5a', '#f0d79c'],
  flying: ['#4a62a8', '#8aa8ec', '#cfe0ff', '#ffffff'],
  psychic: ['#8a1f5c', '#ec5490', '#ffa4c4', '#fff2f6'],
  bug: ['#48560f', '#98ae2c', '#d2e25a', '#fdffd0'],
  rock: ['#3f3830', '#857355', '#bfa87c', '#efe2c0'],
  ghost: ['#2a1f55', '#6650b0', '#a48ce6', '#ece4ff'],
  dragon: ['#271f86', '#5a52e0', '#8fa8ff', '#e8f0ff'],
  dark: ['#17121c', '#4a3c54', '#8c7698', '#e4d4ec'],
  steel: ['#36424f', '#7d90a4', '#bccad8', '#ffffff'],
  fairy: ['#a03a72', '#f07ab4', '#ffb8d8', '#fff4fa'],
  aura: ['#123a7c', '#2a86e8', '#66d8ff', '#f4ffff'],
  syrup: ['#7a2e0c', '#d0701c', '#f6b03c', '#fff0b4'],
}
export type Palette = keyof typeof PALETTES
const COLORS = Object.keys(PALETTES)

export interface FxOptions {
  /** 몇 초 뒤에 시작하나 */
  delay?: number
  life: number
  /** 너비와 높이(월드). 두 점을 잇는 것은 너비가 굵기, 창은 높이가 길이다. */
  w: number
  h?: number
  /** 번개, 물줄기, 채찍, 창은 이곳까지 잇고, 나머지는 이곳으로 날아간다. */
  to?: At
  /** 날아가며 떠오르는 높이 */
  arc?: number
  /** 처음 기울기와 끝날 때까지 도는 각도(라디안) */
  turn?: number
  spin?: number
  /** 유닛 뒤에 그린다. 큰 그림이 포켓몬을 가리지 않게 한다. 발끝이나 가운데 기준인 그림만 된다. */
  back?: boolean
}
export interface SkillFxApi {
  /** 돌려주는 번호로 release 할 수 있다. */
  add: (shape: Shape, palette: Palette, at: At, options: FxOptions) => number
  /** 아직 남은 그림을 곧 사라지게 한다. 바닥에 눕거나 유닛 뒤로 간 그림은 안 된다. */
  release: (id: number) => void
  /** 아직 남은 그림을 옮긴다. 바닥에 눕거나 유닛 뒤로 간 그림은 안 된다. */
  follow: (id: number, at: At) => void
  /** 그리던 것을 모두 지운다. */
  clear: () => void
}

/** 한 번에 보일 수 있는 수. 넘으면 오래된 것부터 바꾼다. */
const MAX = 512
const FLOATS = { iFrom: 3, iTo: 3, iSize: 4, iLife: 4, iMore: 4 } as const

const vertexShader = `
  attribute vec3 iFrom, iTo;
  attribute vec4 iSize; // 너비, 높이, 떠오르는 높이, 그리는 방법
  attribute vec4 iLife; // 시작, 수명, 모양, 색
  attribute vec4 iMore; // 난수, 기울기, 도는 각도, 그림 번호
  uniform float uTime, uCalm;
  varying vec2 vP, vA, vB, vSize;
  varying vec4 vLife; // 나이, 진행, 모양, 색
  varying float vSeed;
  varying vec2 vTurn; // 기울기, 그림 번호
  const vec3 UP = vec3(0.0, ${Math.cos(CAMERA_TILT).toFixed(5)}, ${(-Math.sin(CAMERA_TILT)).toFixed(5)});
  void main() {
    float age = uTime - iLife.x;
    float k = age / max(iLife.y, 0.001);
    vLife = vec4(age, k, iLife.zw);
    vSize = iSize.xy;
    vSeed = iMore.x;
    float go = uCalm > 0.5 ? 1.0 : k; // 움직임 줄이기면 날지도 돌지도 않고 닿을 곳에 바로 나온다.
    vTurn = vec2(iMore.y + iMore.z * go, iMore.w);
    vA = vB = vec2(0.0);
    if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 at;
    if (iSize.w == 2.0) {
      vec3 d = iTo - iFrom;
      vec2 flat2 = vec2(d.x, dot(d, UP));
      vA = -flat2 * 0.5;
      vB = -vA;
      vP = position.xy * (abs(flat2) + 2.0);
      at = (iFrom + iTo) * 0.5;
    } else {
      vP = position.xy * iSize.xy;
      if (mod(iSize.w, 4.0) == 1.0) vP.y += iSize.y * 0.5;
      at = mix(iFrom, iTo, go) + vec3(0.0, iSize.z * 4.0 * go * (1.0 - go), 0.0);
    }
    at += iSize.w == 3.0 ? vec3(vP.x, 0.0, -vP.y) : vec3(vP.x, 0.0, 0.0) + UP * vP.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    if (iSize.w >= 4.0) {
      // 보이는 자리는 그대로 두고 깊이만 그 뒤의 땅으로 보낸다. 그러면 모든 유닛이 앞에 선다.
      vec3 ray = at - cameraPosition;
      vec4 land = projectionMatrix * viewMatrix * vec4(cameraPosition + ray * (cameraPosition.y - 0.05) / max(-ray.y, 0.01), 1.0);
      gl_Position.z = land.z / land.w * gl_Position.w;
    }
  }`

/** 모든 모양을 캐릭터와 같은 크기의 도트로 끊어 그린다. 시간도 1초에 15장으로 끊어 손으로 그린 동작처럼 보이게 한다. */
const fragmentShader = `
  uniform vec3 uColors[${COLORS.length * 4}];
  uniform float uCalm;
  uniform sampler2D uIcons;
  varying vec2 vP, vA, vB, vSize;
  varying vec4 vLife;
  varying float vSeed;
  varying vec2 vTurn;
  float hash(float n) { return fract(sin(n * 127.1 + vSeed * 311.7) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vSeed * 74.7) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
  }
  /** 비치는 정도. 얼음 속만 비친다. */
  float fade = 1.0;
  float line(float n, float s) { return mix(hash(floor(s) + n), hash(floor(s) + 1.0 + n), fract(s)) - 0.5; }

  // 아래 함수는 모두 0~1의 세기를 돌려준다. 0 이하는 비고, 클수록 뜨거운 색이다.
  float flame(vec2 p, float t, float k) {
    vec2 q = p / vSize;
    float tall = min(1.0, k * 5.0) * (1.0 - 0.35 * k);
    float y = q.y / tall;
    if (y > 1.0) return 0.0;
    float n = noise(vec2(p.x * 3.0, p.y * 2.4 - t * 6.5)) * 0.65 + noise(vec2(p.x * 6.5, p.y * 5.0 - t * 10.0)) * 0.35;
    float body = 1.0 - abs(q.x) * 2.3 / (1.1 - y * 0.75);
    return body * 0.9 + (n - 0.5) * 1.2 - y * 0.45 + 0.15 - smoothstep(0.55, 1.0, k) * 0.9 - smoothstep(0.6, 1.0, y) * 0.9;
  }
  float bolt(vec2 p, float t, float k) {
    vec2 d = vB - vA;
    float len = max(length(d), 0.01);
    vec2 u = d / len, r = p - vA;
    float s = dot(r, u), side = dot(r, vec2(-u.y, u.x));
    if (s < 0.0 || s > len) return 0.0;
    float beat = floor(t * 10.0) * 13.0;
    float ends = min(1.0, min(s, len - s) * 2.0);
    float off = (line(beat, s * 1.9) * 1.1 + line(beat + 50.0, s * 5.0) * 0.35) * ends;
    float wide = vSize.x * (1.0 - smoothstep(0.5, 1.0, k));
    float v = 1.0 - abs(side - off) / wide;
    float fork = line(beat + 90.0, s * 1.9) * 2.4 * ends;
    if (hash(floor(s * 1.1) + beat + 7.0) > 0.45) v = max(v, 0.75 - abs(side - off - fork * 0.6) / (wide * 0.7));
    return v;
  }
  float beam(vec2 p, float t, float age, float k) {
    vec2 d = vB - vA;
    float len = max(length(d), 0.01);
    vec2 u = d / len, r = p - vA;
    float s = dot(r, u), side = dot(r, vec2(-u.y, u.x));
    float head = len * min(1.0, age / 0.13), tail = len * smoothstep(0.72, 1.0, k);
    float wide = vSize.x * (0.8 + 0.35 * noise(vec2(s * 1.8 - t * 16.0, 3.0))) * mix(0.55, 1.0, min(1.0, s * 0.7));
    float near = clamp(s, tail, head);
    float v = 1.0 - length(vec2(s - near, side)) / wide;
    if (v <= 0.0) return 0.0;
    float streak = noise(vec2(s * 1.6 - t * 20.0, side * 7.0));
    return v * 0.75 + (streak - 0.35) * 0.6 * step(0.22, v) + 0.12;
  }
  float burst(vec2 p, float k) {
    float r = length(p) / (vSize.x * 0.5), a = atan(p.y, p.x);
    float spike = 0.35 + 0.65 * pow(abs(cos(a * 3.0 + vSeed * 6.0)), 3.0) * (0.6 + 0.4 * hash(floor((a + 3.1416) * 1.9)));
    float out1 = spike * (0.45 + 0.55 * min(1.0, k * 3.0));
    float hole = smoothstep(0.35, 1.0, k) * 1.1;
    return r < hole * spike ? 0.0 : (1.0 - r / out1) * 1.3 + 0.1 * step(r, out1);
  }
  // 빛은 가장자리에서 맴돌다 사라진다. 가운데는 비워 누가 쓰는지 보이게 한다.
  float charge(vec2 p, float k) {
    float R = vSize.x * 0.5, v = 0.0;
    for (float i = 0.0; i < 9.0; i++) {
      float go = fract(k * 1.7 + hash(i));
      if (k * 1.7 + hash(i) < 0.25) continue;
      float a = i * 0.698 + hash(i + 20.0) + go;
      vec2 at = vec2(cos(a), sin(a)) * R * (1.0 - go * 0.42);
      vec2 q = abs(p - at);
      v = max(v, 1.0 - max(q.x, q.y) / (0.11 - 0.06 * go) * 0.6);
    }
    return v;
  }
  float splash(vec2 p, float t, float k) {
    vec2 q = p / vSize;
    float rise = sin(min(1.0, k * 1.15) * 3.1416);
    // 양옆이 높고 바닥이 둥근 왕관 모양
    float x = abs(q.x) * 2.0, low = 0.16 * x * x;
    float edge = max(0.0, 1.0 - pow(abs(x - 0.6) * 2.3, 2.0));
    float top = low + rise * (0.1 * (1.0 - x) + edge * (0.22 + 0.4 * noise(vec2(q.x * 7.0, 2.0))));
    float v = x < 0.98 && q.y > low && q.y < top ? 0.12 + 0.5 * (q.y - low) / (top - low) + (noise(vec2(p.x * 5.0, p.y * 3.0 + t * 7.0)) - 0.4) * 0.6 : 0.0;
    for (float i = 0.0; i < 10.0; i++) {
      float vx = (hash(i) - 0.5) * 1.2, vy = 1.3 + hash(i + 9.0) * 1.2;
      vec2 at = vec2(vx * k, vy * k - 2.0 * k * k) * vSize;
      vec2 d = abs(p - at);
      if (max(d.x, d.y) < 0.075) v = d.x + d.y < 0.07 ? 0.8 : 0.4;
    }
    return v;
  }
  float rock(vec2 p, float t, float k) {
    float R = vSize.x * 0.5, a = atan(p.y, p.x) + t * 5.0 * (hash(1.0) - 0.5);
    float edge = R * (0.78 + 0.16 * cos(a * 3.0 + vSeed * 9.0) + 0.08 * cos(a * 5.0));
    float r = length(p);
    if (r > edge) return 0.0;
    return r > edge - 0.07 ? 0.1 : 0.5 + dot(p, vec2(-0.5, 0.85)) / R * 0.45;
  }
  float ring(vec2 p, float t, float k) {
    float R = vSize.x * 0.5, r = length(p);
    float go = 1.0 - (1.0 - k) * (1.0 - k);
    float wide = 0.42 * (1.0 - k) + 0.02;
    float n = noise(p * 3.0);
    return (1.0 - abs(r - (R - 0.45) * go) / wide) * 1.1 - n * k * 1.3;
  }
  float crack(vec2 p, float k) {
    float R = vSize.x * 0.5, r = length(p);
    float reach = R * min(1.0, k * 6.0), v = 0.0;
    for (float n = 0.0; n < 2.0; n++) {
      float arms = 7.0 + n * 6.0, from = n * R * 0.35;
      if (r < from) continue;
      float a = atan(p.y, p.x) / 6.28318 + 0.5 + n * 0.04 + (noise(vec2(r * 2.2, n * 7.0)) - 0.5) * 0.1;
      float arm = floor(a * arms), f = fract(a * arms) - 0.5;
      float long2 = min(reach, R * (0.55 + 0.45 * hash(arm + n * 30.0)));
      if (r > long2) continue;
      float off = (line(arm * 9.0 + n * 40.0, r * 2.3)) * 0.5;
      float wide = (0.17 - n * 0.07) * (1.0 - r / long2 * 0.75) * (1.0 - smoothstep(0.65, 1.0, k));
      float gap = (f - off) / arms * 6.28318 * r;
      if (abs(gap) < wide) return 0.05;
      if (abs(gap - 0.06) < wide + 0.03) v = 0.55;
    }
    return r < 0.35 * (1.0 - smoothstep(0.65, 1.0, k)) ? 0.05 : v;
  }
  float orb(vec2 p, float t, float k) {
    float R = vSize.x * 0.5 * min(1.0, 0.6 + k * 4.0);
    return 1.2 - length(p) / R * 1.15 + (noise(p * 6.0 - t * 9.0) - 0.5) * 0.4;
  }
  float slash(vec2 p, float k) {
    vec2 q = p / (vSize.x * 0.5);
    float head = -1.0 + 2.0 * min(1.0, k * 2.6), tail = -1.0 + 2.0 * smoothstep(0.3, 1.0, k);
    if (q.x > head || q.x < tail) return 0.0;
    return min(1.0 - length(q), length(q + vec2(0.0, 0.34)) - 0.96) * 7.0;
  }
  float ice(vec2 p, float k) {
    float grow = min(1.0, k * 7.0) * (1.0 - smoothstep(0.75, 1.0, k)), v = 0.0;
    for (float i = 0.0; i < 5.0; i++) {
      float x = (i - 2.0) * 0.21 * vSize.x, tall = vSize.y * (1.0 - abs(i - 2.0) * 0.24) * (0.7 + 0.3 * hash(i)) * grow;
      if (p.y > tall) continue;
      float side = p.x - x - (i - 2.0) * 0.13 * p.y, wide = 0.13 * vSize.x * (1.0 - p.y / tall) + 0.03;
      if (abs(side) > wide) continue;
      v = max(v, abs(side) > wide - 0.06 ? 0.1 : side < -wide * 0.1 ? 0.8 : 0.5);
    }
    return v;
  }
  float cloud(vec2 p, float k) {
    float v = 0.0;
    for (float i = 0.0; i < 7.0; i++) {
      float a = i * 0.9 + hash(i);
      vec2 at = vec2(cos(a), sin(a) * 0.6) * vSize * 0.27 * (0.5 + 0.5 * min(1.0, k * 3.0));
      float R = vSize.x * (0.15 + 0.07 * hash(i + 4.0)) * min(1.0, k * 6.0) * (1.0 - smoothstep(0.45 + 0.3 * hash(i + 8.0), 1.0, k));
      vec2 d = p - at;
      if (length(d) < R) v = max(v, length(d) > R - 0.07 ? 0.25 : 0.5 + dot(d, vec2(-0.4, 0.7)) / R * 0.4);
    }
    return v;
  }
  // 안쪽은 비워 포켓몬이 보이게 한다.
  float dome(vec2 p, float k) {
    vec2 q = p / (vSize * 0.5) / (0.75 + 0.25 * min(1.0, k * 6.0));
    float r = length(q);
    if (r > 1.0 || (k > 0.65 && hash2(floor(p * 16.0)) < (k - 0.65) * 3.0)) return 0.0;
    if (r > 0.94) return 0.25;
    if (r > 0.84) return q.y > 0.0 ? 0.9 : 0.55;
    float glint = abs(q.x * 0.7 + q.y - 1.3 + k * 2.6);
    return (glint < 0.09 && r > 0.62) || (r > 0.7 && q.x < -0.35 && q.y > 0.3) ? 0.8 : 0.0;
  }
  float whip(vec2 p, float t, float k) {
    vec2 d = vB - vA;
    float len = max(length(d), 0.01);
    vec2 u = d / len, r = p - vA;
    float s = dot(r, u), side = dot(r, vec2(-u.y, u.x)), go = s / len;
    if (go < smoothstep(0.6, 1.0, k) || go > min(1.0, k * 4.0)) return 0.0;
    float off = sin(go * 9.0 - t * 14.0 + vSeed * 6.0) * min(0.55, len * 0.18) * sin(go * 3.1416);
    return (1.0 - abs(side - off) / vSize.x) * 1.1;
  }
  float lance(vec2 p, float k) {
    vec2 d = vB - vA;
    float len = max(length(d), 0.01);
    vec2 u = d / len, r = p - vA;
    float s = dot(r, u), side = dot(r, vec2(-u.y, u.x));
    float back = len * min(1.0, k * 1.15) + 0.1 - s;
    if (back < 0.0 || back > vSize.y || s < 0.0) return 0.0;
    float wide = vSize.x * min(1.0, back * 4.0) * (1.0 - back / vSize.y);
    return (1.0 - abs(side) / max(wide, 0.01)) * 1.2;
  }
  float gust(vec2 p, float k) {
    vec2 q = p / vSize;
    float v = 0.0;
    for (float i = 0.0; i < 5.0; i++) {
      float y = (i - 2.0) * 0.19 + sin(q.x * 5.0 + i * 2.0 + k * 3.0) * 0.045;
      float head = -0.7 + k * 1.9 - hash(i) * 0.35, back = head - q.x;
      if (abs(q.x) > 0.5 || back < 0.0 || back > 0.5) continue;
      v = max(v, 1.0 - abs(q.y - y) * vSize.y / (0.11 * (1.0 - back * 1.8) * min(1.0, (0.51 - abs(q.x)) * 5.0)));
    }
    return v;
  }
  float bubble(vec2 p, float k) {
    float v = 0.0;
    for (float i = 0.0; i < 8.0; i++) {
      float go = k * 1.4 - hash(i) * 0.4;
      if (go < 0.0 || go > 1.0) continue;
      vec2 at = vec2((hash(i + 3.0) - 0.5) * vSize.x * 0.85, go * vSize.y);
      float R = (0.08 + 0.13 * hash(i + 6.0)) * min(1.0, go * 5.0 + 0.4);
      vec2 d = p - at;
      if (length(d) < R) v = length(d) > R - 0.055 ? 0.1 : d.x < 0.0 && d.y > 0.0 ? 0.85 : 0.4;
    }
    return v;
  }
  float icon(vec2 p, float k) {
    vec2 q = p / vSize + 0.5;
    if (min(q.x, q.y) < 0.0 || max(q.x, q.y) >= 1.0) return 0.0;
    float stay = k > 0.8 ? step((k - 0.8) * 5.0, hash2(floor(p * 16.0))) : 1.0;
    float tone = floor(texture2D(uIcons, vec2((q.x + vTurn.y) / ${ICON_NAMES.length}.0, q.y)).r * 5.1 + 0.5);
    return tone < 0.5 ? 0.0 : stay * (tone * 0.27 - 0.17);
  }
  float web(vec2 p, float k) {
    float R = vSize.x * 0.5 * min(1.0, k * 7.0), r = length(p);
    if (r > R || (k > 0.6 && hash2(floor(p * 16.0)) < (k - 0.6) * 2.6)) return 0.0;
    float a = (atan(p.y, p.x) / 6.28318 + 0.5) * 8.0, f = abs(fract(a) - 0.5);
    float sag = r * (0.86 + 0.14 * f * 2.0) / (vSize.x * 0.5) * 3.99;
    if ((0.5 - f) / 8.0 * 6.28318 * r < 0.055) return 0.95;
    return abs(fract(sag) - 0.5) < 0.07 ? 0.6 : 0.0;
  }
  float pool(vec2 p, float t, float k) {
    float a = atan(p.y, p.x), R = vSize.x * 0.5 * min(1.0, k * 6.0) * (0.86 + 0.06 * sin(a * 3.0 + vSeed * 9.0) + 0.07 * sin(a * 5.0 + vSeed * 20.0));
    float r = length(p);
    if (r > R || (k > 0.6 && hash2(floor(p * 16.0)) < (k - 0.6) * 2.6)) return 0.0;
    return r > R - 0.09 ? 0.1 : noise(p * 2.6 + t * 0.7) > 0.68 ? 0.6 : 0.35;
  }
  // 아래 다섯은 정해진 시간이 아니라 나이에 맞춰 자라고, 끝나기 직전에 도로 줄어든다. left 는 남은 시간(초)이다. 풀릴 때까지 두는 그림에도 쓴다.
  float grown(float age, float speed) { float g = 1.0 - min(1.0, age * speed); return 1.0 - g * g; }
  float trunk(vec2 p, float age, float left) {
    float y = p.y / (vSize.y * grown(age, 2.6) * min(1.0, left * 3.0));
    if (y > 1.0) return 0.0;
    float half2 = vSize.x * 0.5 * (0.3 + 0.7 * exp(-y * 8.0) + 0.3 * smoothstep(0.7, 1.0, y)) + (noise(vec2(p.y * 2.5, p.x > 0.0 ? 3.0 : 8.0)) - 0.5) * 0.16;
    float x = p.x / half2;
    if (abs(x) > 1.0) return 0.0;
    if (half2 - abs(p.x) < 0.07) return 0.1;
    return 0.52 - x * 0.28 - (noise(vec2(p.x * 7.0, p.y * 1.3)) > 0.62 ? 0.26 : 0.0);
  }
  float crown(vec2 p, float age, float left) {
    float g = grown(age, 3.0), v = 0.0;
    vec2 mid = vec2(0.0, vSize.y * 0.5);
    for (float i = 0.0; i < 13.0; i++) {
      // 뒤와 아래에서 앞과 위로 쌓는다.
      float a = i * 2.4, far = i < 7.0 ? 0.36 : 0.19;
      vec2 at = mid + vec2(cos(a) * vSize.x * far, sin(a) * vSize.y * far * 0.5 + (i - 6.0) * 0.03) * g;
      // 끝날 때는 잎 뭉치가 하나씩 오므라든다.
      float R = vSize.y * (0.24 + 0.07 * hash(i)) * g * smoothstep(0.0, 0.3, left - hash(i + 30.0) * 0.35);
      vec2 d = p - at;
      float r = length(d) + (noise(p * 5.0) - 0.5) * 0.16;
      if (r > R) continue;
      v = r > R - 0.07 ? 0.1 : 0.4 + dot(d, vec2(-0.45, 0.75)) / R * 0.36 + (noise(p * 7.0 + i) - 0.5) * 0.42;
      v = max(v, 0.12);
    }
    return v;
  }
  // 발치에서 굵은 덩굴 둘이 자라 몸을 비껴 감고, 끝은 머리 옆에서 안으로 말린다.
  float vineAt(float s, float y) { return s * vSize.x * (0.4 - 0.34 * smoothstep(0.5, 1.0, y)) + sin(y * 9.0 + s * 1.2) * 0.075; }
  float vines(vec2 p, float age, float left) {
    float up = min(1.0, min(age * 4.0, left * 5.0)), v = 0.0, y = p.y / vSize.y;
    // 발치에 엉킨 뿌리 뭉치
    float heap = p.y - (0.13 + noise(vec2(p.x * 6.0, 2.0)) * 0.16) * up;
    if (abs(p.x) < vSize.x * 0.42 && heap < 0.0) v = heap > -0.045 ? 0.1 : noise(p * vec2(5.0, 9.0)) > 0.5 ? 0.6 : 0.4;
    // 허리를 비스듬히 감은 가는 줄기
    float x = p.x / vSize.x * 2.0, wrap = p.y - vSize.y * (0.3 + x * 0.12 - (1.0 - x * x) * 0.06);
    if (abs(x) < 0.8 * up && abs(wrap) < 0.07) v = abs(wrap) > 0.035 ? 0.1 : 0.6;
    for (float s = -1.0; s < 2.0; s += 2.0) {
      for (float i = 0.0; i < 2.0; i++) {
        float at = 0.38 + i * 0.27 + s * 0.05;
        vec2 leaf = abs(p - vec2(vineAt(s, at) + s * 0.17, at * vSize.y + 0.06));
        float r = leaf.x + leaf.y * 1.4;
        if (at < up && r < 0.17) v = r > 0.115 ? 0.1 : 0.6;
      }
      if (y > up || y < 0.0) continue;
      float d = p.x - vineAt(s, y), thick = mix(0.17, 0.075, y);
      if (abs(d) < thick) v = abs(d) > thick - 0.045 ? 0.1 : d < -thick * 0.2 ? 0.6 : 0.4;
    }
    return v;
  }
  // 맑은 얼음덩이. 속은 비치고, 발치에만 단단한 결정이 돋는다.
  float frost(vec2 p, float age, float left) {
    float tall = vSize.y * min(1.0, min(age * 6.0, left * 5.0)), v = 0.0;
    for (float i = 0.0; i < 5.0; i++) {
      float at = (i - 2.0) * 0.24 * vSize.x, high = (0.2 + 0.09 * abs(i - 2.0) + 0.06 * hash(i)) * tall;
      float side = p.x - at - (i - 2.0) * 0.12 * p.y, wide = 0.15 * vSize.x * (1.0 - p.y / high);
      if (p.y < high && abs(side) < wide) v = abs(side) > wide - 0.065 ? 0.3 : side < 0.0 ? 0.9 : 0.6;
    }
    if (v > 0.0) return v;
    float y = p.y / tall, x = p.x / (vSize.x * 0.5);
    // 위쪽 모서리를 비스듬히 깎아 덩이로 보이게 한다.
    float in2 = min(0.88 - abs(x), (1.0 - y) * 0.9) * vSize.x * 0.5;
    in2 = min(in2, (1.5 - abs(x + 0.12) - y) * 0.55 * vSize.x * 0.5);
    if (in2 < 0.0 || y > 1.0) return 0.0;
    if (in2 < 0.065) return 0.5;
    if (in2 < 0.13 && (x < 0.0 || y > 0.8)) return 0.95;
    float cut = p.x * 0.9 + p.y - tall * 0.78;
    if (x < 0.1 && y > 0.5 && (abs(cut) < 0.05 || abs(cut + 0.17) < 0.03)) return 0.95;
    fade = 0.3;
    return 0.6;
  }
  // 등 뒤로 펼쳐지는 용의 날개. 위는 뼈대, 아래는 세 갈래로 파인 막이다.
  float wings(vec2 p, float age, float left) {
    float wide = min(grown(age, 3.5), left * 4.0) * (1.0 - 0.12 * max(0.0, sin(age * 9.0 - 3.0)));
    float x = abs(p.x) / (vSize.x * 0.5 * max(wide, 0.01)), y = p.y / vSize.y;
    if (x > 1.0) return 0.0;
    float top = x < 0.55 ? mix(0.4, 1.0, x / 0.55) : mix(1.0, 0.66, (x - 0.55) / 0.45);
    float low = 0.08 + 0.42 * x + 0.17 * abs(sin(x * 9.42));
    float d = min(top - y, y - low) * vSize.y;
    if (d < 0.0) return 0.0;
    if (d < 0.065 || (1.0 - x) * vSize.x * 0.5 < 0.065) return 0.1;
    if ((top - y) * vSize.y < 0.2) return 0.9;
    return abs(fract(x * 3.0 + 0.5) - 0.5) < 0.07 ? 0.6 : 0.3 + (y - low) * 0.25;
  }
  void main() {
    vec2 p = (floor(vP * 16.0) + 0.5) / 16.0;
    float t = floor(vLife.x * 15.0) / 15.0;
    float k = clamp(t / max(vLife.x, 0.0001) * vLife.y, 0.0, 1.0);
    int shape = int(vLife.z + 0.5);
    float still = uCalm > 0.5 ? 0.0 : t;
    // 그림은 여덟 방향으로만 돌려 도트가 뭉개지지 않게 한다.
    float a = shape == 16 ? floor(vTurn.x / 0.7854 + 0.5) * 0.7854 : vTurn.x;
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    float v = 0.0;
    if (shape == 0) v = flame(p, still, k);
    else if (shape == 1) v = bolt(p, still, k);
    else if (shape == 2) v = beam(p, still, vLife.x, k);
    else if (shape == 3) v = burst(p, k);
    else if (shape == 4) v = charge(p, k);
    else if (shape == 5) v = splash(p, still, k);
    else if (shape == 6) v = rock(p, still, k);
    else if (shape == 7) v = orb(p, still, k);
    else if (shape == 8) v = slash(q, k);
    else if (shape == 9) v = ice(p, k);
    else if (shape == 10) v = cloud(p, k);
    else if (shape == 11) v = dome(p, k);
    else if (shape == 12) v = whip(p, still, k);
    else if (shape == 13) v = lance(p, k);
    else if (shape == 14) v = gust(q, k);
    else if (shape == 15) v = bubble(p, k);
    else if (shape == 16) v = icon(q, k);
    else if (shape == 17) v = ring(p, still, k);
    else if (shape == 18) v = crack(p, k);
    else if (shape == 19) v = web(p, k);
    else if (shape == 20) v = pool(p, still, k);
    else {
      float left = vLife.x / max(vLife.y, 0.0001) - vLife.x;
      v = shape == 21 ? trunk(p, t, left) : shape == 22 ? crown(p, t, left) : shape == 23 ? vines(p, t, left) : shape == 24 ? frost(p, t, left) : wings(p, t, left);
    }
    if (v <= 0.0) discard;
    int tone = v > 0.72 ? 3 : v > 0.45 ? 2 : v > 0.2 ? 1 : 0;
    gl_FragColor = vec4(uColors[int(vLife.w + 0.5) * 4 + tone], fade);
    #include <colorspace_fragment>
  }`

/** 기술마다 다른 모양을 그린다. 값은 생길 때 한 번만 쓰고 움직임은 GPU가 계산한다. */
export function SkillFx({ ref }: { ref: React.Ref<SkillFxApi> }) {
  const clock = useRef(0)
  const [air, ground] = useMemo(() => {
    const uniforms = {
      uTime: { value: 0 },
      uCalm: { value: 0 },
      uColors: { value: Object.values(PALETTES).flatMap((p) => p.map((c) => new THREE.Color(c))) },
      uIcons: { value: iconTexture() },
    }
    return [false, true].map((flat) => {
      const geometry = new THREE.InstancedBufferGeometry()
      const quad = new THREE.PlaneGeometry(1, 1)
      geometry.index = quad.index
      geometry.setAttribute('position', quad.attributes.position)
      for (const [name, n] of Object.entries(FLOATS))
        geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage))
      geometry.instanceCount = MAX
      // 바닥에 그리는 것은 유닛 뒤로, 나머지는 유닛 위로 간다.
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: flat, side: THREE.DoubleSide })
      return { geometry, material, head: 0 }
    })
  }, [])
  useEffect(
    () => () => {
      for (const { geometry, material } of [air, ground]) {
        geometry.dispose()
        material.dispose()
      }
      air.material.uniforms.uIcons.value.dispose()
    },
    [air, ground],
  )
  useImperativeHandle(ref, () => ({
    add(shape, palette, at, { delay = 0, life, w, h = w, to = at, arc = 0, turn = 0, spin = 0, back = false }) {
      const art = ICON_NAMES.indexOf(shape as Icon)
      const name = art < 0 ? (shape as keyof typeof SHAPES) : 'icon'
      const how = SHAPES[name] + (back ? BACK : 0)
      const batch = back || how === FLAT ? ground : air
      const i = batch.head++ % MAX
      const attr = (name: keyof typeof FLOATS) => {
        const a = batch.geometry.getAttribute(name) as THREE.InstancedBufferAttribute
        a.addUpdateRange(i * FLOATS[name], FLOATS[name])
        a.needsUpdate = true
        return a
      }
      attr('iFrom').setXYZ(i, at.x, at.y, at.z)
      attr('iTo').setXYZ(i, to.x, to.y, to.z)
      attr('iSize').setXYZW(i, w, h, arc, how)
      attr('iLife').setXYZW(i, clock.current + delay, life, NAMES.indexOf(name), COLORS.indexOf(palette))
      attr('iMore').setXYZW(i, Math.random(), turn, spin, Math.max(0, art))
      return batch.head - 1
    },
    release(id) {
      // 자리를 다른 그림이 이어받았거나 이미 지웠으면 둘 것이 없다.
      if (air.head - id > MAX) return
      const a = air.geometry.getAttribute('iLife') as THREE.InstancedBufferAttribute
      const i = id % MAX
      if (!a.getY(i)) return
      a.setY(i, clock.current - a.getX(i) + 0.25)
      a.addUpdateRange(i * FLOATS.iLife, FLOATS.iLife)
      a.needsUpdate = true
    },
    follow(id, at) {
      if (air.head - id > MAX) return
      const i = id % MAX
      for (const name of ['iFrom', 'iTo'] as const) {
        const a = air.geometry.getAttribute(name) as THREE.InstancedBufferAttribute
        a.setXYZ(i, at.x, at.y, at.z)
        a.addUpdateRange(i * 3, 3)
        a.needsUpdate = true
      }
    },
    clear() {
      for (const { geometry } of [air, ground]) {
        const a = geometry.getAttribute('iLife') as THREE.InstancedBufferAttribute
        a.array.fill(0)
        a.clearUpdateRanges()
        a.needsUpdate = true
      }
    },
  }), [air, ground])
  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.1)
    air.material.uniforms.uTime.value = clock.current
    air.material.uniforms.uCalm.value = calm.matches ? 1 : 0
  })
  return (
    <>
      <mesh geometry={ground.geometry} material={ground.material} frustumCulled={false} raycast={() => null} />
      <mesh geometry={air.geometry} material={air.material} frustumCulled={false} raycast={() => null} renderOrder={4} />
    </>
  )
}
