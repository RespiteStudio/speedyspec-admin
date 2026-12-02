/*
 * The batch loop of Upgrade Network, as a pure reducer: what wp-admin/network/upgrade.php's
 * `upgrade.php?action=upgrade&n=` pages do one page at a time (:53-136), one answer of
 * `POST wp-admin/v1/network/upgrade { offset }` at a time. WordPress decides each batch's sites,
 * the next offset, whether it is done, and the failure's text; the loop only keeps them.
 *
 * The state is `{ offset, sites, done, failure, stalled }`:
 *
 * - `offset`: what the next request posts (0 first, then each answer's `next`);
 * - `sites`: every site requested so far, in order, each `{ id, url }` (`url` text);
 * - `done`: an answer said so ("All done!");
 * - `failure`: the route's failure (`network_upgrade_failed`), classic's warning as inline
 *   markup; the loop stops there, as classic's wp_die() does;
 * - `stalled`: a request got no answer (or one the loop cannot go on from); the loop stops at the
 *   same offset, which "Next Sites" posts again.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/** The sites of an answer, each `{ id, url }` with its URL as text; anything else is left out. */
const sitesOf = ( value ) => list( value )
	.filter( ( item ) => item && typeof item === 'object' && item.url !== null && item.url !== undefined )
	.map( ( item ) => ( { id: item.id, url: String( item.url ) } ) );

/** The state before Upgrade Network is pressed. */
export const initial = () => ( { offset: 0, sites: [], done: false, failure: null, stalled: false } );

/** Whether the loop posts another batch from `state`. */
export const running = ( state ) => ! state.done && null === state.failure && ! state.stalled;

/**
 * The failure answer of an API error: `{ failure, sites }` for the route's `network_upgrade_failed`
 * (its message, classic's warning as inline markup, and the sites requested in `data.sites`); null
 * for any other error, which is no answer.
 *
 * @param {object|null} error The API's error.
 * @return {{failure: string, sites: Array}|null} The answer.
 */
export function failureOf( error ) {
	if ( error?.code !== 'network_upgrade_failed' || typeof error.message !== 'string' || error.message === '' ) {
		return null;
	}
	return { failure: error.message, sites: list( error.data?.sites ) };
}

/**
 * The state after an answer.
 *
 * - No answer (null): stalled at the same offset.
 * - A failure answer (failureOf()): its sites appended, its markup stored; the loop stops.
 * - A batch (`{ sites, next, done }`): its sites appended; done stops, else the loop goes on at
 *   `next` (an answer that is not done and names no next offset stalls).
 *
 * @param {object}      state  The state.
 * @param {object|null} answer The answer.
 * @return {object} The new state; `state` is not changed.
 */
export function next( state, answer ) {
	if ( ! answer || typeof answer !== 'object' ) {
		return { ...state, stalled: true };
	}
	const sites = [ ...state.sites, ...sitesOf( answer.sites ) ];
	if ( typeof answer.failure === 'string' ) {
		return { ...state, sites, failure: answer.failure, stalled: false };
	}
	if ( answer.done === true ) {
		return { ...state, sites, done: true, stalled: false };
	}
	if ( ! Number.isInteger( answer.next ) ) {
		return { ...state, sites, stalled: true };
	}
	return { ...state, sites, offset: answer.next, stalled: false };
}
