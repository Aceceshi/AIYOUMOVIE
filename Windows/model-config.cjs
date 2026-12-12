'use strict'

const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')

// A custom provider is an OpenAI-compatible gateway: the route name, the wire
// protocol, the endpoint and the model list become a pi-ai provider profile,
// and the key reaches the DSH runtime as the environment variable the profile
// names, so no secret is ever written into the profile itself.
const MAX_SIZE = 64 * 1024
const ROUTE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const API_KEY_ENV = /^[A-Z][A-Z0-9_]*$/
const PROTOCOLS = ['openai-completions', 'openai-responses', 'anthropic-messages', 'google-generative-ai']
const KEY = /^[\x21-\x7e]{1,512}$/

const trimText = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : ''

function error(code) {
  return Object.assign(new Error(code), { code })
}

// A probe failure carries the status and the provider's own message so the
// settings form can show why a connection was refused.
function probeError(code, status, detail) {
  return Object.assign(new Error(code), { code, status, detail })
}

// Each protocol reaches a different path and expects a different body. The
// probe asks for a single token so the request costs almost nothing while
// still proving the key, the endpoint and the model name are all accepted.
function completionURL(profile) {
  const base = profile.baseURL.replace(/\/+$/, '')
  switch (profile.api) {
    case 'anthropic-messages': return `${base}/messages`
    case 'openai-responses': return `${base}/responses`
    default: return `${base}/chat/completions`
  }
}

function requestBody(profile, model) {
  if (profile.api === 'anthropic-messages') {
    return { model, max_tokens:1, messages:[{ role:'user', content:'hi' }] }
  }
  if (profile.api === 'openai-responses') {
    return { model, input:'hi', max_output_tokens:16 }
  }
  return { model, max_tokens:1, stream:false, messages:[{ role:'user', content:'hi' }] }
}

function parseModels(input, strict = true) {
  const source = typeof input === 'string' ? input.split(/[\s,]+/) : Array.isArray(input) ? input : []
  const seen = new Set()
  const models = []
  for (const entry of source) {
    // Stored files hold { id } objects; the settings form sends a string.
    const raw = entry && typeof entry === 'object' ? entry.id : entry
    const id = trimText(raw, 200)
    if (!id || seen.has(id)) continue
    // Model ids are matched verbatim by the provider catalog, where whitespace
    // and control characters never appear. Reading drops such an entry so the
    // form still opens; saving refuses it.
    if (/[\s\u0000-\u001f]/.test(id)) {
      if (strict) throw error('MODEL_INVALID')
      continue
    }
    seen.add(id)
    models.push({ id })
  }
  return models
}

function normalize(input) {
  const enabled = !!input?.enabled
  const displayName = trimText(input?.displayName, 80)
  if (enabled && !displayName) throw error('MODEL_NAME_INVALID')

  const route = trimText(input?.route, 64)
  if (enabled && !ROUTE.test(route)) throw error('MODEL_ROUTE_INVALID')

  const api = trimText(input?.api, 64) || PROTOCOLS[0]
  if (enabled && !PROTOCOLS.includes(api)) throw error('MODEL_API_INVALID')

  const baseURL = trimText(input?.baseURL, 2048).replace(/\/+$/, '')
  if (enabled) {
    let parsed
    try { parsed = new URL(baseURL) } catch { throw error('MODEL_URL_INVALID') }
    if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password) throw error('MODEL_URL_INVALID')
  }

  const models = parseModels(input?.models)
  if (enabled && !models.length) throw error('MODEL_LIST_INVALID')

  // The key is optional: a gateway that authenticates by network position, or
  // one whose credential already sits in the host environment, runs without a
  // stored key. An omitted name is derived from the route so a stored key still
  // has somewhere to go; an explicit name keeps that variable stable.
  let apiKeyEnv = trimText(input?.apiKeyEnv, 128).toUpperCase()
  if (apiKeyEnv && !API_KEY_ENV.test(apiKeyEnv)) throw error('MODEL_KEY_ENV_INVALID')
  if (!apiKeyEnv && route && ROUTE.test(route)) apiKeyEnv = route.toUpperCase().replace(/-/g, '_') + '_API_KEY'
  if (!apiKeyEnv) apiKeyEnv = undefined

  return {
    enabled,
    displayName,
    route,
    api,
    baseURL,
    models,
    apiKeyEnv: apiKeyEnv || undefined,
    maxTokens: Math.min(Math.max(Number(input?.maxTokens) || 0, 0), 10_000_000) || undefined
  }
}

// Validation that rejects nothing but shape: reading a stored file must keep
// working even if an older build wrote a value a newer rule would refuse, so a
// settings form can still open and repair it. Saving uses normalize().
function coerce(input) {
  return {
    enabled: !!input?.enabled,
    displayName: trimText(input?.displayName, 80),
    route: trimText(input?.route, 64),
    api: trimText(input?.api, 64) || PROTOCOLS[0],
    baseURL: trimText(input?.baseURL, 2048).replace(/\/+$/, ''),
    models: parseModels(input?.models, false),
    apiKeyEnv: trimText(input?.apiKeyEnv, 128) || undefined,
    maxTokens: Math.min(Math.max(Number(input?.maxTokens) || 0, 0), 10_000_000) || undefined
  }
}

