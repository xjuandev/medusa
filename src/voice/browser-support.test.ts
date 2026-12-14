import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMobileDevice, missingFeatures } from './browser-support.ts'

const MODERN = {
  navigator: { mediaDevices: { getUserMedia: () => {} } },
  AudioWorkletNode: class {},
  Worker: class {},
  WebAssembly: {},
  Audio: class {},
}

test('a modern browser is missing nothing', () => {
  assert.deepEqual(missingFeatures(MODERN), [])
})

test('a page without a microphone API (plain http, an old browser) says so', () => {
  assert.deepEqual(missingFeatures({ ...MODERN, navigator: {} }), ['micrófono'])
})

test('everything missing is listed', () => {
  assert.equal(missingFeatures({}).length, 5)
})

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

test('phones and tablets are mobile; computers are not', () => {
  assert.equal(isMobileDevice({ navigator: { userAgent: IPHONE } }), true)
  assert.equal(isMobileDevice({ navigator: { userAgent: ANDROID } }), true)
  assert.equal(isMobileDevice({ navigator: { userAgent: WINDOWS } }), false)
  assert.equal(isMobileDevice({ navigator: { userAgent: MAC, maxTouchPoints: 0 } }), false)
})

test('an iPad asking for the desktop site looks like a Mac, but has a touch screen', () => {
  assert.equal(isMobileDevice({ navigator: { userAgent: MAC, maxTouchPoints: 5 } }), true)
})

test("Chrome's own answer counts, whatever the user agent says", () => {
  assert.equal(isMobileDevice({ navigator: { userAgent: WINDOWS, userAgentData: { mobile: true } } }), true)
  assert.equal(isMobileDevice({}), false)
})
