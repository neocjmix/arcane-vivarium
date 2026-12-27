// Phase 0 기준 6a7ebdd / assets/index-yxu8mkVm.js. 장면 단위, 수직축 Y.
// Node 22+ · node spec/phase1/check-terrain.mjs <assets-dir> [--write]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const [dir, flag, ...extra] = process.argv.slice(2)
assert(dir && dir !== '--write' && (flag === undefined || flag === '--write') && !extra.length,
  'Usage: node spec/phase1/check-terrain.mjs <assets-dir> [--write]')
const output = new URL('ground.json', import.meta.url)
const scale = 100, radius = .04, clearance = .06

// 각 성분은 바이트별로 분리된 차분 스트림. 위치와 삼각형 인덱스만 복원한다.
function mesh(name) {
  const data = gunzipSync(readFileSync(join(dir, name + '.packed.bin.gz')))
  const n = data.readUInt32LE(0), m = data.readUInt32LE(4)
  assert(n && m && m % 3 === 0 && data.length === 8 + 20*n + 4*m, name)
  function lane(start, out) {
    let sum = 0
    for (let i = 0; i < out.length; i++) {
      let delta = 0
      for (let b = 0; b < out.BYTES_PER_ELEMENT; b++)
        delta |= data[start + b*out.length + i] << (8*b)
      out[i] = sum = (sum + delta) | 0
    }
    return out
  }
  const [x,y,z] = [0,1,2].map(k =>
    Float64Array.from(lane(8 + k*2*n, new Int16Array(n)), v => 2*v/32767))
  const faces = lane(8 + 20*n, new Uint32Array(m))
  assert(faces.every(i => i < n), name + ' index out of range')
  return {x,y,z,faces}
}

const ground = mesh('ground'), rock = mesh('rock'), fern = mesh('fern')
const side = Math.sqrt(ground.y.length)
assert.equal(side, 241)
const bedRadius = ground.x[(side*side + side)/2 - 1]
function height(x,z) {
  function axis(u,v) {
    const a = 2 + (u*u-v*v)/(bedRadius*bedRadius)
    const b = 2*Math.SQRT2*u/bedRadius
    return (side-1) * (0.5 + 0.25*(Math.sqrt(a+b)-Math.sqrt(a-b)))
  }
  const u = axis(x,z), v = axis(z,x)
  const i = Math.floor(u), j = Math.floor(v)
  const row = k => ground.y[k*side+i]*(1-u+i) + ground.y[k*side+i+1]*(u-i)
  return row(j)*(1-v+j) + row(j+1)*(v-j)
}

// 반경 .04 원판에 대칭으로 표본을 잡으면 평면 회귀의 XZ 교차항은 0이다.
function surface({x,z}) {
  let xx = 0, xy = 0, zy = 0, low = Infinity, high = -Infinity
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
    if (i*i + j*j > 400) continue
    const dx = radius*i/20, dz = radius*j/20, y = height(x+dx,z+dz)
    xx += dx*dx
    xy += dx*y
    zy += dz*y
    low = Math.min(low,y)
    high = Math.max(high,y)
  }
  return {slopeDeg: Math.atan(Math.hypot(xy,zy)/xx)*180/Math.PI, relief: high-low}
}

// 격자 중심은 (u/100, v/100). 지면 반경에서 외곽 여유를 뺀다.
const limit = Math.floor((bedRadius-clearance)*scale)
const blocked = Array.from({length:2*limit+1}, () => new Uint8Array(2*limit+1))

function dist2(x,z,ax,az,bx,bz) {
  const dx = bx-ax, dz = bz-az, u = x-ax, v = z-az
  const t = Math.max(0, Math.min(1, (u*dx+v*dz)/(dx*dx+dz*dz || 1)))
  return (u-t*dx)**2 + (v-t*dz)**2
}

