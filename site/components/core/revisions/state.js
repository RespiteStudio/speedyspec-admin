/*
 * Compare Revisions' model (functional core): what revisions.js's FrameState, Buttons, Slider,
 * Diffs and Router keep, as plain values. A state is
 *
 *     { ids, toIndex, fromIndex, compareTwo, diffs, pending }
 *
 * - `ids`: the revisions' IDs, oldest first (the page's `settings.revisionData`);
 * - `toIndex`: the position shown (`to`); `fromIndex`: the one it is compared with, or null for
 *   none (the first revision, compared with nothing: the diff key's 0). With one handle `from` is
 *   the revision before `to`; in compare-two mode it is any one before `to`;
 * - `diffs`: the fields of each pair loaded, by diff key (`'<from>:<to>'`, as the diffs route
 *   and `diffData` name them); `pending`: the keys asked for and not answered yet.
 *
 * Every function is pure: it returns a new state, or the one given when nothing changes.
 */

// revisions.js loadAll( ids, to, 40 ): how many diffs are preloaded.
const PRELOAD = 40;
// A diff that shows a change: the classes of WP_Text_Diff_Renderer_Table's changed lines.
const CHANGED = /\bdiff-(?:added|deleted)line\b/;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const idOf = ( value ) => {
	const id = Number( value );
	return Number.isInteger( id ) && id > 0 ? id : 0;
};
const isFields = ( value ) => Array.isArray( value );

/** The page's revisions (`settings.revisionData`, those with an ID), oldest first. */
export const revisionsOf = ( settings ) => list( settings?.revisionData ).filter( ( revision ) => idOf( revision?.id ) > 0 );

/** The IDs of the page's revisions, oldest first. */
const idsOf = ( settings ) => revisionsOf( settings ).map( ( revision ) => idOf( revision.id ) );

/** The diffs of `answers` (`[ { id, fields } ]`) with fields, by key. */
const diffsOf = ( answers ) => Object.fromEntries( list( answers ).filter( ( entry ) => typeof entry?.id === 'string' && isFields( entry.fields ) ).map( ( entry ) => [ entry.id, entry.fields ] ) );

/** A state at `to` (and `from`, or the one before) of `ids`. */
function at( ids, toIndex, fromIndex, compareTwo ) {
	return { ids, toIndex, fromIndex, compareTwo, diffs: {}, pending: [] };
}

/**
 * The state of the page's settings (wp_prepare_revisions_for_js()): `to` (else the newest
 * revision), `from` in compare-two mode (`compareTwoMode` 1), else the revision before `to`;
 * the initial `diffData` loaded.
 *
 * @param {object} settings The page's `settings`.
 * @return {object} The state.
 */
export function init( settings ) {
	const ids = idsOf( settings );
	const last = ids.length - 1;
	const found = ids.indexOf( idOf( settings?.to ) );
	const toIndex = found === -1 ? last : found;
	const compareTwo = Number( settings?.compareTwoMode ) === 1 && toIndex > 0;
	let fromIndex = toIndex > 0 ? toIndex - 1 : null;
	if ( compareTwo ) {
		const from = ids.indexOf( idOf( settings?.from ) );
		fromIndex = from !== -1 && from < toIndex ? from : fromIndex;
	}
	return { ...at( ids, toIndex, fromIndex, compareTwo ), diffs: diffsOf( settings?.diffData ) };
}

/**
 * Shows the revision at `index` (clamped), compared with the one before it, or with nothing at
 * the first: Previous, Next and the one-handle slider (revisions.js gotoModel()).
 *
 * @param {object} state The state.
 * @param {number} index The position.
 * @return {object} The state.
 */
export function select( state, index ) {
	if ( state.ids.length === 0 ) {
		return state;
	}
	const toIndex = Math.min( Math.max( Math.trunc( Number( index ) ) || 0, 0 ), state.ids.length - 1 );
	const fromIndex = toIndex > 0 ? toIndex - 1 : null;
	if ( toIndex === state.toIndex && fromIndex === state.fromIndex ) {
		return state;
	}
	return { ...state, toIndex, fromIndex };
}

/**
 * Compares the revisions at `fromIndex` and `toIndex`: the two handles of compare-two mode,
 * which cannot meet or cross (revisions.js's slide()). Refused (the state given) outside
 * compare-two mode or out of range.
 *
 * @param {object} state     The state.
 * @param {number} fromIndex The `from` position.
 * @param {number} toIndex   The `to` position.
 * @return {object} The state.
 */
export function selectPair( state, fromIndex, toIndex ) {
	if ( ! state.compareTwo || ! Number.isInteger( fromIndex ) || ! Number.isInteger( toIndex ) || fromIndex < 0 || toIndex >= state.ids.length || fromIndex >= toIndex ) {
		return state;
	}
	if ( fromIndex === state.fromIndex && toIndex === state.toIndex ) {
		return state;
	}
	return { ...state, fromIndex, toIndex };
}

/**
 * Switches compare-two mode, as revisions.js changeMode(): on at the first revision, `to` moves
 * one over; off, `from` becomes the revision before `to`.
 *
 * @param {object} state The state.
 * @return {object} The state.
 */
