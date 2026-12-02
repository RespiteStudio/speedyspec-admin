import { h, inject, ref, watch, onMounted, onBeforeUnmount } from 'vue';

/*
 * <LegacyHtml :html="field.html" :assets="legacySections" @change="…" />
 *
 * Markup that plugins print with the classic Settings API (add_settings_field() and
 * add_settings_section() callbacks), which the admin endpoints capture and send as HTML,
 * with the scripts and styles the callbacks enqueued. This is the one place where HTML and
 * code from the API are used. It is trusted, same-origin, capability-gated plugin output:
 * the same trust classic WordPress gives it when it prints it on the screen, and the same
 * trust as loading the plugin's own script files.
 *
 * - The HTML becomes the content of an element this component owns, by setting its
 *   `innerHTML`, when it mounts and whenever `html` changes; never on other re-renders, so
 *   what the user typed survives them. It is never compiled as a Vue template: `{{ }}` and
 *   directives in it are plain text and attributes.
 * - `assets` (`{ scripts, styles, ajaxurl }` as the endpoint returns them) is set up the way
 *   the classic screen has it, once per visit for each item: `window.ajaxurl` when it is not
 *   defined; for each style, its file (for its `media`) and then its inline CSS, which apply while
 *   the component is there (see releaseAssets()); for each script, in load order,
 *   its localized data, its translations and its `before` code, then its file, then its
 *   `after` code. Files are loaded only when they are http(s) URLs of the admin's own origin
 *   (`sameOrigin`). Inline code runs by appending a `<script>` element whose text it is
 *   (never eval).
 * - Inside a page, the screen assets the page host loads for the page (what its classic screen
 *   queues on `admin_enqueue_scripts`, provided as `SCREEN_ASSETS`: `{ ready() }`) are set up
 *   first: each fill waits for them before it sets up its own assets and runs its scripts.
 * - After each fill, once the assets are ready, the `<script>` elements in the inserted HTML
 *   run in document order (each is replaced by a new element with the same attributes and
 *   text; an external `src` among them loads only from the admin's origin, and only classic
 *   scripts run). Then a bubbling `wp-admin:legacy-html` event (`detail: { container }`) is
 *   dispatched on the element: scripts that initialise controls only on document ready do
 *   so for the first fill, and must listen to this event to enhance later fills.
 * - Across the instances of a page (kit 1.11.0), the fills waiting to run their scripts run them
 *   one instance at a time, in document order, as a classic screen runs the scripts it prints:
 *   whichever instance was mounted, or had its assets ready, first (two table navigations are
 *   shown by their own components, which may be ready in either order). A fill waits for the
 *   waiting fills of the instances before it in the document; one that is replaced by a refill,
 *   or whose instance goes, stops waiting and holds up no other.
 * - Kit 1.12.0: a turn never holds up another instance. A refill or an unmount gives it back at
 *   once, also while its scripts are running (or waiting for a file); an activation that fails gives
 *   it back, and its error goes to the console; an earlier fill that is not ready holds up the later
 *   ready ones for `HOLD_MS` at most. A script of HTML that was replaced meanwhile does not run.
 * - Kit 1.12.1: a script a module-supporting browser never runs (`nomodule`, or a legacy
 *   `for`/`event` pair other than window and onload) is left as it is, neither run nor waited for:
 *   it fires no load or error. The turn being run is bounded: after `TURN_MS` the fills after it run,
 *   while its own later scripts still wait for its file. A fill that was replaced, or whose instance
 *   went, dispatches no `wp-admin:legacy-html`.
 * - `collect()` (exposed) returns the values of the controls inside, as a submitted form
 *   would send them: `[{ name, value }]` in document order. `change` is emitted when a
 *   control inside is edited.
 */

const CONTROLS = 'input, select, textarea';
const SKIPPED_TYPES = new Set( [ 'submit', 'button', 'reset', 'image', 'file' ] );
const CLASSIC_TYPES = new Set( [ '', 'text/javascript', 'application/javascript' ] );
export const FILLED_EVENT = 'wp-admin:legacy-html';
// Injection key of the page's screen assets: `{ ready(): Promise }` (runtime/PageHost.js).
export const SCREEN_ASSETS = 'wpAdminScreenAssets';
const once = new Map(); // Key => Promise, for the whole visit.

