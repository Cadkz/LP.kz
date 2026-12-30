import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PROFESSIONS } from '../src/domain/professions.mjs'
import { newsSign, professionSign, SKILL_SIGNS, topicSign } from '../src/domain/signNames.mjs'

const signs = readFileSync(new URL('../src/components/graphics/signs.tsx', import.meta.url), 'utf8')
const drawn = new Set([...signs.matchAll(/^ {2}(\w+): \(/gm)].map((match) => match[1]))

test('у каждой профессии свой знак, и он нарисован', () => {
  const names = PROFESSIONS.map((item) => professionSign(item.slug))
  assert.equal(new Set(names).size, PROFESSIONS.length)
  for (const name of names) {
    assert.notEqual(name, 'modules')
    assert.ok(drawn.has(name), name)
  }
  assert.equal(professionSign('novaya'), 'modules')
})

test('направления каталога — разные знаки', () => {
  const names = [
    'BIM-технологии',
    'Графика и системы проектирования',
    'Расчёт конструкций',
    'Изыскания, генплан и дороги',
    'Сметы и ПТО',
    'Машиностроение',
    '1С: Предприятие 8',
  ].map(topicSign)
  assert.deepEqual(names, ['layers', 'sheet', 'beam', 'road', 'bill', 'part', 'ledger'])
})

test('знаки навыков и новостей нарисованы и не повторяются внутри курса', () => {
  const skills = Object.values(SKILL_SIGNS)
  assert.equal(new Set(skills).size, skills.length)
  for (const name of [...skills, newsSign('Акция'), newsSign('Сертификация'), newsSign('Новость')])
    assert.ok(drawn.has(name), name)
})
