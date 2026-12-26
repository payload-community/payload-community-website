export const REPOSITORY_URL = 'https://github.com/payload-community/payload-community-website'

export const PAYLOAD_BLOG_SOURCE = {
  name: 'Payload blog',
  endpoint: 'https://payloadcms.com/api/posts',
  siteUrl: 'https://payloadcms.com/posts',
  type: 'payload-rest',
} as const

export const HEADER_NAV = [
  { label: 'Home', url: '/' },
  { label: 'News', url: '/news' },
  {
    children: [{ label: 'Organizations', url: '/organizations' }],
    label: 'Marketplace',
    url: '/marketplace',
  },
  {
    children: [
      { label: 'Plugins', url: '/projects/plugins' },
      { label: 'Builds', url: '/projects/builds' },
      { label: 'Examples', url: '/projects/examples' },
    ],
    label: 'Projects',
    url: '/projects',
  },
  {
    children: [
      { label: 'Contributors', url: '/contributors' },
      { label: 'Resources', url: '/resources' },
    ],
    label: 'Community',
    url: '/community',
  },
  { label: 'About', url: '/about' },
] as const

/** Nested header seeded after Marketplace, before Projects type submenus. */
export const PREVIOUS_HEADER_NAV_WITH_MARKETPLACE = [
  { label: 'Home', url: '/' },
  { label: 'News', url: '/news' },
  {
    children: [{ label: 'Organizations', url: '/organizations' }],
    label: 'Marketplace',
    url: '/marketplace',
  },
  { label: 'Projects', url: '/projects' },
  {
    children: [
      { label: 'Contributors', url: '/contributors' },
      { label: 'Resources', url: '/resources' },
    ],
    label: 'Community',
    url: '/community',
  },
  { label: 'About', url: '/about' },
] as const

/** Nested header seeded before Marketplace (Organizations was a top-level item). */
export const PREVIOUS_HEADER_NAV = [
  { label: 'Home', url: '/' },
  { label: 'News', url: '/news' },
  { label: 'Organizations', url: '/organizations' },
  { label: 'Projects', url: '/projects' },
  {
    children: [
      { label: 'Contributors', url: '/contributors' },
      { label: 'Resources', url: '/resources' },
    ],
    label: 'Community',
    url: '/community',
  },
  { label: 'About', url: '/about' },
] as const

/** Flat header URLs seeded before the two-level menu (with or without the F1 items). */
export const PREVIOUS_FLAT_HEADER_URLS = [
  '/',
  '/news',
  '/resources',
  '/plugins',
  '/builds',
  '/community',
  '/about',
] as const

export const PREVIOUS_FLAT_HEADER_URLS_WITH_F1 = [
  ...PREVIOUS_FLAT_HEADER_URLS,
  '/contributors',
  '/organizations',
] as const

export const FOOTER_NAV = [
  ['Privacy policy', '/privacy'],
  ['GitHub repository', REPOSITORY_URL],
] as const

export const SECTIONS = [
  {
    title: 'News',
    description: 'Posts from the Payload blog and articles written by the community.',
    href: '/news',
  },
  {
    title: 'Marketplace',
    description: 'Find Payload developers and companies, or job offers and tasks.',
    href: '/marketplace',
  },
  {
    title: 'Resources',
    description: 'Tutorials, videos, courses, tools and other useful links.',
    href: '/resources',
  },
  {
    title: 'Projects',
    description:
      'Payload plugins, builds and examples from GitHub and npm, plus projects added by the community.',
    href: '/projects',
  },
  {
    title: 'Contributors',
    description: 'People who contribute to Payload project repositories, ranked by activity.',
    href: '/contributors',
  },
  {
    title: 'Organizations',
    description:
      'GitHub organizations ranked by project contributions, plus community groups ranked by members.',
    href: '/organizations',
  },
] as const

/** Home sections overview seeded before Marketplace. */
export const PREVIOUS_SECTIONS = SECTIONS.filter((section) => section.href !== '/marketplace')

