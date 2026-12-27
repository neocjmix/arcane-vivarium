// Run from repository root. Set GARDEN_ADAPTER to test a real implementation.
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const target = process.env.GARDEN_ADAPTER
const { initial, step, isTap, response, hint } = await import(
  target ? pathToFileURL(resolve(target)).href : './reference.mjs')
console.log('Target:', target || 'reference model only')
const slots = [...'ABCDEFGH']
const kinds = ['moss','rock','fern']
const sorted = items => items.map(p => p.slot + ':' + p.kind).sort()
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
const put = (kind, slot) => [['add',kind],['preview',slot],'place']
const edit = () => run(initial(), 'edit')
const garden = () => run(edit(), ...put('moss','A'), ...put('fern','E'), 'apply')

test('U01 · first placement, visibility and publication', () => {
  const s = initial()
  assert.deepEqual(s, {view:'look',committed:[],draft:null,op:null,modal:null,nextId:1,lens:false})
  const p = run(s,'edit',['add','moss'],['preview','A'])
  assert.equal(p.op.target, 'A')
  assert.deepEqual([p.draft,p.committed],[[],[]])
  assert.deepEqual(send(p,['apply'],'BUSY'),p)
  const d = run(p,'place')
  assert.deepEqual(d.draft,[{id:1,kind:'moss',slot:'A'}])
  assert.deepEqual(d.committed,[])
  assert.deepEqual(send(d,['place'],'BUSY'),d)
  const done = run(d,'apply')
  assert.deepEqual([done.view,done.draft,done.op,done.committed],['look',null,null,d.draft])
  assert.deepEqual(run(done,'edit','apply'),done)
  assert.deepEqual(initial(),s)
})

test('U02 · invalid target revokes earlier preview, never the source', () => {
  const s = run(garden(),'edit',['select','A'],['preview','B'])
  for (const [slot, code] of [['E','OCCUPIED'],['A','SAME'],['G','KIND'],[null,'OUTSIDE']]) {
    const bad = send(s,['preview',slot],code)
    assert.equal(bad.op.target,null)
    assert.deepEqual(send(bad,['place'],'NO_TARGET'),bad)
    assert.deepEqual(run(bad,'cancel').draft,s.committed)
    assert.deepEqual(run(bad,['preview','B'],'place').draft[0],{id:1,kind:'moss',slot:'B'})
  }
  assert.deepEqual(send(s,['delete'],'BUSY'),s)
  assert.deepEqual(send(edit(),['select','F'],'EMPTY'),edit())
})

test('U03 · move preserves ID and a rejected command cannot duplicate or delete it', () => {
  const s = run(garden(),'edit',['select','A'],['preview','B'])
  for (const c of ['apply','discard','reset','delete','tour','home','lens','edit'])
    assert.deepEqual(send(s,[c],'BUSY'),s)
  const d = run(s,'place')
  assert.equal(d.nextId,3)
  assert.deepEqual(d.draft,[{id:1,kind:'moss',slot:'B'},{id:2,kind:'fern',slot:'E'}])
  assert.deepEqual(run(d,'apply').committed,d.draft)
})

test('U04 · all compatible positions full versus global cap, move at six', () => {
  let s = edit()
  for (const x of 'ABCD') s = run(s,...put('moss',x))
  assert.deepEqual(send(s,['add','moss'],'NO_SLOT'),s)
  s = run(s,...put('fern','E'),...put('fern','F'))
  for (const kind of kinds) assert.deepEqual(send(s,['add',kind],'FULL'),s)
  const d = run(s,['select','E'],['preview','G'],'place',['select','F'],'delete',...put('rock','H'))
  assert.equal(d.draft.length,6)
  assert.equal(d.draft.find(p => p.slot === 'G').id,5)
  assert.equal(d.draft.find(p => p.slot === 'H').id,7)
  assert.ok(!d.draft.some(p => p.id === 6))
})

