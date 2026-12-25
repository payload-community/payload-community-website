import { expect, test, type Page } from '@playwright/test'

import { login } from '../helpers/login'
import { testUsers } from '../helpers/testDatabase'
import { fixtures } from '../helpers/websiteFixtures'

const signInWebsite = async (
  page: Page,
  user: { email: string; password: string },
  next: string,
) => {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`)
  await page.waitForLoadState('networkidle')
  const form = page.getByTestId('sign-in-form')
  await form.getByLabel('Email').fill(user.email)
  await form.getByLabel('Password').fill(user.password)
  await form.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(next)
}

test.describe('Contributors and organizations', () => {
  test('contributors listing shows ranking and period filter', async ({ page }) => {
    await page.goto('/contributors')
    await expect(page.getByRole('heading', { name: 'Contributors' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'How contributions are rated' })).toHaveAttribute(
      'href',
      '/about#how-contributions-are-rated',
    )
    const list = page.getByTestId('contributors-list')
    await expect(list.getByText(fixtures.contributor.login)).toBeVisible()

    await page.getByLabel('Period').selectOption('1w')
    await page.getByRole('button', { name: 'Apply' }).click()
    await page.waitForURL(/period=1w/)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  })

  test('contributors organization filter updates the URL', async ({ page }) => {
    await page.goto('/contributors')
    await page.getByLabel('Organization').selectOption(fixtures.organization.slug)
    await page.getByRole('button', { name: 'Apply' }).click()
    await page.waitForURL(new RegExp(`org=${fixtures.organization.slug}`))
    await expect(page.getByTestId('contributors-list').getByText(fixtures.contributor.login)).toBeVisible()

    await page.goto('/contributors')
    await page.getByLabel('Organization').selectOption(fixtures.organizationGithub.slug)
    await page.getByRole('button', { name: 'Apply' }).click()
    await page.waitForURL(new RegExp(`org=${fixtures.organizationGithub.slug}`))
    await expect(page.getByTestId('contributors-list').getByText(fixtures.contributor.login)).toBeVisible()
  })

  test('core contributors page and tabs', async ({ page }) => {
    await page.goto('/contributors/core')
    await expect(page.getByRole('heading', { name: 'Contributions to Payload core' })).toBeVisible()
    await page.getByRole('link', { name: 'Ecosystem' }).click()
    await page.waitForURL('/contributors')
  })

  test('organizations listing is ordered by rating', async ({ page }) => {
    await page.goto('/organizations')
    await expect(page.getByRole('link', { name: 'How organizations are ranked' })).toHaveAttribute(
      'href',
      '/about#how-organizations-are-ranked',
    )
    const list = page.getByTestId('organizations-list')
    const names = list.locator('h2')
    await expect(names.nth(0)).toHaveText(fixtures.organization.name)
    await expect(names.nth(1)).toHaveText(fixtures.organizationGithub.name)
    await expect(names.nth(2)).toHaveText(fixtures.organizationLow.name)
  })

  test('github organization detail lists contributors from project repositories', async ({
    page,
  }) => {
    await page.goto(`/organizations/${fixtures.organizationGithub.slug}`)
    await expect(page.getByRole('heading', { name: fixtures.organizationGithub.name })).toBeVisible()
    await expect(page.getByTestId('org-contributors').getByText(fixtures.contributor.login)).toBeVisible()
  })

  test('organizations detail and join/leave', async ({ page }) => {
    await page.goto('/organizations')
    const list = page.getByTestId('organizations-list')
    await list.getByRole('link', { name: fixtures.organization.name }).click()
    await page.waitForURL(`/organizations/${fixtures.organization.slug}`)
    await expect(page.getByRole('heading', { name: fixtures.organization.name })).toBeVisible()

    await signInWebsite(page, testUsers.user, `/organizations/${fixtures.organization.slug}`)
    await page.getByTestId('org-join').click()
    await expect(page.getByTestId('org-leave')).toBeVisible({ timeout: 15_000 })

    await page.getByTestId('org-leave').click()
    await expect(page.getByTestId('org-join')).toBeVisible({ timeout: 15_000 })
  })

  test('regular user creates an organization in the admin', async ({ page }) => {
    test.setTimeout(120_000)
    const name = `E2E Created Org ${Date.now()}`
    await login({ page, user: testUsers.moderator })
    await page.goto('/admin/collections/organizations/create', { waitUntil: 'domcontentloaded' })
    await page.locator('#field-name').waitFor({ state: 'visible', timeout: 60_000 })
    await page.fill('#field-name', name)
    await page.click('#action-save')
    await expect(page.locator('.payload-toast-container')).toContainText(/successfully/i, {
      timeout: 30_000,
    })
    await page.goto('/organizations')
    await expect(page.getByTestId('organizations-list').getByRole('link', { name })).toBeVisible()
  })

  test('navigation includes Contributors and Organizations', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link', { name: 'Marketplace' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Organizations' })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'Contributors' })).toHaveCount(0)
    await nav.getByRole('button', { name: 'Open Marketplace menu' }).click()
    await expect(page.getByRole('menuitem', { name: 'Organizations' })).toBeVisible()
    await page.keyboard.press('Escape')
    await nav.getByRole('button', { name: 'Open Community menu' }).click()
    await expect(page.getByRole('menuitem', { name: 'Contributors' })).toBeVisible()
  })
})
