import { computed, ref, shallowRef } from 'vue';
import { __ } from '../../../runtime/text.js';
import { counted, emptyStatus, nextAsync, unavailableIssue, validIssue } from './status-state.js';

/*
 * The imperative shell of the Status tab: it runs the tests as site-health.js runs them and keeps
 * the state site-health/status-state.js computes.
 *
 * - The direct results (run by WordPress for the page's data) are counted at once, in order.
 * - Once the screen assets are ready (the plugins' scripts, `wp.hooks` among them), each
 *   asynchronous test runs in turn, by the plan WordPress gives it: `route` and `rest` request its
 *   `path` with its `headers` (the test route, `wp-admin/v1/site-health/tests/{key}`, or a plugin's
 *   REST route); null, a test only an Ajax handler runs (R1), is classic's failure issue, as is a
 *   failed request (its message, else "No details available"). Each async result and failure
 *   issue goes through the JS `site_status_test_result` filter when `wp.hooks` is there, as
 *   classic applies it.
 * - Each result is validated (validateIssueData()) before it is counted; after each, the menu's
 *   bubble shows the critical count (frameChannel.setMenuCounts()), as appendIssue() updates it.
 * - Then the counts are posted (`POST site-health/result`), and the answer's score is shown and
 *   spoken; its `menuCounts` go to the frame. A failed post is said in a notice and the ring keeps
 *   loading. With no test at all, the stored score is shown without a post.
 *
 * A result keeps how it is shown: a core result (`core` true) is inert, whatever a filter makes of
 * it; a plugin's REST answer, which has no `core`, is the plugin's. The failure issue is the page's
 * own text, shown inert.
 */

export const RESULT_ROUTE = 'wp-admin/v1/site-health/result';
const MENU_PATH = 'site-health.php';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );

/** What classic says once the tests are scored (announceTestsProgression()). */
const finishedText = ( progress ) => ( progress.status === 'good'
	? __( 'All site health tests have finished running. Your site is looking good.', 'default' )
	: __( 'All site health tests have finished running. There are items that should be addressed.', 'default' ) );

/**
 * Runs the Status tab's tests.
 *
 * @param {object}   options
 * @param {object}   options.api           The API (`get( route, params, { headers } )`, `post( route, body )`).
 * @param {object|Function} options.data   The page's data (`status`, `storedProgress`), or a
 *                                         function that gives it when a run starts.
 * @param {object}   [options.frameChannel] The frame's channel (`setMenuCounts()`).
 * @param {Function} [options.speak]       Speaks a message to screen reader users.
 * @param {Function} [options.say]         Says a failure in a page notice.
 * @param {Function} [options.assetsReady] Settles once the screen assets are ready.
 * @param {Function} [options.hooks]       Gives `wp.hooks` (default the window's), or nothing.
 * @return {{status: object, progress: object, label: object, finished: object, allClear: object, start: Function, stop: Function}}
 *         Refs of the state, the score (`progress`, `label` as WordPress names it) and whether the
 *         run is scored; start() runs it (a promise), stop() stops it, showStored() shows the
 *         stored score (the Info tab).
 */