test('U05 · cancel operation, discard all, close unchanged, allocate fresh IDs', () => {
  const c = garden()
  const s = run(c,'edit',...put('rock','H'),['select','A'],['preview','C'],'escape')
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
  assert.deepEqual(run(c,'edit',['select','A'],['preview','B'],'place',
    ['select','B'],['preview','A'],'place','escape'),c)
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

test('U09 · reaction matrix and time boundaries across two cycles', () => {
  const spans = [[0,1600],[5400,8500],[11700,13200],[22400,24100]]
  const moss = [...'ABCD'].map((slot,i) => ({id:i+1,kind:'moss',slot}))
  for (let i=0;i<4;i++) for (const [mate,pose] of [[null,'lean'],['rock','settle'],['fern','rise']]) {
    const items = mate ? [...moss,{id:5,slot:slots[i+4],kind:mate}] : moss
    for (const base of [39800,79600]) {
      const a = base + spans[i][0], b = base + spans[i][1]
      for (const t of [a-1,b,b+1]) assert.equal(response(items,t),null)
      for (const [t,w] of [[a,0],[(3*a+b)/4,.5],[(a+b)/2,1],[b-1,Math.sin(Math.PI/(b-a))**2]]) {
        const r = response(items,t)
        assert.equal(r.slot,slots[i])
        assert.equal(r.pose,pose)
        assert.ok(Math.abs(r.weight-w)<1e-8)
        assert.equal(response(items.filter(p=>p.slot!==slots[i]),t),null)
      }
    }
  }
  assert.equal(response(moss,0).weight,0)
  for (const t of [17000,29000,35000,39799]) assert.equal(response(moss,t),null)
})

test('U10 · preview, move, deletion and last moss removal change only committed reactions', () => {
  const c = garden()
  const d = run(c,'edit',['select','A'],['preview','B'],'place')
  assert.equal(response(d.committed,800).pose,'rise')
  const m = run(d,'apply')
  assert.equal(response(m.committed,800),null)
  assert.equal(response(m.committed,6950).pose,'lean')
  const x = run(m,'edit',['select','B'],'delete','apply')
  assert.deepEqual(sorted(x.committed),['E:fern'])
  for (let t=0;t<39800;t+=10) assert.equal(response(x.committed,t),null)
})

// Independent oracle: enumerate final slot assignments, then exercise actual commands.
// Skip the UI here. Its gesture routing and rendering are covered by the manual suite.
test('U11 · every legal layout × every add, move, delete destination', () => {
  let layouts=0, probes=0, accepted=0
  const canUse = (kind,x) => kind === 'rock' || (kind === 'moss' ? 'ABCD' : 'EFGH').includes(x)
  for (let n=0;n<3**8;n++) {
    let q=n
    const items=[]
    for (const [i,x] of slots.entries()) {
      const k = q%3
      q = Math.floor(q/3)
      if(k) items.push({id:i+1,kind:k===1?'rock':(i<4?'moss':'fern'),slot:x})
    }
    if (items.length>6) continue
    layouts++
    const freeze = list => Object.freeze(list.map(p=>Object.freeze({...p})))
    const d = Object.freeze({...initial(),view:'edit',committed:freeze(items),draft:freeze(items),nextId:9})
    const taken = new Set(items.map(p=>p.slot))
    for (const p of items) {
      const sel = step(d,['select',p.slot])
      assert.equal(sel.code,'OK')
      const del = step(sel.state,['delete'])
      assert.equal(del.code,'OK')
      assert.deepEqual(del.state.draft,items.filter(a=>a!==p))
      assert.deepEqual(del.state.committed,items)
      probes++
      accepted++
    }
    for (const source of [...kinds.map(kind=>({id:null,kind})),...items]) {
      const {id,kind,slot} = source
      const start = step(d,id===null?['add',kind]:['select',slot])
      const gate = id!==null?'OK':items.length===6?'FULL':
        slots.some(x=>!taken.has(x)&&canUse(kind,x))?'OK':'NO_SLOT'
      assert.equal(start.code,gate)
      if (gate!=='OK') {
        assert.deepEqual(start.state,d)
        continue
      }
      for (const x of slots) {
        probes++
        const expected = slot===x?'SAME':taken.has(x)?'OCCUPIED':!canUse(kind,x)?'KIND':'OK'
        const p = step(start.state,['preview',x])
        assert.equal(p.code,expected)
        assert.deepEqual(p.state.draft,items)
        assert.equal(p.state.op.target,expected==='OK'?x:null)
        const out = step(p.state,['place'])
        assert.deepEqual(out.state.committed,items)
        if (expected!=='OK') {
          assert.equal(out.code,'NO_TARGET')
          assert.deepEqual(out.state,p.state)
        } else {
          accepted++
          const next = id===null?[...items,{kind,id:9,slot:x}]:items.map(a=>a.id===id?{...a,slot:x}:a)
          assert.equal(out.code,'OK')
          assert.equal(out.state.op,null)
          assert.equal(out.state.nextId,id===null?10:9)
          assert.deepEqual(out.state.draft,next)
          assert.deepEqual(step(out.state,['apply']).state.committed,next)
        }
      }
    }
  }
  assert.equal(layouts,5281)
  console.log({layouts,probes,accepted})
})

test('U12 · closest changed reaction, immediate peak and wraparound', () => {
  const a = garden().committed
  const both = run(garden(),'edit',...put('moss','B'),'apply').committed
  assert.deepEqual(hint([],both,0),{slot:'A',waitMs:800})
  assert.deepEqual(hint([],both,800),{slot:'A',waitMs:0})
  assert.deepEqual(hint([],both,801),{slot:'B',waitMs:6149})
  assert.deepEqual(hint([],both,39799),{slot:'A',waitMs:801})
  assert.deepEqual(hint(a,both,39800),{slot:'B',waitMs:6950})
  const b = a.map(p=>p.kind==='fern'?{...p,kind:'rock'}:p)
  assert.deepEqual(hint(a,b,900),{slot:'A',waitMs:39700})
  assert.equal(hint(a,[],0),null)
  assert.equal(hint(a,a.map(p=>({...p,id:p.id+10})),0),null)
})

test('U13 · two gardens from the same materials, no replacements', () => {
  const a = run(edit(),...put('moss','A'),...put('moss','B'),...put('rock','E'),...put('fern','F'),'apply')
  const b = run(a,'edit',...[...'ABEF'].flatMap((slot,i)=>[
    ['select',slot],['preview','CDHG'[i]],'place']),'apply')
  assert.deepEqual(b.committed.map(p=>p.id),a.committed.map(p=>p.id))
  assert.equal(b.nextId,a.nextId)
  const sample = s => [800,6950,12450,23250].map(t=>response(s.committed,t)?.pose ?? null)
  assert.deepEqual(sample(a),['settle','rise',null,null])
  assert.deepEqual(sample(b),[null,null,'rise','settle'])
})

test('U14 · missing or stale item cannot change another item', () => {
  const d = run(garden(),'edit',['select','A'])
  for (const op of [{id:999,kind:'moss',target:'B'}, {id:2,kind:'moss',target:null}]) {
    for (const c of [['preview','C'],['place'],['delete']]) {
      const repaired = send({...d,op},c,'MISSING')
      assert.deepEqual(repaired,{...d,op:null})
    }
  }
  const changed = {...d,op:null,draft:[{id:1,kind:'rock',slot:'A'},d.draft[1]]}
  assert.equal(run(changed,'discard').modal,'discard')
})
