/** Скачать текст файлом из браузера (страница «Проверка Лайни»). Как на cad.kz. */
export function downloadText(name: string, text: string, type = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

/** Таблица для Excel: разделитель «;», метка UTF-8 в начале, кавычки вокруг каждой ячейки. */
export function toCsv(rows: string[][]): string {
  const cell = (value: string) => `"${value.replaceAll('"', '""')}"`
  return `﻿${rows.map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`
}
