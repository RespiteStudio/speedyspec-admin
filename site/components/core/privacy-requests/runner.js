import { inject, onBeforeUnmount, reactive } from 'vue';
import { advanced, failedState, isFileUrl, runState, summary } from './runner-state.js';
import { failureText } from '../list-table-parts/page-chrome.js';

/*
 * The exporter and eraser runs of the request rows, the imperative shell over runner-state.js
 * (privacy-tools.js's click handlers): one route call per page of each runner, the action's state
 * and progress while it runs, then its success or failed state and the request's results row.
 */

const ROUTE = 'wp-admin/v1/privacy/requests/';

// The row actions and next steps that run, and what each runs.
const ACTIONS = {
	download: { kind: 'export', sendAsEmail: false },
	sendExport: { kind: 'export', sendAsEmail: true },
	forceErase: { kind: 'erase' },
	erase: { kind: 'erase' },
};

/**
 * The runs of a list's requests. Call it in the page's `setup()`: it injects `assignLocation`
 * (default location.assign()), which a finished download follows.
 *
 * - `states[ id ]`: `{ actions: { [action]: { phase, progress } }, processing, results }` for a
 *   request run since the last reset: each action's phase (`processing`, `success` or `failed`),
 *   whether one runs (the row actions' `processing` class) and the results row's summary, or null.
 * - `phaseOf( id, action )`: an action's phase, `idle` before its first run.
 * - `run( item, action, { type, count } )`: runs `download` or `sendExport` (exports) or
 *   `forceErase` or `erase` (erasures) for the row: posts `privacy/requests/{id}/export` with
 *   `{ type, exporter, page, sendAsEmail }`, or `/erase` with `{ type, eraser, page }`, step after
 *   step as runner-state.js says. A step that fails ends the run with its message. At the end of
 *   a download with an http(s) file URL the file is followed. A second run of a request while one
 *   runs is ignored.
 * - `reset()`: drops every state, and the answers of runs still on their way.
 *
 * The runs stop when the page goes away (classic's Ajax loop ends with its page): no step is
 * posted and no file followed after the unmount.
 *
 * @param {{post: Function}} api The admin API.
 * @return {{states: object, phaseOf: Function, run: Function, reset: Function}} The runs.
 */
export function useRequestRunner( api ) {
	const assign = inject( 'assignLocation', null ) ?? ( ( url ) => globalThis.location?.assign?.( url ) );
	const states = reactive( {} );
	let generation = 0;

	function phaseOf( id, action ) {
		return states[ id ]?.actions?.[ action ]?.phase ?? 'idle';
	}

	function body( state, type ) {
		return state.kind === 'export'
			? { type, exporter: state.index, page: state.page, sendAsEmail: state.sendAsEmail }
			: { type, eraser: state.index, page: state.page };
	}

	async function run( item, action, { type, count } ) {
		const id = item?.id;
		const what = ACTIONS[ action ];
		if ( ! Number.isInteger( id ) || ! what || states[ id ]?.processing ) {
			return;
		}
		const mine = generation;
		let state = runState( { count, kind: what.kind, sendAsEmail: what.sendAsEmail === true } );
		// clearResultsAfterRow() and setExportProgress( 0 ): the run starts from no results.
		const entry = states[ id ] ?? { actions: {}, processing: false, results: null };
		entry.actions = { ...entry.actions, [ action ]: { phase: 'processing', progress: state.progress } };
		entry.processing = true;
		entry.results = null;
		states[ id ] = entry;
		const shown = () => states[ id ];

		try {
			let step = { index: state.index, page: state.page };
			while ( step ) {
				const answer = await api.post( ROUTE + id + '/' + state.kind, body( state, type ) );
				if ( mine !== generation ) {
					return;
				}
				const moved = advanced( state, answer );
				state = moved.state;
				step = moved.next;
				shown().actions[ action ].progress = moved.progress;
			}
		} catch ( error ) {
			if ( mine !== generation ) {
				return;
			}
			state = failedState( state, failureText( error ) );
		}

		const result = summary( state );
		const current = shown();
		current.actions[ action ] = { phase: result.failed ? 'failed' : 'success', progress: state.progress };
		current.processing = false;
		current.results = result.shown ? result : null;
		if ( ! result.failed && isFileUrl( state.url ) ) {
			assign( state.url );
		}
	}

	function reset() {
		generation++;
		for ( const id of Object.keys( states ) ) {
			delete states[ id ];
		}
	}

	onBeforeUnmount( reset );

	return { states, phaseOf, run, reset };
}
