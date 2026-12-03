import * as migration_20261203_130055_initial from './20261203_130055_initial'
import * as migration_20261203_135414_launches_courses from './20261203_135414_launches_courses'
import * as migration_20261203_174837_requests_bitrix24 from './20261203_174837_requests_bitrix24'
import * as migration_20261203_193350_orders_invoice from './20261203_193350_orders_invoice'
import * as migration_20261203_200803_seo_redirects from './20261203_200803_seo_redirects'

export const migrations = [
  {
    up: migration_20261203_130055_initial.up,
    down: migration_20261203_130055_initial.down,
    name: '20261203_130055_initial',
  },
  {
    up: migration_20261203_135414_launches_courses.up,
    down: migration_20261203_135414_launches_courses.down,
    name: '20261203_135414_launches_courses',
  },
  {
    up: migration_20261203_174837_requests_bitrix24.up,
    down: migration_20261203_174837_requests_bitrix24.down,
    name: '20261203_174837_requests_bitrix24',
  },
  {
    up: migration_20261203_193350_orders_invoice.up,
    down: migration_20261203_193350_orders_invoice.down,
    name: '20261203_193350_orders_invoice',
  },
  {
    up: migration_20261203_200803_seo_redirects.up,
    down: migration_20261203_200803_seo_redirects.down,
    name: '20261203_200803_seo_redirects',
  },
]
