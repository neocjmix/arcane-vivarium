// Executable contract. No production dependencies. Coordinates are scene-local.
import ground from './ground.json' with {type:'json'}
export const kinds = ['moss','rock','fern']
const cells = new Set()
for (const [v,lo,hi] of ground.rows) {
  for (let u=lo; u<=hi; u++) cells.add(u + ',' + v)
}
const equal = (a,b) => a.u === b.u && a.v === b.v
const onGround = p => Number.isSafeInteger(p?.u) && Number.isSafeInteger(p?.v) &&
  cells.has(p.u + ',' + p.v)
const copy = ({u,v}) => ({u,v})

export function contents(s) {
  return s.committed.map(({id,kind}) => ({id,kind}))
}

export function initial() {
  return { view: 'look', committed: [], draft: null, op: null,
    modal: null, nextId: 1, lens: false }
}

export function check(items, kind, at, id = null) {
  if (id !== null && !items.some(p => p.id === id && p.kind === kind)) return 'MISSING'
  if (id === null && items.length >= 6) return 'FULL'
  if (!onGround(at)) return 'OUTSIDE'
  if (items.some(p => p.id === id && equal(p.at,at))) return 'SAME'
  if (items.some(p => p.id !== id &&
    (p.at.u - at.u)**2 + (p.at.v - at.v)**2 < 14**2)) return 'TOO_CLOSE'
  return 'OK'
}

// Only the visible terrain is projected by the application. Take the closest
// pixel before checking occupancy, so a blocked tap cannot jump to a free site.
export function pick(projected, {x,y}) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  let best = null, limit = 12**2
  for (const p of projected) {
    if (!onGround(p) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue
    const d = (p.x-x)**2 + (p.y-y)**2
    if (d < limit || (d === limit && (!best || p.v < best.v ||
        (p.v === best.v && p.u < best.u)))) {
      best = copy(p)
      limit = d
    }
  }
  return best
}

function exit(s) {
  return { ...s, view: 'look', draft: null, op: null, modal: null }
}

// Events are semantic commands, after pointer arbitration.
// A rejected preview clears the previous destination, never the draft.
export function step(s, event) {
  const [type, arg] = event
  const reply = (patch = {}, code = 'OK') => ({ state: { ...s, ...patch }, code })
  const reject = (code = 'BUSY') => reply({}, code)
  if (s.view === 'tour') {
    if (['stop', 'escape'].includes(type)) return reply({ view: 'look' })
    if (type !== 'edit') return reject()
  }
  if (s.view !== 'edit') {
    if (type === 'edit') return reply({ view: 'edit', draft: s.committed.map(p => ({ ...p, at:copy(p.at) })) })
    if (type === 'tour') return reply({ view: 'tour' })
    if (type === 'lens') return reply({ lens: !s.lens })
    if (type === 'home') return reply()
    return reject()
  }
  if (s.modal) {
    if (['back', 'escape'].includes(type)) return reply({ modal: null })
    if (type !== 'confirm') return reject()
    return s.modal === 'reset' ? reply({ draft: [], modal: null }) : reply(exit(s))
  }
  const op = s.op
  if (op) {
    if (op.id !== null && !s.draft.some(p => p.id === op.id && p.kind === op.kind))
      return reply({ op: null }, 'MISSING')
    if (['cancel', 'escape'].includes(type)) return reply({ op: null })
    if (type === 'delete' && op.id !== null && op.target === null)
      return reply({ draft: s.draft.filter(p => p.id !== op.id), op: null })
    if (type === 'preview') {
      const code = check(s.draft, op.kind, arg, op.id)
      return reply({ op: { ...op, target: code === 'OK' ? copy(arg) : null } }, code)
    }
    if (type !== 'place') return reject()
    if (op.target === null) return reject('NO_TARGET')
    const code = check(s.draft, op.kind, op.target, op.id)
    if (code !== 'OK') return reject(code)
    if (op.id === null) return reply({
      draft: [...s.draft, { id: s.nextId, kind: op.kind, at: copy(op.target) }],
      nextId: s.nextId + 1, op: null
    })
    return reply({ draft: s.draft.map(p => p.id === op.id ? { ...p, at: copy(op.target) } : p), op: null })
  }
  if (type === 'add' && kinds.includes(arg)) {
    if (s.draft.length >= 6) return reject('FULL')
    return reply({ op: { id: null, kind: arg, target: null } })
  }
  if (type === 'select') {
    const p = s.draft.find(p => p.id === arg)
    return p ? reply({ op: { id: p.id, kind: p.kind, target: null } }) : reject('EMPTY')
  }
  if (type === 'reset') return s.draft.length ? reply({ modal: 'reset' }) : reject('EMPTY')
  if (type === 'discard' || type === 'escape') {
    const dirty = s.draft.length !== s.committed.length ||
      s.draft.some((p, i) => p.id !== s.committed[i].id || !equal(p.at,s.committed[i].at) ||
        p.kind !== s.committed[i].kind)
    return dirty ? reply({ modal: 'discard' }) : reply(exit(s))
  }
  if (type === 'apply') return reply({ ...exit(s), committed: s.draft })
  return reject()
}

export function isTap({ pointer = 'touch', distance, duration, cancelled = false,
  multiple = false, sameTarget = true, sameEpoch = true }) {
  return !cancelled && !multiple && sameTarget && sameEpoch &&
    distance <= (pointer === 'touch' ? 7 : 4) && duration < 248
}
