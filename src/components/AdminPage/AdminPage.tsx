import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'
import { requireLogin } from '@/lib/adminGate'
import styles from './AdminPage.module.css'

type Props = AdminViewServerProps & {
  title: string
  /** Открыта и менеджеру. */
  manager?: boolean
  children: (ctx: Ctx) => ReactNode
}
type Ctx = { payload: AdminViewServerProps['initPageResult']['req']['payload'] }

/**
 * Своя страница админки (как на cad.kz): только после входа, администратору и редактору (`manager` — и менеджеру),
 * в оформлении самой админки — с её меню и шапкой.
 */
export function AdminPage(props: Props) {
  const { initPageResult, params, searchParams, title, manager = false, children } = props
  const { req, visibleEntities, permissions, locale } = initPageResult
  requireLogin(req)
  const { payload, user, i18n } = req
  const allowed =
    user?.role === 'admin' || user?.role === 'editor' || (manager && user?.role === 'manager')
  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <div className={styles.root}>
        <h1 className={styles.title}>{title}</h1>
        {allowed ? children({ payload }) : <p>Эта страница доступна администратору и редактору.</p>}
      </div>
    </DefaultTemplate>
  )
}

export { styles as adminPageStyles }
