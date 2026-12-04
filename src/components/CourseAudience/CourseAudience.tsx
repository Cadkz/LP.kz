import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseAudience.module.css'

/** «Для кого»: 2–3 карточки «кто вы — что даст курс». */
export function CourseAudience({ items }: { items: { title: string; text: string }[] }) {
  if (!items.length) return null
  return (
    <CourseSection id="audience" title="Для кого">
      <ul className={styles.grid}>
        {items.map((item) => (
          <li key={item.title} className={styles.card}>
            <h3 className={styles.title}>{item.title}</h3>
            {item.text && <p className={styles.text}>{item.text}</p>}
          </li>
        ))}
      </ul>
    </CourseSection>
  )
}
