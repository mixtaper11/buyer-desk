import { test, expect, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import order from '../src/data/order.json' with { type: 'json' }

async function open(page: Page, path = './') {
  const response = await page.goto(path)
  expect(response?.ok()).toBe(true)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function checkDownload(page: Page) {
  const pending = page.waitForEvent('download')
  await page.getByRole('link', { name: /Скачать счёт/ }).click()
  const file = await pending
  expect(file.suggestedFilename()).toBe(order.invoice.filename)
  const original = await readFile('public/materials/' + order.invoice.filename)
  expect((await readFile(await file.path())).equals(original)).toBe(true)
}

test('Вся заявка и реквизиты покупателя. Клавиатурный возврат из окна', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заявка № 853933')
  await expect(page.getByLabel('Обработка заявки')).toContainText('9 из 10')
  await expect(page.locator('.amount-value')).toHaveText('131 786 ₽')
  await expect(page.locator('.payment')).toHaveText('Не оплачен')
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(10)
  for (const [index, line] of order.items.entries()) {
    const row = rows.nth(index)
    await expect(row.locator('.line-title')).toHaveText(line.clientName)
    await expect(row.locator('.quantity')).toContainText(line.quantity + ' ' + line.unit)
    if (line.supplierName) {
      await expect(row.locator('.proposal')).toContainText(line.supplierName)
      await expect(row.locator('.proposal')).toContainText(line.supplierSku!)
      await expect(row.locator('.price')).toContainText(
        (line.unitPriceKopecks! / 100).toLocaleString('ru-RU') + ' ₽',
      )
      await expect(row.locator('.line-total')).toContainText(
        (line.lineTotalKopecks! / 100).toLocaleString('ru-RU') + ' ₽',
      )
      await expect(row.locator('.eta')).toHaveAttribute('title', line.shippingEta!)
    }
  }
  const profile = page.getByRole('button', { name: /Реквизиты покупателя/ })
  await profile.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  for (const field of ['name', 'inn', 'kpp', 'address', 'email'] as const) {
    await expect(dialog).toContainText(order.payer[field])
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(profile).toBeFocused()
})

test('Ожидающий товар не бесплатный, фильтр и поиск не меняют сумму', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Показать позицию' }).click()
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Тройник DN160/110 45°')
  await expect(rows).not.toContainText('₽')
  await rows.getByRole('button').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Позиция не включена в сумму')
  await dialog.getByRole('button', { name: 'Закрыть' }).click()
  const search = page.getByRole('textbox', { name: /Поиск/ })
  await search.fill('demo-008')
  await expect(page.getByText('Ничего не найдено')).toBeVisible()
  await page.getByRole('button', { name: 'Показать все позиции' }).click()
  await expect(rows).toHaveCount(10)
  await search.fill('sinikon')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('DEMO-001')
  await expect(page.locator('.summary-total strong')).toHaveText('131 786 ₽')
  await search.press('Escape')
  await page.getByRole('button', { name: /Подобраны/ }).click()
  await expect(rows).toHaveCount(9)
  await rows.nth(7).click()
  await expect(dialog).toContainText('5–7 рабочих дней после оплаты')
})

test('PDF открывается, скачивается из карточки и из документов и совпадает с оригиналом', async ({
  page,
}) => {
  await open(page)
  await checkDownload(page)
  await page.getByRole('button', { name: 'Посмотреть счёт' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(order.invoice.number)
  await expect
    .poll(() => dialog.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(900)
  await expect(dialog.getByRole('link', { name: 'Открыть PDF' })).toHaveAttribute(
    'href',
    './materials/invoice-demo.pdf',
  )
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Документы' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Документы')
  await checkDownload(page)
  await page.getByRole('link', { name: 'Заявки', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Мои заявки')
  await page.locator('.request-link').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заявка № 853933')
})

test('Демо показывает приём, согласование, ожидание оплаты, сборку и отгрузку', async ({ page }) => {
  await open(page, './?stage=wrong')
  const demo = page.locator('header').getByRole('button', { name: 'Сценарии демо' })
  const dialog = page.getByRole('dialog')
  async function pick(name: RegExp) {
    await demo.click()
    await expect(dialog.locator('.scenario-list button')).toHaveCount(6)
    await dialog.getByRole('button', { name }).click()
    await expect(dialog).toHaveCount(0)
  }
  await expect(page.getByText('Подбираем товары')).toBeVisible()
  await pick(/Заявка принята/)
  await expect(page.locator('tbody .pending-row')).toHaveCount(10)
  await expect(page.locator('a[download]')).toHaveCount(0)
  await expect(page.locator('.amount')).toContainText('Счёт готовится')
  await pick(/Согласование/)
  const approve = page.getByRole('button', { name: 'Согласовать 9 позиций' })
  await approve.click()
  await expect(dialog).toContainText('в поставку не войдёт')
  await dialog.getByRole('button', { name: 'Назад' }).click()
  await approve.click()
  await dialog.getByRole('button', { name: 'Подтвердить в демо' }).click()
  await expect(page).toHaveURL(/stage=agreed/)
  await page.reload()
  await expect(page.locator('.status-heading')).toHaveText('Предложение согласовано')
  await expect(page.locator('.payment')).toHaveText('Не оплачен')
  await expect(page.locator('.steps .done')).toHaveCount(3)
  await pick(/Подготовка к отгрузке/)
  await expect(page.locator('.payment')).toHaveText('Оплачен')
  await expect(page.locator('.steps .now')).toHaveCount(1)
  await pick(/Товары отгружены/)
  await expect(page.locator('.steps .done')).toHaveCount(5)
  await page.getByRole('button', { name: 'История заявки' }).click()
  await expect(dialog.locator('.history-list .done')).toHaveCount(5)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'К исходной заявке' }).click()
  await expect(page).not.toHaveURL(/stage=/)
  await expect(page.locator('.pending-row')).toHaveCount(1)
})

test('От 320 до 1440 пикселей нет горизонтальной прокрутки, все иллюстрации открываются', async ({
  page,
}) => {
  await open(page)
  for (const width of [1440, 1280, 1081, 1024, 921, 821, 768, 696, 566, 441, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 840 })
    await expect(page.locator('.amount a[download]')).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width)
    expect(
      await page
        .locator('.stage-label')
        .evaluateAll((elements) =>
          elements
            .slice(1)
            .every(
              (el, i) => el.getBoundingClientRect().left >= elements[i]!.getBoundingClientRect().right,
            ),
        ),
      String(width),
    ).toBe(true)
  }
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded()
    await expect
      .poll(() => image.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
  }
  await page.locator('.pending-row .line-title').click()
  const content = page.locator('dialog .dialog-content')
  expect(await content.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Посмотреть счёт' }).click()
  expect(await content.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test('Автоматическая проверка доступности в Firefox', async ({ page }) => {
  await open(page)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 840 })
    for (const target of [
      'main',
      '.account',
      '.demo-btn',
      '.pending-row .line-title',
      '.amount .square',
    ]) {
      if (target !== 'main') await page.locator(target).click()
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(
        violations.map((v) => [v.id, v.nodes[0]?.target, v.nodes[0]?.failureSummary]),
        width + ' ' + target,
      ).toEqual([])
      if (target !== 'main') await page.keyboard.press('Escape')
    }
  }
})
