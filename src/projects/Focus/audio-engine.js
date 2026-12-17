const samplesPerSecond = 100;

export class AudioEngine {
	nextStart = 0;

	constructor(context, plan, events) {
		this.context = context;
		this.plan = plan;
		this.events = events;
		this.channels = createChannels(context, plan);
		startLayer(this.channels, this.channels.noise, plan.background);
		this.applyMix(plan.mix, plan.fade.start);
	}

	configure({ mix, sequence }) {
		this.applyMix(mix, this.plan.fade.slider);
		if (sequence !== undefined) this.setSequence(sequence);
	}

	applyMix(mix, volumeFade) {
		const { fade } = this.plan;
		const { master, noise, pitch, accents, notes } = this.channels;
		const now = this.context.currentTime;
		master.gain.setTargetAtTime(mix.volume, now, volumeFade);
		noise.gain.setTargetAtTime(mix.noise, now, fade.slider);
		pitch.offset.setTargetAtTime(mix.cents, now, fade.slider);
		accents.gain.setTargetAtTime(mix.accents, now, fade.slider);
		notes.gain.setTargetAtTime(mix.notes, now, fade.crossfade);
		this.applyStereoMix(mix, now);
	}

	applyStereoMix(mix, now) {
		const { stereo, fade } = this.plan;
		const { tones, stereoNoise } = this.channels;
		if (!this.swells && (mix.tones || mix.stereoNoise)) {
			this.swells = stereo.map((layer) => startLayer(this.channels, stereoNoise, layer));
		}
		tones.gain.setTargetAtTime(mix.tones, now, fade.crossfade);
		stereoNoise.gain.setTargetAtTime(mix.stereoNoise, now, fade.crossfade);
		this.swells?.forEach(({ oscillator, signal }, index) => {
			const target = mix.swells[index];
			oscillator.frequency.setTargetAtTime(target.speed, now, fade.swell);
			signal.gain.setTargetAtTime(target.depth, now, fade.swell);
		});
	}

	setSequence(sequence) {
		if (!sequence) return this.stopSequence();
		if (this.sequence) return this.queue(sequence);

		this.sequence = sequence;
		this.startSequence();
		document.addEventListener('visibilitychange', this.onVisibilityChange);
	}

	queue(sequence) {
		if (this.sequence) this.sequence = sequence;
	}

	stopSequence() {
		document.removeEventListener('visibilitychange', this.onVisibilityChange);
		this.sequence = null;
		this.cancel?.();
		this.cancel = undefined;
	}

	fadeOut() {
		this.stopSequence();
		this.channels.master.gain.setTargetAtTime(0, this.context.currentTime, this.plan.fade.stop);
	}

	onVisibilityChange = () => {
		try {
			this.cancel();
			this.cancel = undefined;
			this.startSequence();
		} catch {
			this.events.onError();
		}
	};

	startSequence() {
		this.cancel = document.hidden ? this.repeatOnAudioClock() : this.startScheduler();
	}

	startScheduler() {
		this.scheduleNext();
		const timer = setInterval(() => {
			try {
				this.scheduleNext();
			} catch {
				this.events.onError();
			}
		}, 400);
		return () => clearInterval(timer);
	}

	nextStartTime() {
		return Math.max(this.nextStart, this.context.currentTime + 0.06);
	}

	scheduleNext() {
		const lookAheadSeconds = 0.9;
		if (this.nextStart > this.context.currentTime + lookAheadSeconds) return;
		const start = this.nextStartTime();
		const { live } = this.sequence;
		playPhrase(this.channels, this.plan.detune, live, start);
		this.nextStart = start + live.interval;
		this.events.onAdvance();
	}

	// Safari may suspend JavaScript timers in the background. The audio clock keeps running.
	repeatOnAudioClock() {
		const { notes, accents, pitch } = this.channels;
		const { loop } = this.sequence;
		const channels = { pitch, notes: gain(notes, 1), accents: gain(accents, 1) };
		const repeat = { period: loop.interval, sources: [] };
		playPhrase(channels, this.plan.detune, loop, this.nextStartTime(), repeat);

		return () => {
			const now = this.context.currentTime;
			channels.notes.gain.setTargetAtTime(0, now, this.plan.fade.loop);
			channels.accents.gain.setTargetAtTime(0, now, this.plan.fade.loop);
			for (const source of repeat.sources) source.stop(now + 4);
		};
	}
}

function createChannels(context, plan) {
	const master = gain(context.destination, 0);
	const noise = gain(master, 0);
	const notes = gain(master, 1);
	return {
		master,
		noise,
		notes,
		pitch: startPitchControl(context, plan.mix.cents),
		accents: gain(notes, 1),
		tones: gain(master, 0),
		stereoNoise: gain(noise, 0),
		buffer: createNoiseBuffer(context, plan.noiseSeconds),
	};
}

