// Автопроверка целиком: чистая база → миграции → выдуманные данные → сборка → тесты → остановка.
// Запуск: pnpm e2e [файл или ключи Playwright]; pnpm e2e:fast — без новой сборки;
// node e2e/stand/run.mjs --serve — только поднять стенд и держать (для ручного осмотра).

import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkDatabase, OUTSIDE_URL, SITE_PORT, SITE_URL, siteEnv } from './settings.mjs'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name) && Boolean(args.splice(args.indexOf(name), 1))
const fast = flag('--fast')
const serve = flag('--serve')

const { url, name } = checkDatabase()
const env = siteEnv()
const here = (file) => fileURLToPath(new URL(file, import.meta.url))

function run(title, command, commandArgs, extra = {}) {
  console.log(`\n== ${title}`)
  const result = spawnSync(command, commandArgs, { stdio: 'inherit', env: { ...env, ...extra } })
  if (result.status !== 0) throw new Error(`Не удалось: ${title}`)
}

async function waitFor(address, what) {
  for (let i = 0; i < 120; i++) {
    const ok = await fetch(address).then(
      (reply) => reply.ok,
      () => false,
    )
    if (ok) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`Не запустилось: ${what}`)
}

const children = []
const stop = () => {
  for (const child of children) child.kill('SIGTERM')
}
process.on('SIGINT', () => {
  stop()
  process.exit(130)
})
process.on('SIGTERM', () => {
  stop()
  process.exit(143)
})

let status = 1
try {
  const main = new URL(url)
  main.pathname = '/postgres'
  const sql = [
    '-c',
    `drop database if exists ${name} with (force)`,
    '-c',
    `create database ${name}`,
  ]
  run('Чистая база', 'psql', [main.href, '-q', ...sql])
  run('Миграции', 'pnpm', ['exec', 'payload', 'migrate'])
  run('Выдуманные данные', 'pnpm', ['exec', 'payload', 'run', 'e2e/stand/seed.mjs'])
  if (!fast) run('Сборка сайта', 'pnpm', ['exec', 'next', 'build'])

  children.push(spawn('node', [here('./outside.mjs')], { stdio: 'inherit', env }))
  await waitFor(`${OUTSIDE_URL}/health`, 'подставные банк и почта')
  const guard = `--import=${pathToFileURL(here('./guard.mjs')).href}`
  children.push(
    spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(SITE_PORT)], {
      stdio: ['ignore', 'ignore', 'inherit'],
      env: { ...env, NODE_OPTIONS: guard },
    }),
  )
  await waitFor(`${SITE_URL}/api/health`, 'сайт')
  if (serve) {
    console.log(`\nСтенд работает: ${SITE_URL} (остановить — Ctrl+C)`)
    await new Promise(() => undefined)
  }
  console.log('\n== Проверка в браузере')
  status =
    spawnSync('pnpm', ['exec', 'playwright', 'test', ...args], { stdio: 'inherit', env }).status ??
    1
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
} finally {
  stop()
}
process.exit(status)
