import * as migration_20261116_142132_initial from './20261116_142132_initial';
import * as migration_20261118_082058_service_statuses from './20261118_082058_service_statuses';
import * as migration_20261118_084507_waitlist from './20261118_084507_waitlist';

export const migrations = [
  {
    up: migration_20261116_142132_initial.up,
    down: migration_20261116_142132_initial.down,
    name: '20261116_142132_initial',
  },
  {
    up: migration_20261118_082058_service_statuses.up,
    down: migration_20261118_082058_service_statuses.down,
    name: '20261118_082058_service_statuses',
  },
  {
    up: migration_20261118_084507_waitlist.up,
    down: migration_20261118_084507_waitlist.down,
    name: '20261118_084507_waitlist'
  },
];
