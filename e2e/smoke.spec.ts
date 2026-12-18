import { createRequire } from 'node:module'

import { expect, type Page, test } from '@playwright/test'

const axeSource = createRequire(import.meta.url).resolve('axe-core')

type AxeViolation = {
  id: string
  impact: string | null
  help: string
  nodes: { target: unknown[] }[]
}

const seriousViolations = async (page: Page) => {
  await page.addScriptTag({ path: axeSource })
  const violations = await page.evaluate(async () => {
    const axe = (
      globalThis as unknown as {
        axe: { run: () => Promise<{ violations: unknown[] }> }
      }
    ).axe
    return (await axe.run()).violations
  })
  return (violations as AxeViolation[])
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, impact, help, nodes }) => ({
      id,
      impact,
      help,
      targets: nodes.map((node) => node.target),
    }))
}

test('home page loads', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Home/)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${colorScheme})`, () => {
    test.use({ colorScheme })

    test('home page has no serious axe violations', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('html')).toHaveClass(new RegExp(colorScheme))
      expect(await seriousViolations(page)).toEqual([])
    })

    test('not-found page has no serious axe violations', async ({ page }) => {
      const response = await page.goto('/this-page-does-not-exist')
      expect(response?.status()).toBe(404)
      await expect(page.locator('html')).toHaveClass(new RegExp(colorScheme))
      expect(await seriousViolations(page)).toEqual([])
    })
  })
}
