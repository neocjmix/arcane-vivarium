// Run from repository root. Set GARDEN_ADAPTER to test a real implementation.
import points from './anchors.json' with {type:'json'}
import ground from './ground.json' with {type:'json'}
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const target = process.env.GARDEN_ADAPTER
const { initial, step, isTap, contents, pick } = await import(
  target ? pathToFileURL(resolve(target)).href : './reference.mjs')
console.log('Target:', target || 'reference model only')
const {A,B,C,D,E,F,G,H} = points
const keys = ['A','B','C','D','E','F','G','H']
const grid = ground.rows.flatMap(([v,lo,hi]) =>
  Array.from({length:hi-lo+1},(_,i)=>({u:lo+i,v})))
const kinds = ['moss','rock','fern']
function send(state, event, code = 'OK') {
  const before = structuredClone(state)
  const out = step(state, event)
  assert.deepEqual(state, before, 'input was mutated')
  assert.equal(out.code, code, JSON.stringify(event))
  return out.state
}
function run(s, ...events) {
  for (const e of events) s = send(s, Array.isArray(e) ? e : [e])
  return s
}
const put = (kind, at) => [['add',kind],['preview',at],'place']
const edit = () => run(initial(), 'edit')
const garden = () => run(edit(), ...put('moss',A), ...put('fern',E), 'apply')

test('U01 · first placement, visibility and publication', () => {
  const s = initial()
  assert.deepEqual(s, {view:'look',committed:[],draft:null,op:null,modal:null,nextId:1,lens:false})
  const p = run(s,'edit',['add','moss'],['preview',A])
  assert.deepEqual(p.op.target, A)
  assert.deepEqual([p.draft,p.committed],[[],[]])
  assert.deepEqual(send(p,['apply'],'BUSY'),p)
  const d = run(p,'place')
  assert.deepEqual(d.draft,[{id:1,kind:'moss',at:A}])
  assert.deepEqual(d.committed,[])
  assert.deepEqual(send(d,['place'],'BUSY'),d)
  const done = run(d,'apply')
  assert.deepEqual([done.view,done.draft,done.op,done.committed],['look',null,null,d.draft])
  assert.deepEqual(run(done,'edit','apply'),done)
  assert.deepEqual(initial(),s)
})

test('U02 · invalid target revokes earlier preview, never the source', () => {
  const s = run(garden(),'edit',['select',1],['preview',B])
  for (const [at, code] of [[E,'TOO_CLOSE'],[A,'SAME'],[null,'OUTSIDE'],[{u:0,v:0},'OUTSIDE'],
      [{u:B.u+0.1,v:B.v},'OUTSIDE'],[{u:NaN,v:0},'OUTSIDE']]) {
    const bad = send(s,['preview',at],code)
    assert.equal(bad.op.target,null)
    assert.deepEqual(send(bad,['place'],'NO_TARGET'),bad)
    assert.deepEqual(run(bad,'cancel').draft,s.committed)
    assert.deepEqual(run(bad,['preview',B],'place').draft[0],{id:1,kind:'moss',at:B})
  }
  assert.deepEqual(send(s,['delete'],'BUSY'),s)
  assert.deepEqual(send(edit(),['select',6],'EMPTY'),edit())
})

test('U03 · move preserves ID and a rejected command cannot duplicate or delete it', () => {
  const s = run(garden(),'edit',['select',1],['preview',B])
  for (const c of ['apply','discard','reset','delete','tour','home','lens','edit'])
    assert.deepEqual(send(s,[c],'BUSY'),s)
  const d = run(s,'place')
  assert.equal(d.nextId,3)
  assert.deepEqual(d.draft,[{id:1,kind:'moss',at:B},{id:2,kind:'fern',at:E}])
  assert.deepEqual(run(d,'apply').committed,d.draft)
})

test('U04 · six identical materials, moves and removals still work', () => {
  let s = edit()
  for (const x of [A,B,C,D,E,F]) s = run(s,...put('moss',x))
  for (const kind of kinds) assert.deepEqual(send(s,['add',kind],'FULL'),s)
  const d = run(s,['select',5],['preview',G],'place',['select',6],'delete',...put('rock',H))
  assert.equal(d.draft.length,6)
  assert.deepEqual(d.draft.find(p => p.id === 5).at,G)
  assert.deepEqual(d.draft.find(p => p.id === 7).at,H)
  assert.ok(!d.draft.some(p => p.id === 6))
})

