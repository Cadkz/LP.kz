import type { ReactNode } from 'react'
import { firstName } from '@/domain/student.mjs'
import { cabinetSections } from '@/lib/cabinet/sections'
import { cabinetTesting, type Viewer } from '@/lib/cabinet/viewer'
import { CabinetNameSync } from '../CabinetNameSync/CabinetNameSync'
import { CabinetNav, type CabinetSection } from '../CabinetNav/CabinetNav'
import { Container } from '../Container/Container'
import { PageShell } from '../PageShell/PageShell'
import styles from './CabinetFrame.module.css'

/** Имя ученика в примере кабинета — то же, что в профиле примера. */
export const EXAMPLE_NAME = 'Иванова Айгуль Сериковна'

const who = ({ subject }: Viewer) =>
  subject.kind === 'email' ? subject.email : subject.kind === 'member' ? 'без почты' : 'пример'

/**
 * Рамка страниц кабинета (18.12.2026): слева колонка с именем и разделами, справа страница. У
 * сотрудника сверху — полоса «вы смотрите как ученик».
 */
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
        <CabinetNameSync
          name={firstName(viewer.student.name)}
          photo={viewer.student.avatar ?? null}
        />
      )}
      <PageShell>
        <div className={styles.layout}>
          <CabinetNav
            active={active}
            name={viewer.student?.name ?? (viewer.subject.kind === 'example' ? EXAMPLE_NAME : null)}
            photo={viewer.student?.avatar ?? null}
            email={viewer.subject.kind === 'email' ? viewer.subject.email : null}
            exit={!viewer.preview}
            {...sections}
          />
          <div className={styles.content}>{children}</div>
        </div>
      </PageShell>
    </>
  )
}