export const HOME_CTA = {
  appearance: 'default',
  label: 'Join with GitHub, Google or email and contribute',
  type: 'custom',
  url: '/sign-up',
} as const

/** Seeded home hero before the catalog explanation (migration matcher). */
export const PREVIOUS_HOME_INTRO = `# Payload Community

News, resources, plugins and builds for [Payload](https://payloadcms.com), collected and shared by the community.`

export const HOME_INTRO = `# Payload Community

A community catalog for [Payload](https://payloadcms.com): news, resources and projects, together with a public rating of contributors and organizations.

The official Payload website has no catalog of community projects and no public ranking of the people who maintain them. This site collects those projects from GitHub and npm, scores contribution activity, and keeps the lists current.

[How the catalog is built](/about)`

export const COMMUNITY_MARKDOWN = `## Where to find the community

- [Payload Discord](https://discord.com/invite/payload) for questions and discussions.
- [GitHub Discussions](https://github.com/payloadcms/payload/discussions) for ideas and help.
- [Payload on GitHub](https://github.com/payloadcms/payload) to report issues and contribute.

## Contribute to this portal

Sign in with GitHub or Google to submit posts, resources and projects. Moderators review every submission before it is published.`

export const MARKETPLACE_MARKDOWN = `Marketplace is where people who need Payload CMS work can find companies and independent developers with that experience, and where developers can find job offers and tasks.

This first version points to places where that matching already happens. A directory of developers and companies will come later.

## Where to look

- [Payload Jobs on Discord](https://discord.com/channels/967097582721572934/1189653601145077781) — job offers and tasks posted in the official Payload Discord. You need to be a member of that Discord server to open the channel.
- [Self Promo on Discord](https://discord.com/channels/967097582721572934/1243183800901697637) — developers and companies introducing their Payload experience. Discord membership is required.
- [Contributors](/contributors) — people ranked by public GitHub activity on Payload project repositories. This is a recognition list, not a hiring directory, but it shows who is active in the ecosystem.

Companies and groups are listed under [Organizations](/organizations).`

/** Seeded About article before the catalog explanation (migration matcher). */
export const PREVIOUS_ABOUT_MARKDOWN = `The Payload Community is a community project that collects news, learning resources, plugins and builds for Payload in one place.

It is not affiliated with or endorsed by Payload.

The source code is on [GitHub](${REPOSITORY_URL}). Ideas and contributions are welcome.`

/** Seeded About article before Marketplace (migration matcher). */
export const PREVIOUS_ABOUT_MARKETPLACE_MARKER =
  'It gathers news, learning resources, projects, contributor rankings and organizations in one place.'

