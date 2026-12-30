import { Check, Phone } from 'lucide-react'
import { ButtonLink } from '../Button/Button'
import { ClientsLine } from '../Clients/Clients'
import { Container } from '../Container/Container'
import { TeamScene } from '../graphics/TeamScene'
import styles from './HomeCorporate.module.css'

type Props = {
  title: string
  text: string
  points: string[]
  clients: string[]
  /** Мобильный номер центра («Позвоните …»); нет — строки со звонком нет. */
  phone: { label: string; href: string } | null
}

/**
 * «Обучение сотрудников» на главной: тёмный блок — заголовок, текст и пункты слева, справа
 * заявка (форма внизу страницы «Компаниям»), ссылка на саму страницу и телефон. Тексты — админка «Главная страница».
 */
export function HomeCorporate({ title, text, points, clients, phone }: Props) {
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
          <ClientsLine clients={clients} dark />
        </div>
        <div className={styles.action} data-reveal="">
          <div className={styles.scene}>
            <TeamScene dark />
          </div>
          <p className={styles.actionText}>
            Напишите, сколько человек и каким программам учить. Менеджер предложит даты и посчитает
            стоимость.
          </p>
          <ButtonLink href="/companies#request" block>
            Оставить заявку
          </ButtonLink>
          <ButtonLink href="/companies" variant="ghostDark" block>
            Подробнее об обучении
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