// 삼각형의 XZ 투영 경계를 여유 거리만큼 확장한 사각형 안에서만 검사한다.
// 내부점은 세 외적의 부호가 같다. 변까지의 거리는 선·점으로 퇴화한 면도 처리한다.
function excludeMesh({x,z,faces}) {
  const first = n => Math.max(-limit, Math.ceil((n-clearance)*scale))
  const last = n => Math.min(limit, Math.floor((n+clearance)*scale))
  const r2 = clearance**2
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i], b = faces[i+1], c = faces[i+2]
    const ax = x[a], az = z[a], bx = x[b], bz = z[b], cx = x[c], cz = z[c]
    const left = first(Math.min(ax,bx,cx)), right = last(Math.max(ax,bx,cx))
    const top = first(Math.min(az,bz,cz)), bottom = last(Math.max(az,bz,cz))
    for (let v = top; v <= bottom; v++) {
      const row = blocked[v+limit], q = v/scale
      for (let u = left; u <= right; u++) {
        if (row[u+limit]) continue
        const p = u/scale
        const ab = (bx-ax)*(q-az)-(bz-az)*(p-ax)
        const bc = (cx-bx)*(q-bz)-(cz-bz)*(p-bx)
        const ca = (ax-cx)*(q-cz)-(az-cz)*(p-cx)
        if (Math.min(ab,bc,ca) > 0 || Math.max(ab,bc,ca) < 0 ||
            dist2(p,q,ax,az,bx,bz) < r2 || dist2(p,q,bx,bz,cx,cz) < r2 ||
            dist2(p,q,cx,cz,ax,az) < r2) row[u+limit] = 1
      }
    }
  }
}
excludeMesh(rock)
excludeMesh(fern)

// 39.8초 궤적의 이동 구간 7개를 각각 401점으로 표본화한다.
const stops = [[-.117,.421],[.078,.464],[.008,.502],[-.112,.483],
  [-.086,.357],[.058,.443],[-.031,.475],[-.117,.421]]
const path = stops.slice(1).flatMap(([x,z],i) => {
  const [a,b] = stops[i], dx = x-a, dz = z-b, d = Math.hypot(dx,dz)
  return Array.from({length:401}, (_,j) => {
    const t = j/400, wave = Math.sin(t*Math.PI)**2
    const w = t**3*(10+t*(-15+6*t)) - .04*Math.sin(2*Math.PI*t*(1.13+4.8*d))*wave
    return {x:a+dx*w+.017*dz/d*wave, z:b+dz*w-.017*dx/d*wave}
  })
})
// 수면 셰이더의 최대 표시 영역. 실제 물에 잠긴 면적보다 보수적인 경계다.
const rim = Array.from({length:2048}, (_,i) => {
  const t = 2*Math.PI*i/2048, dz = .316*Math.sin(t)
  return {x:.486+.255*Math.cos(t)-.2*dz, z:.28+dz}
})
rim.push(rim[0])
function near(x,z,line,distance) {
  const r2 = distance**2
  for (let i = 1; i < line.length; i++) {
    const a = line[i-1], b = line[i]
    if (dist2(x,z,a.x,a.z,b.x,b.z) < r2) return true
  }
  return false
}

function allowed(u,v) {
  const x = u/scale, z = v/scale
  if (blocked[v+limit][u+limit] || bedRadius-Math.hypot(x,z) < clearance) return false
  if (Math.hypot((x-.486+.2*(z-.28))/.255,(z-.28)/.316) <= 1) return false
  // 선분 근사 오차를 줄이려고 수면·중심선에 각각 작은 여유를 둔다.
  // 최종 외곽과 슬라임 변형은 제품에서 재검증한다.
  if (near(x,z,rim,clearance+.000001) || near(x,z,path,.25+.000004)) return false
  const {slopeDeg, relief} = surface({x,z})
  return slopeDeg <= 12 && relief <= .05
}

// 각 행의 연속 구간을 [v, uMin, uMax]로 저장하며 양쪽 끝을 포함한다.
// 다른 배치물과의 거리 검사는 현재 편집 상태에 따라 별도로 실행한다.
const rows = []
let count = 0
for (let v = -limit; v <= limit; v++) {
  let start = null
  for (let u = -limit; u <= limit+1; u++) {
    if (u <= limit && allowed(u,v)) {
      start ??= u
      count++
    } else if (start !== null) {
      rows.push([v,start,u-1])
      start = null
    }
  }
}
assert(count > 0, '배치 가능 영역 없음')
const mask = {step:1/scale,rows}
if (flag === '--write') {
  const lines = rows.map(row => JSON.stringify(row)).join(',\n    ')
  writeFileSync(output, `{\n  "step": ${mask.step},\n  "rows": [\n    ${lines}\n  ]\n}\n`)
}
assert.deepEqual(JSON.parse(readFileSync(output,'utf8')), mask, 'ground.json과 재계산 결과 불일치')
console.log(`ground.json 검증 통과. ${count}개 점, ${rows.length}개 구간, ${new Set(rows.map(r => r[0])).size}개 행.`)
console.log('식생·몸체 변형·유리 굴절·가림·실제 접지는 렌더링 검증 필요.')
