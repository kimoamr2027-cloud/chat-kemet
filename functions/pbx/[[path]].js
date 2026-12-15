// لينك التجربة بس: بيعدّي طلبات الموقع لسيرفر الشات من غير ما نغيّر إعدادات السيرفر
// (السيرفر بيقبل طلبات المتصفح من chatkemet.pages.dev بس)
const UPSTREAM = 'https://158-101-231-239.sslip.io'

export async function onRequest({ request, params }) {
  const url = new URL(request.url)
  const path = Array.isArray(params.path) ? params.path.join('/') : params.path || ''
  const target = UPSTREAM + '/' + path + url.search
  const headers = new Headers(request.headers)
  headers.delete('origin')
  headers.delete('referer')
  headers.delete('host')
  const init = { method: request.method, headers, redirect: 'manual' }
  if (!['GET', 'HEAD'].includes(request.method)) init.body = request.body
  const res = await fetch(target, init)
  const out = new Response(res.body, res)
  out.headers.delete('access-control-allow-origin')
  return out
}
