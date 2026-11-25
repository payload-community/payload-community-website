import { expect, test } from '@playwright/test'

import { fixtures } from '../helpers/websiteFixtures'

test.describe('Contributors and organizations', () => {
  test('contributors listing shows ranking and period filter', async ({ page }) => {
    await page.goto('/contributors')
    await expect(page.getByRole('heading', { name: 'Contributors' })).toBeVisible()
    const list = page.getByTestId('contributors-list')
    await expect(list.getByText(fixtures.contributor.login)).toBeVisible()

    await page.getByLabel('Period').selectOption('1w')
    await page.getByRole('button', { name: 'Apply' }).click()
    await page.waitForURL(/period=1w/)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  })

  test('core contributors page and tabs', async ({ page }) => {
    await page.goto('/contributors/core')
    await expect(page.getByRole('heading', { name: 'Contributions to Payload core' })).toBeVisible()
    await page.getByRole('link', { name: 'Ecosystem' }).click()
    await page.waitForURL('/contributors')
  })

  test('organizations listing and detail', async ({ page }) => {
    await page.goto('/organizations')
    const list = page.getByTestId('organizations-list')
    await expect(list.getByRole('link', { name: fixtures.organization.name })).toBeVisible()
    await list.getByRole('link', { name: fixtures.organization.name }).click()
    await page.waitForURL(`/organizations/${fixtures.organization.slug}`)
    await expect(page.getByRole('heading', { name: fixtures.organization.name })).toBeVisible()
  })

  test('navigation includes Contributors and Organizations', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link', { name: 'Contributors' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Organizations' })).toBeVisible()
  })
})