/**
 * The absolute URL of `src` when it is an http(s) URL of `origin`, else null.
 *
 * @param {string} src    Root-relative or absolute URL.
 * @param {string} origin Origin of the admin, e.g. `http://localhost:8890`.
 * @return {string|null} The URL, or null.
 */
export function sameOriginUrl( src, origin ) {
	if ( typeof src !== 'string' || src === '' || /[\u0000-\u001f\u007f]/.test( src ) || typeof origin !== 'string' || origin === '' || origin === 'null' ) {
		return null;
	}
	let url;
	try {
		url = new URL( src, origin );
	} catch {
		return null;
	}
	if ( ( url.protocol !== 'http:' && url.protocol !== 'https:' ) || url.origin !== origin ) {
		return null;
	}
	return url.href;
}

const isDisabled = ( control ) => Boolean( control.disabled ) || Boolean( control.matches?.( ':disabled' ) );

/**
 * The name and value pairs a form would submit for the given controls.
 *
 * @param {Iterable<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>} controls Controls in document order.
 * @return {{name: string, value: string}[]} Pairs.
 */
export function collectControls( controls ) {
	const pairs = [];
	for ( const control of controls ) {
		const name = control.name;
		const type = String( control.type ?? '' ).toLowerCase();
		if ( ! name || isDisabled( control ) || SKIPPED_TYPES.has( type ) ) {
			continue;
		}
		if ( type === 'checkbox' || type === 'radio' ) {
			if ( control.checked ) {
				pairs.push( { name, value: String( control.value ) } );
			}
			continue;
		}
		if ( String( control.tagName ).toUpperCase() === 'SELECT' ) {
			for ( const option of control.options ?? [] ) {
				if ( option.selected && ! option.disabled ) {
					pairs.push( { name, value: String( option.value ) } );
					if ( type !== 'select-multiple' ) {
						break;
					}
				}
			}
			continue;
		}
		pairs.push( { name, value: String( control.value ?? '' ) } );
	}
	return pairs;
}

/**
 * The names of the controls a form would consider, checked or not (an unchecked
 * checkbox is a control of the form that submits nothing).
 */
export function controlNames( controls ) {
	const names = [];
	for ( const control of controls ) {
		const type = String( control.type ?? '' ).toLowerCase();
		if ( control.name && ! isDisabled( control ) && ! SKIPPED_TYPES.has( type ) && ! names.includes( control.name ) ) {
			names.push( control.name );
		}
	}
	return names;
}

const legacyControls = ( root ) => root?.querySelectorAll?.( '.wp-admin-legacy-html input, .wp-admin-legacy-html select, .wp-admin-legacy-html textarea' ) ?? [];

/**
 * The values of the controls inside every LegacyHtml element under `root`, in document order.
 *
 * @param {Element} root Element that contains LegacyHtml elements, e.g. a form.
 * @return {{name: string, value: string}[]} Pairs.
 */
export const collectLegacy = ( root ) => collectControls( legacyControls( root ) );

/** The names of the controls inside every LegacyHtml element under `root`. */
export const legacyNames = ( root ) => controlNames( legacyControls( root ) );

const memo = ( key, run ) => {
	if ( ! once.has( key ) ) {
		once.set( key, run() );
	}
	return once.get( key );
};

/** Runs code by appending a script element whose text it is. */
function runInline( doc, code ) {
	if ( typeof code !== 'string' || code === '' ) {
		return;
	}
	const element = doc.createElement( 'script' );
	element.textContent = code;
	doc.head.appendChild( element );
	element.remove?.();
}

/**
 * Loads a file (script or stylesheet, for `media`); resolves when it loaded or failed.
 * `onElement` is given the element before it is added.
 */
function loadFile( doc, kind, url, media = '', onElement = () => {} ) {
	return new Promise( ( resolve ) => {
		const element = doc.createElement( kind === 'script' ? 'script' : 'link' );
		if ( kind === 'script' ) {
			element.async = false;
			element.src = url;
		} else {
			element.rel = 'stylesheet';
			if ( typeof media === 'string' && media !== '' && media !== 'all' ) {
				element.media = media;
			}
			element.href = url;
		}
		// A plugin asset that fails does not stop the screen.
		element.addEventListener( 'load', () => resolve( true ), { once: true } );
		element.addEventListener( 'error', () => resolve( false ), { once: true } );
		onElement( element );
		doc.head.appendChild( element );
	} );
}