export const ABOUT_MARKDOWN = `Payload Community is an independent catalog and recognition site for people who build with [Payload](https://payloadcms.com). It gathers news, learning resources, projects, contributor rankings, organizations and a Marketplace for finding Payload developers in one place.

## Why this portal exists

The official Payload website publishes product news, documentation and the Payload blog. It does not keep a catalog of community projects, a public rating of community contributions, or other social recognition for the people and organizations that maintain the ecosystem. Finding a project, seeing who is active, or crediting a company for its work currently means searching GitHub, npm and scattered community threads.

This portal exists to fill that gap. It collects public information about the Payload ecosystem, presents it as browsable lists, and keeps those lists up to date so contributors can be found and recognized.

## What this site collects

- **News** from the Payload blog and articles written on this site.
- **Resources** such as tutorials, videos, courses and tools, submitted by the community and reviewed by moderators.
- **Projects** discovered on GitHub and npm, plus projects added by hand. Each project is a plugin, a build or an example.
- **Contributors** ranked by public GitHub activity on project repositories.
- **Organizations** created from GitHub organizations that publish projects, plus community groups created here.
- **Marketplace** pointing to Payload job channels and the Contributors ranking, so people can find developers or work.

## How projects are collected

Once a day the portal searches GitHub for repositories tagged with the topics payload-plugin, payload-build and payload-example. Original repositories are imported regardless of star count. Forks are imported only when they have more than two stars. Each repository is then enriched with npm data when a published package can be found: the latest version, weekly downloads and the last publish date.

Community members can also submit a project by hand, for example when a repository is missing the topic or is not hosted on GitHub. If the same repository later appears in the GitHub search, the existing entry is updated rather than duplicated. Fields filled by the synchronization stay read-only for regular users.

Imported projects that lose those topics, or whose repository disappears, are hidden from the public list and kept in the database. They reappear if the repository comes back. Stars, topics, license, forks and last update come from GitHub. The listing can be searched, filtered by type and topic, and sorted by stars or last update.

## How contributions are rated

The [Contributors](/contributors) ranking is built from public GitHub activity on the project repositories in the catalog: published, visible, non-fork projects. A separate page ranks contributions to [payloadcms/payload](/contributors/core) so the core repository does not dominate the ecosystem list.

Each contributor's score is:

- 1 point per commit on the default branch
- 5 points per merged pull request they authored
- 2 points per review on someone else's merged pull request

Counts are stored by GitHub week (Sunday 00:00 UTC) and summed for the selected period: last week, last month, last 3 months, last year (the default), or all time. A period includes every GitHub week that overlaps those days, including the current unfinished week.

Bots and deleted GitHub accounts are omitted. Registered members of this portal who have linked the same GitHub account get a Member badge. An administrator can hide a contributor on request; the stored counts stay so the entry can be shown again later.

The contributor sync runs daily after the project sync. Repositories whose default-branch head and merged pull-request count have not changed are not fully refetched; their period totals are recomputed from the stored weekly counts.

## How organizations are ranked

GitHub Organizations that own a published project repository are added automatically. Their rating is the sum of ecosystem contribution scores on those repositories. Personal GitHub accounts stay individual contributors and do not become organizations.

Anyone signed in can also [create a community organization](/organizations) or join up to three organizations. A community organization's rating is the sum of its members' ecosystem contribution scores for the selected period. Members without a connected GitHub account can still join; their score stays zero until GitHub is connected.

Core contributions are shown separately and do not count toward the main organization rating.

## News, resources and projects

News is imported from configured sources (today the official Payload blog) every six hours and combined with community posts written on this portal. Imported posts link to the original article. Community posts have their own page here.

Resources and projects are submitted by signed-in members and published after moderation. A regular user can have at most three pending submissions at a time, counted across posts, resources and projects.

## Independence

Payload Community is a community project. It is not affiliated with or endorsed by Payload.

The source code is on [GitHub](${REPOSITORY_URL}). Ideas and contributions are welcome.`

/** Generated privacy policy (ADR-022); the operator reviews it before launch. */
export const PRIVACY_MARKDOWN = `This policy explains which personal data the Payload Community processes and why.

## Data we collect

- **Sign-in with GitHub or Google:** your provider user ID, name, email address and avatar URL, and for GitHub your login name. We use them to create and identify your account.
- **Registration with email and password:** your name, email address and a hashed password.
- **Public profile:** username, display name, avatar, description, links and organization memberships. These appear on /u/{username} (or the account id when no username is set).
- **Content you submit:** posts, resources and projects, linked to your account.
- **Notification settings:** whether you want emails about moderation and about your own entries.

## Emails

We send emails to activate your account, reset your password, invite you to an account created by an administrator, and to notify you about moderation, depending on your notification settings.

## Analytics

If the operator enables Google Analytics, it is loaded only after you agree in the cookie banner. You can change your choice at any time with the "Cookie settings" link in the footer.

## Public GitHub contribution data

The Contributors pages list public GitHub activity (login, avatar and contribution counts) for people who have contributed to scanned Payload-related repositories. That data is already public on GitHub. If you want your entry hidden from this site, contact the operator; an administrator can hide it without deleting the stored counts (so un-hiding later is possible).

## Deleting your account

You can delete your account at any time. Your account data is removed, and the content you published stays on the site without your name. Your public GitHub contributor row stays listed unless you ask for it to be hidden.

## Contact

For questions about this policy, contact the operator of this site: **[add contact details before launch]**.`
