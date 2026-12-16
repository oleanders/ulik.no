import { afterEach, expect, it, vi } from 'vitest';
import { dispose, handle } from './focus.js';

afterEach(() => {
	dispose();
	vi.unstubAllGlobals();
});

it('closes pending audio on navigation and ignores a late resume', async () => {
	const audioSession = { type: 'ambient' };
	vi.stubGlobal('navigator', { audioSession });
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
	expect(audioSession.type).toBe('playback');
	dispose();
	await Promise.resolve();

	expect(audioSession.type).toBe('ambient');
	expect(close).toHaveBeenCalledOnce();
	expect(createGain).not.toHaveBeenCalled();
	expect(send).not.toHaveBeenCalled();
});

it.each([
	['writable', { type: 'ambient' }, 'playback'],
	['read-only', Object.freeze({ type: 'auto' }), 'auto'],
	['missing', undefined, undefined],
])(
	'tries Web Audio with a %s audio session and restores it on failure',
	(_, audioSession, expected) => {
		const original = audioSession?.type;
		const opening = vi.fn();
		const send = vi.fn();
		vi.stubGlobal('navigator', { audioSession });
		vi.stubGlobal('window', {
			AudioContext: class {
				constructor() {
					opening(audioSession?.type);
					throw new Error('Cannot open audio device');
				}
			},
		});

		handle({ action: 'start' }, send);

		expect(opening).toHaveBeenCalledWith(expected);
		expect(audioSession?.type).toBe(original);
		expect(send).toHaveBeenCalledWith({ domain: 'focus', action: 'error' });
	},
);
