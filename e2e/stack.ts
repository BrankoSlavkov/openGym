import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { request } from 'node:http'
import { createServer } from 'node:https'
import { createReadStream } from 'node:fs'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AddressInfo } from 'node:net'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(root, 'packages/frontend/dist')
const media = resolve(root, 'catalogue/media')
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
}
const docker = (...args: string[]) => execFileSync('docker', args, { encoding: 'utf8', timeout: 60_000 }).trim()
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function until<T>(probe: () => Promise<T | undefined>, message: () => string) {
  const end = Date.now() + 25_000
  while (Date.now() < end) {
    const result = await probe()
    if (result !== undefined) return result
    await delay(250)
  }
  throw new Error(message())
}

/** The built frontend and actual API/DB. Every port and data directory is isolated. */
export async function startStack({ trainers = false } = {}) {
  await stat(resolve(dist, 'index.html'))
  const rootDir = await mkdtemp(resolve(tmpdir(), 'opengym-browser-'))
  const data = resolve(rootDir, 'data')
  const keyFile = resolve(rootDir, 'key')
  const certFile = resolve(rootDir, 'cert')
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost',
      '-keyout', keyFile, '-out', certFile], { stdio: 'ignore' })
  } catch (error) {
    await rm(rootDir, { recursive: true, force: true })
    throw error
  }
  let db: string | undefined
  let api: ReturnType<typeof spawn> | undefined
  let apiExit: Promise<unknown> | undefined
  let apiPort: string | undefined
  let apiLog = ''
  const server = createServer({ key: await readFile(keyFile), cert: await readFile(certFile) }, async (req, res) => {
    try {
      const path = new URL(req.url ?? '/', 'http://localhost').pathname
      if (path.startsWith('/api/')) {
        if (!apiPort) { res.writeHead(503).end(); return }
        const upstream = request({ host: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers: req.headers }, reply => {
          res.writeHead(reply.statusCode ?? 502, reply.headers)
          reply.pipe(res)
        })
        upstream.on('error', () => res.writeHead(502).end())
        req.pipe(upstream)
        return
      }
      // The production web image copies the catalogue media alongside dist.
      const mediaPrefix = '/exercise-media/'
      const directory = path.startsWith(mediaPrefix) ? media : dist
      const relative = directory === media ? path.slice(mediaPrefix.length) : path.slice(1) || 'index.html'
      const file = resolve(directory, './' + decodeURIComponent(relative))
      if (!file.startsWith(directory + sep) || !(await stat(file)).isFile()) {
        res.writeHead(404).end()
        return
      }
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
      createReadStream(file).on('error', () => res.destroy()).pipe(res)
    } catch {
      if (!res.headersSent) res.writeHead(404).end()
      else res.destroy()
    }
  })
  const stop = async () => {
    server.closeAllConnections()
    server.close()
    api?.kill('SIGKILL')
    await apiExit
    try { if (db) docker('rm', '-fv', db) } finally { await rm(rootDir, { recursive: true, force: true }) }
  }
  try {
    db = docker('run', '--rm', '-d', '--label', 'org.opengym.fixture=browser', '--name', basename(rootDir) + '-postgres', '-p', '127.0.0.1::5432', '-e', 'POSTGRES_USER=opengym',
      '-e', 'POSTGRES_PASSWORD=browser_fixture', '-e', 'POSTGRES_DB=opengym', 'postgres:17-alpine')
    const database = db
    await until(async () => {
      try { return docker('exec', database, 'pg_isready', '-h', '127.0.0.1', '-U', 'opengym') }
      catch { return undefined }
    }, () => 'Browser fixture PostgreSQL failed to start')
    const port = docker('port', database, '5432/tcp').split(':').pop()
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const url = 'https://127.0.0.1:' + (server.address() as AddressInfo).port
    api = spawn('bun', ['--no-env-file', 'packages/api/server.ts'], {
      cwd: root,
      env: { PATH: process.env.PATH, DATABASE_URL: `postgres://opengym:browser_fixture@127.0.0.1:${port}/opengym`,
        DATA_DIR: data, PORT: '0', ORIGIN: url, RP_ID: '127.0.0.1', PASSWORD_LOGIN: '1',
        INVITE_ONLY: '0', COACH_DISABLED: '1', ...(trainers ? { TRAINERS: 'on' } : {}), ADMIN_SOCKET_DIR: resolve(data, 'admin-socket') },
    })
    apiExit = new Promise(resolve => {
      api!.once('exit', resolve)
      api!.once('error', error => { apiLog += error.message; resolve(undefined) })
    })
    api.stdout?.on('data', chunk => { apiLog += chunk })
    api.stderr?.on('data', chunk => { apiLog += chunk })
    apiPort = await until(async () => /gym-api on :(\d+)/.exec(apiLog)?.[1], () => apiLog || 'Browser fixture API did not start')
    return { url, stop }
  } catch (error) {
    await stop()
    throw error
  }
}
