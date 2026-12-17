import './app.css';
import './styles/shell.css';
import './styles/audio.css';
import './styles/experiments.css';
import './styles/tools.css';
import './styles/marble.css';
import * as audio from './browser/audio.js';
import * as falling from './browser/falling.js';
import * as flow from './browser/flow.js';
import * as focus from './browser/focus.js';
import * as preview from './browser/preview.js';
import * as tools from './browser/tools.js';

// Restore after Elm renders, rather than while the previous page still determines layout.
history.scrollRestoration = 'manual';
const scrollPositions = new Map();
let currentEntry;
function rememberScroll() {
	if (currentEntry) scrollPositions.set(currentEntry, [window.scrollX, window.scrollY]);
}
// Capture before Elm replaces a tall page with a shorter one and the browser clamps scroll.
document.addEventListener('click', rememberScroll, true);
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
	if (command.domain === 'marble') {
		const revision = routeRevision;
		import('./browser/marble.js')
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
		import('./browser/robot.js').then((module) => {
			robot = module;
			if (revision === routeRevision)
				robot.handle(command, (event) => app.ports.receive.send(event));
		});
		return;
	}
	adapters[command.domain]?.handle(command, (event) => app.ports.receive.send(event));
});
