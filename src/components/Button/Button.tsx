import Link from 'next/link'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Button.module.css'

type Variant = 'primary' | 'outline' | 'accent' | 'light' | 'ghostDark' | 'text'
type Size = 'md' | 'sm' | 'lg'
type Common = { variant?: Variant; size?: Size; block?: boolean; children: ReactNode }

function classes(
  { variant = 'primary', size = 'md', block }: Omit<Common, 'children'>,
  extra?: string,
) {
  return [styles.button, styles[variant], styles[size], block && styles.block, extra]
    .filter(Boolean)
    .join(' ')
}

/** Кнопка действия. Варианты: primary (красная), outline (белая с рамкой), accent (белая с красным текстом, при наведении красная: много одинаковых кнопок подряд), light (белая на тёмном), ghostDark (полупрозрачная на тёмном), text (ссылка-кнопка). */
export function Button({
  variant,
  size,
  block,
  className,
  type = 'button',
  ...rest
}: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={classes({ variant, size, block }, className)} {...rest} />
}

/** То же оформление для ссылки. Внешние адреса открываются обычной ссылкой в новой вкладке, файлы (download) — скачиваются. */
export function ButtonLink({
  href,
  variant,
  size,
  block,
  className,
  children,
  external,
  download,
  scroll,
}: Common & {
  href: string
  className?: string
  external?: boolean
  download?: boolean
  /** false — страница после перехода не прыгает наверх («Показать ещё»). */
  scroll?: boolean
}) {
  const cls = classes({ variant, size, block }, className)
  if (download)
    return (
      <a href={href} className={cls} download>
        {children}
      </a>
    )
  if (external || href.startsWith('http'))
    return (
      <a href={href} className={cls} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  return (
    <Link href={href} className={cls} scroll={scroll}>
      {children}
    </Link>
  )
}
