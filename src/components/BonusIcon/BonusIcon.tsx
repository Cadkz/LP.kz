import Image from 'next/image'
import bonus from '../../../public/images/brand/bonus.svg'
import styles from './BonusIcon.module.css'

/**
 * Фирменный значок бонусов (15.12.2026): золотая монета с Лайни. Ставится рядом с суммой бонусов
 * везде, где она есть, — чтобы бонусы узнавались с одного взгляда.
 */
export function BonusIcon() {
  return <Image src={bonus} alt="" width={24} height={24} className={styles.icon} />
}
