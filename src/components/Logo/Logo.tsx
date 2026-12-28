import Image from 'next/image'
import Link from 'next/link'
import red from '../../../public/images/brand/lp-logo-red.png'
import white from '../../../public/images/brand/lp-logo-white.png'
import styles from './Logo.module.css'

/**
 * Логотип «Line Практик, Учебный центр», ведёт на главную. red — шапка, white — тёмный подвал.
 * Пока растровый (brand/, 1582 × 756); векторный SVG запрошен у владельца.
 */
export function Logo({ tone = 'red' }: { tone?: 'red' | 'white' }) {
  return (
    <Link
      href="/"
      className={`${tone === 'red' ? styles.header : styles.footer} touch-zone`}
      aria-label="Учебный центр «Лайн-Практик» — на главную"
    >
      <Image src={tone === 'red' ? red : white} alt="" priority={tone === 'red'} sizes="120px" />
    </Link>
  )
}
