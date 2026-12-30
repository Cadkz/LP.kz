import Image from 'next/image'
import Link from 'next/link'
import red from '../../../public/images/brand/lp-logo-red.png'
import white from '../../../public/images/brand/lp-logo-white.png'
import styles from './Logo.module.css'

/**
 * Логотип «Line Практик, Учебный центр», ведёт на главную. red — шапка (в тёмной теме —
 * белый: красный на тёмном плохо виден), white — тёмный подвал. Какой показать, решает CSS до первого кадра.
 * Пока растровый (brand/, 1582 × 756); векторный SVG запрошен у владельца.
 */
export function Logo({ tone = 'red' }: { tone?: 'red' | 'white' }) {
  return (
    <Link
      href="/"
      className={`${tone === 'red' ? styles.header : styles.footer} touch-zone`}
      aria-label="Учебный центр «Лайн-Практик» — на главную"
    >
      {tone === 'red' && <Image src={red} alt="" className={styles.light} priority sizes="120px" />}
      <Image
        src={white}
        alt=""
        className={tone === 'red' ? styles.dark : undefined}
        loading={tone === 'red' ? 'eager' : 'lazy'}
        sizes="120px"
      />
    </Link>
  )
}
