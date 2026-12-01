/*
 * The bulk skin's per-item progress (Bulk_Upgrader_Skin: before(), after(), bulk_footer()), from
 * the answers of the jobs a page runs one at a time: a functional core under the pages' imperative
 * shells (package-parts/run.js, for WordPress Updates and the `update.php` actions). Every function here is pure: it takes a
 * state and gives a new one (or the same one when nothing changes).
 *
 * - State: `{ items: Item[] }`, in the order the jobs run; an item's place is its number in the
 *   skin's "(n/m)" heading.
 * - Item: `{ key, name, phase: 'queued'|'running'|'done'|'failed', log: string[], message }`.
 *   `name` is the item's title as WordPress gives it (inline markup); `log` the upgrader's lines
 *   (inline markup); `message` the error's text, '' without one.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( typeof value === 'string' ? value : '' );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' && item !== '' );
const isKey = ( value ) => typeof value === 'string' && value !== '';

/**
 * The state of a run of `jobs`, each queued.
 *
 * @param {Array<{key: string, name?: string}>} jobs The jobs, in the order they run. A job without a
 *                                                   key, or with a key already given, is left out.
 * @return {{items: object[]}} The state.
 */
export function runState( jobs ) {
	const seen = new Set();
	const items = [];
	for ( const job of list( jobs ) ) {
		if ( ! isKey( job?.key ) || seen.has( job.key ) ) {
			continue;
		}
		seen.add( job.key );
		items.push( { key: job.key, name: text( job.name ), phase: 'queued', log: [], message: '' } );
	}
	return { items };
}

const update = ( state, key, from, change ) => {
	const index = state.items.findIndex( ( item ) => item.key === key && from.includes( item.phase ) );
	if ( index === -1 ) {
		return state;
	}
	const items = [ ...state.items ];
	items[ index ] = { ...items[ index ], ...change };
	return { ...state, items };
};

/**
 * The item `key` has started (the skin's before()).
 *
 * @param {object} state The state.
 * @param {string} key   The item.
 * @return {object} The state, or `state` itself when `key` is not queued.
 */
export function begun( state, key ) {
	return update( state, key, [ 'queued' ], { phase: 'running' } );
}

/**
 * The item `key` has ended (the skin's after()): done with its log, or failed with its log and
 * message.
 *
 * @param {object} state   The state.
 * @param {string} key     The item.
 * @param {{ok: boolean, log?: string[], message?: string}} outcome How it ended.
 * @return {object} The state, or `state` itself when `key` has not started or has ended.
 */
export function settled( state, key, outcome ) {
	const ok = outcome?.ok === true;
	return update( state, key, [ 'running', 'queued' ], { phase: ok ? 'done' : 'failed', log: strings( outcome?.log ), message: ok ? '' : text( outcome?.message ) } );
}

/**
 * Takes items out of the run (jobs a cancelled credentials dialog dropped, never sent or put back).
 *
 * @param {object}   state The state.
 * @param {string[]} keys  The items.
 * @return {object} The state, or `state` itself when none of them is in it.
 */
export function withoutItems( state, keys ) {
	const drop = new Set( list( keys ) );
	const items = state.items.filter( ( item ) => ! drop.has( item.key ) );
	return items.length === state.items.length ? state : { ...state, items };
}

/**
 * How the run stands.
 *
 * @param {object} state The state.
 * @return {{total: number, done: number, failed: number, ended: boolean}} The number of items, of
 *         those done and failed, and whether every item has ended (the skin's bulk_footer(): the
 *         end text and the complete actions show), never for a run without items.
 */
export function summary( state ) {
	const items = list( state?.items );
	const done = items.filter( ( item ) => item.phase === 'done' ).length;
	const failed = items.filter( ( item ) => item.phase === 'failed' ).length;
	return { total: items.length, done, failed, ended: items.length > 0 && done + failed === items.length };
}
