import * as migration_20261010_084128_unique_optional_fields from './20261010_084128_unique_optional_fields';
import * as migration_20261125_145500_site_name from './20261125_145500_site_name';
import * as migration_20261125_180000_community_navigation from './20261125_180000_community_navigation';
import * as migration_20261223_nested_header_nav from './20261223_nested_header_nav';
import * as migration_20261224_120000_rename_sources_to_post_sources from './20261224_120000_rename_sources_to_post_sources';
import * as migration_20261224_organization_github_login from './20261224_organization_github_login';
import * as migration_20261224_210000_about_and_home_copy from './20261224_210000_about_and_home_copy';
import * as migration_20261225_plugins_to_projects from './20261225_plugins_to_projects';
import * as migration_20261225_projects_page_copy from './20261225_projects_page_copy';
import * as migration_20261225_marketplace_section from './20261225_marketplace_section';
import * as migration_20261225_project_type_pages from './20261225_project_type_pages';
import * as migration_20261225_payload_example_topic from './20261225_payload_example_topic';
import * as migration_20261225_user_profiles from './20261225_user_profiles';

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
    up: migration_20261223_nested_header_nav.up,
    down: migration_20261223_nested_header_nav.down,
    name: '20261223_nested_header_nav'
  },
  {
    up: migration_20261224_120000_rename_sources_to_post_sources.up,
    down: migration_20261224_120000_rename_sources_to_post_sources.down,
    name: '20261224_120000_rename_sources_to_post_sources'
  },
  {
    up: migration_20261224_organization_github_login.up,
    down: migration_20261224_organization_github_login.down,
    name: '20261224_organization_github_login'
  },
  {
    up: migration_20261224_210000_about_and_home_copy.up,
    down: migration_20261224_210000_about_and_home_copy.down,
    name: '20261224_210000_about_and_home_copy'
  },
  {
    up: migration_20261225_plugins_to_projects.up,
    down: migration_20261225_plugins_to_projects.down,
    name: '20261225_plugins_to_projects'
  },
  {
    up: migration_20261225_projects_page_copy.up,
    down: migration_20261225_projects_page_copy.down,
    name: '20261225_projects_page_copy'
  },
  {
    up: migration_20261225_marketplace_section.up,
    down: migration_20261225_marketplace_section.down,
    name: '20261225_marketplace_section'
  },
  {
    up: migration_20261225_project_type_pages.up,
    down: migration_20261225_project_type_pages.down,
    name: '20261225_project_type_pages'
  },
  {
    up: migration_20261225_payload_example_topic.up,
    down: migration_20261225_payload_example_topic.down,
    name: '20261225_payload_example_topic'
  },
  {
    up: migration_20261225_user_profiles.up,
    down: migration_20261225_user_profiles.down,
    name: '20261225_user_profiles'
  },
];
