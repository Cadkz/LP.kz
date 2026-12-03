import * as migration_20261203_130055_initial from './20261203_130055_initial'
import * as migration_20261203_135414_launches_courses from './20261203_135414_launches_courses'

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
]
