// No password: open /?key=YOUR_KEY once and this device is remembered for a year
export default defineEventHandler((event) => {
  const key = process.env.ACCESS_KEY
  if (key && getCookie(event, 'access') === key) return
  if (key && getQuery(event).key === key) {
    setCookie(event, 'access', key, { httpOnly: true, secure: !import.meta.dev, sameSite: 'strict', maxAge: 60 * 60 * 24 * 365 })
    return
  }
  throw createError({ statusCode: 404, statusMessage: 'Not found' })
})
