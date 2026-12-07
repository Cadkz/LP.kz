import { bookingFee, installmentPlan } from '@/domain/cart.mjs'
import type { CartLine } from '@/lib/cartPreview'
import { CartForm } from '../CartForm/CartForm'
import { EmptyState } from '../EmptyState/EmptyState'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { PricePeek } from '../PricePeek/PricePeek'
import styles from './CartPreviewView.module.css'

type Props = { items: { line: CartLine; seats: number }[] }

/**
 * Показ корзины владельцу (/cart-preview, закрыта от поиска): настоящие курсы сайта, по одному на
 * каждый путь, и как курс попадает в корзину со страницы курса. После согласования страница
 * уходит, а блоки становятся настоящей корзиной /cart.
 */
export function CartPreviewView({ items }: Props) {
  const sample = items.find((item) => item.line.installment)?.line ?? items[0]?.line
  const plan =
    sample?.price && sample.installment
      ? installmentPlan(sample.price, 1, sample.installment)
      : null
  return (
    <PageShell>
      <p className={styles.banner}>
        Показ корзины. Курсы настоящие, с сайта; «Оплата сразу» и «После подтверждения» назначены
        для примера — в админке это будет галочка у курса. Места, слушателей, покупателя и способ
        оплаты можно менять, заказ не отправляется.
      </p>
      <PageIntro
        title="Корзина"
        lead="Проверьте курсы и места, укажите покупателя и слушателей. У каждого курса написано, что будет дальше: оплата сразу, после подтверждения менеджера, резерв или заявка."
      />
      {items.length > 0 ? (
        <CartForm items={items} preview />
      ) : (
        <EmptyState text="На сайте пока нет курсов с датами — показывать нечего." />
      )}
      {sample?.price && (
        <section className={styles.how} aria-labelledby="how">
          <div className={styles.howText}>
            <h2 id="how" className={styles.howTitle}>
              Как курс попадает в корзину
            </h2>
            <p>
              На странице курса в «Условиях обучения» вместо цены — кнопка «Узнать цену». Нажали —
              цена открывается сразу, без формы и телефона, а рядом — сколько стоит бронь места.
              Ниже — «В корзину». В каталоге, расписании и на главной цены нет.
            </p>
            <p>
              Сайт считает по каждому курсу: сколько человек открыли страницу, сколько нажали
              «Узнать цену» и сколько положили курс в корзину. Цифры будут в админке у курса.
            </p>
            <p>
              В шапке рядом с WhatsApp появится значок корзины с числом курсов. Корзина хранится в
              браузере посетителя, вход и регистрация не нужны.
            </p>
          </div>
          <div className={styles.demo}>
            <p className={styles.demoTitle}>{sample.title}</p>
            <PricePeek
              price={sample.price}
              monthly={plan?.monthly ?? null}
              months={plan?.months ?? null}
              booking={bookingFee(sample.price)}
              cartHref="#top"
            />
          </div>
        </section>
      )}
    </PageShell>
  )
}