const warned = new Set();

function fileUrl( doc, asset ) {
	if ( ! asset?.src ) {
		return null;
	}
	const url = asset.sameOrigin === false ? null : sameOriginUrl( asset.src, doc.location?.origin );
	if ( url === null && ! warned.has( asset.src ) ) {
		warned.add( asset.src );
		console.warn( 'Not loading ' + String( asset.handle ?? '' ) + ': not on the admin origin.' );
	}
	return url;
}

/*
 * The stylesheets and inline CSS loadAssets() added, by key: `{ elements: [ [ element, media ] ],
 * owners: Set, pinned, ready }`. An entry applies while an owner holds it (or for good when it was
 * loaded without one); otherwise its elements are switched off (`media` "not all"), and switched
 * on again when an owner takes it back: the file is never loaded twice.
 */
const styleEntries = new Map();

function applyStyle( entry ) {
	const on = entry.pinned || entry.owners.size > 0;
	if ( on === entry.on ) {
		return;
	}
	entry.on = on;
	for ( const [ element, media ] of entry.elements ) {
		element.media = on ? media : 'not all';
	}
}

function holdStyle( key, owner, create ) {
	let entry = styleEntries.get( key );
	if ( ! entry ) {
		entry = { elements: [], owners: new Set(), pinned: false, on: true, ready: null };
		styleEntries.set( key, entry );
		entry.ready = create( ( element ) => entry.elements.push( [ element, typeof element.media === 'string' ? element.media : '' ] ) );
	}
	if ( owner ) {
		entry.owners.add( owner );
	} else {
		entry.pinned = true;
	}
	applyStyle( entry );
	return entry.ready;
}

/**
 * Lets go of the styles loadAssets() set up for `owner`: those no other owner holds stop applying
 * (their elements stay, switched off, so that taking them again does not load them again).
 * Scripts cannot be undone and are not affected.
 *
 * @param {object} owner The owner given to loadAssets().
 */
export function releaseAssets( owner ) {
	if ( ! owner ) {
		return;
	}
	for ( const entry of styleEntries.values() ) {
		if ( entry.owners.delete( owner ) ) {
			applyStyle( entry );
		}
	}
}

/**
 * Sets up the scripts and styles plugins' fields need, as the classic screen has them.
 * Each item runs once per visit; calling again waits for the same work.
 *
 * Styles belong to `owner` (any object: a page visit, a component instance) until
 * releaseAssets( owner ): a style no owner holds any more stops applying, so that a stylesheet a
 * plugin loads for one screen does not style the next one, and applies again when an owner loads
 * it again. Styles loaded without an owner apply for the whole visit.
 *
 * @param {{scripts?: object[], styles?: object[], ajaxurl?: string}} assets As the endpoint returns them.
 * @param {Document} doc   Document.
 * @param {object}   win   Global object (`window`).
 * @param {object}   owner Optional. What the styles belong to.
 * @return {Promise<void>} Resolves when every asset is set up.
 */
export async function loadAssets( { scripts = [], styles = [], ajaxurl = '' } = {}, doc = globalThis.document, win = globalThis.window, owner = null ) {
	if ( ! doc?.head ) {
		return;
	}
	if ( win && typeof ajaxurl === 'string' && ajaxurl !== '' && win.ajaxurl === undefined && sameOriginUrl( ajaxurl, doc.location?.origin ) ) {
		win.ajaxurl = ajaxurl;
	}
	const list = ( value ) => ( Array.isArray( value ) ? value : [] );

	// The file by its URL, its inline CSS by the handle and the CSS: CSS added later to a style is
	// applied, while its file is only ever loaded once.
	await Promise.all( list( styles ).map( async ( style ) => {
		const url = fileUrl( doc, style );
		if ( url ) {
			await holdStyle( 'file:' + url, owner, ( onElement ) => loadFile( doc, 'style', url, style.media, onElement ) );
		}
		if ( typeof style.after === 'string' && style.after !== '' ) {
			await holdStyle( 'css:' + style.handle + '\u0000' + style.after, owner, ( onElement ) => {
				const element = doc.createElement( 'style' );
				element.textContent = style.after;
				onElement( element );
				doc.head.appendChild( element );
			} );
		}
	} ) );

	for ( const script of list( scripts ) ) {
		// Keyed by the handle and its inline code: localized data that changed (a new nonce, say) is
		// applied again, while the file itself is only ever loaded once.
		const inline = [ script.data, script.translations, script.before, script.after ].map( ( code ) => ( typeof code === 'string' ? code : '' ) );
		await memo( 'script:' + script.handle + '\u0000' + inline.join( '\u0000' ), async () => {
			runInline( doc, script.data );
			runInline( doc, script.translations );
			runInline( doc, script.before );
			const url = fileUrl( doc, script );
			if ( url ) {
				await memo( 'file:' + url, () => loadFile( doc, 'script', url ) );
			}
			runInline( doc, script.after );
		} );
	}
}