function startPitchControl(context, cents) {
	const pitch = context.createConstantSource();
	pitch.offset.value = cents;
	pitch.start();
	return pitch;
}

function createNoiseBuffer(context, seconds) {
	const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
	const samples = buffer.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	return buffer;
}

function startLayer(channels, noiseOutput, layer) {
	const context = noiseOutput.context;
	const oscillator = context.createOscillator();
	oscillator.type = layer.swell.waveform;
	oscillator.frequency.value = layer.swell.speed;
	const signal = context.createGain();
	signal.gain.value = layer.swell.depth;
	oscillator.connect(signal);
	oscillator.start();

	startNoise(channels.buffer, noiseOutput, layer.noise, signal);
	if (layer.tones.length) startTones(channels, layer, signal);
	return { oscillator, signal };
}

function startNoise(buffer, output, noise, signal) {
	const context = output.context;
	const source = context.createBufferSource();
	source.buffer = buffer;
	source.loop = true;
	const filter = context.createBiquadFilter();
	filter.type = noise.filter;
	filter.frequency.value = noise.cutoff;
	if (noise.sweep) signal.connect(gain(filter.frequency, noise.sweep, context));

	const destination = noise.pan ? pan(output, noise.pan) : output;
	source.connect(filter).connect(pulsingGain(destination, signal, noise.level));
	source.start(0, noise.offset);
}

function startTones({ tones, pitch }, layer, signal) {
	const steady = pan(tones, layer.pan);
	const pulsing = pulsingGain(steady, signal, 1);
	for (const tone of layer.tones) {
		const output = gain(tone.pulsing ? pulsing : steady, tone.volume);
		startVoice(output, tone, pitch, layer.cents);
	}
}

function playPhrase(channels, detune, phrase, start, repeat) {
	for (const note of phrase.notes) {
		const output = note.accent ? channels.accents : channels.notes;
		playNote(output, note, { start: start + note.start, pitch: channels.pitch, detune, repeat });
	}
}

function playNote(output, note, { start, pitch, repeat, detune }) {
	const stereo = pan(output, note.pan);
	const envelope = gain(stereo, 0);
	if (repeat) repeatEnvelope(envelope, note, start, repeat);
	else scheduleEnvelope(envelope.gain, note, start);

	const voices = detune.map((cents) => startVoice(envelope, note, pitch, cents, start));
	for (const voice of voices) {
		if (repeat) repeat.sources.push(voice);
		else voice.stop(start + note.duration + 0.02);
	}
	voices[0].onended = () => {
		for (const voice of voices) pitch.disconnect(voice.detune);
		envelope.disconnect();
		stereo.disconnect();
	};
}

function startVoice(output, tone, pitch, cents, start = 0) {
	const voice = output.context.createOscillator();
	voice.type = tone.waveform;
	voice.frequency.value = tone.frequency;
	voice.detune.value = cents;
	pitch.connect(voice.detune);
	voice.connect(output);
	voice.start(start);
	return voice;
}

function scheduleEnvelope(gain, note, start) {
	gain.setValueAtTime(0, start);
	gain.linearRampToValueAtTime(note.volume, start + note.attack);
	gain.setTargetAtTime(0, start + note.release, note.decay);
	gain.linearRampToValueAtTime(0, start + note.duration);
}

function repeatEnvelope(envelope, note, start, repeat) {
	const source = envelope.context.createBufferSource();
	source.buffer = volumeCurve(envelope.context, note, repeat.period);
	source.playbackRate.value = samplesPerSecond / source.buffer.sampleRate;
	source.loop = true;
	source.connect(envelope.gain);
	source.start(start);
	repeat.sources.push(source);
}

function volumeCurve(context, note, period) {
	const buffer = context.createBuffer(1, Math.round(period * samplesPerSecond), 8000);
	const samples = buffer.getChannelData(0);
	for (let i = 0; i < note.duration * samplesPerSecond; i++) {
		const time = i / samplesPerSecond;
		const fadeIn = time / note.attack;
		const fadeOut = (note.duration - time) / (note.duration - note.release);
		samples[i] = note.volume * Math.min(fadeIn, 1, fadeOut);
	}
	return buffer;
}

function pulsingGain(output, signal, level) {
	const volume = gain(output, level);
	signal.connect(volume.gain);
	return volume;
}

function gain(output, level, context = output.context) {
	const node = context.createGain();
	node.gain.value = level;
	node.connect(output);
	return node;
}

function pan(output, position) {
	const node = output.context.createStereoPanner();
	node.pan.value = position;
	node.connect(output);
	return node;
}
