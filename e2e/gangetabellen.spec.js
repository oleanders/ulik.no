import { expect, test } from '@playwright/test';

test('practice a chosen table, retry, and request another question', async ({ page }) => {
	await page.goto('/projects');
	await page.getByRole('link', { name: /gangetabellen/ }).click();
	await expect(page).toHaveURL(/\/projects\/gangetabellen$/);
	await page.getByRole('button', { name: '8-gangen' }).click();
	await expect(page.getByRole('button', { name: '8-gangen' })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	const problem = page.locator('.multiplication-page .problem');
	await expect(problem).toHaveText(/\d+ × \d+ =/);
	const [a, b] = (await problem.innerText()).match(/\d+/g).map(Number);
	expect([a, b]).toContain(8);
	const answer = page.getByLabel('Hva blir svaret?');
	await answer.fill(String(a * b + 1));
	await answer.press('Enter');
	await expect(page.getByRole('status')).toContainText('Prøv igjen');
	await answer.fill(String(a * b));
	await page.getByRole('button', { name: 'Sjekk svar' }).click();
	await expect(page.getByRole('status')).toContainText('Riktig!');
	await page.getByRole('button', { name: 'Neste oppgave' }).click();
	await expect(answer).toHaveValue('');
	await expect(answer).toBeFocused();
	await expect(problem).toHaveText(/\d+ × \d+ =/);
	await page.getByRole('link', { name: '~/om' }).click();
	await page.goBack();
	await expect(problem).toHaveText(/\d+ × \d+ =/);
});

test('mobile has a numeric keyboard hint and no horizontal overflow', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/projects/gangetabellen');
	await expect(page.getByLabel('Hva blir svaret?')).toHaveAttribute('inputmode', 'numeric');
	await expect(page.getByLabel('Hva blir svaret?')).toHaveAttribute('enterkeyhint', 'enter');
	await expect(page.getByLabel('Hva blir svaret?')).toBeEnabled();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
