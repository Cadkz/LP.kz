'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { cartKey, isPaidPath, readCartEntry } from '@/domain/cart.mjs'
import type { CartChange } from '@/lib/cart'
import { moveCartMemory } from '@/lib/cartMemory'
import { forgetCartDone, keepCartDone, readCartDone } from '@/lib/cartOrders'
import { useCartQuote } from '@/lib/useCartQuote'
import { ButtonLink } from '../Button/Button'
import { CartDone, type CartDoneResult, isApplication } from '../CartDone/CartDone'
import { type CartContact, CartForm } from '../CartForm/CartForm'
import { useCartStore } from '../CartProvider/CartProvider'
import { EmptyState } from '../EmptyState/EmptyState'
import { MaterialsScene } from '../graphics/MaterialsScene'
import { PageIntro } from '../PageIntro/PageIntro'
import { TrackEvent } from '../TrackEvent/TrackEvent'
import styles from './CartView.module.css'

type Props = { contact: CartContact; invoiceReady: boolean }

/** Что изменилось в корзине, пока курс в ней лежал, — словами. */
function changeText(change: CartChange) {
  if (change.kind === 'gone')
    return change.title
      ? `Курс «${change.title}» уже лежит в корзине на другие даты — оставили одну строку.`
      : 'Один из курсов больше не продаётся на сайте — убрали его из корзины.'
  // Группу заполнили или отменили — так и говорим (аудит 28.12.2026, № 19).
  if (change.was)
    return change.period
      ? `${change.was}. Поставили следующую группу курса «${change.title}»: ${change.period}. Проверьте, подходит ли вам дата.`
      : `${change.was}. Курс «${change.title}» оставили как заявку — менеджер подберёт группу.`
  return change.period
    ? `У курса «${change.title}» даты изменились: теперь ${change.period}.`
    : `У курса «${change.title}» пока нет дат — оставили как заявку, менеджер подберёт группу.`
}

/** `/cart?add=revit-bazovyy:123` — положить курс (прежние ссылки /order и письма). */
function useAddFromAddress() {
  const params = useSearchParams()
  const router = useRouter()
  const { ready, add } = useCartStore()
  const wanted = params.get('add')
  useEffect(() => {
    if (!ready || !wanted) return
    const [course, launch] = wanted.split(':')
    const entry = readCartEntry({ course, launch: Number(launch) || null })
    if (entry) add(entry)
    router.replace('/cart')
  }, [ready, wanted, add, router])
}

const PROMO_KEY = 'lp.cart.promo'

type Buyer = { name: string; phone: string; email: string }

/** Промокод корзины: из ссылки рекламы (?promo=CODE) или введённый; помнится в браузере. */
function usePromo() {
  const params = useSearchParams()
  const [promo, setPromoState] = useState('')
  const fromAddress = params.get('promo')
  useEffect(() => {
    try {
      if (fromAddress) localStorage.setItem(PROMO_KEY, fromAddress.slice(0, 30))
      setPromoState(localStorage.getItem(PROMO_KEY) ?? '')
    } catch {
      if (fromAddress) setPromoState(fromAddress.slice(0, 30))
    }
  }, [fromAddress])
  const setPromo = useCallback((code: string) => {
    setPromoState(code)
    try {
      if (code) localStorage.setItem(PROMO_KEY, code)
      else localStorage.removeItem(PROMO_KEY)
    } catch {
      // Хранилище браузера недоступно — промокод живёт до перезагрузки.
    }
  }, [])
  return { promo, setPromo }
}

/**
 * `/cart?restore=<ключ>` — ссылка «продолжить оформление» из письма о брошенной корзине: курсы,
 * контакты и промокод возвращаются, как были. Пока корзина восстанавливается, форму не рисуем.
 */
