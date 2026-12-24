import crypto from 'node:crypto'

import {
  checkLoginPermission,
  createLocalReq,
  getFieldsToSign,
  jwtSign,
  type Payload,
} from 'payload'
import { addSessionToUser, generatePayloadCookie } from 'payload/shared'

import type { User } from '@/payload-types'
import { websiteReturnPath } from '@/website/auth/schemas'

export const TEST_LOGIN_COOKIE = 'plc_test_login'
export const TEST_LOGIN_HEADER = 'x-test-login-secret'
export const TEST_LOGIN_LIST_LIMIT = 200

export class TestLoginError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'TestLoginError'
    this.status = status
  }
}

type EnvLike = NodeJS.Dict<string>

/** True only when both the flag and a non-empty secret are set. Independent of NODE_ENV. */
export const isTestLoginEnabled = (env: EnvLike = process.env): boolean =>
  env.TEST_LOGIN === 'true' && Boolean(env.TEST_LOGIN_SECRET)

export const testLoginSecret = (env: EnvLike = process.env): string => env.TEST_LOGIN_SECRET ?? ''

/** First address in `ADMIN_EMAILS`, lowercased. Used as the default `pnpm test-login` user. */
export const firstAdminEmail = (env: EnvLike = process.env): string | undefined => {
  const first = (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .find(Boolean)
  return first || undefined
}

/** Absolute `/test/login` URL with the shared secret. Used by `pnpm test-login`. */
export const testLoginUrl = ({
  baseUrl,
  email,
  next,
  secret,
}: {
  baseUrl: string
  email?: string
  next?: string
  secret: string
}): string => {
  const url = new URL('/test/login', baseUrl)
  url.searchParams.set('secret', secret)
  if (email) url.searchParams.set('email', email.trim().toLowerCase())
  const returnPath = websiteReturnPath(next)
  if (returnPath !== '/') url.searchParams.set('next', returnPath)
  return url.toString()
}

/** Constant-time compare. Different lengths still run a dummy compare. */
export const testLoginSecretsEqual = (presented: string, expected: string): boolean => {
  const left = Buffer.from(presented)
  const right = Buffer.from(expected)
  if (left.length !== right.length) {
    crypto.timingSafeEqual(left, left)
    return false
  }
  return crypto.timingSafeEqual(left, right)
}

export const testLoginSecretMatches = (
  presented: string | null | undefined,
  env: EnvLike = process.env,
): boolean => {
  if (!isTestLoginEnabled(env) || !presented) return false
  return testLoginSecretsEqual(presented, testLoginSecret(env))
}

export type TestLoginSession = {
  cookie: string
  token: string
  user: User
}

/**
 * Creates a real Payload session for a verified, unlocked user without a password.
 * Same post-auth steps as `payload.login()` / the OAuth callback, using public Payload APIs.
 */
export const createTestLoginSession = async (
  payload: Payload,
  email: string,
): Promise<TestLoginSession> => {
  const collection = payload.collections.users
  if (!collection.config.auth) {
    throw new TestLoginError('Users collection has no auth config', 500)
  }

  const req = await createLocalReq({}, payload)
  const normalized = email.trim().toLowerCase()
  const { docs } = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    showHiddenFields: true,
    where: { email: { equals: normalized } },
  })

  let user = docs[0] as (User & { collection?: 'users'; _strategy?: string }) | undefined
  if (!user) throw new TestLoginError('User not found or locked', 400)
  try {
    checkLoginPermission({ req, user })
  } catch {
    throw new TestLoginError('User not found or locked', 400)
  }

  if (collection.config.auth.verify && user._verified === false) {
    throw new TestLoginError('User email is not verified', 400)
  }

  user.collection = 'users'
  user._strategy = 'local-jwt'

  const { sid } = await addSessionToUser({
    collectionConfig: collection.config,
    payload,
    req,
    user,
  })

  const fieldsToSign = getFieldsToSign({
    collectionConfig: collection.config,
    email: user.email,
    sid,
    user,
  })

  if (collection.config.hooks?.beforeLogin?.length) {
    for (const hook of collection.config.hooks.beforeLogin) {
      user = ((await hook({ collection: collection.config, context: req.context, req, user })) ||
        user) as typeof user
    }
  }

  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: collection.config.auth.tokenExpiration,
  })

  req.user = user

  if (collection.config.hooks?.afterLogin?.length) {
    for (const hook of collection.config.hooks.afterLogin) {
      user = ((await hook({
        collection: collection.config,
        context: req.context,
        req,
        token,
        user,
      })) || user) as typeof user
    }
  }

  const cookie = generatePayloadCookie({
    collectionAuthConfig: collection.config.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  })

  payload.logger.info({ email: user.email, userId: user.id }, 'test login session created')

  return { cookie, token, user }
}

export const listTestLoginUsers = async (payload: Payload): Promise<User[]> => {
  const { docs } = await payload.find({
    collection: 'users',
    depth: 0,
    limit: TEST_LOGIN_LIST_LIMIT,
    overrideAccess: true,
    pagination: false,
    showHiddenFields: true,
    sort: 'email',
  })
  return docs
}
