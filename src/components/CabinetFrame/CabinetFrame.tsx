import type { ReactNode } from 'react'
import type { Viewer } from '@/lib/cabinet/viewer'
import { CabinetNav, type CabinetSection } from '../CabinetNav/CabinetNav'
import { Container } from '../Container/Container'
import { PageShell } from '../PageShell/PageShell'
import styles from './CabinetFrame.module.css'

const who = ({ subject }: Viewer) =>
  subject.kind === 'email' ? subject.email : subject.kind === 'member' ? 'без почты' : 'пример'

/** Рамка страниц кабинета: разделы, выход, а у сотрудника — полоса «вы смотрите как ученик». */
export function CabinetFrame({
  viewer,
  active,
  orders,
  children,
}: {
  viewer: Viewer
  active: CabinetSection
  orders: boolean
  children: ReactNode
}) {
  return (
    <>
      {viewer.preview && (
        <div className={styles.preview} role="status">
          <Container className={styles.row}>
            <p>
              {viewer.subject.kind === 'example'
                ? 'Это пример кабинета: курсы выдуманы, ссылки никуда не ведут.'
                : `Вы смотрите кабинет как ученик: ${who(viewer)}. Изменить здесь ничего нельзя.`}
            </p>
            {/* Обычная ссылка: адрес снимает cookie просмотра, заранее его открывать нельзя. */}
            <a href="/api/admin/cabinet/view?end=1">Закончить просмотр</a>
          </Container>
        </div>
      )}
      <PageShell>
        <CabinetNav
          active={active}
          email={viewer.subject.kind === 'email' ? viewer.subject.email : null}
          exit={!viewer.preview}
          orders={orders}
        />
        {children}
      </PageShell>
    </>
  )
}
