// Executable specification only. No DOM, renderer, or production dependency.
export const slots = 'ABCDEFGH'.split('')
export const kinds = ['moss', 'rock', 'fern']
const allowed = (kind, slot) => kind === 'rock' ||
  kind === (slots.indexOf(slot) < 4 ? 'moss' : 'fern')

export function initial() {
  return { view: 'look', committed: [], draft: null, op: null,
    modal: null, nextId: 1, lens: false }
}

export function check(items, kind, slot, id = null) {
  if (id !== null && !items.some(p => p.id === id && p.kind === kind)) return 'MISSING'
  if (id === null && items.length >= 6) return 'FULL'
  if (!slots.includes(slot)) return 'OUTSIDE'
  if (items.some(p => p.slot === slot && p.id === id)) return 'SAME'
  if (items.some(p => p.slot === slot)) return 'OCCUPIED'
  if (!allowed(kind, slot)) return 'KIND'
  return 'OK'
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
    if (type === 'edit') return reply({ view: 'edit', draft: s.committed.map(p => ({ ...p })) })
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
      return reply({ op: { ...op, target: code === 'OK' ? arg : null } }, code)
    }
    if (type !== 'place') return reject()
    if (op.target === null) return reject('NO_TARGET')
    const code = check(s.draft, op.kind, op.target, op.id)
    if (code !== 'OK') return reject(code)
    if (op.id === null) return reply({
      draft: [...s.draft, { id: s.nextId, kind: op.kind, slot: op.target }],
      nextId: s.nextId + 1, op: null
    })
    return reply({ draft: s.draft.map(p => p.id === op.id ? { ...p, slot: op.target } : p), op: null })
  }
  if (type === 'add' && kinds.includes(arg)) {
    if (s.draft.length >= 6) return reject('FULL')
    if (!slots.some(x => check(s.draft, arg, x) === 'OK')) return reject('NO_SLOT')
    return reply({ op: { id: null, kind: arg, target: null } })
  }
  if (type === 'select') {
    const p = s.draft.find(p => p.slot === arg)
    return p ? reply({ op: { id: p.id, kind: p.kind, target: null } }) : reject('EMPTY')
  }
  if (type === 'reset') return s.draft.length ? reply({ modal: 'reset' }) : reject('EMPTY')
  if (type === 'discard' || type === 'escape') {
    const dirty = s.draft.length !== s.committed.length ||
      s.draft.some((p, i) => p.id !== s.committed[i].id || p.slot !== s.committed[i].slot ||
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

// Times in integer simulation milliseconds. Position/velocity always use Phase 0.
const windows = [[0, 1600], [5400, 8500], [11700, 13200], [22400, 24100]]
export function response(items, timeMs) {
  const t = timeMs % 39800
  const i = windows.findIndex(([a, b]) => a <= t && t < b)
  if (i < 0 || !items.some(p => p.slot === slots[i] && p.kind === 'moss')) return null
  const pair = items.find(p => p.slot === slots[i + 4])
  const [a, b] = windows[i]
  return { slot: slots[i], pose: !pair ? 'lean' : pair.kind === 'rock' ? 'settle' : 'rise',
    weight: Math.sin(Math.PI * (t - a) / (b - a)) ** 2 }
}

// UI feedback after Apply. Compare visible combinations, not object identifiers.
export function hint(before, after, timeMs) {
  let best = null
  for (const [a,b] of windows) {
    const peak = (a + b) / 2
    const now = response(after, peak)
    if (!now || now.pose === response(before, peak)?.pose) continue
    const waitMs = (peak - timeMs % 39800 + 39800) % 39800
    if (!best || waitMs < best.waitMs) best = { slot: now.slot, waitMs }
  }
  return best
}
