import { Check, Phone } from 'lucide-react'
import { ButtonLink } from '../Button/Button'
import { Container } from '../Container/Container'
import styles from './HomeCorporate.module.css'

type Props = {
  title: string
  text: string
  points: string[]
  /** Мобильный номер центра («Позвоните …»); нет — строки со звонком нет. */
  phone: { label: string; href: string } | null
}

/**
 * «Обучение сотрудников» на главной: бежевый баннер — заголовок, текст и пункты слева, справа
 * карточка с заявкой (форма /request?kind=corporate) и телефоном. Тексты — админка «Главная страница».
 */
export function HomeCorporate({ title, text, points, phone }: Props) {
  return (
    <section className={styles.section} aria-labelledby="corporate">
      <Container className={styles.inner}>
        <div className={styles.text} data-reveal="">
          <h2 id="corporate" className={styles.title}>
            {title}
          </h2>
          <p className={styles.lead}>{text}</p>
          <ul className={styles.points}>
            {points.map((point) => (
              <li key={point} className={styles.point}>
                <Check size={20} strokeWidth={1.75} aria-hidden="true" className={styles.check} />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.action} data-reveal="">
          <p className={styles.actionText}>
            Напишите, сколько человек и каким программам нужно обучить — менеджер свяжется,
            согласует даты, формат и стоимость.
          </p>
          <ButtonLink href="/request?kind=corporate" block>
            Оставить заявку
          </ButtonLink>
          {phone && (
            <a href={phone.href} className={styles.phone}>
              <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
              {phone.label}
            </a>
          )}
        </div>
      </Container>
    </section>
  )
}
