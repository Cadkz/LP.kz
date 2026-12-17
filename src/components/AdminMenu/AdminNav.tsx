import type { ServerProps } from 'payload'
import { ADMIN_MAIN, ADMIN_MORE, adminSections } from '@/lib/adminMenu'
import { AdminMenu } from './AdminMenu'

/** Своё меню админки вместо списка таблиц: разделы — src/lib/adminMenu.ts, по роли вошедшего. */
export function AdminNav({ user }: ServerProps) {
  const role = (user as { role?: string } | null | undefined)?.role
  return <AdminMenu main={adminSections(ADMIN_MAIN, role)} more={adminSections(ADMIN_MORE, role)} />
}