export function toggleCompareTwo( state ) {
	if ( ! state.compareTwo ) {
		if ( state.ids.length < 2 ) {
			return state;
		}
		const toIndex = state.toIndex === 0 ? 1 : state.toIndex;
		return { ...state, compareTwo: true, toIndex, fromIndex: toIndex - 1 };
	}
	return { ...state, compareTwo: false, fromIndex: state.toIndex > 0 ? state.toIndex - 1 : null };
}

/** The key of the diff shown: `'<from>:<to>'`, 0 for no `from`; '' without revisions. */
export function diffKey( state ) {
	if ( state.toIndex < 0 || state.toIndex >= state.ids.length ) {
		return '';
	}
	return ( state.fromIndex === null ? 0 : state.ids[ state.fromIndex ] ) + ':' + state.ids[ state.toIndex ];
}

/**
 * The diffs to preload, as revisions.js loadAll() (getClosestUnloaded()): each revision's diff
 * with the one before it, not loaded nor asked for, the closest to `to` first, at most 40. None
 * in compare-two mode (revisions.js has no strategy for it).
 *
 * @param {object} state The state.
 * @return {string[]} The keys.
 */
export function prefetch( state ) {
	if ( state.compareTwo ) {
		return [];
	}
	return state.ids
		.map( ( id, index ) => ( { index, key: ( index === 0 ? 0 : state.ids[ index - 1 ] ) + ':' + id } ) )
		.filter( ( { key } ) => ! Object.hasOwn( state.diffs, key ) && ! state.pending.includes( key ) )
		.sort( ( a, b ) => Math.abs( a.index - state.toIndex ) - Math.abs( b.index - state.toIndex ) || a.index - b.index )
		.slice( 0, PRELOAD )
		.map( ( { key } ) => key );
}

/** Marks `keys` asked for. */
export function requested( state, keys ) {
	const more = list( keys ).filter( ( key ) => ! state.pending.includes( key ) );
	return more.length === 0 ? state : { ...state, pending: [ ...state.pending, ...more ] };
}

/** Keeps the diffs of an answer (`[ { id, fields } ]`); their keys are no longer pending. */
export function receive( state, answers ) {
	const got = diffsOf( answers );
	return { ...state, diffs: { ...state.diffs, ...got }, pending: state.pending.filter( ( key ) => ! Object.hasOwn( got, key ) ) };
}

/** Drops `keys` from the pending ones (their request failed or did not answer them). */
export function failed( state, keys ) {
	const gone = list( keys );
	return { ...state, pending: state.pending.filter( ( key ) => ! gone.includes( key ) ) };
}

/**
 * The address of the state, as revisions.js's Router writes it (relative to the admin):
 * `revision.php?revision=<to>`, or `revision.php?from=<from>&to=<to>` in compare-two mode.
 *
 * @param {object} state The state.
 * @return {string} The address, or '' without revisions.
 */
export function address( state ) {
	const key = diffKey( state );
	if ( key === '' ) {
		return '';
	}
	const [ from, to ] = key.split( ':' );
	return state.compareTwo ? `revision.php?from=${ from }&to=${ to }` : `revision.php?revision=${ to }`;
}

/**
 * The state an address of the page names, read as revision.php reads its query: `revision`
 * (else `to`) is the revision shown; a `from` that is a number other than 0 is compare-two mode.
 * The diffs loaded are not carried over (the caller keeps them).
 *
 * @param {object}                 settings The page's `settings`.
 * @param {string|URLSearchParams} query    The address, its query, or its parameters.
 * @return {object|null} The state, or null when the address names no revision of the page or a
 *                       `from` that is not before `to`.
 */
export function fromAddress( settings, query ) {
	let params = query;
	if ( ! ( query instanceof URLSearchParams ) ) {
		const value = String( query ?? '' );
		params = new URLSearchParams( value.includes( '?' ) ? value.slice( value.indexOf( '?' ) + 1 ) : value );
	}
	const ids = idsOf( settings );
	const to = idOf( params.get( 'revision' ) ) || idOf( params.get( 'to' ) );
	const toIndex = ids.indexOf( to );
	if ( to === 0 || toIndex === -1 ) {
		return null;
	}
	const from = /^\d+$/.test( params.get( 'from' ) ?? '' ) ? idOf( params.get( 'from' ) ) : 0;
	if ( from === 0 ) {
		return at( ids, toIndex, toIndex > 0 ? toIndex - 1 : null, false );
	}
	const fromIndex = ids.indexOf( from );
	if ( fromIndex === -1 || fromIndex >= toIndex ) {
		return null;
	}
	return at( ids, toIndex, fromIndex, true );
}

/**
 * Whether a pair's fields show no change: no field's diff has a changed line (the title is
 * always listed, unchanged or not). A field a plugin's filter made (`legacy`) may differ in ways
 * this cannot read, so it counts as a change.
 *
 * @param {Array|null} fields The fields.
 * @return {boolean} Whether the revisions are identical.
 */
export function isIdentical( fields ) {
	if ( ! isFields( fields ) ) {
		return false;
	}
	return ! fields.some( ( field ) => field?.legacy === true || CHANGED.test( String( field?.diff ?? '' ) ) );
}
