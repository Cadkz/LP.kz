// @ts-check

/**
 * Самое недорогое место в группах с открытой записью — «от … за человека» на странице «Компаниям». Цена
 * та же, что в расписании и на странице курса; открытых групп с ценой нет — null.
 * @param {{ state: string, listPrice: number | null }[]} launches
 */
export function cheapestSeat(launches) {
  const prices = launches.flatMap((launch) =>
    launch.state === 'sale' && launch.listPrice ? [launch.listPrice] : [],
  )
  return prices.length ? Math.min(...prices) : null
}