test('U05 · cancel operation, discard all, close unchanged, allocate fresh IDs', () => {
  const c = garden()
  const s = run(c,'edit',...put('rock',H),['select',1],['preview',C],'escape')
  assert.equal(s.draft.length,3)
  const q = run(s,'escape')
  assert.equal(q.modal,'discard')
  for (const k of ['edit','apply','reset','place','home','tour','lens']) assert.deepEqual(send(q,[k],'BUSY'),q)
  assert.deepEqual(run(q,'escape'),s)
  const d = run(q,'confirm')
  assert.deepEqual(d.committed,c.committed)
  assert.equal(d.view,'look')
  assert.equal(d.nextId,4)
  assert.deepEqual(run(c,'edit','discard'),c)
  assert.deepEqual(run(c,'edit',['select',1],['preview',B],'place',
    ['select',1],['preview',A],'place','escape'),c)
})

test('U06 · reset only edits the draft, camera never resets the garden', () => {
  const c = garden()
  assert.deepEqual(run(c,'home'),c)
  const d = run(c,'edit')
  assert.deepEqual(run(d,'reset','back'),d)
  const empty = run(d,'reset','confirm')
  assert.deepEqual(empty.draft,[])
  assert.deepEqual(empty.committed,c.committed)
  assert.deepEqual(send(empty,['reset'],'EMPTY'),empty)
  assert.deepEqual(run(empty,'discard','confirm'),c)
  assert.deepEqual(run(empty,'apply').committed,[])
  assert.equal(run(empty,'apply').nextId,c.nextId)
})

test('U07 · tour interrupt, independent lens state and escape priority', () => {
  const s = run(garden(),'lens','tour')
  assert.equal(s.view,'tour')
  const d = run(s,'edit')
  assert.equal(d.view,'edit')
  assert.equal(d.lens,true)
  for (const k of ['lens','tour','home','edit']) assert.deepEqual(send(d,[k],'BUSY'),d)
  const c = run(d,'escape')
  assert.equal(c.view,'look')
  assert.deepEqual(run(c,'tour','stop'),c)
  assert.deepEqual(run(c,'tour','escape'),c)
  assert.deepEqual(run(c,'lens'),garden())
})

test('U08 · pointer boundaries and stale gestures', () => {
  const p = { pointer:'touch',distance:7,duration:247 }
  assert.equal(isTap(p),true)
  assert.equal(isTap({...p,pointer:'mouse',distance:4}),true)
  for (const diff of [{distance:7.01},{distance:4.01,pointer:'mouse'},
    {duration:248},{multiple:true},{cancelled:true},{sameTarget:false},{sameEpoch:false}])
    assert.equal(isTap({...p,...diff}),false)
})

test('U09 · only applied material enters the composition, never position or scenery', () => {
  const p = run(edit(), ['add','fern'], ['preview',A])
  const d = run(p,'place')
  for (const s of [initial(), p, d]) assert.deepEqual(contents(s),[])
  const c = run(d,'apply')
  const expected = [{id:1,kind:'fern'}]
  assert.deepEqual(contents(c),expected)
  const gone = run(c,'edit',['select',1],'delete')
  assert.deepEqual(contents(gone),expected)
  assert.deepEqual(contents(run(gone,'apply')),[])
  assert.deepEqual(contents(run(gone,'discard','confirm')),expected)
})

test('U10 · exact spacing and single-step movement, no type-specific positions', () => {
  const index = new Set(grid.map(p=>p.u+','+p.v))
  const start = grid.find(p=>[1,13,14].every(n=>index.has((p.u+n)+','+p.v)))
  assert.ok(start,'reference terrain must allow spacing checks')
  const right = n => ({u:start.u+n,v:start.v})
  for (const k of kinds) {
    const d = run(edit(),...put(k,start),['add',k])
    send(d,['preview',right(13)],'TOO_CLOSE')
    assert.deepEqual(run(d,['preview',right(14)],'place').draft[1].at,right(14))
    const m = run(d,'cancel',['select',1],['preview',right(1)],'place')
    assert.deepEqual(m.draft,[{id:1, kind:k, at:right(1)}])
  }
})

