'use client'

import { type MouseEvent, useEffect, useRef, useState } from 'react'
import { Mascot } from '../Mascot/Mascot'
import styles from './AssistantLauncher.module.css'

/** Подсказка «Помочь выбрать курс?» — один раз за посещение, через несколько секунд после входа. */
const HINT_KEY = 'laini-hint-shown'
const HINT_DELAY_MS = 6000
const HINT_SHOW_MS = 7000
/** Сколько длится приземление после закрытия окна (как --duration-laini-hop с запасом). */
const LAND_MS = 900

function hintAlreadyShown() {
  try {
    return window.sessionStorage.getItem(HINT_KEY) === '1'
  } catch {
    return true
  }
}

function rememberHint() {
  try {
    window.sessionStorage.setItem(HINT_KEY, '1')
  } catch {
    // Хранилище закрыто (приватное окно) — подсказка просто покажется ещё раз.
  }
}

type Props = {
  open: boolean
  /** Чат только что часто открывали и закрывали — Лайни сидит недовольная. */
  grumpy: boolean
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * Лайни в правом нижнем углу экрана — кнопка ИИ-консультанта (от 640 px; на телефоне Лайни —
 * голова в шапке). Сидит в гарнитуре, смотрит на страницу и моргает; при наведении моргает сразу
 * и показывает «Спросить Лайни», не двигаясь; при нажатии пружинит. Раз за посещение машет лапой
 * и спрашивает «Помочь выбрать курс?». Если чат дёргают (grumpy) — сидит недовольная.
 * Нажали — Лайни приседает и подпрыгивает, окно вырастает из неё; пока окно открыто, Лайни
 * прячется (окно стоит на её месте), закрыли — приземляется обратно с отскоком.
 * Над полосой с ценой внизу страницы курса и корзины (до 960 px) поднимается выше.
 */
export function AssistantLauncher({ open, grumpy, onClick }: Props) {
  const [hint, setHint] = useState(false)
  // Окно только что закрыли — Лайни возвращается в угол прыжком с отскоком.
  const [landing, setLanding] = useState(false)
  const wasOpen = useRef(open)

  useEffect(() => {
    const before = wasOpen.current
    wasOpen.current = open
    if (!before || open) return
    setLanding(true)
    const timer = setTimeout(() => setLanding(false), LAND_MS)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (open || hintAlreadyShown()) return
    let hide: ReturnType<typeof setTimeout> | undefined
    const show = setTimeout(() => {
      // На оформлении заказа курс уже выбран, а подсказка закрыла бы согласие.
      if (document.querySelector('form[data-checkout]')) return
      rememberHint()
      setHint(true)
      hide = setTimeout(() => setHint(false), HINT_SHOW_MS)
    }, HINT_DELAY_MS)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [open])

  const waving = hint && !open && !grumpy
  return (
    <button
      type="button"
      className={styles.launcher}
      data-open={open}
      data-landing={landing}
      data-hint={waving}
      data-grumpy={grumpy}
      aria-label="Спросить Лайни — ИИ-консультант учебного центра"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={(event) => {
        setHint(false)
        onClick(event)
      }}
    >
      <span className={styles.bubble} aria-hidden="true">
        {grumpy ? 'Я никуда не убегаю' : hint ? 'Помочь выбрать курс?' : 'Спросить Лайни'}
      </span>
      <span className={styles.fox}>
        <Mascot pose="idle" size="launcher" eager stage={false} className={styles.rest} />
        <Mascot
          pose="greeting"
          size="launcher"
          hover={false}
          stage={false}
          className={styles.wave}
        />
        <Mascot pose="sly" size="launcher" hover={false} stage={false} className={styles.grumpy} />
      </span>
    </button>
  )
}
