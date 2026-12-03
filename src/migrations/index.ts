import * as migration_20261203_130055_initial from './20261203_130055_initial'

export const migrations = [
  {
    up: migration_20261203_130055_initial.up,
    down: migration_20261203_130055_initial.down,
    name: '20261203_130055_initial',
  },
]
