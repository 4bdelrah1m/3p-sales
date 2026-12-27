import { JWT } from 'google-auth-library'

const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
export const DB = () => process.env.DB_SHEET_ID!

async function api(id: string, path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', data?: unknown) {
  const auth = new JWT({ email: process.env.GOOGLE_EMAIL, key: process.env.GOOGLE_KEY?.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'] })
  try {
    const res = await auth.request<any>({ url: `https://sheets.googleapis.com/v4/spreadsheets/${id}${path}`, method, data })
    return res.data
  } catch (e: any) {
    throw createError({ statusCode: 502, message: `Google Sheets (${id.slice(0, 6)}…): ${e.message}` })
  }
}
const range = (tab: string, a = '') => encodeURIComponent(`'${tab}'${a && '!' + a}`)
export const read = async (tab: string): Promise<string[][]> => (await api(DB(), `/values/${range(tab)}`)).values || []

export async function bills() {
  const rows = (await read('DB')).slice(1)
  return rows.map((r, i) => ({ row: i + 2, ...Object.fromEntries(KEYS.map((k, j) => [k, r[j] || ''])) }) as Bill & { row: number })
    .filter(b => b.id)
}
export async function companies() {
  return (await read('Companies')).slice(1).filter(r => r[0]).map(r => ({ name: r[0]!, id: (r[1] || '').trim(),
    keys: [r[0]!, ...(r[2] || '').split(/[,،]/)].filter(x => x.trim()).map(x => norm(x)) }))
}
export async function saveRow(bill: Bill, row?: number) {
  const values = [KEYS.map(k => bill[k] || '')]
  if (row) return api(DB(), `/values/${range('DB', `A${row}:K${row}`)}?valueInputOption=RAW`, 'PUT', { values })
  return api(DB(), `/values/${range('DB', 'A:K')}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, 'POST', { values })
}
export const clearRow = (row: number) => api(DB(), `/values/${range('DB', `A${row}:K${row}`)}:clear`, 'POST', {})

export async function config(): Promise<Config> {
  try { return JSON.parse((await read('Config'))[0]![0]!) } catch { return DEFAULTS }
}

// Rewrites one of the app's own tabs
export async function write(id: string, tab: string, values: unknown[][], start = 1) {
  const info = await api(id, '?fields=sheets.properties.title')
  if (!info.sheets.some((s: any) => s.properties.title === tab)) {
    await api(id, ':batchUpdate', 'POST', { requests: [{ addSheet: { properties: { title: tab } } }] })
  }
  await api(id, `/values/${range(tab)}:clear`, 'POST', {})
  const safe = values.map(r => r.map(v => typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v))
  await api(id, `/values/${range(tab, String.fromCharCode(64 + start) + '1')}?valueInputOption=USER_ENTERED`, 'PUT', { values: safe })
}

export async function rebuild(approved: Bill[], changed: Bill[]) {
  const list = await companies()
  const find = (n: string) => list.find(c => c.keys.includes(norm(n)))
  const done = new Set<string>()
  const { send: head, start } = await config()
  for (const b of changed) {
    const co = find(b.company)
    if (!co?.id) throw createError({ statusCode: 400, message: `شركة بدون شيت: ${b.company}` })
    const ym = b.date.slice(0, 7)
    const key = co.id + ym + b.type
    if (done.has(key)) continue
    done.add(key)
    const test = process.env.TEST_ID
    const tab = `${MONTHS[Number(ym.slice(5)) - 1]} ${b.type} ${ym.slice(0, 4)}${test ? ' ' + co.name : ''} - النظام`
    const mine = approved.filter(x => x.date.startsWith(ym) && x.type === b.type && find(x.company)?.id === co.id)
      .sort((a, z) => a.date.localeCompare(z.date))
    await write(test || co.id, tab, [head, ...mine.map(x => head.map(h => COLS[h]!({ ...x, company: co.name })))], start)
  }
}
