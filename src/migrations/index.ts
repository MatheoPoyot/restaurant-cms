import * as migration_20261116_142132_initial from './20261116_142132_initial';

export const migrations = [
  {
    up: migration_20261116_142132_initial.up,
    down: migration_20261116_142132_initial.down,
    name: '20261116_142132_initial'
  },
];
