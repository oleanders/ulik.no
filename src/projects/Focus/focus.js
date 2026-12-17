import { AudioEngine } from './audio-engine.js';

let activeSession;

export async function start(plan, notify) {
	if (activeSession) return;
	const AudioContext = window.AudioContext || window.webkitAudioContext;
	if (!AudioContext) return notify('unsupported');

	const session = { plan, notify };
	activeSession = session;
	try {
		session.previousAudioType = setAudioSessionType('playback');
		session.context = new AudioContext();
		await session.context.resume();
		if (session === activeSession) startEngine(session);
	} catch {
		finish(session, 'error');
	}
}

function startEngine(session) {
	session.engine = new AudioEngine(session.context, session.plan, {
		onAdvance: () => session.notify('advance'),
		onError: () => finish(session, 'error'),
	});
	session.engine.setSequence(session.plan.sequence);
	session.notify('started');
}

export function configure(changes) {
	const session = activeSession;
	if (!session || session.stopTimer) return;
	try {
		if (session.engine) session.engine.configure(changes);
		else session.plan = { ...session.plan, ...changes };
	} catch {
		finish(session, 'error');
	}
}

export function queue(sequence) {
	activeSession?.engine?.queue(sequence);
}

export function stop() {
	const session = activeSession;
	if (!session?.engine || session.stopTimer) return;

	try {
		session.engine.fadeOut();
		session.stopTimer = setTimeout(() => finish(session, 'stopped'), 260);
	} catch {
		finish(session, 'error');
	}
}

function finish(session, action) {
	if (session !== activeSession) return;
	dispose();
	session.notify(action);
}

export function dispose() {
	const session = activeSession;
	if (!session) return;
	activeSession = undefined;

	clearTimeout(session.stopTimer);
	session.engine?.stopSequence();
	const { context, previousAudioType } = session;
	if (context && context.state !== 'closed') void context.close().catch(() => {});
	if (previousAudioType && navigator.audioSession?.type === 'playback') {
		setAudioSessionType(previousAudioType);
	}
}

function setAudioSessionType(type) {
	try {
		const audioSession = navigator.audioSession;
		if (!audioSession || audioSession.type === type) return;
		const previousType = audioSession.type;
		audioSession.type = type;
		return previousType;
	} catch {
		// Safari can allow playback even when it blocks changes to the audio session.
	}
}
