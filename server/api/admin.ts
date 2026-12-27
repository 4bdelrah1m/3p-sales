export default defineEventHandler(async (event) => {
  if (event.method === 'GET') {
    const lists = (await read('Lists')).slice(1)
    return { config: await config(), bills: await bills(),
      companies: (await read('Companies')).slice(1).map(r => ({ name: r[0] || '', sheet: r[1] || '', aliases: r[2] || '' })),
      guides: lists.map(r => r[1]).filter(Boolean).join('\n'), sellers: lists.map(r => r[2]).filter(Boolean).join('\n') }
  }
  const body = await readBody<{ config: Config, companies: { name: string, sheet: string, aliases: string }[], guides: string, sellers: string }>(event)
  const bad = (message: string) => createError({ statusCode: 400, message })
  const seen = new Set<string>()
  const companies = body.companies.filter(c => c.name.trim()).map((c) => {
    for (const k of new Set([c.name, ...c.aliases.split(/[,،]/)].map(x => norm(x)).filter(Boolean))) {
      if (seen.has(k)) throw bad(`اسم مكرر بين الشركات: ${k}`)
      seen.add(k)
    }
    return [c.name.trim(), c.sheet.match(/\/d\/([\w-]+)/)?.[1] || c.sheet.trim(), c.aliases]
  })
  const { types, send, copy, start } = body.config
  if (!types.length || types.some(t => !t.name.trim() || /['\[\]*?:/\\]/.test(t.name))) throw bad('اسم قسم غير صالح')
  if (!send.length || !copy.length || !(start >= 1 && start <= 15)) throw bad('راجع الأعمدة (أول عمود من 1 إلى 15)')
  const g = body.guides.split('\n').map(x => x.trim()).filter(Boolean)
  const s = body.sellers.split('\n').map(x => x.trim()).filter(Boolean)
  await write(DB(), 'Companies', [['Name', 'Sheet ID', 'Aliases'], ...companies])
  await write(DB(), 'Lists', [['', 'Guides', 'Sellers'], ...Array.from({ length: Math.max(g.length, s.length) }, (_, i) => ['', g[i] || '', s[i] || ''])])
  await write(DB(), 'Config', [[JSON.stringify(body.config)]])
  return { ok: true }
})
