import { NextResponse, type NextRequest } from 'next/server'

import {
  createTestLoginSession,
  isTestLoginEnabled,
  listTestLoginUsers,
  TEST_LOGIN_COOKIE,
  TEST_LOGIN_HEADER,
  TestLoginError,
  testLoginSecret,
  testLoginSecretMatches,
} from '@/auth/testLogin'
import type { User } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'
import { websiteReturnPath } from '@/website/auth/schemas'
import { getPayloadClient } from '@/website/queries'

export const dynamic = 'force-dynamic'

const notFound = () => new Response('Not found', { status: 404 })

const noStore = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
}

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const first = (value: FormDataEntryValue | string | null): string =>
  typeof value === 'string' ? value : ''

type SecretSource = {
  fromQueryOrHeader: boolean
  value: string | null
}

const readSecret = (request: NextRequest, form?: FormData): SecretSource => {
  const header = request.headers.get(TEST_LOGIN_HEADER)
  if (header) return { fromQueryOrHeader: true, value: header }

  const query = request.nextUrl.searchParams.get('secret')
  if (query) return { fromQueryOrHeader: true, value: query }

  const field = form ? first(form.get('secret')) : ''
  if (field) return { fromQueryOrHeader: true, value: field }

  const cookie = request.cookies.get(TEST_LOGIN_COOKIE)?.value
  if (cookie) return { fromQueryOrHeader: false, value: decodeURIComponent(cookie) }

  return { fromQueryOrHeader: false, value: null }
}

const unlockCookie = (secure: boolean): string => {
  const parts = [
    `${TEST_LOGIN_COOKIE}=${encodeURIComponent(testLoginSecret())}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

const htmlPage = (users: User[], next: string, error?: string): string => {
  const rows = users
    .map((user) => {
      const roles = user.roles?.length ? user.roles.join(', ') : 'user'
      const verified = user._verified !== false
      const action = verified
        ? `<form method="post" action="/test/login">
            <input type="hidden" name="email" value="${escapeHtml(user.email)}" />
            <input type="hidden" name="next" value="${escapeHtml(next)}" />
            <button type="submit">Log in</button>
          </form>`
        : 'unverified'
      return `<tr>
        <td>${escapeHtml(user.email)}</td>
        <td>${escapeHtml(user.name ?? '')}</td>
        <td>${escapeHtml(roles)}</td>
        <td>${action}</td>
      </tr>`
    })
    .join('\n')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Test login</title>
  <style>
    body { font-family: sans-serif; margin: 2rem; }
    table { border-collapse: collapse; width: 100%; max-width: 56rem; }
    th, td { border-bottom: 1px solid #ddd; padding: 0.4rem 0.6rem; text-align: left; }
    .error { color: #b00020; }
    .hint { color: #555; }
  </style>
</head>
<body>
  <h1>Test login</h1>
  <p class="hint">Manual testing only. Signs this browser in as the chosen user. Not available in production.</p>
  ${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
  <form method="post" action="/test/login">
    <input type="hidden" name="next" value="${escapeHtml(next)}" />
    <label>Email <input type="email" name="email" required /></label>
    <button type="submit">Log in</button>
  </form>
  <table>
    <thead><tr><th>Email</th><th>Name</th><th>Roles</th><th></th></tr></thead>
    <tbody>
      ${rows || '<tr><td colspan="4">No users</td></tr>'}
    </tbody>
  </table>
</body>
</html>`
}

const htmlResponse = (body: string, extraCookies: string[] = []): NextResponse => {
  const response = new NextResponse(body, {
    headers: { ...noStore, 'Content-Type': 'text/html; charset=utf-8' },
  })
  for (const cookie of extraCookies) response.headers.append('Set-Cookie', cookie)
  return response
}

const redirectWithSession = (next: string, sessionCookie: string): NextResponse => {
  const response = NextResponse.redirect(new URL(next, getServerSideURL()), 303)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.append('Set-Cookie', sessionCookie)
  response.headers.append('Set-Cookie', unlockCookie(getServerSideURL().startsWith('https://')))
  return response
}

const loginAndRedirect = async (
  request: NextRequest,
  email: string,
  next: string,
): Promise<Response> => {
  try {
    const payload = await getPayloadClient()
    const session = await createTestLoginSession(payload, email)
    return redirectWithSession(next, session.cookie)
  } catch (error) {
    const message = error instanceof TestLoginError ? error.message : 'Test login failed'
    const status = error instanceof TestLoginError ? error.status : 500
    return new Response(message, { headers: noStore, status })
  }
}

const authorize = (request: NextRequest, form?: FormData): SecretSource | null => {
  if (!isTestLoginEnabled()) return null
  const secret = readSecret(request, form)
  if (!testLoginSecretMatches(secret.value)) return null
  return secret
}

export async function GET(request: NextRequest): Promise<Response> {
  const secret = authorize(request)
  if (!secret) return notFound()

  const next = websiteReturnPath(request.nextUrl.searchParams.get('next') ?? undefined)
  const email = request.nextUrl.searchParams.get('email')?.trim() ?? ''
  const secure = getServerSideURL().startsWith('https://')

  if (email) {
    if (!secret.fromQueryOrHeader) {
      return new Response('GET login requires the secret in the query string or header', {
        headers: noStore,
        status: 403,
      })
    }
    return loginAndRedirect(request, email, next)
  }

  if (secret.fromQueryOrHeader && request.nextUrl.searchParams.has('secret')) {
    const clean = new URL('/test/login', getServerSideURL())
    if (next !== '/') clean.searchParams.set('next', next)
    const response = NextResponse.redirect(clean, 303)
    response.headers.set('Cache-Control', 'no-store')
    response.headers.append('Set-Cookie', unlockCookie(secure))
    return response
  }

  const payload = await getPayloadClient()
  const users = await listTestLoginUsers(payload)
  return htmlResponse(htmlPage(users, next), [unlockCookie(secure)])
}

export async function POST(request: NextRequest): Promise<Response> {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(getServerSideURL()).origin) {
    return new Response(null, { status: 403 })
  }

  const form = await request.formData()
  const secret = authorize(request, form)
  if (!secret) return notFound()

  const email = first(form.get('email')).trim()
  const next = websiteReturnPath(first(form.get('next')) || undefined)
  if (!email) {
    return new Response('Email is required', { headers: noStore, status: 400 })
  }
  return loginAndRedirect(request, email, next)
}
