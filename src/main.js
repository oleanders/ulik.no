import './app.css';
import './styles/shell.css';
import './projects/Focus/focus.css';
import './projects/Morse/morse.css';
import './projects/Nato/nato.css';
import './projects/Flow/flow.css';
import './projects/Robot/robot.css';
import './projects/Falling/falling.css';
import './projects/Diff/diff.css';
import './projects/Screen/screen.css';
import './projects/Illusions/illusions.css';
import './projects/Marble/marble.css';
import './projects/NearMiss/near-miss.css';
import './projects/Multiplication/multiplication.css';
import * as audio from './browser/audio.js';
import * as preview from './browser/preview.js';
import * as tools from './browser/tools.js';
import * as falling from './projects/Falling/falling.js';
import * as flow from './projects/Flow/flow.js';
import * as focus from './projects/Focus/focus.js';

// Restore after Elm renders, rather than while the previous page still determines layout.
history.scrollRestoration = 'manual';
const scrollPositions = new Map();
let currentEntry;
function rememberScroll() {
	if (currentEntry) scrollPositions.set(currentEntry, [window.scrollX, window.scrollY]);
}
// Capture before Elm replaces a tall page with a shorter one and the browser clamps scroll.
document.addEventListener('click', rememberScroll, true);
function focusMultiplicationAnswer(select = false) {
	const input = document.getElementById('multiplication-answer');
	input?.focus({ preventScroll: true });
	if (select) input?.select();
}
// iOS opens the keyboard only when focus is part of the actual user gesture.
document.addEventListener(
	'click',
	(event) => {
		if (event.target instanceof Element && event.target.closest('#multiplication-next')) {
			focusMultiplicationAnswer();
		} else if (
			event.target instanceof HTMLInputElement &&
			event.target.id === 'multiplication-answer' &&
			event.target.getAttribute('aria-invalid') === 'true'
		) {
			event.target.select();
		}
	},
	true,
);
document.addEventListener(
	'submit',
	(event) => {
		if (event.target instanceof HTMLFormElement && event.target.id === 'multiplication-form') {
			focusMultiplicationAnswer(true);
		}
	},
	true,
);
window.addEventListener('popstate', rememberScroll);
window.addEventListener(
	'scroll',
	() => {
		if (history.state?.ulikScrollKey === currentEntry) rememberScroll();
	},
	{ passive: true },
);
function historyEntry() {
	const key = history.state?.ulikScrollKey || crypto.randomUUID();
	history.replaceState({ ...history.state, ulikScrollKey: key }, '', location.href);
	return key;
}

// Elm must create its own anchors to install Browser.application navigation handlers.
// The prerendered body remains available until this synchronous startup.
document.body.replaceChildren();
const app = window.Elm.Main.init({ flags: { version: __APP_VERSION__, prerender: false } });
app.ports.focusStart.subscribe((plan) => focus.start(plan, app.ports.focusEvent.send));
app.ports.focusConfigure.subscribe(focus.configure);
app.ports.focusSetMix.subscribe((mix) => focus.configure({ mix }));
app.ports.focusQueue.subscribe(focus.queue);
app.ports.focusStop.subscribe(focus.stop);

const adapters = { audio, flow, falling, tools, preview };
let robot;
let marble;
let routeRevision = 0;
app.ports.send.subscribe((command) => {
	if (command.domain === 'navigation') {
		const revision = ++routeRevision;
		currentEntry = historyEntry();
		const position = command.scrollToTop ? [0, 0] : scrollPositions.get(currentEntry) || [0, 0];
		for (const adapter of Object.values(adapters)) adapter.dispose();
		focus.dispose();
		robot?.dispose();
		marble?.dispose();
		requestAnimationFrame(() => {
			if (revision !== routeRevision) return;
			app.ports.receive.send({ domain: 'navigation', url: command.url });
			requestAnimationFrame(() => {
				if (revision === routeRevision) window.scrollTo(...position);
			});
		});
		return;
	}
	if (command.domain === 'multiplication' && command.action === 'retry') {
		// Retry once without stealing focus from another control.
		if (
			document.activeElement === document.body ||
			document.activeElement?.id === 'multiplication-answer'
		) {
			focusMultiplicationAnswer(true);
		}
		return;
	}
	if (command.domain === 'nearMiss') {
		app.ports.receive.send({
			nearMissReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
		});
		return;
	}
	if (command.domain === 'marble') {
		const revision = routeRevision;
		import('./projects/Marble/marble.js')
			.then((module) => {
				marble = module;
				if (revision === routeRevision)
					marble.handle(command, (event) => app.ports.receive.send(event));
			})
			.catch(() => {
				if (revision === routeRevision)
					app.ports.receive.send({
						domain: 'marble',
						action: 'error',
						message: 'Kunne ikke laste 3D-banen. Last siden på nytt og prøv igjen.',
					});
			});
		return;
	}
	if (command.domain === 'robot') {
		const revision = routeRevision;
		import('./projects/Robot/robot.js').then((module) => {
			robot = module;
			if (revision === routeRevision)
				robot.handle(command, (event) => app.ports.receive.send(event));
		});
		return;
	}
	adapters[command.domain]?.handle(command, (event) => app.ports.receive.send(event));
});
