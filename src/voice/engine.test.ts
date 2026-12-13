import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickEngine } from './engine.ts'

type Adapter = { info?: { isFallbackAdapter?: boolean; architecture?: string } } | null
const gpuWith = (adapter: Adapter) => ({ requestAdapter: async () => adapter })

test('a real graphics card runs Whisper', async () => {
  assert.equal(await pickEngine(gpuWith({ info: { architecture: 'pascal', isFallbackAdapter: false } })), 'gpu')
})

test('no WebGPU, no adapter, or a software one: the processor', async () => {
  assert.equal(await pickEngine(undefined), 'cpu')
  assert.equal(await pickEngine(gpuWith(null)), 'cpu')
  assert.equal(await pickEngine(gpuWith({ info: { architecture: 'swiftshader' } })), 'cpu')
  assert.equal(await pickEngine(gpuWith({ info: { isFallbackAdapter: true } })), 'cpu')
})

test('a browser whose WebGPU throws falls back to the processor', async () => {
  const broken = {
    requestAdapter: async () => {
      throw new Error('GPU process crashed')
    },
  }
  assert.equal(await pickEngine(broken), 'cpu')
})
