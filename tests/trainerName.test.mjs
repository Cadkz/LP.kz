import assert from 'node:assert/strict'
import test from 'node:test'
import { leaderText, trainerName } from '../src/domain/trainerName.mjs'

test('имя тренера: «Фамилия Имя Отчество» — в «Имя Фамилия», одно слово — как есть', () => {
  assert.equal(trainerName('Габидулин Вилен Ринатович'), 'Вилен Габидулин')
  assert.equal(trainerName(' Носов  Юрий '), 'Юрий Носов')
  assert.equal(trainerName('Автодеск'), 'Автодеск')
  assert.equal(trainerName('Хрипунков Константин'), 'Константин Хрипунков')
  // Вписано уже в порядке «Имя Фамилия».
  assert.equal(trainerName('Эдуард Караджаян'), 'Эдуард Караджаян')
})

test('кто ведёт без карточки тренера: имя или фраза целиком', () => {
  assert.equal(leaderText('Артемий Долгирев'), 'Тренер: Артемий Долгирев')
  assert.equal(leaderText('Ведёт разработчик MagiCAD'), 'Ведёт разработчик MagiCAD')
})
