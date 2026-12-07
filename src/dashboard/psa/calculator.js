/**
 * Calculator state machine ported from the demo (PSA_Interface_Examples.html calcInput): entry-order
 * evaluation (2 + 3 × 4 = 20), no operator precedence and no eval. Results keep 12 significant digits.
 */
export const CALC_KEYS = ['AC', '⌫', '±', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '=']
export const CALC_LABELS = {
  AC: 'Clear calculator',
  '⌫': 'Delete last digit',
  '±': 'Change sign',
  '÷': 'Divide',
  '×': 'Multiply',
  '−': 'Subtract',
  '+': 'Add',
  '=': 'Equals',
}

export const initialCalc = () => ({ v: '0', first: null, op: null, fresh: true })

export function calcInput(state, k) {
  const c = { ...state }
  if (k === 'AC') return initialCalc()
  if (k === '⌫') {
    c.v = c.fresh ? '0' : c.v.slice(0, -1) || '0'
    if (c.v === '-') c.v = '0'
    c.fresh = false
    return c
  }
  if (k === '±') {
    if (c.v !== '0' && c.v !== 'Error') c.v = c.v.startsWith('-') ? c.v.slice(1) : `-${c.v}`
    return c
  }
  if (/^[\d.]$/.test(k)) {
    if (c.fresh || c.v === 'Error') {
      c.v = '0'
      c.fresh = false
    }
    if (k === '.' && !c.v.includes('.')) c.v += '.'
    else if (k !== '.' && c.v.length < 15) c.v = c.v === '0' ? k : c.v + k
    return c
  }
  if (['+', '−', '×', '÷', '='].includes(k)) {
    const n = Number(c.v)
    if (c.op && !c.fresh) {
      const a = c.first
      const num = c.op === '+' ? a + n : c.op === '−' ? a - n : c.op === '×' ? a * n : n === 0 ? NaN : a / n
      c.v = Number.isFinite(num) ? String(+num.toPrecision(12)) : 'Error'
    }
    if (c.v === 'Error') {
      c.op = null
      c.first = null
    } else {
      c.first = Number(c.v)
      c.op = k === '=' ? null : k
    }
    c.fresh = true
    return c
  }
  return c
}

/** Keyboard → key. Enter / = calculate, Backspace deletes, Escape clears. */
export function keyFromEvent(e) {
  const map = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', Enter: '=', '=': '=', Backspace: '⌫', Escape: 'AC', Delete: 'AC' }
  if (/^[\d.]$/.test(e.key)) return e.key
  return map[e.key] || null
}
