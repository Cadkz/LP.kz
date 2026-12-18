import type { ReactNode } from 'react'
import { firstName } from '@/domain/student.mjs'
import { cabinetSections } from '@/lib/cabinet/sections'
import { cabinetTesting, type Viewer } from '@/lib/cabinet/viewer'
import { CabinetNameSync } from '../CabinetNameSync/CabinetNameSync'
import { CabinetNav, type CabinetSection } from '../CabinetNav/CabinetNav'
import { Container } from '../Container/Container'
import { PageShell } from '../PageShell/PageShell'
import styles from './CabinetFrame.module.css'

const who = ({ subject }: Viewer) =>
  subject.kind === 'email' ? subject.email : subject.kind === 'member' ? 'без почты' : 'пример'

/** Рамка страниц кабинета: разделы, выход, а у сотрудника — полоса «вы смотрите как ученик». */
export async function CabinetFrame({
  viewer,
  active,
  children,
}: {
  viewer: Viewer
  active: CabinetSection | null
  children: ReactNode
}) {
  const [sections, testing] = await Promise.all([cabinetSections(viewer), cabinetTesting()])
  return (
    <>
      {testing && !viewer.preview && (
        <div className={styles.preview} role="status">
          <Container className={styles.row}>
            <p>Проверка: кабинет выключен, его видите только вы, пока открыта админка.</p>
            <a href="/admin/globals/cabinet-settings">В админку</a>
          </Container>
        </div>
      )}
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
      {!viewer.preview && viewer.student && (
        <CabinetNameSync name={firstName(viewer.student.name)} />
      )}
      <PageShell>
        <CabinetNav
          active={active}
          email={viewer.subject.kind === 'email' ? viewer.subject.email : null}
          exit={!viewer.preview}
          {...sections}
        />
        {children}
      </PageShell>
    </>
  )
}
