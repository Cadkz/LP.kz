// @ts-check

/**
 * Самое недорогое место в группах с открытой записью — «от … за человека» на странице «Компаниям». Цена
 * та же, что в расписании и на странице курса; открытых групп с ценой нет — null. Семинары на два дня не
 * считаем: по их цене компания решила бы, что столько стоит курс.
 * @param {{ state: string, listPrice: number | null, course: { title: string } | null }[]} launches
 */
export function cheapestSeat(launches) {
  const prices = launches.flatMap((launch) =>
    launch.state === 'sale' && launch.listPrice && !/семинар/iu.test(launch.course?.title ?? '')
      ? [launch.listPrice]
      : [],
  )
  return prices.length ? Math.min(...prices) : null
}
