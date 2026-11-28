export async function openBadgeBook(page) {
  await page.locator(".bag-toggle").click();
  await page.locator('.bag-tabs [data-tab="keepsakes"]').click();
  await page.locator("[data-achievement-book]").click();
  return page.locator(".inventory-panel .achievement-book");
}

export async function closeBadgeBook(page) {
  await page.locator(".achievement-back").click();
  await page.locator(".bag-close").click();
}
