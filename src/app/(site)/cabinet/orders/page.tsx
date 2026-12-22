import type { Metadata } from 'next'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetOrders } from '@/components/CabinetOrders/CabinetOrders'
import { loadOrders } from '@/lib/cabinet/orders'
import { requireViewer } from '@/lib/cabinet/viewer'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Мои заказы',
  robots: { index: false, follow: false },
}

/** Заказы покупателя: только на почту, с которой он вошёл. */
export default async function CabinetOrdersPage() {
  const viewer = await requireViewer()
  const { orders, bonus } = await loadOrders(await cms(), viewer)
  return (
    <CabinetFrame viewer={viewer} active="orders">
      <CabinetOrders orders={orders} bonus={bonus} />
    </CabinetFrame>
  )
}
