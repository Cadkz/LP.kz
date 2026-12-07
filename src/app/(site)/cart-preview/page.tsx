import type { Metadata } from 'next'
import { CartPreviewView } from '@/components/CartPreviewView/CartPreviewView'
import { getCartPreview } from '@/lib/cartPreview'

export const metadata: Metadata = {
  title: 'Корзина — показ',
  // Временная страница для согласования вида корзины — не для поиска.
  robots: { index: false, follow: false },
}

/** Показ корзины владельцу: настоящие курсы, по одному на каждый путь. Удалить после согласования. */
export default async function CartPreviewPage() {
  return <CartPreviewView items={await getCartPreview()} />
}
