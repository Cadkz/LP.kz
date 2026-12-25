import {
  Box,
  Calculator,
  FileText,
  Image,
  Layers,
  Lightbulb,
  Map as MapIcon,
  PencilRuler,
  ReceiptText,
  Ruler,
  SearchCheck,
  Share2,
  SlidersHorizontal,
  Table2,
  Workflow,
} from 'lucide-react'
import { type SkillIcon, skillIcons } from '@/domain/skillIcon.mjs'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseSkills.module.css'

const ICONS: Record<SkillIcon, typeof Box> = {
  calc: Calculator,
  check: SearchCheck,
  doc: FileText,
  draw: PencilRuler,
  idea: Lightbulb,
  layers: Layers,
  map: MapIcon,
  model: Box,
  money: ReceiptText,
  network: Workflow,
  picture: Image,
  ruler: Ruler,
  settings: SlidersHorizontal,
  share: Share2,
  table: Table2,
}

/** «Чему научитесь»: карточки со значком по смыслу, в две колонки от 640 px (25.12.2026). */
export function CourseSkills({ items }: { items: string[] }) {
  if (!items.length) return null
  const icons = skillIcons(items)
  return (
    <CourseSection id="skills" title="Чему научитесь">
      <ul className={styles.list}>
        {items.map((item, i) => {
          const Icon = ICONS[icons[i] ?? 'idea']
          return (
            <li key={item} className={styles.item}>
              <span className={styles.icon}>
                <Icon size={20} strokeWidth={1.75} aria-hidden />
              </span>
              {item}
            </li>
          )
        })}
      </ul>
    </CourseSection>
  )
}
