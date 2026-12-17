import { expect, test } from '@playwright/test';

test('Fokuslyd plays real audio, switches sounds and closes on stop and navigation', async ({
	page,
}) => {
	await page.addInitScript(() => {
		// Measure the final mix while letting Chromium render the real audio graph.
		window.AudioContext = class extends AudioContext {
			constructor() {
				super();
				this.meter = this.createAnalyser();
				this.meter.connect(super.destination);
				window.__audio = this;
			}
			get destination() {
				return this.meter;
			}
		};
	});
	const state = () => page.evaluate(() => window.__audio?.state);
	const peak = () =>
		page.evaluate(() => {
			const { meter } = window.__audio;
			const samples = new Float32Array(meter.fftSize);
			meter.getFloatTimeDomainData(samples);
			return Math.max(...samples.map(Math.abs));
		});
	await page.goto('/projects/fokuslyd');
	const start = page.getByRole('button', { name: 'Start lyd' });
	const volume = page.getByRole('slider', { name: 'Volum' });
	const chords = page.getByRole('radio', { name: 'Akkorder' });
	const waves = page.getByRole('radio', { name: 'Bølger' });
	await expect(volume).toHaveValue('80');
	await expect(chords).toBeChecked();
	await waves.press('Space');
	await expect(waves).toBeChecked();
	expect(await state()).toBeUndefined();
	await start.press('Enter');
	await expect(page.getByText('Spiller.', { exact: true })).toBeVisible();
	await expect.poll(peak).toBeGreaterThan(0.00001);
	const context = await page.evaluateHandle(() => window.__audio);
	const pitch = page.getByRole('slider', { name: 'Toneleie' });
	await pitch.press('ArrowLeft');
	await volume.press('ArrowLeft');
	for (const sound of [chords, waves]) {
		await sound.press('Space');
		await expect(sound).toBeChecked();
		await expect(volume).toHaveValue('79');
		await expect(pitch).toHaveValue('-1');
		expect(await context.evaluate((original) => original === window.__audio)).toBe(true);
		expect(await state()).toBe('running');
	}
	await volume.press('Home');
	await expect(volume).toHaveValue('0');
	await expect.poll(peak).toBeLessThan(0.000001);
	await page.getByRole('button', { name: 'Stopp lyd' }).click();
	await expect(page.getByText('Lyd stoppet.')).toBeVisible();
	await expect.poll(state).toBe('closed');

	await start.click();
	await expect.poll(state).toBe('running');
	await page.getByRole('link', { name: '~/om' }).click();
	await expect.poll(state).toBe('closed');
	await page.goBack();
	await expect(page.getByText('Klar til å spille.')).toBeVisible();
	expect(await state()).toBe('closed');
	await start.click();
	await expect.poll(state).toBe('running');
	await page.goForward();
	await expect.poll(state).toBe('closed');
});

async function startOfflinePlayback(page, seconds) {
	await page.addInitScript((duration) => {
		window.AudioContext = class extends OfflineAudioContext {
			constructor() {
				super(1, duration * 8192, 8192);
				// One second of samples gives one frequency bin per Hz.
				this.meter = new AnalyserNode(this, { fftSize: this.sampleRate, smoothingTimeConstant: 0 });
				this.meter.connect(super.destination);
				window.__audio = this;
			}
			get destination() {
				return this.meter;
			}
			async resume() {}
			async close() {}
		};
	}, seconds);
	await page.goto('/projects/fokuslyd');
	await page.getByRole('slider', { name: 'Bakgrunnsstøy' }).press('Home');
	await page.getByRole('button', { name: 'Start lyd' }).click();
	await expect(page.getByText('Spiller.', { exact: true })).toBeVisible();
}

async function measureFrequencies(page, frequencies) {
	return page.evaluate((frequencies) => {
		const { meter } = window.__audio;
		const spectrum = new Float32Array(meter.frequencyBinCount);
		meter.getFloatFrequencyData(spectrum);
		// The two stereo voices are detuned slightly to either side of each frequency.
		return frequencies.map((hz) => Math.max(spectrum[hz - 1], spectrum[hz], spectrum[hz + 1]));
	}, frequencies);
}