/**
 * Whether a browser that supports modules never runs `script` (HTML, "prepare the script element"):
 * it has `nomodule`, or a legacy `for`/`event` pair other than `window` and `onload`. Such a script
 * fires neither load nor error.
 *
 * @param {Element} script A classic script element.
 * @return {boolean} Whether it never runs.
 */
function neverRuns( script ) {
	if ( script.hasAttribute?.( 'nomodule' ) ) {
		return true;
	}
	if ( ! script.hasAttribute?.( 'for' ) || ! script.hasAttribute?.( 'event' ) ) {
		return false;
	}
	const target = String( script.getAttribute( 'for' ) ).trim().toLowerCase();
	const event = String( script.getAttribute( 'event' ) ).trim().toLowerCase();
	return target !== 'window' || ( event !== 'onload' && event !== 'onload()' );
}

/**
 * Runs the scripts inside freshly inserted HTML, in document order (a script file has loaded, or
 * failed, before the next script runs), and announces the fill.
 *
 * @param {Element}  container The element whose HTML was set.
 * @param {Document} doc       Document.
 * @param {Function} current   Optional. Whether the fill is still the container's (kit 1.12.1): once
 *                             it is not, no further script runs and no event is dispatched.
 * @return {Promise<void>} Resolves when every script has run.
 */
export async function activate( container, doc = globalThis.document, current = () => true ) {
	if ( ! container || ! doc ) {
		return;
	}
	for ( const old of [ ...( container.querySelectorAll?.( 'script' ) ?? [] ) ] ) {
		if ( ! current() || ( container.contains && ! container.contains( old ) ) ) {
			continue; // The HTML was replaced meanwhile (kit 1.12.0): its scripts do not run.
		}
		const type = String( old.getAttribute?.( 'type' ) ?? '' ).trim().toLowerCase();
		if ( ! CLASSIC_TYPES.has( type ) ) {
			continue; // Data blocks (JSON, templates) stay as they are.
		}
		if ( neverRuns( old ) ) {
			continue; // Kit 1.12.1: as in a module-supporting browser, neither run nor waited for.
		}
		const fresh = doc.createElement( 'script' );
		for ( const attribute of [ ...( old.attributes ?? [] ) ] ) {
			if ( attribute.name !== 'src' ) {
				fresh.setAttribute( attribute.name, attribute.value );
			}
		}
		const src = old.getAttribute?.( 'src' );
		if ( src ) {
			const url = sameOriginUrl( src, doc.location?.origin );
			if ( url === null ) {
				console.warn( 'Not loading a script of another origin from a settings field.' );
				old.remove?.();
				continue;
			}
			fresh.async = false;
			const done = new Promise( ( resolve ) => {
				fresh.addEventListener( 'load', resolve, { once: true } );
				fresh.addEventListener( 'error', resolve, { once: true } );
			} );
			fresh.src = url;
			old.replaceWith( fresh );
			await done;
		} else {
			fresh.textContent = old.textContent;
			old.replaceWith( fresh );
		}
	}
	const Event = globalThis.CustomEvent;
	if ( Event && container.dispatchEvent && current() ) {
		container.dispatchEvent( new Event( FILLED_EVENT, { bubbles: true, detail: { container } } ) );
	}
}

