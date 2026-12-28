import type { Step } from '@/lib/coursePage'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseSteps.module.css'
import { StepText } from './StepText'

/** «Как проходит обучение»: общие пункты из «Страница курса — общие блоки», текст — про выбранную группу. */
export function CourseSteps({ steps }: { steps: Step[] }) {
  if (!steps.length) return null
  return (
    <CourseSection id="how" title="Как проходит обучение">
      <ol className={styles.list}>
        {steps.map((step) => (
          <li key={step.title} className={styles.item}>
            <h3 className={styles.title}>{step.title}</h3>
            <p className={styles.text}>
              <StepText step={step} />
            </p>
          </li>
        ))}
      </ol>
    </CourseSection>
  )
}
