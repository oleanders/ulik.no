const chords = [
	[50, 57, 60, 64, 65],
	[46, 53, 57, 60, 62],
	[48, 55, 60, 64, 67],
	[45, 52, 55, 60, 62],
];
const random = (low, high) => low + Math.random() * (high - low);
const softGain = (volume) => 0.78 * (volume / 100) ** 1.6;
let session;

function setAudioType(type) {
	try {
		const audio = navigator.audioSession;
		if (!audio || audio.type === type) return;
		const previous = audio.type;
		audio.type = type;
		return previous;
	} catch {
		// A missing or restricted Audio Session API still allows foreground playback.
	}
}

// Loop the gain envelope on the audio clock while background JavaScript may be suspended.
function loopEnvelope(ctx, gain, at, duration, amplitude, loop) {
	const source = ctx.createBufferSource();
	// A slow control signal keeps each multi-second swell to a few kilobytes.
	const rate = 100;
	const buffer = ctx.createBuffer(1, Math.round(loop.period * rate), 8000);
	const values = buffer.getChannelData(0);
	for (let i = 0; i < duration * rate; i++) {
		const t = i / (duration * rate);
		values[i] = amplitude * Math.min(t / 0.22, 1, (1 - t) / 0.55);
	}
	source.buffer = buffer;
	source.playbackRate.value = rate / buffer.sampleRate;
	source.loop = true;
	gain.value = 0;
	source.connect(gain);
	source.start(at);
	loop.sources.push(source);
}

// Two slightly detuned voices give each note a slow pulse.
function tone(current, note, at, duration, amplitude, pan, type = 'sine') {
	const { ctx, harmony, pitch, accents, loop } = current;
	const envelope = ctx.createGain();
	const stereo = ctx.createStereoPanner();
	stereo.pan.value = pan;
	envelope.connect(stereo).connect(type === 'triangle' ? accents : harmony);
	if (loop) {
		loopEnvelope(ctx, envelope.gain, at, duration, amplitude, loop);
	} else {
		envelope.gain.setValueAtTime(0, at);
		envelope.gain.linearRampToValueAtTime(amplitude, at + duration * 0.22);
		envelope.gain.setTargetAtTime(0, at + duration * 0.45, duration * 0.11);
		envelope.gain.linearRampToValueAtTime(0, at + duration);
	}

	const voices = [-4, 4].map((cents) => {
		const voice = ctx.createOscillator();
		voice.type = type;
		voice.frequency.value = 440 * 2 ** ((note - 69) / 12);
		voice.detune.value = cents;
		pitch.connect(voice.detune);
		voice.connect(envelope);
		voice.start(at);
		if (loop) loop.sources.push(voice);
		else voice.stop(at + duration + 0.02);
		return voice;
	});
	voices[0].onended = () => {
		for (const voice of voices) pitch.disconnect(voice.detune);
		envelope.disconnect();
		stereo.disconnect();
	};
}

function addAir({ ctx, noise }) {
	const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
	const samples = buffer.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
	const source = ctx.createBufferSource();
	source.buffer = buffer;
	source.loop = true;
	const filter = ctx.createBiquadFilter();
	filter.type = 'lowpass';
	filter.frequency.value = 580;
	const air = ctx.createGain();
	air.gain.value = 0.038;
	const sway = ctx.createOscillator();
	const depth = ctx.createGain();
	sway.frequency.value = 0.075;
	depth.gain.value = 0.011;
	sway.connect(depth).connect(air.gain);
	source.connect(filter).connect(air).connect(noise);
	source.start();
	sway.start();
	return buffer;
}

