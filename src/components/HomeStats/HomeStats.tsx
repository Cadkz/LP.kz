import type { HomeStat } from '@/lib/homePage'
import { Container } from '../Container/Container'
import g from '../graphics/Graphic.module.css'
import styles from './HomeStats.module.css'

/**
 * Цифры центра: тёмная полоса на инженерной сетке под первым экраном (владелец 18.12.2026 вернул её
 * вместо светлой строки), крупные числа без счётчика «с нуля». Телефон — 2 × 2, от 960 px — в ряд.
 */
export function HomeStats({ stats }: { stats: HomeStat[] }) {
  if (!stats.length) return null
  return (
    <section className={styles.section} aria-labelledby="home-stats-title">
      <Container>
        <div className={styles.band} data-reveal="">
          <h2 id="home-stats-title" className="visually-hidden">
            Лайн-Практик в цифрах
          </h2>
          <ul className={`${styles.list} ${g.onDark}`}>
            {stats.map((stat) => (
              <li key={`${stat.value}-${stat.label}`} className={`${styles.item} ${g.node}`}>
                <span className={styles.value}>{stat.value}</span>
                <span className={styles.label}>{stat.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}
