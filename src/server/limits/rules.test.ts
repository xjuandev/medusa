import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clientIp, demoDay, demoLimits, ipKey } from './rules.ts'

test('the client is the address our own proxies saw, not what the browser claims', () => {
  // The browser sent "1.1.1.1" itself; one proxy of ours appended the real address.
  const forwardedFor = '1.1.1.1, 203.0.113.7'
  assert.equal(clientIp({ forwardedFor, proxyHops: 0 }), '203.0.113.7')
  // Two of our proxies: the real address is one place further left.
  assert.equal(clientIp({ forwardedFor: '1.1.1.1, 203.0.113.7, 10.0.0.5', proxyHops: 1 }), '203.0.113.7')
})

test("CloudFront's own header wins, without the port", () => {
  assert.equal(clientIp({ viewerAddress: '203.0.113.7:46532', forwardedFor: '1.1.1.1', proxyHops: 0 }), '203.0.113.7')
  assert.equal(clientIp({ viewerAddress: '2001:db8::7:443', proxyHops: 0 }), '2001:db8::7')
  assert.equal(clientIp({ viewerAddress: '[2001:db8::7]:443', proxyHops: 0 }), '2001:db8::7')
})

test('with no proxy the socket address is used, and a missing one is "unknown"', () => {
  assert.equal(clientIp({ socket: '::1', proxyHops: 0 }), '::1')
  assert.equal(clientIp({ forwardedFor: '203.0.113.7', proxyHops: 3 }), 'unknown')
})

test("the demo's day changes at midnight in Colombia (UTC−5)", () => {
  assert.equal(demoDay(new Date('2026-12-13T04:59:00Z')), '2026-12-12')
  assert.equal(demoDay(new Date('2026-12-13T05:00:00Z')), '2026-12-13')
})

test('limits come from the environment when they are valid numbers', () => {
  assert.deepEqual(demoLimits({}), { perIpPerDay: 3, perDay: 50 })
  assert.deepEqual(demoLimits({ INTERVIEWS_PER_IP_PER_DAY: '1', INTERVIEWS_PER_DAY: '200' }), { perIpPerDay: 1, perDay: 200 })
  assert.deepEqual(demoLimits({ INTERVIEWS_PER_IP_PER_DAY: '0', INTERVIEWS_PER_DAY: 'many' }), { perIpPerDay: 3, perDay: 50 })
})

test('the address is stored as a hash that changes every day', () => {
  const today = ipKey('203.0.113.7', '2026-12-13')
  assert.match(today, /^ip#[0-9a-f]{32}#2026-12-13$/)
  assert.ok(!today.includes('203.0.113.7'))
  assert.notEqual(today.split('#')[1], ipKey('203.0.113.7', '2026-12-14').split('#')[1])
})
