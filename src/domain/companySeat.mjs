// @ts-check

/**
 * Самое недорогое место в группах с открытой записью — «от … за человека» на странице «Компаниям». Цена
 * для организации — без наценки рассрочки, как в корзине и в счёте (аудит 28.12.2026, № 16); открытых
 * групп с ценой нет — null. Семинары на два дня не считаем: по их цене компания решила бы, что столько
 * стоит курс.
 * @param {{ state: string, companyPrice: number | null, course: { title: string } | null }[]} launches
 */
export function cheapestSeat(launches) {
  const prices = launches.flatMap((launch) =>
    launch.state === 'sale' && launch.companyPrice && !/семинар/iu.test(launch.course?.title ?? '')
      ? [launch.companyPrice]
      : [],
  )
  return prices.length ? Math.min(...prices) : null
}
