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

// On Amplify, CloudFront sends CloudFront-Viewer-Address (and replaces any copy the
// browser sends), so that is what counts. Only if it were missing: X-Forwarded-For,
// where Amplify appends 3 proxies after the client (measured on 2026-12-13:
// "client, CloudFront, 10.x, 54.x"). On your machine there are no proxies at all.
const PROXY_HOPS = Number(process.env.TRUSTED_PROXY_HOPS ?? 3)

export function requestIp() {
  const headers = getRequest().headers
  return clientIp({
    viewerAddress: headers.get('cloudfront-viewer-address'),
    forwardedFor: headers.get('x-forwarded-for'),
    socket: getRequestIP(),
    proxyHops: PROXY_HOPS,
  })
}
