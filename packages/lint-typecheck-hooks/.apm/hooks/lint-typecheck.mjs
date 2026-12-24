#!/usr/bin/env node
/**
 * Stop hook: once per completed agent turn, regenerate Payload types and
 * Lingui catalogs, then run ESLint and TypeScript, when related files changed.
 * Emits a follow-up only when a command fails.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const MAX_OUTPUT_CHARS = 12_000
const LINT_EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'])
const TYPECHECK_EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'])
const LINT_NAMES = new Set([
  'eslint.config.mjs',
  'eslint.config.js',
  'eslint.config.cjs',
  'package.json',
  'pnpm-lock.yaml',
])
const TYPECHECK_NAMES = new Set([
  'tsconfig.json',
  'next-env.d.ts',
  'next.config.ts',
  'next.config.js',
  'next.config.mjs',
  'package.json',
  'pnpm-lock.yaml',
])
const GENERATE_TYPES_PREFIXES = [
  'src/collections/',
  'src/fields/',
  'src/plugins/',
  'src/blocks/',
]
const GENERATE_TYPES_FILES = new Set([
  'src/payload.config.ts',
  'src/Header/config.ts',
  'src/Footer/config.ts',
  'package.json',
  'pnpm-lock.yaml',
])
const LINGUI_PREFIXES = [
  'src/app/(frontend)/',
  'src/blocks/',
  'src/components/',
  'src/Footer/',
  'src/Header/',
  'src/providers/',
  'src/heros/',
  'src/website/',
]
const LINGUI_FILES = new Set(['lingui.config.ts', 'package.json', 'pnpm-lock.yaml'])
const LINGUI_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.po'])

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function parseInput(raw) {
  const trimmed = raw.trim()
  if (!trimmed) return {}
  try {
    return JSON.parse(trimmed)
  } catch {
    return {}
  }
}

function findRepoRoot(startDir) {
  const git = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: startDir,
    encoding: 'utf8',
  })
  if (git.status === 0) return git.stdout.trim()
  return startDir
}

function gitLines(repoRoot, args) {
  const result = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' })
  if (result.status !== 0) return []
  return result.stdout
    .split('\n')
    .map((line) => line.trimEnd())
    .filter(Boolean)
}

function changedFiles(repoRoot) {
  const files = new Set()
  for (const line of gitLines(repoRoot, ['status', '--porcelain=v1', '-uall'])) {
    const entry = line.slice(3)
    const renamed = entry.split(' -> ')
    const path = renamed[renamed.length - 1]
    if (path) files.add(path.replaceAll('\\', '/'))
  }
  return [...files]
}

function extname(path) {
  const base = path.split('/').pop() ?? path
  const dot = base.lastIndexOf('.')
  return dot >= 0 ? base.slice(dot) : ''
}

function basename(path) {
  return path.split('/').pop() ?? path
}

function startsWithAny(path, prefixes) {
  return prefixes.some((prefix) => path.startsWith(prefix))
}

function isLintRelated(path) {
  return LINT_EXT.has(extname(path)) || LINT_NAMES.has(basename(path))
}

function isTypecheckRelated(path) {
  if (path.startsWith('src/locales/') && path.endsWith('/messages.ts')) return false
  return TYPECHECK_EXT.has(extname(path)) || TYPECHECK_NAMES.has(basename(path))
}

function isGenerateTypesRelated(path) {
  if (path === 'src/payload-types.ts') return false
  return GENERATE_TYPES_FILES.has(path) || startsWithAny(path, GENERATE_TYPES_PREFIXES)
}

function isLinguiExtractRelated(path) {
  if (path.startsWith('src/components/ui/') || path.startsWith('src/components/BeforeLogin/')) {
    return false
  }
  if (path === 'src/Footer/RowLabel.tsx' || path === 'src/Header/RowLabel.tsx') return false
  if (path.startsWith('src/app/(frontend)/') && /\/route\.(ts|tsx)$/.test(path)) return false
  if (LINGUI_FILES.has(path)) return true
  if (path.startsWith('src/locales/') && path.endsWith('.po')) return true
  return startsWithAny(path, LINGUI_PREFIXES) && LINGUI_EXT.has(extname(path))
}

function shouldSkipTurn(input) {
  const status = input.status
  if (status === 'aborted' || status === 'error') return true
  const reason = input.reason ?? input.stopReason ?? input.stop_reason
  if (reason && reason !== 'end_turn') return true
  return false
}

function runScript(repoRoot, script) {
  const result = spawnSync('pnpm', ['-s', script], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: process.env,
    maxBuffer: 10 * 1024 * 1024,
  })
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
  return {
    ok: result.status === 0,
    status: result.status,
    output: output.length > MAX_OUTPUT_CHARS ? `${output.slice(0, MAX_OUTPUT_CHARS)}\n… [truncated]` : output,
    error: result.error,
  }
}

function emitFollowup(message) {
  const payload = {
    followup_message: message,
    decision: 'block',
    reason: message,
  }
  process.stdout.write(`${JSON.stringify(payload)}\n`)
}

function recordFailure(failures, label, command, result) {
  if (result.ok) return
  failures.push(
    result.error
      ? `${label} (\`${command}\`) could not run: ${result.error.message}`
      : `${label} (\`${command}\`) failed:\n${result.output || `(exit ${result.status})`}`,
  )
}

function main() {
  const input = parseInput(readStdin())
  if (shouldSkipTurn(input)) return

  const scriptDir = dirname(fileURLToPath(import.meta.url))
  const repoRoot = findRepoRoot(process.env.GROK_WORKSPACE_ROOT || process.cwd() || scriptDir)
  if (!existsSync(resolve(repoRoot, 'package.json'))) return

  const files = changedFiles(repoRoot)
  const runGenerateTypes = files.some(isGenerateTypesRelated)
  const runLinguiExtract = files.some(isLinguiExtractRelated)
  const runLint = files.some(isLintRelated)
  let runTypecheck = files.some(isTypecheckRelated)
  if (!runGenerateTypes && !runLinguiExtract && !runLint && !runTypecheck) return

  const failures = []
  if (runGenerateTypes) {
    recordFailure(failures, 'Payload types', 'pnpm generate:types', runScript(repoRoot, 'generate:types'))
    runTypecheck = true
  }
  if (runLinguiExtract) {
    recordFailure(failures, 'Lingui extract', 'pnpm i18n:extract', runScript(repoRoot, 'i18n:extract'))
    runTypecheck = true
  }
  if (runLint) {
    recordFailure(failures, 'ESLint', 'pnpm lint', runScript(repoRoot, 'lint'))
  }
  if (runTypecheck) {
    recordFailure(failures, 'TypeScript', 'pnpm typecheck', runScript(repoRoot, 'typecheck'))
  }

  if (failures.length === 0) return

  emitFollowup(
    [
      'Automatic generate:types / Lingui extract / ESLint / TypeScript steps failed after this turn. Fix the reported issues. Do not re-run those commands yourself; the Stop hook will run them again.',
      '',
      failures.join('\n\n'),
    ].join('\n'),
  )
}

main()