export function useStatusRunner( {
	api,
	data,
	frameChannel = null,
	speak = () => {},
	say = () => {},
	assetsReady = () => Promise.resolve(),
	hooks = () => globalThis.wp?.hooks,
} ) {
	const status = shallowRef( emptyStatus() );
	const progress = shallowRef( null );
	const label = ref( 'loading' );
	const finished = ref( false );
	const allClear = computed( () => progress.value?.score === 100 );
	// Each start() is a run of its own; stop() and a later start() end the runs before it.
	let generation = 0;

	/** Passes an async result through the JS filter, keeping how it is shown. */
	function filtered( issue ) {
		const applyFilters = hooks()?.applyFilters;
		const result = typeof applyFilters === 'function' ? applyFilters( 'site_status_test_result', issue ) : issue;
		if ( ! isObject( result ) ) {
			return result;
		}
		const core = issue.core === true;
		return { ...result, core, requests: core ? list( issue.requests ) : [] };
	}

	/**
	 * Counts a result once it is valid (validateIssueData()). The page's own failure issue has no
	 * test name, which counted() gives it, so it is valid without one.
	 */
	function append( run, issue, { own = false } = {} ) {
		const valid = own ? isObject( issue ) && validIssue( { test: '', ...issue } ) : validIssue( issue );
		if ( run !== generation || ! valid ) {
			return;
		}
		status.value = counted( status.value, issue );
		frameChannel?.setMenuCounts?.( { [ MENU_PATH ]: status.value.issues.critical } );
	}

	/** The failure issue of a test, through the filter. */
	function appendUnavailable( run, url, description ) {
		append( run, filtered( { ...unavailableIssue( url, description ), core: true, requests: [] } ), { own: true } );
	}

	async function runAsync( run, entry ) {
		const url = typeof entry.path === 'string' ? entry.path : '';
		if ( ( entry.run !== 'route' && entry.run !== 'rest' ) || url === '' ) {
			appendUnavailable( run, url, __( 'No details available', 'default' ) );
			return;
		}
		let answer;
		try {
			answer = await api.get( url, undefined, { headers: entry.headers } );
		} catch ( error ) {
			if ( run !== generation ) {
				return;
			}
			console.warn( 'A Site Health test could not run.', error );
			appendUnavailable( run, url, typeof error?.message === 'string' && error.message !== '' ? error.message : __( 'No details available', 'default' ) );
			return;
		}
		if ( run !== generation || ! isObject( answer ) ) {
			return;
		}
		// A plugin's REST route answers its own result: it is the plugin's.
		const issue = entry.run === 'rest' ? { ...answer, core: false, requests: [] } : { ...answer, core: answer.core !== false };
		append( run, filtered( issue ) );
	}

	function show( scored ) {
		progress.value = isObject( scored?.progress ) ? scored.progress : null;
		label.value = typeof scored?.label === 'string' ? scored.label : 'loading';
		finished.value = true;
		if ( progress.value ) {
			speak( finishedText( progress.value ) );
		}
	}

	async function start() {
		const run = ++generation;
		const given = typeof data === 'function' ? data() : data;
		status.value = emptyStatus();
		progress.value = null;
		label.value = 'loading';
		finished.value = false;

		const direct = list( given?.status?.direct );
		const tests = list( given?.status?.async ).filter( isObject ).map( ( entry ) => ( { ...entry, completed: false } ) );
		if ( direct.length === 0 && tests.length === 0 ) {
			show( given?.storedProgress );
			return;
		}
		for ( const issue of direct ) {
			append( run, issue );
		}

		await assetsReady();
		for ( let entry = nextAsync( tests ); entry && run === generation; entry = nextAsync( tests ) ) {
			entry.completed = true;
			await runAsync( run, entry );
		}
		if ( run !== generation ) {
			return;
		}

		let answer;
		try {
			answer = await api.post( RESULT_ROUTE, { counts: { ...status.value.issues } } );
		} catch ( error ) {
			if ( run === generation ) {
				console.warn( 'The Site Health result could not be stored.', error );
				say( typeof error?.message === 'string' && error.message !== '' ? error.message : __( 'An error occurred while processing your request. Please try again later.', 'default' ) );
			}
			return;
		}
		if ( run !== generation ) {
			return;
		}
		frameChannel?.setMenuCounts?.( isObject( answer?.menuCounts ) ? answer.menuCounts : {} );
		show( answer );
	}

	/**
	 * Shows the stored score (`storedProgress`) and ends any run, as the Info tab's
	 * recalculateProgression() scores the stored counts.
	 */
	function showStored() {
		generation++;
		const given = typeof data === 'function' ? data() : data;
		show( given?.storedProgress );
	}

	return {
		status,
		progress,
		label,
		finished,
		allClear,
		start,
		showStored,
		stop: () => {
			generation++;
		},
	};
}
