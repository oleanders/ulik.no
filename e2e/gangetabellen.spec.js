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
	await expect(answer).toBeFocused();
	expect(await answer.evaluate((input) => input.selectionEnd - input.selectionStart)).toBe(
		String(a * b + 1).length,
	);
	await answer.fill(String(a * b));
	await page.getByRole('button', { name: 'Sjekk svar' }).click();
	await expect(page.getByRole('status')).toContainText('Riktig!');
	await expect(page.getByRole('button', { name: 'Neste oppgave (3)' })).toBeVisible();
	await page.getByRole('button', { name: 'Neste oppgave' }).click();
	await expect(answer).toHaveValue('');
	await expect(answer).toBeFocused();
	await expect(problem).toHaveText(/\d+ × \d+ =/);
	await page.getByRole('link', { name: '~/om' }).click();
	await page.goBack();
	await expect(problem).toHaveText(/\d+ × \d+ =/);
});

test('mobile focuses within the tap and preserves the numeric keyboard hint', async ({
	browser,
}) => {
	const context = await browser.newContext({
		viewport: { width: 375, height: 812 },
		hasTouch: true,
		isMobile: true,
	});
	const page = await context.newPage();
	await page.goto('/projects/gangetabellen');
	await expect(page.getByLabel('Hva blir svaret?')).toHaveAttribute('inputmode', 'numeric');
	await expect(page.getByLabel('Hva blir svaret?')).toHaveAttribute('enterkeyhint', 'enter');
	await expect(page.getByLabel('Hva blir svaret?')).toBeEnabled();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	const answer = page.getByLabel('Hva blir svaret?');
	await answer.fill('101');
	await answer.blur();
	await expect(page.getByRole('status')).toContainText('Prøv igjen');
	await expect(answer).toHaveAttribute('aria-invalid', 'true');
	await expect(answer).toBeFocused();
	expect(await answer.evaluate((input) => input.selectionEnd - input.selectionStart)).toBe(3);
	await answer.evaluate((input) => input.setSelectionRange(1, 1));
	await answer.tap();
	expect(await answer.evaluate((input) => input.selectionEnd - input.selectionStart)).toBe(3);
	await page.evaluate(() => {
		window.__focusedDuringTap = false;
		document.addEventListener('click', (event) => {
			if (event.target.closest('#multiplication-next')) {
				window.__focusedDuringTap = document.activeElement.id === 'multiplication-answer';
			}
		});
	});
	await page.getByRole('button', { name: 'Neste oppgave' }).tap();
	expect(await page.evaluate(() => window.__focusedDuringTap)).toBe(true);
	await expect(answer).toBeFocused();
	await expect(answer).toHaveValue('');
	await expect(answer).toHaveAttribute('aria-invalid', 'false');
	await context.close();
});

test('correct answer advances automatically after three seconds', async ({ page }) => {
	await page.goto('/projects/gangetabellen');
	const problem = page.locator('.multiplication-page .problem');
	await expect(problem).toHaveText(/\d+ × \d+ =/);
	const [a, b] = (await problem.innerText()).match(/\d+/g).map(Number);
	const answer = page.getByLabel('Hva blir svaret?');
	await answer.fill(String(a * b));
	await answer.press('Enter');
	await expect(page.getByRole('button', { name: 'Neste oppgave (3)' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Neste oppgave (2)' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Neste oppgave (1)' })).toBeVisible();
	await expect(answer).toHaveValue('');
	await expect(problem).toHaveText(/\d+ × \d+ =/);
	await expect(page.getByRole('button', { name: 'Neste oppgave', exact: true })).toBeVisible();
});
