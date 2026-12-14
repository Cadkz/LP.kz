import Script from 'next/script'
import { counterId } from '@/domain/analytics.mjs'
import { cms } from '@/lib/payload'

/**
 * Счётчики аналитики (GROWTH 4): номера — в админке «Сводка, напоминания, аналитика». Скрипты
 * грузятся после того, как страница стала интерактивной (не мешают скорости первого экрана).
 * Номер не вписан — счётчика нет. События шлёт src/lib/analytics.ts.
 */
export async function Analytics() {
  let ids = { metrika: '', ga4: '', meta: '' }
  try {
    const payload = await cms()
    const doc = await payload.findGlobal({
      slug: 'sales-settings',
      depth: 0,
      overrideAccess: true,
    })
    ids = {
      metrika: counterId('metrika', doc.analytics?.metrika),
      ga4: counterId('ga4', doc.analytics?.ga4),
      meta: counterId('meta', doc.analytics?.meta),
    }
  } catch {
    return null
  }
  return (
    <>
      {ids.metrika && (
        <Script id="lp-metrika" strategy="afterInteractive">
          {`window.__lpMetrika="${ids.metrika}";(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${ids.metrika},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true,ecommerce:"dataLayer"});`}
        </Script>
      )}
      {ids.ga4 && (
        <>
          <Script
            id="lp-ga4-src"
            src={`https://www.googletagmanager.com/gtag/js?id=${ids.ga4}`}
            strategy="afterInteractive"
          />
          <Script id="lp-ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","${ids.ga4}");`}
          </Script>
        </>
      )}
      {ids.meta && (
        <Script id="lp-meta" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","${ids.meta}");fbq("track","PageView");`}
        </Script>
      )}
    </>
  )
}
