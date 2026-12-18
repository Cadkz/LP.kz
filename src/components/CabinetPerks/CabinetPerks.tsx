import { Award, CirclePlay, ReceiptText, Video } from 'lucide-react'
import styles from './CabinetPerks.module.css'

const PERKS = [
  {
    Icon: Video,
    title: 'Занятия в Zoom',
    text: 'Ссылка на каждое занятие — здесь, искать в переписке не нужно.',
  },
  {
    Icon: CirclePlay,
    title: 'Записи уроков',
    text: 'Пропустили занятие — посмотрите запись. Записи открыты ещё год после курса.',
  },
  {
    Icon: Award,
    title: 'Сертификат в PDF',
    text: 'Появится после курса, скачать можно в любое время.',
  },
  {
    Icon: ReceiptText,
    title: 'Заказы и бонусы',
    text: 'Сколько оплачено и сколько осталось, счёт и бонусы за оплату.',
  },
]

/** Что даёт личный кабинет — рядом с формой входа. */
export function CabinetPerks() {
  return (
    <ul className={styles.perks}>
      {PERKS.map(({ Icon, title, text }) => (
        <li key={title} className={styles.perk}>
          <span className={styles.icon}>
            <Icon size={24} strokeWidth={1.75} aria-hidden />
          </span>
          <span>
            <span className={styles.title}>{title}</span>
            <span className={styles.text}>{text}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
