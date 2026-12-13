import { getCookie, getRequest, getRequestIP } from '@tanstack/react-start/server'
import { spend } from './index.ts'
import type { Spend } from './index.ts'
import { clientIp } from './rules.ts'

// Server only: the request's pass and address, for the server functions.

// The pass lives in an HttpOnly cookie: the page's JavaScript never sees it, and
// the browser sends it by itself with every call to the server.
export const PASS_COOKIE = 'medusa_pass'

// Takes from the pass of this request, or refuses with LimitReached('pass').
export function spendFromPass(what: Spend, amount = 1) {
  return spend(getCookie(PASS_COOKIE), what, amount)
}

// How many of our own proxies add themselves to X-Forwarded-For after the client.
// Checked on Amplify (see docs/bitacora.md); on your machine there are none.
const PROXY_HOPS = Number(process.env.TRUSTED_PROXY_HOPS ?? 0)

export function requestIp() {
  const headers = getRequest().headers
  return clientIp({
    viewerAddress: headers.get('cloudfront-viewer-address'),
    forwardedFor: headers.get('x-forwarded-for'),
    socket: getRequestIP(),
    proxyHops: PROXY_HOPS,
  })
}