async function renderUntil(page, seconds) {
	await page.evaluate((time) => {
		const audio = window.__audio;
		const paused = audio.suspend(time);
		if (audio.rendering) OfflineAudioContext.prototype.resume.call(audio);
		else audio.rendering = audio.startRendering();
		return paused;
	}, seconds);
}

async function setHidden(page, hidden) {
	await page.evaluate((value) => {
		Object.defineProperty(document, 'hidden', { value, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	}, hidden);
}

test('returning from the background and switching to waves cancels the chord scheduler', async ({
	page,
}) => {
	await page.clock.install();
	await startOfflinePlayback(page, 30);
	await page.clock.runFor(100);
	await setHidden(page, true);
	await renderUntil(page, 14);
	await setHidden(page, false);
	await page.getByRole('radio', { name: 'Bølger' }).press('Space');
	await page.clock.runFor(100);
	await setHidden(page, true);
	await renderUntil(page, 28);
	await page.clock.runFor(1000);
	await setHidden(page, false);
	await expect(page.getByRole('status')).toHaveText('Spiller.');
});

test('the foreground player receives a different second chord from Elm', async ({ page }) => {
	await page.clock.install();
	await startOfflinePlayback(page, 19);
	await renderUntil(page, 12);
	await page.clock.fastForward(1000);
	await page.evaluate(async () => {
		await OfflineAudioContext.prototype.resume.call(window.__audio);
		await window.__audio.rendering;
	});

	// At 50% variation, the bass always moves from D to B flat or C.
	const [d, bFlat, c] = await measureFrequencies(page, [147, 117, 131]);
	expect(d).toBeLessThan(-100);
	expect(Math.max(bFlat, c)).toBeGreaterThan(-75);
});

test('switching to waves and raising pitch by an octave doubles all five frequencies', async ({
	page,
}) => {
	await page.clock.install();
	await startOfflinePlayback(page, 3);
	await page.getByRole('radio', { name: 'Bølger' }).press('Space');
	const pitch = page.getByRole('slider', { name: 'Toneleie' });
	await pitch.press('End');
	await expect(pitch).toHaveAttribute('aria-valuetext', '+12 halvtoner');
	await page.clock.runFor(100);

	await page.evaluate(async () => {
		await window.__audio.startRendering();
	});
	const [originalBass, ...raisedTones] = await measureFrequencies(
		page,
		[105, 210, 315, 420, 525, 840],
	);
	expect(originalBass).toBeLessThan(-100);
	for (const decibels of raisedTones) expect(decibels).toBeGreaterThan(-85);
});

test('background chords keep playing for multiple cycles without timers or noise', async ({
	page,
}) => {
	await startOfflinePlayback(page, 90);
	await setHidden(page, true);
	const levels = await page.evaluate(async () => {
		const audio = await window.__audio.startRendering();
		const samples = audio.getChannelData(0);
		return [24, 48, 72, 86].map((second) => {
			const start = second * audio.sampleRate;
			return Math.max(...samples.subarray(start, start + 4 * audio.sampleRate));
		});
	});
	for (const level of levels) expect(level).toBeGreaterThan(0.001);
});

test('Fokuslyd keeps keyboard adjustments across playback and restart', async ({ page }) => {
	await page.goto('/projects/fokuslyd');
	const start = page.getByRole('button', { name: 'Start lyd' });
	const stop = page.getByRole('button', { name: 'Stopp lyd' });
	const settings = [
		{ name: 'Volum', initial: '80', min: '0', max: '100' },
		{ name: 'Bakgrunnsstøy', initial: '25', min: '0', max: '100' },
		{ name: 'Variasjon', initial: '50', min: '0', max: '100' },
		{ name: 'Toneleie', initial: '0', min: '-12', max: '12' },
	];
	for (const { name, initial, min } of settings) {
		const slider = page.getByRole('slider', { name });
		await expect(slider).toHaveValue(initial);
		await slider.press('Home');
		await expect(slider).toHaveValue(min);
	}
	await start.click();
	await expect(stop).toBeEnabled();
	for (const { name, min, max } of settings) {
		const slider = page.getByRole('slider', { name });
		await expect(slider).toHaveValue(min);
		await slider.press('End');
		await expect(slider).toHaveValue(max);
	}
	await stop.click();
	await start.click();
	await expect(stop).toBeEnabled();
	for (const { name, max } of settings) {
		await expect(page.getByRole('slider', { name })).toHaveValue(max);
	}
});

test.describe('mobile mixer', () => {
	test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

	test('waves move only during playback with motion enabled', async ({ page }) => {
		await page.goto('/projects/fokuslyd');
		const { x, y, width } = await page.locator('.focus-page').boundingBox();
		const clip = { x, y: y + 50, width, height: 90 };
		const waves = () => page.screenshot({ clip });
		const idle = await waves();
		const wavesAtRest = async () => (await waves()).equals(idle);

		await page.getByRole('button', { name: 'Start lyd' }).tap();
		await expect(page.getByRole('status')).toHaveText('Spiller.');
		const playing = await waves();
		await expect.poll(async () => (await waves()).equals(playing)).toBe(false);

		await page.emulateMedia({ reducedMotion: 'reduce' });
		await expect.poll(wavesAtRest).toBe(true);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await expect.poll(wavesAtRest).toBe(false);

		await page.getByRole('button', { name: 'Stopp lyd' }).tap();
		await expect(page.getByRole('status')).toHaveText('Lyd stoppet.');
		await expect.poll(wavesAtRest).toBe(true);
	});

	test('the volume fader increases upwards with keys and touch', async ({ page }) => {
		await page.goto('/projects/fokuslyd');
		const volume = page.getByRole('slider', { name: 'Volum' });
		await volume.press('ArrowUp');
		await expect(volume).toHaveValue('81');
		await expect(page.locator('.fader').filter({ has: volume })).toHaveCSS('--level', '81%');
		await volume.press('ArrowDown');
		await expect(volume).toHaveValue('80');

		const { width, height } = await volume.boundingBox();
		await volume.tap({ position: { x: width / 2, y: height * 0.9 } });
		expect(Number(await volume.inputValue())).toBeLessThan(20);
		await volume.tap({ position: { x: width / 2, y: height * 0.1 } });
		expect(Number(await volume.inputValue())).toBeGreaterThan(80);
	});
});

test('a failed first note closes the audio device without leaving a visibility listener', async ({
	page,
}) => {
	await page.goto('/projects/fokuslyd');
	await page.evaluate(() => {
		const listen = document.addEventListener.bind(document);
		window.visibilityListeners = 0;
		document.addEventListener = (type, ...args) => {
			if (type === 'visibilitychange') window.visibilityListeners++;
			listen(type, ...args);
		};
		window.AudioContext = class extends AudioContext {
			createStereoPanner() {
				window.failedContext = this;
				throw new Error('Cannot create stereo panner');
			}
		};
	});
	await page.getByRole('button', { name: 'Start lyd' }).click();
	await expect(page.getByRole('status')).toHaveText('Kunne ikke spille av lyd. Prøv igjen.');
	await expect.poll(() => page.evaluate(() => window.failedContext.state)).toBe('closed');
	expect(await page.evaluate(() => window.visibilityListeners)).toBe(0);
});

test('Fokuslyd can retry after Web Audio was unavailable', async ({ page }) => {
	await page.goto('/projects/fokuslyd');
	await page.evaluate(() => {
		window.originalAudio = window.AudioContext;
		window.AudioContext = undefined;
		window.webkitAudioContext = undefined;
	});
	const start = page.getByRole('button', { name: 'Start lyd' });
	await start.click();
	await expect(page.getByText('Nettleseren støtter ikke Web Audio.')).toBeVisible();
	await page.evaluate(() => {
		window.AudioContext = window.originalAudio;
	});
	await start.click();
	await expect(page.getByRole('button', { name: 'Stopp lyd' })).toBeEnabled();
});
