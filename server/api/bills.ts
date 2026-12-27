export default defineEventHandler(async (event) => {
  const all = await bills()
  if (event.method === 'GET') {
    const date = String(getQuery(event).date)
    const lists = (await read('Lists')).slice(1)
    const cos = await companies()
    return { config: await config(), bills: all.filter(b => b.date === date), companies: cos.map(c => c.name),
      keys: cos.filter(c => c.id).flatMap(c => c.keys),
      guides: lists.map(r => r[1]).filter(Boolean), sellers: lists.map(r => r[2]).filter(Boolean) }
  }
  const body = await readBody<Bill>(event)
  const old = all.find(b => b.id === body.id)
  const others = all.filter(b => b.approved && b.id !== body.id)
  if (event.method === 'DELETE') {
    if (old?.approved) await rebuild(others, [old])
    if (old) await clearRow(old.row)
    return { ok: true }
  }
  if (!body.id || !body.date || !(await config()).types.some(t => t.name === body.type)) throw createError({ statusCode: 400, message: 'بيانات ناقصة' })
  // A sent bill that moved is removed from its old tab
  if (old?.approved && (old.company !== body.company || old.date !== body.date || old.type !== body.type)) {
    await rebuild(others, [old])
  }
  await saveRow({ ...body, approved: '' }, old?.row)
  return { ok: true }
})