function addWaves({ ctx, mix, noise, buffer, pitch }) {
	const drone = ctx.createGain();
	const surf = ctx.createGain();
	drone.gain.value = 0;
	surf.gain.value = 0;
	drone.connect(mix);
	surf.connect(noise);

	// Slightly different periods let the two sides drift in and out of sync.
	const swells = [-1, 1].map((side) => {
		const swell = ctx.createOscillator();
		swell.frequency.value = 0.075;
		const depth = ctx.createGain();
		depth.gain.value = 0.35;
		swell.connect(depth);
		swell.start();

		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		const filter = ctx.createBiquadFilter();
		filter.frequency.value = 1100;
		const sweep = ctx.createGain();
		sweep.gain.value = 800;
		depth.connect(sweep).connect(filter.frequency);
		const wash = ctx.createGain();
		depth.connect(wash.gain);
		const stereo = ctx.createStereoPanner();
		stereo.pan.value = side * 0.68;
		source.connect(filter).connect(wash).connect(stereo).connect(surf);
		source.start(0, side === 1 ? 2.3 : 0);

		// Keep a steady bass under the swelling upper voices.
		const pan = ctx.createStereoPanner();
		pan.pan.value = side * 0.62;
		pan.connect(drone);
		const pulse = ctx.createGain();
		depth.connect(pulse.gain);
		pulse.connect(pan);
		for (const [hz, amplitude] of [
			[105, 0.024],
			[157.5, 0.018],
			[210, 0.011],
			[262.5, 0.006],
			[420, 0.004],
		]) {
			const voice = ctx.createOscillator();
			voice.frequency.value = hz;
			voice.detune.value = side * 1.5;
			pitch.connect(voice.detune);
			const level = ctx.createGain();
			level.gain.value = amplitude;
			voice.connect(level).connect(hz === 105 ? pan : pulse);
			voice.start();
		}
		return { swell, depth, side };
	});
	return { drone, surf, swells };
}

function schedule(current) {
	const now = current.ctx.currentTime;
	if (!current.loop && current.next > now + 0.9) return;
	const at = Math.max(current.next, now + 0.06);
	const variation = current.settings.variation / 100;
	// At zero the same chord keeps breathing. At 50% we use the original progression.
	if (current.next && Math.random() < 2 * variation) {
		current.index = (current.index + (Math.random() < 0.4 * variation ? 2 : 1)) % chords.length;
	}
	const chord = chords[current.index];
	const stretch = 2 - 4 * variation;
	chord.forEach((note, i) => {
		tone(
			current,
			note,
			at + i * 0.18,
			random(12, 17) + stretch,
			i === 0 ? 0.043 : 0.024,
			(i - 2) * 0.28,
		);
	});

	const accents = Math.random() < 0.9 * variation ? 2 : 1;
	for (let i = 0; i < accents; i++) {
		const note = chord[Math.floor(random(1, chord.length))] + 12;
		tone(
			current,
			note,
			at + random(2, 4) + i * 3.2,
			random(3, 5),
			0.017,
			random(-0.55, 0.55),
			'triangle',
		);
	}
	current.next = at + (current.loop?.step ?? random(8, 11) + stretch);
}

function backgroundChords(current) {
	const { ctx, settings } = current;
	const step = 11.5 - 4 * (settings.variation / 100);
	const loop = { step, period: step * chords.length, sources: [] };
	const harmony = ctx.createGain();
	harmony.connect(current.harmony);
	const accents = ctx.createGain();
	accents.gain.value = settings.variation / 50;
	accents.connect(harmony);
	const sequence = { ...current, loop, harmony, accents };
	for (let i = 0; i < chords.length; i++) schedule(sequence);

	return () => {
		const now = ctx.currentTime;
		harmony.gain.setTargetAtTime(0, now, 0.8);
		for (const source of loop.sources) source.stop(now + 4);
	};
}

function updateChords(current) {
	if (current.fade || current !== session) return;
	const mode = current.settings.waves ? 'off' : document.hidden ? 'loop' : 'live';
	if (current.mode === mode) return;
	current.mode = mode;
	current.stopChords?.();
	current.stopChords = undefined;
	if (mode === 'off') return;
	if (mode === 'loop') {
		current.stopChords = backgroundChords(current);
	} else {
		schedule(current);
		const timer = setInterval(() => {
			try {
				schedule(current);
			} catch {
				current.fail();
			}
		}, 400);
		current.stopChords = () => clearInterval(timer);
	}
}

