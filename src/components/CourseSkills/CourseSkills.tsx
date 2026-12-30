import { SKILL_SIGNS } from '@/domain/signNames.mjs'
import { skillIcons } from '@/domain/skillIcon.mjs'
import { CourseSection } from '../CourseSection/CourseSection'
import { Sign } from '../graphics/Sign'
import styles from './CourseSkills.module.css'

/** «Чему научитесь»: карточки с фирменной пиктограммой по смыслу, в две колонки от 640 px (25 и 30.12.2026). */
export function CourseSkills({ items }: { items: string[] }) {
  if (!items.length) return null
  const icons = skillIcons(items)
  return (
    <CourseSection id="skills" title="Чему научитесь">
      <ul className={styles.list}>
        {items.map((item, i) => (
          <li key={item} className={styles.item}>
            <Sign name={SKILL_SIGNS[icons[i] ?? 'idea']} />
            {item}
          </li>
        ))}
      </ul>
    </CourseSection>
  )
}
