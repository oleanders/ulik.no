import { afterEach, expect, it, vi } from 'vitest';
import { dispose, handle } from './focus.js';

afterEach(() => {
	dispose();
	vi.unstubAllGlobals();
});

it('closes pending audio on navigation and ignores a late resume', async () => {
	const close = vi.fn().mockResolvedValue(undefined);
	const createGain = vi.fn();
	const send = vi.fn();
	vi.stubGlobal('window', {
		AudioContext: class {
			resume = vi.fn().mockResolvedValue(undefined);
			close = close;
			createGain = createGain;
		},
	});

	handle({ action: 'start', waves: true, volume: 80, noise: 25, variation: 50, pitch: 0 }, send);
	dispose();
	await Promise.resolve();

	expect(close).toHaveBeenCalledOnce();
	expect(createGain).not.toHaveBeenCalled();
	expect(send).not.toHaveBeenCalled();
});