/*
 * The fills waiting to run their scripts (kit 1.11.0): `{ element, order, ready, holds, finish,
 * release }`, where `order` is when the fill started, `ready` says its assets are set up, and
 * `holds` that it still holds up the ready fills after it in the document. The first of them in
 * document order runs when it is ready, one at a time (see runWaiting()).
 *
 * Kit 1.12.0: a turn never holds up another instance.
 * - The fill being run (`active`) gives the queue back as soon as it is replaced or its instance
 *   goes, even while its activate() still waits for a script file (an element that left the
 *   document never loads it).
 * - An activation that fails gives the queue back, and its error goes to the console.
 * - An earlier fill that is not ready holds the ready fills after it for HOLD_MS at most. Fills
 *   that are waiting for the same screen assets get ready together, so the document order holds
 *   among them. After HOLD_MS, the fills that are still not ready stop holding the others up, and
 *   each runs when it gets ready.
 */
export const HOLD_MS = 2000;
/*
 * Kit 1.12.1: how long the fill being run holds the queue at most. A script file that neither
 * loaded nor failed by then keeps loading, and its instance's later scripts still wait for it, but
 * the fills after it run. Generous, so that a slow file on a loaded server keeps the document order.
 */
export const TURN_MS = 10000;
let waiting = [];
let started = 0;
let running = false;
let active = null;
let holdTimer = null;
let turnTimer = null;

function stopTurn() {
	if ( turnTimer !== null ) {
		globalThis.clearTimeout( turnTimer );
		turnTimer = null;
	}
}

/** Resolves after TURN_MS: the bound of the turn being run. */
function turnBound() {
	stopTurn();
	return new Promise( ( resolve ) => {
		turnTimer = globalThis.setTimeout( () => {
			turnTimer = null;
			resolve();
		}, TURN_MS );
	} );
}

/**
 * Whether fill `a` runs before fill `b`: its element comes first in the document, else it started
 * first. (Elements outside the document are expected only for a moment, before the element is
 * placed, e.g. a meta-box teleport host; between those and the others, the start order decides.)
 */
function runsBefore( a, b ) {
	const position = a.element.compareDocumentPosition?.( b.element ) ?? 0;
	// 1: not in the same document (or tree); 4: b follows a; 2: b precedes a.
	if ( ! ( position & 1 ) && ( position & 4 ) ) {
		return true;
	}
	if ( ! ( position & 1 ) && ( position & 2 ) ) {
		return false;
	}
	return a.order < b.order;
}

function stopHold() {
	if ( holdTimer !== null ) {
		globalThis.clearTimeout( holdTimer );
		holdTimer = null;
	}
}

/** The ready fills wait behind one that is not ready: after HOLD_MS, those not ready stop holding. */
function startHold() {
	if ( holdTimer !== null || ! waiting.some( ( entry ) => entry.ready ) ) {
		return;
	}
	holdTimer = globalThis.setTimeout( () => {
		holdTimer = null;
		for ( const entry of waiting ) {
			if ( ! entry.ready ) {
				entry.holds = false;
			}
		}
		runWaiting();
	}, HOLD_MS );
}

/** Runs the scripts of the waiting fills, the first in document order first, while it is ready. */
async function runWaiting() {
	if ( running ) {
		return;
	}
	running = true;
	try {
		for ( ;; ) {
			// A fill that stopped holding the others up runs whenever it is ready.
			const candidates = waiting.filter( ( entry ) => entry.ready || entry.holds );
			if ( candidates.length === 0 ) {
				stopHold();
				return;
			}
			const next = candidates.reduce( ( first, entry ) => ( runsBefore( entry, first ) ? entry : first ) );
			if ( ! next.ready ) {
				startHold();
				return;
			}
			stopHold();
			waiting.splice( waiting.indexOf( next ), 1 );
			active = next;
			try {
				// A replaced or gone fill releases the queue at once, whatever activate() still waits
				// for; any fill releases it after TURN_MS, while its activation goes on.
				const activation = activate( next.element, globalThis.document, () => ! next.isReleased );
				// A failure after the turn ended still goes to the console.
				activation.catch( ( error ) => console.error( error ) );
				await Promise.race( [ activation.catch( () => {} ), next.released, turnBound() ] );
			} finally {
				stopTurn();
				if ( active === next ) {
					active = null;
				}
				next.finish();
			}
		}
	} finally {
		running = false;
	}
}