function createModelConfig(file, keyFile, safeStorage) {
  let current
  let loading

  async function load() {
    try {
      const text = await fs.readFile(file, 'utf8')
      if (text.length > MAX_SIZE) return null
      const parsed = JSON.parse(text)
      if (parsed?.version !== 1) return null
      return coerce(parsed)
    } catch (cause) {
      if (cause.code === 'ENOENT') return null
      throw error('MODEL_CONFIG_FAILED')
    }
  }

  async function read() {
    if (current !== undefined) return current
    if (!loading) {
      loading = load().finally(() => { loading = undefined })
      current = await loading
      return current
    }
    return loading
  }

  function requireEncryption() {
    if (!safeStorage?.isEncryptionAvailable?.()) throw error('MODEL_KEY_STORAGE_FAILED')
  }

  // The gateway key uses the same protection as the DeepSeek key: encrypted by
  // the OS credential store and written owner-only.
  async function secret() {
    try {
      const info = await fs.lstat(keyFile)
      requireEncryption()
      if (!info.isFile() || info.size > 8192) throw error('MODEL_KEY_STORAGE_FAILED')
      const value = safeStorage.decryptString(await fs.readFile(keyFile))
      return KEY.test(value) ? value : undefined
    } catch (cause) {
      if (cause.code === 'ENOENT') return undefined
      throw error('MODEL_KEY_STORAGE_FAILED')
    }
  }

  async function saveSecret(value) {
    requireEncryption()
    const temporary = keyFile + '.' + randomUUID()
    try {
      await fs.writeFile(temporary, safeStorage.encryptString(value), { flag:'wx', mode:0o600 })
      await fs.rename(temporary, keyFile)
    } catch { throw error('MODEL_KEY_STORAGE_FAILED') }
    finally { await fs.rm(temporary, { force:true }).catch(() => {}) }
  }

  async function clearSecret() {
    await fs.rm(keyFile, { force:true }).catch(() => {})
  }

  async function save(input) {
    const value = normalize(input)
    const key = typeof input?.key === 'string' ? input.key.trim() : undefined
    if (key !== undefined && key !== '' && !KEY.test(key)) throw error('MODEL_KEY_INVALID')
    const temporary = file + '.' + randomUUID()
    await fs.mkdir(path.dirname(file), { recursive: true })
    try {
      await fs.writeFile(temporary, `${JSON.stringify({ version:1, ...value }, null, 2)}\n`, { flag:'wx', mode:0o600 })
      await fs.rename(temporary, file)
    } catch (cause) {
      await fs.rm(temporary, { force:true }).catch(() => {})
      if (cause.code === 'MODEL_KEY_STORAGE_FAILED') throw cause
      throw error('MODEL_CONFIG_FAILED')
    }
    // A key is only stored when one was typed, and it belongs to a route that
    // names the variable it fills.
    if (key) {
      if (!value.apiKeyEnv) { await clearSecret(); throw error('MODEL_KEY_ENV_INVALID') }
      await saveSecret(key)
    } else if (!value.apiKeyEnv) await clearSecret()
    current = value
    return value
  }

  async function describe() {
    const value = await read().catch(() => null)
    if (!value) return null
    return { ...value, keyed: !!(await secret().catch(() => undefined)) }
  }

  // Probe the endpoint without saving anything: one tiny completion request.
  // `draft` lets the settings form test before saving; without it the stored
  // profile is tested with the stored key.
  async function test(fetchURL, draft) {
    const input = draft ? normalize(draft) : await read()
    if (!input?.enabled) throw error('MODEL_DISABLED')
    const key = typeof draft?.key === 'string' && draft.key.trim() ? draft.key.trim() : await secret().catch(() => undefined)
    const model = input.models[0]?.id
    if (!model) throw error('MODEL_LIST_INVALID')

    const url = completionURL(input)
    const headers = { 'content-type': 'application/json' }
    if (key) headers.authorization = `Bearer ${key}`
    const body = requestBody(input, model)

    let response
    try {
      response = await fetchURL(url, {
        method: 'POST', headers, body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      })
    } catch (cause) {
      // A refused connection, a bad certificate and a timeout all mean the
      // endpoint could not be reached, which the form reports as one outcome.
      throw error(cause?.name === 'TimeoutError' ? 'MODEL_TEST_TIMEOUT' : 'MODEL_TEST_UNREACHABLE')
    }
    if (response.ok) return { ok:true, model, status:response.status }
    // The body carries the provider's own explanation, which is what makes a
    // failure actionable; keep it short enough to show in the form.
    const detail = await response.text().catch(() => '')
    const message = detail.slice(0, 400)
    if (response.status === 401 || response.status === 403) throw probeError('MODEL_TEST_UNAUTHORIZED', response.status, message)
    if (response.status === 404) throw probeError('MODEL_TEST_NOT_FOUND', response.status, message)
    throw probeError('MODEL_TEST_REJECTED', response.status, message)
  }

  return { read, save, secret, describe, clearSecret, test }
}

module.exports = { createModelConfig, PROTOCOLS, ROUTE }
