'use client'

type Event = 'view' | 'peek' | 'add'

/**
 * Счётчик интереса к курсу: отправка без ожидания ответа (sendBeacon переживает уход со страницы).
 * Просмотр и «Увидели цену» (peek) — не чаще раза за сеанс браузера на курс.
 */
export function trackCourse(course: string, event: Event) {
  try {
    if (event !== 'add') {
      const key = `lp.seen.${event}.${course}`
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    }
  } catch {
    // Хранилище закрыто (приватный режим) — считаем как есть.
  }
  const body = JSON.stringify({ course, event })
  try {
    const blob = new Blob([body], { type: 'application/json' })
    if (navigator.sendBeacon?.('/api/course-event', blob)) return
  } catch {
    // Нет sendBeacon — обычный запрос ниже.
  }
  void fetch('/api/course-event', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => undefined)
}
