export const TYPES = ['عطور', 'بردي']
export type Bill = { id: string, date: string, type: string, company: string, guide: string, seller: string,
  sales: string, tips: string, notes: string, approved: string, rate: string }
export const KEYS = ['id', 'date', 'type', 'company', 'guide', 'seller', 'sales', 'tips', 'notes', 'approved', 'rate'] as const
export const norm = (s = '') => s.trim().toLowerCase().replace(/^أ\s*\/\s*/, '').replace(/[أإآ]/g, 'ا')
  .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ')

// "=100+100" gives 200. Invalid input gives 0.
export function calc(v = ''): number {
  const s = String(v).replace(/[\s,]/g, '')
  if (s[0] !== '=') return Number(s) || 0
  const t: string[] = s.slice(1).match(/\d+(\.\d+)?|[-+*/()]/g) || []
  if (t.join('') !== s.slice(1)) return 0
  let i = 0
  const value = (): number => {
    const x = t[i++]
    if (x === '-') return -value()
    if (x !== '(') return Number(x)
    const n = sum()
    return t[i++] === ')' ? n : NaN
  }
  const product = () => {
    let n = value()
    while (t[i] === '*' || t[i] === '/') n = t[i++] === '*' ? n * value() : n / value()
    return n
  }
  const sum = (): number => {
    let n = product()
    while (t[i] === '+' || t[i] === '-') n = t[i++] === '+' ? n + product() : n - product()
    return n
  }
  const n = sum()
  return i === t.length && Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}
