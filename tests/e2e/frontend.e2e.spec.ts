import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('can load homepage', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/Payload Community/)
    const heading = page.locator('h1').first()
    await expect(heading).toHaveText('Payload Community')
    await expect(page.getByRole('link', { name: 'How the catalog is built' })).toHaveAttribute(
      'href',
      '/about',
    )
    await expect(page.getByRole('link', { name: 'Marketplace' }).first()).toHaveAttribute(
      'href',
      '/marketplace',
    )
  })

  test('about page explains the catalog and how lists are collected', async ({ page }) => {
    await page.goto('/about')
    await expect(page.getByRole('heading', { name: 'Why this portal exists' })).toBeVisible()
    await expect(page.getByText('does not keep a catalog of community projects')).toBeVisible()
    await expect(page.locator('#how-projects-are-collected')).toBeVisible()
    await expect(page.locator('#how-contributions-are-rated')).toBeVisible()
    await expect(page.locator('#how-organizations-are-ranked')).toBeVisible()
    await expect(page.getByText('Marketplace pointing to Payload job channels')).toBeVisible()
  })

  test('marketplace page explains the section and links to jobs, self-promo and contributors', async ({
    page,
  }) => {
    await page.goto('/marketplace')
    await expect(page.getByRole('heading', { name: 'Marketplace' })).toBeVisible()
    await expect(page.getByText('find companies and independent developers')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Payload Jobs on Discord' })).toHaveAttribute(
      'href',
      'https://discord.com/channels/967097582721572934/1189653601145077781',
    )
    await expect(page.getByRole('link', { name: 'Self Promo on Discord' })).toHaveAttribute(
      'href',
      'https://discord.com/channels/967097582721572934/1243183800901697637',
    )
    await expect(page.getByRole('link', { name: 'Contributors' })).toHaveAttribute(
      'href',
      '/contributors',
    )
  })
})