/** A fill waiting for its turn to run the scripts of `element`. */
function waitTurn( element ) {
	const entry = { element, order: ++started, ready: false, holds: true, isReleased: false, finish: () => {}, release: () => {} };
	entry.done = new Promise( ( resolve ) => {
		entry.finish = resolve;
	} );
	entry.released = new Promise( ( resolve ) => {
		entry.release = () => {
			entry.isReleased = true;
			resolve();
		};
	} );
	waiting.push( entry );
	return {
		// Its assets are set up: it runs once the fills before it in the document have run.
		run() {
			entry.ready = true;
			runWaiting();
			return entry.done;
		},
		// Replaced or gone: it stops waiting, or stops being run, and the fills after it may run.
		cancel() {
			entry.release();
			const index = waiting.indexOf( entry );
			if ( index !== -1 ) {
				waiting.splice( index, 1 );
				entry.finish();
				runWaiting();
			}
		},
	};
}

/**
 * Forgets every waiting fill and the one being run, for tests: one test's stuck fill does not hold
 * up the next test's. Not for pages.
 */
export function resetActivations() {
	stopHold();
	stopTurn();
	for ( const entry of waiting ) {
		entry.finish();
	}
	active?.release();
	waiting = [];
	active = null;
	running = false;
}

/**
 * Puts HTML in the container. For `tbody` (kit 1.8.0) the HTML is parsed inside a table context,
 * so that `<tr>` and `<td>` survive, as in a classic list table's body.
 *
 * @param {Element} element Container.
 * @param {string}  html    HTML.
 * @param {string}  tag     The container's tag prop.
 */
function setHtml( element, html, tag ) {
	if ( tag !== 'tbody' ) {
		element.innerHTML = html;
		return;
	}
	const template = element.ownerDocument.createElement( 'template' );
	template.innerHTML = '<table><tbody>' + html + '</tbody></table>';
	const body = template.content.querySelector( 'tbody' );
	element.replaceChildren( ...( body ? [ ...body.childNodes ] : [] ) );
}

/** The element a `tag` prop renders: `span` and `tbody` as given, anything else `div`. */
const TAGS = new Set( [ 'span', 'tbody' ] );

export default {
	name: 'WpAdminLegacyHtml',
	props: {
		html: { type: String, default: '' },
		tag: { type: String, default: 'div' },
		assets: { type: Object, default: () => ( {} ) },
	},
	emits: [ 'change' ],
	setup( props, { emit, expose } ) {
		const container = ref( null );
		const screenAssets = inject( SCREEN_ASSETS, null );
		// The styles of its assets are this instance's: they stop applying when it goes.
		const owner = {};
		const onEdit = () => emit( 'change' );
		let fills = 0;
		let turn = null; // The current fill's place among the waiting fills.

		async function fill() {
			const element = container.value;
			if ( ! element ) {
				return;
			}
			const mine = ++fills;
			turn?.cancel();
			const own = waitTurn( element );
			turn = own;
			setHtml( element, props.html, props.tag );
			// The screen's own assets come first, as on the classic screen; a failure does not stop the fill.
			await Promise.resolve( screenAssets?.ready?.() ).catch( () => {} );
			if ( mine !== fills || container.value !== element ) {
				own.cancel();
				return;
			}
			await loadAssets( props.assets, globalThis.document, globalThis.window, owner );
			if ( mine === fills && container.value === element ) {
				// The scripts run after those of the fills before this one in the document.
				await own.run();
			} else {
				own.cancel();
			}
		}

		onMounted( () => {
			container.value?.addEventListener?.( 'input', onEdit );
			container.value?.addEventListener?.( 'change', onEdit );
			fill();
		} );
		onBeforeUnmount( () => {
			fills++;
			turn?.cancel();
			container.value?.removeEventListener?.( 'input', onEdit );
			container.value?.removeEventListener?.( 'change', onEdit );
			releaseAssets( owner );
		} );
		watch( () => props.html, fill, { flush: 'post' } );

		expose( {
			collect: () => collectControls( container.value?.querySelectorAll?.( CONTROLS ) ?? [] ),
			element: () => container.value,
		} );

		return () => h( TAGS.has( props.tag ) ? props.tag : 'div', { ref: container, class: 'wp-admin-legacy-html' } );
	},
};
