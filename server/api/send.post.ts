export default defineEventHandler(async (event) => {
  const { ids } = await readBody<{ ids: string[] }>(event)
  const all = await bills()
  const chosen = all.filter(b => ids.includes(b.id) && !b.approved && calc(b.sales) > 0)
  await rebuild([...all.filter(b => b.approved), ...chosen], chosen)
  for (const b of chosen) await saveRow({ ...b, approved: 'yes' }, b.row)
  return { sent: chosen.length }
})
