import assert from 'node:assert/strict'
import { test } from 'node:test'
import { missingFeatures } from './browser-support.ts'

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
