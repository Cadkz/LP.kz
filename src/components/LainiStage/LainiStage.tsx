'use client'

import { useEffect } from 'react'
import { pickStageLaini } from '@/domain/lainiStage.mjs'
import {
  ASSISTANT_STATE_EVENT,
  type AssistantStateDetail,
  assistantOn,
  assistantOpen,
  openAssistant,
} from '@/lib/openAssistant'

const SELECTOR = '[data-laini="stage"]'

/**
 * Лайни страницы считается в экране чуть раньше, чем въезжает снизу (на 20 % высоты экрана):
 * угловая успевает уйти до того, как страничная покажется.
 */
const ROOT_MARGIN = '0px 0px 20% 0px'

/** Лайни страницы подпрыгивает, и только потом открывается чат — видно, что откликнулась она. */
const BOOP_MS = 220
/** Когда снять отметку прыжка (дольше --duration-laini-hop). */
const BOOP_END_MS = 800

/**
 * «На экране одна Лайни» — перенос KaddiStage с cad.kz (там решение владельца 16.10.2026; здесь —
 * 18.12.2026). Логика выбора — `pickStageLaini` в `src/domain/lainiStage.mjs`. Следит за всеми
 * Лайни страниц (Mascot со stage):
 * - окно чата открыто — все Лайни страницы прячутся (в окне своя);
 * - Лайни страницы в экране — <html data-laini-page> (Лайни в углу уходит вниз за край экрана),
 *   из нескольких в экране видна одна: data-laini-shown="true", остальные "false";
 * - <html data-laini-stage="ready"> — первый расчёт сделан: до него угловая не показывается,
 *   чтобы на 404 или в пустой корзине она не выскакивала и тут же не убегала.
 * Новые Лайни после перехода по ссылке подхватываются сами (MutationObserver), ушедшие — забываются.
 * Нажатие на Лайни страницы — подпрыгивает и открывает чат (как Кадди на cad.kz).
 */
export function LainiStage() {
  useEffect(() => {
    const root = document.documentElement
    if (!('IntersectionObserver' in window)) {
      root.dataset.lainiStage = 'ready'
      return
    }

    const tracked = new Set<HTMLElement>()
    const visible = new Set<HTMLElement>()
    let current: HTMLElement | null = null
    let chatOpen = assistantOpen()

    const update = () => {
      const inView = [...visible]
        .filter((el) => el.isConnected)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      current = pickStageLaini({ chatOpen, current, visible: inView })
      for (const el of tracked) el.dataset.lainiShown = String(el === current)
      if (current) root.dataset.lainiPage = 'true'
      else delete root.dataset.lainiPage
      root.dataset.lainiStage = 'ready'
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!(entry.target instanceof HTMLElement)) continue
          if (entry.isIntersecting) visible.add(entry.target)
          else visible.delete(entry.target)
        }
        update()
      },
      { rootMargin: ROOT_MARGIN },
    )

    // В экране ли Лайни прямо сейчас (с тем же запасом снизу, что у наблюдателя). Наблюдатель
    // сообщает о новой Лайни не сразу, а в фоновой или неотрисованной вкладке может не сообщить
    // вовсе — тогда страничная оставалась спрятанной, а угловая на месте (18.12.2026).
    const inViewNow = (el: HTMLElement) => {
      const box = el.getBoundingClientRect()
      return (
        box.width > 0 &&
        box.height > 0 &&
        box.bottom > 0 &&
        box.right > 0 &&
        box.left < window.innerWidth &&
        box.top < window.innerHeight * 1.2
      )
    }

    const register = (el: Element, later: boolean) => {
      if (!(el instanceof HTMLElement) || tracked.has(el)) return
      tracked.add(el)
      // Появилась после загрузки (пустая корзина, поиск) — прячем до расчёта, чтобы не мелькнула
      // второй. Бывшие на странице с самого начала не трогаем: на первом кадре ничего не мигает.
      if (later) el.dataset.lainiShown = 'false'
      if (inViewNow(el)) visible.add(el)
      io.observe(el)
    }

    const scan = (node: ParentNode, later: boolean) => {
      if (node instanceof Element && node.matches(SELECTOR)) register(node, later)
      for (const el of node.querySelectorAll(SELECTOR)) register(el, later)
    }

    const forget = () => {
      let changed = false
      for (const el of tracked) {
        if (el.isConnected) continue
        io.unobserve(el)
        tracked.delete(el)
        visible.delete(el)
        if (el === current) current = null
        changed = true
      }
      if (changed) update()
    }

    scan(document, false)
    // Первый расчёт сразу, не дожидаясь наблюдателя: он дальше уточняет при прокрутке.
    update()

    const mo = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) scan(node, true)
        }
      }
      if (records.some((record) => record.removedNodes.length > 0)) forget()
      else if (records.some((record) => record.addedNodes.length > 0)) update()
    })
    mo.observe(document.body, { childList: true, subtree: true })

    // Страница догрузилась или окно сменило размер — перепроверить, кто в экране, своими силами.
    const recheck = () => {
      for (const el of tracked) {
        if (inViewNow(el)) visible.add(el)
        else visible.delete(el)
      }
      update()
    }
    window.addEventListener('load', recheck)
    window.addEventListener('resize', recheck)

    const onChat = (event: Event) => {
      const detail = (event as CustomEvent<AssistantStateDetail>).detail
      chatOpen = detail.open
      update()
    }
    window.addEventListener(ASSISTANT_STATE_EVENT, onChat)

    let boop: ReturnType<typeof setTimeout> | undefined
    let boopEnd: ReturnType<typeof setTimeout> | undefined
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !assistantOn()) return
      const laini = event.target.closest<HTMLElement>(SELECTOR)
      if (!laini || laini.dataset.lainiShown === 'false') return
      // Лайни внутри ссылки или кнопки — действует она, а не чат.
      if (laini.closest('a, button')) return
      laini.dataset.lainiBoop = 'false'
      void laini.offsetWidth // перезапуск прыжка при повторном нажатии
      laini.dataset.lainiBoop = 'true'
      clearTimeout(boop)
      clearTimeout(boopEnd)
      boop = setTimeout(() => openAssistant(), BOOP_MS)
      boopEnd = setTimeout(() => delete laini.dataset.lainiBoop, BOOP_END_MS)
    }
    document.addEventListener('click', onClick)

    return () => {
      document.removeEventListener('click', onClick)
      clearTimeout(boop)
      clearTimeout(boopEnd)
      window.removeEventListener(ASSISTANT_STATE_EVENT, onChat)
      window.removeEventListener('load', recheck)
      window.removeEventListener('resize', recheck)
      mo.disconnect()
      io.disconnect()
      delete root.dataset.lainiPage
      delete root.dataset.lainiStage
    }
  }, [])

  return null
}