function useRestore(setPromo: (code: string) => void) {
  const params = useSearchParams()
  const router = useRouter()
  const { ready, add } = useCartStore()
  const token = params.get('restore')
  const [buyer, setBuyer] = useState<Buyer | null>(null)
  const [busy, setBusy] = useState(Boolean(token))
  useEffect(() => {
    if (!ready || !token) return
    let cancelled = false
    fetch(`/api/cart/draft?token=${encodeURIComponent(token)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        for (const raw of Array.isArray(data.items) ? data.items : []) {
          const entry = readCartEntry(raw)
          if (entry) add(entry)
        }
        if (data.buyer) setBuyer(data.buyer)
        if (data.promo) setPromo(data.promo)
        try {
          localStorage.setItem('lp.cart.draft', token)
        } catch {
          // Без хранилища новая правка создаст новый черновик — не страшно.
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return
        setBusy(false)
        router.replace('/cart')
      })
    return () => {
      cancelled = true
    }
  }, [ready, token, add, router, setPromo])
  return { buyer, busy }
}

/**
 * Итог заказа держится, пока человек не ушёл из корзины (аудит 28.12.2026, № 13): обновил страницу или
 * вернулся со страницы банка — ссылка на счёт на месте. В корзине уже новый курс — показываем её.
 */
function useCartDone() {
  const store = useCartStore()
  const params = useSearchParams()
  const [done, setDone] = useState<CartDoneResult | null>(null)
  const [again, setAgain] = useState(false)
  const { ready } = store
  const busy = store.entries.length > 0 || params.has('add') || params.has('restore')

  // До первого кадра — иначе на миг мелькнёт «Корзина пуста».
  // biome-ignore lint/correctness/useExhaustiveDependencies: один раз, когда корзина прочитана; дальше курсы кладёт и убирает сам человек
  useLayoutEffect(() => {
    if (!ready) return
    const kept = readCartDone()
    if (!kept || busy) return forgetCartDone()
    setDone(kept)
    setAgain(true)
  }, [ready])

  // Ушёл на другую страницу сайта. Адрес проверяем: в разработке React убирает и ставит страницу дважды.
  useEffect(
    () => () => {
      if (window.location.pathname !== '/cart') forgetCartDone()
    },
    [],
  )

  const finish = useCallback((result: CartDoneResult) => {
    keepCartDone(result)
    setDone(result)
  }, [])
  return { done, again, finish }
}

/**
 * «Корзина» — пока пусто; лежат курсы — «Оформление заказа» (аудит 15.12.2026); оформлен — итог. Платить
 * не за что (нет даты, резерв, запись) — «Заявка на курс», а не заказ (аудит 28.12.2026, № 4).
 */
export function CartView(props: Props) {
  const store = useCartStore()
  const { done, again, finish } = useCartDone()
  // До пересчёта заявку видно по строкам без запуска, резерв — только по ответу сервера.
  const [paid, setPaid] = useState<boolean | null>(null)
  const application = paid === null ? store.entries.every((entry) => !entry.launch) : !paid
  const adding = useSearchParams().has('add')
  const empty = store.ready && !store.entries.length && !adding
  return (
    <div className={styles.screen}>
      {done ? (
        <PageIntro title={isApplication(done) ? 'Заявка принята' : 'Заказ принят'} />
      ) : empty ? (
        <PageIntro title="Корзина" />
      ) : application && store.ready && !adding ? (
        <PageIntro
          title={store.entries.length > 1 ? 'Заявка на курсы' : 'Заявка на курс'}
          lead="Оставьте контакты — платить сейчас не нужно. Есть вопросы — позвоните, поможем."
        />
      ) : (
        <PageIntro
          title="Оформление заказа"
          lead="Проверьте курс и заполните данные. Есть вопросы — позвоните, поможем оформить."
        />
      )}
      <CartContent {...props} done={done} again={again} finish={finish} setPaid={setPaid} />
    </div>
  )
}

/**
 * Содержимое корзины: курсы из браузера посетителя → пересчёт на сервере → оформление шагами.
 * Если пока курс лежал в корзине, его сняли с сайта, запуск прошёл или появились даты, корзина
 * поправится сама и скажет об этом. После заказа корзина очищается.
 */
function CartContent({
  contact,
  invoiceReady,
  done,
  again,
  finish,
  setPaid,
}: Props & {
  done: CartDoneResult | null
  /** Итог показан повторно: страницу обновили. */
  again: boolean
  finish: (result: CartDoneResult) => void
  setPaid: (paid: boolean) => void
}) {
  const store = useCartStore()
  const { promo, setPromo } = usePromo()
  const restored = useRestore(setPromo)
  // Ссылка ?add=…: курс вот-вот ляжет в корзину — «пусто» не показываем.
  const adding = useSearchParams().has('add')
  const { quote, error, refresh } = useCartQuote(store.entries, store.ready, promo)
  const [notices, setNotices] = useState<string[]>([])
  useAddFromAddress()

  // Неподходящий промокод не запоминаем: ошибку покажем один раз, в следующий визит поля не будет.
  useEffect(() => {
    if (quote?.promo && !quote.promo.ok)
      try {
        localStorage.removeItem(PROMO_KEY)
      } catch {
        // Хранилище недоступно — нечего чистить.
      }
  }, [quote])

  const { move, remove, clear } = store
  useEffect(() => {
    if (!quote?.changes.length) return
    for (const change of quote.changes) {
      if (change.kind === 'gone') remove(change.key)
      else {
        const line = quote.lines.find((item) => item.key === change.to)
        moveCartMemory(change.key, change.to)
        move(change.key, { launch: line?.launchId ?? null })
      }
    }
    setNotices((prev) => [...new Set([...prev, ...quote.changes.map(changeText)])])
  }, [quote, move, remove])

  useEffect(() => {
    if (quote?.lines.length) setPaid(quote.lines.some((line) => isPaidPath(line.path)))
  }, [quote, setPaid])

  const onDone = useCallback(
    (result: CartDoneResult) => {
      finish(result)
      clear()
    },
    [clear, finish],
  )

  if (done) return <CartDone result={done} hours={contact.hours} again={again} />
  // Пока корзина считается — Лайни в углу не показывается (data-checkout="wait"):
  // у пустой корзины своя Лайни, и угловая на полсекунды выскакивала и пряталась (владелец 18.12.2026).
  if (restored.busy)
    return (
      <p className={styles.loading} data-checkout="wait">
        Возвращаем вашу корзину…
      </p>
    )
  if (store.ready && !store.entries.length && !adding)
    return (
      <EmptyState
        mascot="empty-cart"
        scene={<MaterialsScene />}
        text="Корзина пуста. Откройте курс в каталоге и нажмите «Записаться на курс»."
        actions={
          <>
            <ButtonLink href="/courses">Перейти в каталог</ButtonLink>
            <ButtonLink href="/schedule" variant="outline">
              Расписание
            </ButtonLink>
          </>
        }
      />
    )
  if (error)
    return (
      <EmptyState
        text={`${error}. Курсы в корзине сохранены — попробуйте ещё раз.`}
        actions={<ButtonLink href="/cart">Обновить страницу</ButtonLink>}
      />
    )
  if (!store.ready || !quote)
    return (
      <p className={styles.loading} data-checkout="wait">
        Считаем корзину…
      </p>
    )

  const keys = new Set(store.entries.map(cartKey))
  const lines = quote.lines.filter((line) => keys.has(line.key))
  return (
    <>
      {lines.length > 0 && (
        <TrackEvent
          id={lines.map((line) => line.key).join(',')}
          event="begin_checkout"
          value={lines.reduce((sum, line) => sum + (line.price ?? 0), 0) || undefined}
        />
      )}
      {notices.length > 0 && (
        <ul className={styles.notices} role="status">
          {notices.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      )}
      {lines.length > 0 ? (
        <CartForm
          lines={lines}
          cancelDays={quote.cancelDays}
          cardOnline={quote.cardOnline}
          invoiceReady={invoiceReady}
          contact={contact}
          onRefresh={refresh}
          onDone={onDone}
          promo={promo}
          promoState={quote.promo}
          onPromo={setPromo}
          initialBuyer={restored.buyer}
        />
      ) : (
        <p className={styles.loading} data-checkout="wait">
          Считаем корзину…
        </p>
      )}
    </>
  )
}
