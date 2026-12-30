import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initials } from '../src/domain/initials.mjs'
import { markHeadings } from '../src/domain/markHeadings.mjs'

test('подзаголовки: только целиком совпавшие абзацы, остальной текст не меняется', () => {
  const body =
    'Вступление.\n\n**Кому подойдёт\u00a0курс?**\n\nКому подойдёт курс? Инженерам.\n\n- пункт'
  assert.equal(
    markHeadings(body, { heads: ['Кому подойдёт курс?'] }),
    'Вступление.\n\n### Кому подойдёт курс?\n\nКому подойдёт курс? Инженерам.\n\n- пункт',
  )
})

test('подзаголовки: раздел и второй запуск — без изменений', () => {
  const once = markHeadings('Улучшения\n\nСлои\n\nТекст', {
    sections: ['Улучшения'],
    heads: ['Слои'],
  })
  assert.equal(once, '## Улучшения\n\n### Слои\n\nТекст')
  assert.equal(markHeadings(once, { sections: ['Улучшения'], heads: ['Слои'] }), once)
})

test('буквы имени вместо фото', () => {
  assert.equal(initials('Вячеслав Чернопятов'), 'ВЧ')
  assert.equal(initials(''), '')
})
