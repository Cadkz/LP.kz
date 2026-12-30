import { ClassroomScene } from '../graphics/ClassroomScene'
import { OnlineScene } from '../graphics/OnlineScene'
import styles from './CenterFormats.module.css'

const FORMATS = [
  {
    title: 'Онлайн',
    text: 'Тренер показывает на своём экране, вы повторяете на своём и сразу задаёте вопросы.',
    Scene: OnlineScene,
  },
  {
    title: 'Очно',
    text: 'Занимаетесь за нашим компьютером, тренер рядом: подойдёт и поможет.',
    Scene: ClassroomScene,
  },
]

/** «Где проходят занятия» на «О центре» (30.12.2026): две согласованные иллюстрации — онлайн и очно. */
export function CenterFormats() {
  return (
    <ul className={styles.list} aria-label="Где проходят занятия">
      {FORMATS.map(({ title, text, Scene }) => (
        <li key={title} className={styles.item}>
          <div className={styles.scene}>
            <Scene />
          </div>
          <div>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.text}>{text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
