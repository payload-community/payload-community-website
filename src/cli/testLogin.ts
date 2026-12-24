import { loadEnv } from 'payload/node'

import { firstAdminEmail, isTestLoginEnabled, testLoginSecret, testLoginUrl } from '@/auth/testLogin'
import { getServerSideURL } from '@/utilities/getURL'
import { websiteReturnPath } from '@/website/auth/schemas'

loadEnv()

const usage = `Usage: pnpm test-login [email] [/path]

Prints a clickable /test/login URL that includes TEST_LOGIN_SECRET.
With no email, signs in as the first address in ADMIN_EMAILS.
The return path defaults to /.
Requires TEST_LOGIN=true and TEST_LOGIN_SECRET in the environment.`

const args = process.argv.slice(2).filter((arg) => arg !== '--')
if (args.includes('-h') || args.includes('--help')) {
  console.log(usage)
  process.exit(0)
}

if (args.some((arg) => arg.startsWith('-')) || args.length > 2) {
  console.error(usage)
  process.exit(1)
}

const [first, second] = args
let email: string | undefined
let next = '/'

if (first?.startsWith('/')) {
  next = first
  if (second) {
    console.error(usage)
    process.exit(1)
  }
} else {
  email = first
  if (second) next = second
}

if (!next.startsWith('/') || websiteReturnPath(next) !== next) {
  console.error('The return path must be a relative path on this site, for example /account.')
  process.exit(1)
}

if (!isTestLoginEnabled()) {
  console.error(
    'test-login is disabled. Set TEST_LOGIN=true and TEST_LOGIN_SECRET in .env, then restart pnpm dev.',
  )
  process.exit(1)
}

const loginEmail = email ?? firstAdminEmail()
if (!loginEmail) {
  console.error('Pass an email, or set ADMIN_EMAILS so test-login can use the first address.')
  process.exit(1)
}

const url = testLoginUrl({
  baseUrl: getServerSideURL(),
  email: loginEmail,
  next,
  secret: testLoginSecret(),
})

const clickable = process.stdout.isTTY ? `\u001B]8;;${url}\u0007${url}\u001B]8;;\u0007` : url
console.log(clickable)
