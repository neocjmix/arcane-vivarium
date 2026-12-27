// Phase 0 기준 6a7ebdd / assets/index-yxu8mkVm.js. 장면 단위, 수직축 Y.
// Node 22+ · node spec/phase1/check-terrain.mjs <assets-dir>
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const dir = process.argv[2]
assert(dir, 'Usage: node spec/phase1/check-terrain.mjs <assets-dir>')
const points = JSON.parse(readFileSync(new URL('anchors.json', import.meta.url), 'utf8'))
assert.deepEqual(points.map(p => p.slot).sort(), [...'ABCDEFGH'])
const radius = 0.04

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

// 삼각형의 XZ 투영까지 거리. 높이가 다른 잎도 장애물로 간주한다.
function obstacle(p, {x,z,faces}) {
  let min = Infinity
  for (let i = 0; i < faces.length; i += 3) {
    let lo = Infinity, hi = -Infinity
    for (let k = 0; k < 3; k++) {
      const a = faces[i+k], b = faces[i+(k+1)%3]
      const dx = x[b]-x[a], dz = z[b]-z[a], u = p.x-x[a], v = p.z-z[a]
      const cross = dx*v - dz*u
      lo = Math.min(lo,cross)
      hi = Math.max(hi,cross)
      const t = Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz || 1)))
      min = Math.min(min, (u-t*dx)**2+(v-t*dz)**2)
    }
    if (lo > 0 || hi < 0) return 0
  }
  return Math.sqrt(min)
}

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
const nearest = (p,list) => Math.min(...list.map(q => Math.hypot(q.x-p.x,q.z-p.z)))
const rows = points.map(p => {
  const {x,y,z,slot} = p
  assert([x,y,z].every(Number.isFinite), slot)
  const bed = bedRadius-Math.hypot(x,z)
  assert(bed >= radius, slot+' / bed')
  const inside = Math.hypot((x-.486+.2*(z-.28))/.255,(z-.28)/.316) <= 1
  const groundY = height(x,z)
  return {slot, groundY, errorY: Math.abs(groundY-y), ...surface(p),
    bed, rock:obstacle(p,rock), fern:obstacle(p,fern), pond:inside ? 0 : nearest(p,rim),
    route:nearest(p,path), spacing:nearest(p,points.filter(q => q !== p))}
})
console.log('XZ 중심 거리. 수면 외곽·슬라임 중심선·경사·기복은 표본 근사값이다.')
console.table(rows.map(row => Object.fromEntries(Object.entries(row)
  .map(([k,v]) => [k,typeof v === 'number' ? +v.toFixed(6) : v]))))
for (const row of rows) {
  const {slot,errorY,slopeDeg,relief,bed,rock,fern,pond,route,spacing} = row
  assert(errorY <= .00001, slot+' / height')
  assert(slopeDeg <= 12 && relief <= .05, slot+' / surface')
  assert(Math.min(bed,rock,fern,pond) >= radius, slot+' / obstacle')
  assert(route >= .25 && spacing >= .14, slot+' / spacing')
}
console.log('8개 후보 수치 통과. 식생·몸체 변형·유리 굴절·가림·실제 접지는 렌더링 검증 필요.')