function applySettings(current, fade = 0.045) {
	const { ctx, mix, harmony, noise, accents, pitch, settings } = current;
	const now = ctx.currentTime;
	mix.gain.setTargetAtTime(softGain(settings.volume), now, fade);
	noise.gain.setTargetAtTime(settings.noise / 25, now, 0.045);
	accents.gain.setTargetAtTime(settings.variation / 50, now, 0.045);
	pitch.offset.setTargetAtTime(settings.pitch * 100, now, 0.045);
	harmony.gain.setTargetAtTime(settings.waves ? 0 : 1, now, 0.5);
	updateChords(current);
	if (settings.waves) current.waves ??= addWaves(current);
	if (current.waves) {
		const { drone, surf, swells } = current.waves;
		drone.gain.setTargetAtTime(settings.waves ? 1 : 0, now, 0.5);
		surf.gain.setTargetAtTime(settings.waves ? 0.045 : 0, now, 0.5);
		const variation = settings.variation / 100;
		for (const { swell, depth, side } of swells) {
			swell.frequency.setTargetAtTime(0.055 + side * 0.008 + variation * 0.08, now, 0.4);
			depth.gain.setTargetAtTime(0.35 + variation * 0.55, now, 0.4);
		}
	}
}

async function start(settings, send) {
	const Audio = window.AudioContext || window.webkitAudioContext;
	if (!Audio) {
		send({ domain: 'focus', action: 'unsupported' });
		return;
	}

	const current = { settings, index: 0, next: 0 };
	session = current;
	current.fail = () => {
		if (current !== session) return;
		dispose();
		send({ domain: 'focus', action: 'error' });
	};

	try {
		current.previousType = setAudioType('playback');
		const ctx = new Audio();
		current.ctx = ctx;
		await ctx.resume();
		if (current !== session) return;

		const mix = ctx.createGain();
		current.mix = mix;
		mix.gain.setValueAtTime(0, ctx.currentTime);
		mix.connect(ctx.destination);
		current.noise = ctx.createGain();
		current.noise.gain.value = 0;
		current.noise.connect(mix);
		current.harmony = ctx.createGain();
		current.harmony.connect(mix);
		current.accents = ctx.createGain();
		current.accents.connect(current.harmony);
		// One pitch offset in cents retunes both sounding and scheduled voices.
		current.pitch = ctx.createConstantSource();
		current.pitch.offset.value = current.settings.pitch * 100;
		current.pitch.start();
		current.buffer = addAir(current);
		current.onVisibility = () => {
			try {
				updateChords(current);
			} catch {
				current.fail();
			}
		};
		document.addEventListener('visibilitychange', current.onVisibility);
		applySettings(current, 0.25);
		send({ domain: 'focus', action: 'started' });
	} catch {
		current.fail();
	}
}

export function handle(command, send) {
	const { action } = command;
	if (action === 'start' && !session) {
		void start(command, send);
		return;
	}
	if (!session || session.fade) return;
	const { ctx, mix } = session;
	if (action === 'configure') {
		session.settings = command;
		if (!mix) return;
		try {
			applySettings(session);
		} catch {
			session.fail();
		}
	} else if (action === 'stop' && mix) {
		session.stopChords?.();
		session.stopChords = undefined;
		mix.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
		session.fade = setTimeout(() => {
			dispose();
			send({ domain: 'focus', action: 'stopped' });
		}, 260);
	}
}

export function dispose() {
	if (!session) return;
	const { ctx, stopChords, fade, previousType, onVisibility } = session;
	session = undefined;
	stopChords?.();
	clearTimeout(fade);
	if (onVisibility) document.removeEventListener('visibilitychange', onVisibility);
	if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
	if (previousType && navigator.audioSession?.type === 'playback') setAudioType(previousType);
}