test('U11 · all terrain samples plus holes, then each sample with a neighbour', () => {
  assert.equal(ground.step,.01)
  const index = new Set(grid.map(p=>p.u+','+p.v))
  assert.equal(index.size,grid.length)
  assert.ok(grid.length>keys.length)
  assert.deepEqual(Object.keys(points).sort(),keys)
  for (const [i,p] of Object.values(points).entries()) {
    assert.ok(index.has(p.u+','+p.v))
    for (const q of Object.values(points).slice(i+1))
      assert.ok(Math.hypot(p.u-q.u,p.v-q.v)>=14)
  }
  const us = grid.map(p=>p.u), vs = grid.map(p=>p.v)
  const bounds = [Math.min(...us)-1,Math.max(...us)+1,Math.min(...vs)-1,Math.max(...vs)+1]
  let probes=0, valid=0
  for (const k of kinds) {
    const start=run(edit(),['add',k])
    const withOne=run(edit(),...put('rock',A),['add',k])
    for (let v=bounds[2];v<=bounds[3];v++) for (let u=bounds[0];u<=bounds[1];u++) {
      const at={u,v}, inside=index.has(u+','+v)
      const preview=step(start,['preview',at])
      assert.equal(preview.code,inside?'OK':'OUTSIDE')
      assert.deepEqual(preview.state.op.target,inside?at:null)
      probes++
      if (!inside) continue
      const out=step(preview.state,['place'])
      assert.equal(out.code,'OK')
      assert.deepEqual(out.state.draft,[{id:1,kind:k,at}])
      assert.deepEqual(out.state.committed,[])
      const nearby=step(withOne,['preview',at])
      const near=Math.hypot(u-A.u,v-A.v)<14
      assert.equal(nearby.code,near?'TOO_CLOSE':'OK')
      assert.deepEqual(nearby.state.op.target,near?null:at)
      probes++
      valid++
    }
  }
  assert.equal(valid,3*grid.length)
  console.log({terrainPoints:grid.length, probes, valid})
})

test('U12 · CSS-pixel radius, deterministic tie and no jumping past a blocked point', () => {
  const at=(p,x,y)=>({...p,x,y})
  const touch={x:50,y:50}
  assert.equal(pick([at(A,62.001,50)],touch),null)
  assert.deepEqual(pick([at(B,62,50)],touch),B)
  const first=[A,B].sort((a,b)=>a.v-b.v || a.u-b.u)[0]
  for (const list of [[at(B,49,50),at(A,51,50)],[at(A,51,50),at(B,49,50)]])
    assert.deepEqual(pick(list,touch),first)
  const p=pick([at(A,50,50),at(B,52,50)],touch)
  send(run(garden(),'edit',['add','rock']),['preview',p],'TOO_CLOSE')
  assert.equal(pick([],touch),null)
  assert.equal(pick([at({u:0,v:0},50,50)],touch),null)
})

test('U13 · recompose the same four items without consuming them', () => {
  const a=run(edit(),...put('moss',A),...put('moss',B),...put('rock',E),...put('fern',F),'apply')
  const b=run(a,'edit',...[C,D,H,G].flatMap((at,i)=>[
    ['select',i+1],['preview',at],'place']),'apply')
  assert.deepEqual(b.committed.map(p=>p.at),[C,D,H,G])
  assert.deepEqual(contents(a),[{id:1,kind:'moss'},{id:2,kind:'moss'},
    {id:3,kind:'rock'},{id:4,kind:'fern'}])
  assert.deepEqual(contents(b),contents(a))
  assert.equal(b.nextId,a.nextId)
})

test('U14 · missing or stale item cannot change another item', () => {
  const d = run(garden(),'edit',['select',1])
  for (const op of [{id:999,kind:'moss',target:B}, {id:2,kind:'moss',target:null}]) {
    for (const c of [['preview',C],['place'],['delete']]) {
      const repaired = send({...d,op},c,'MISSING')
      assert.deepEqual(repaired,{...d,op:null})
    }
  }
  const changed = {...d,op:null,draft:[{id:1,kind:'rock',at:A},d.draft[1]]}
  assert.equal(run(changed,'discard').modal,'discard')
})
