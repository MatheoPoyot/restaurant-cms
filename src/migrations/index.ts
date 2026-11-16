import * as migration_20261116_111509_initial from './20261116_111509_initial';

export const migrations = [
  {
    up: migration_20261116_111509_initial.up,
    down: migration_20261116_111509_initial.down,
    name: '20261116_111509_initial'
  },
];
