'use client'

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  CART_MAX_LINES,
  CART_OLD_KEY,
  CART_STORAGE_KEY,
  type CartEntry,
  cartKey,
  normalizeCart,
  savedCart,
} from '@/domain/cart.mjs'
import { forgetCartDone } from '@/lib/cartOrders'

type CartStore = {
  entries: CartEntry[]
  /** Корзина прочитана из браузера (до этого значок и кнопки не знают, что в ней). */
  ready: boolean
  /** Положить курс; уже лежит — ничего не меняет. false — корзина полна. */
  add: (entry: CartEntry) => boolean
  remove: (key: string) => void
  /** Вернуть убранную строку на прежнее место. */
  restore: (entry: CartEntry, index: number) => void
  update: (key: string, patch: Partial<CartEntry>) => void
  /** Строка поменяла запуск (прошёл, отменили, появились даты): ключ меняется, выбор остаётся. */
  move: (key: string, to: { launch: number | null }) => void
  clear: () => void
}

const Context = createContext<CartStore | null>(null)

function read(): CartEntry[] {
  try {
    return savedCart(localStorage.getItem(CART_STORAGE_KEY), localStorage.getItem(CART_OLD_KEY))
  } catch {
    return []
  }
}

function write(entries: CartEntry[]) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // Хранилище закрыто (приватный режим): корзина живёт до закрытия вкладки.
  }
}

/**
 * Корзина в браузере посетителя (как на cad.kz): без входа и регистрации, только адрес курса,
 * запуск, места и «полностью / бронь». Цены здесь нет — её каждый раз считает сервер. Другие
 * вкладки узнают об изменениях сразу (событие storage).
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<CartEntry[]>([])
  const [ready, setReady] = useState(false)
  // Последнее состояние для действий: они одни на всё время жизни страницы (не меняются при
  // каждом изменении корзины), поэтому их можно спокойно класть в зависимости эффектов.
  const current = useRef<CartEntry[]>([])

  useEffect(() => {
    current.current = read()
    setEntries(current.current)
    setReady(true)
    // Открыта другая страница — из корзины человек ушёл, итог прошлого заказа больше не нужен.
    if (window.location.pathname !== '/cart') forgetCartDone()
    const sync = (event: StorageEvent) => {
      if (event.key !== CART_STORAGE_KEY) return
      current.current = read()
      setEntries(current.current)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const actions = useMemo(() => {
    function change(next: (list: CartEntry[]) => CartEntry[]) {
      const value = normalizeCart(next(current.current))
      current.current = value
      write(value)
      setEntries(value)
    }
    const same = (key: string) => (item: CartEntry) => cartKey(item) === key
    return {
      add(entry: CartEntry) {
        if (current.current.some(same(cartKey(entry)))) return true
        if (current.current.length >= CART_MAX_LINES) return false
        change((list) => [...list, entry])
        return true
      },
      remove: (key: string) => change((list) => list.filter((item) => !same(key)(item))),
      restore: (entry: CartEntry, index: number) =>
        change((list) => {
          const next = list.filter((item) => !same(cartKey(entry))(item))
          next.splice(Math.min(index, next.length), 0, entry)
          return next
        }),
      update: (key: string, patch: Partial<CartEntry>) =>
        change((list) => list.map((item) => (same(key)(item) ? { ...item, ...patch } : item))),
      move: (key: string, to: { launch: number | null }) =>
        change((list) =>
          list.map((item) => (same(key)(item) ? { ...item, launch: to.launch } : item)),
        ),
      clear: () => change(() => []),
    }
  }, [])

  const store = useMemo<CartStore>(
    () => ({ entries, ready, ...actions }),
    [entries, ready, actions],
  )
  return <Context.Provider value={store}>{children}</Context.Provider>
}

export function useCartStore() {
  const store = useContext(Context)
  if (!store) throw new Error('Нужен CartProvider')
  return store
}
