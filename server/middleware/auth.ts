export default defineEventHandler((event) => {
  const pass = process.env.APP_PASSWORD
  const sent = Buffer.from((getHeader(event, 'authorization') || '').slice(6), 'base64').toString()
  if (pass && sent.slice(sent.indexOf(':') + 1) === pass) return
  setHeader(event, 'WWW-Authenticate', 'Basic realm="shop", charset="UTF-8"')
  throw createError({ statusCode: 401, statusMessage: 'Password required' })
})
