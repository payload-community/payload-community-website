import * as migration_20261010_084128_unique_optional_fields from './20261010_084128_unique_optional_fields';
import * as migration_20261125_145500_site_name from './20261125_145500_site_name';
import * as migration_20261125_180000_community_navigation from './20261125_180000_community_navigation';
import * as migration_20261224_160000_about_and_home_copy from './20261224_160000_about_and_home_copy';

export const migrations = [
  {
    up: migration_20261010_084128_unique_optional_fields.up,
    down: migration_20261010_084128_unique_optional_fields.down,
    name: '20261010_084128_unique_optional_fields'
  },
  {
    up: migration_20261125_145500_site_name.up,
    down: migration_20261125_145500_site_name.down,
    name: '20261125_145500_site_name'
  },
  {
    up: migration_20261125_180000_community_navigation.up,
    down: migration_20261125_180000_community_navigation.down,
    name: '20261125_180000_community_navigation'
  },
  {
    up: migration_20261224_160000_about_and_home_copy.up,
    down: migration_20261224_160000_about_and_home_copy.down,
    name: '20261224_160000_about_and_home_copy'
  },
];
