'use client'

import { switchTheme, type ThemeFx } from '@/lib/themeSwitch'
import { Button } from '../Button/Button'
import styles from './ThemeFxDemo.module.css'

const VARIANTS: { fx: ThemeFx; title: string; text: string }[] = [
  {
    fx: 'circle',
    title: '1. Круг от кнопки',
    text: 'Новая тема расходится кругом из точки нажатия, как в Telegram. Чёткий край.',
  },
  {
    fx: 'soft',
    title: '2. Мягкий круг',
    text: 'Тот же круг, но край размыт: тема как будто растекается по странице.',
  },
  {
    fx: 'diagonal',
    title: '3. Косая шторка',
    text: 'Тема заезжает слева направо с наклонным краем — перекликается с росчерком логотипа.',
  },
  {
    fx: 'blinds',
    title: '4. Жалюзи',
    text: 'Страница перелистывается горизонтальными полосами, все полосы сразу.',
  },
]

/** Карточки вариантов: каждая кнопка переключает тему своим эффектом от себя. */
export function ThemeFxDemo() {
  return (
    <ul className={styles.list}>
      {VARIANTS.map((variant) => (
        <li key={variant.fx} className={styles.card}>
          <h2 className={styles.title}>{variant.title}</h2>
          <p className={styles.text}>{variant.text}</p>
          <Button size="sm" onClick={(event) => switchTheme(variant.fx, event.currentTarget)}>
            Попробовать
          </Button>
        </li>
      ))}
    </ul>
  )
}
