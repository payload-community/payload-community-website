import { expect, test } from '@playwright/test'

import { testUsers } from '../helpers/testDatabase'
import { TEST_SERVER_URL } from '../helpers/testEnv'

const secret = process.env.TEST_LOGIN_SECRET ?? ''

test.describe('Test login helper', () => {
  test.beforeEach(async ({ playwright }) => {
    const probeContext = await playwright.request.newContext({ baseURL: TEST_SERVER_URL })
    const probe = await probeContext.get(`/test/login?secret=${encodeURIComponent(secret)}`, {
      maxRedirects: 0,
    })
    await probeContext.dispose()
    test.skip(
      probe.status() === 404,
      'TEST_LOGIN is not enabled on this server (restart pnpm dev after setting TEST_LOGIN and TEST_LOGIN_SECRET)',
    )
  })

  test('returns 404 without the secret', async ({ playwright }) => {
    const anonymous = await playwright.request.newContext({ baseURL: TEST_SERVER_URL })
    const response = await anonymous.get('/test/login')
    expect(response.status()).toBe(404)
    await anonymous.dispose()
  })

  test('lists users and signs in as a seed account from the listing form', async ({ page }) => {
    await page.goto(`/test/login?secret=${encodeURIComponent(secret)}`)
    await expect(page.getByRole('heading', { name: 'Test login' })).toBeVisible()
    await expect(page.getByRole('cell', { name: testUsers.user.email })).toBeVisible()

    await page.getByRole('row', { name: testUsers.user.email }).getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL('/')

    await page.goto('/account')
    await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible()
    await expect(page.getByText(testUsers.user.email)).toBeVisible()
  })

  test('signs in from a direct URL and honours next', async ({ page }) => {
    await page.goto(
      `/test/login?secret=${encodeURIComponent(secret)}&email=${encodeURIComponent(testUsers.moderator.email)}&next=/account`,
    )
    await page.waitForURL('/account')
    await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible()
    await expect(page.getByText(testUsers.moderator.email)).toBeVisible()
  })
})
