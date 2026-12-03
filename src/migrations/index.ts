import * as migration_20261116_142132_initial from './20261116_142132_initial';
import * as migration_20261118_082058_service_statuses from './20261118_082058_service_statuses';
import * as migration_20261118_084507_waitlist from './20261118_084507_waitlist';
import * as migration_20261118_092511_live_preview_autosave from './20261118_092511_live_preview_autosave';
import * as migration_20261118_093550_site_themes from './20261118_093550_site_themes';
import * as migration_20261202_115236_trattoria_theme from './20261202_115236_trattoria_theme';
import * as migration_20261203_090417_pages_show_on_booking from './20261203_090417_pages_show_on_booking';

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
    name: '20261118_084507_waitlist',
  },
  {
    up: migration_20261118_092511_live_preview_autosave.up,
    down: migration_20261118_092511_live_preview_autosave.down,
    name: '20261118_092511_live_preview_autosave',
  },
  {
    up: migration_20261118_093550_site_themes.up,
    down: migration_20261118_093550_site_themes.down,
    name: '20261118_093550_site_themes',
  },
  {
    up: migration_20261202_115236_trattoria_theme.up,
    down: migration_20261202_115236_trattoria_theme.down,
    name: '20261202_115236_trattoria_theme',
  },
  {
    up: migration_20261203_090417_pages_show_on_booking.up,
    down: migration_20261203_090417_pages_show_on_booking.down,
    name: '20261203_090417_pages_show_on_booking'
  },
];
