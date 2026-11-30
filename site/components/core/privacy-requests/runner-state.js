import { __ } from '../../../runtime/text.js';
import { decodeEntities } from '../../../kit/Interpolate.js';

/*
 * The exporter and eraser loop of privacy-tools.js as a functional core: the state of one run of
 * a request (which runner and page to ask next, the share of runners done, what the erasers
 * answered), how an answer moves it (privacy-tools.js:181-221 for exports, :323-363 for
 * erasures), and the results row's summary (:114-131, :140-152, :254-278, :287-295). Pure: no
 * request, no DOM. privacy-requests/runner.js is the imperative shell that posts each step.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/** Whether an export file URL may be followed: http(s) only, as the route keeps it. Pure. */
export const isFileUrl = ( url ) => typeof url === 'string' && /^https?:\/\//i.test( url.trim() );

/**
 * The progress text of `done` runners out of `count` (setExportProgress(), setErasureProgress()):
 * the rounded share as a percentage, 0% when nothing is counted. Pure.
 *
 * @param {number} count The number of runners.
 * @param {number} done  How many have finished.
 * @return {string} E.g. `50%`.
 */
export function progressOf( count, done ) {
	const share = count > 0 ? done / count : 0;
	return Math.round( share * 100 ).toString() + '%';
}

/**
 * A run's first state: runner 1, page 1, nothing done.
 *
 * @param {object}  options
 * @param {number}  options.count         The number of exporters or erasers (page data).
 * @param {'export'|'erase'} options.kind What runs.
 * @param {boolean} [options.sendAsEmail] Exports: whether the link is mailed (Send export link).
 * @return {object} The state.
 */
export function runState( { count, kind, sendAsEmail = false } ) {
	return {
		count: Number.isInteger( count ) && count > 0 ? count : 0,
		kind: kind === 'erase' ? 'erase' : 'export',
		sendAsEmail: sendAsEmail === true,
		index: 1,
		page: 1,
		finished: 0,
		progress: progressOf( 0, 0 ),
		removed: false,
		retained: false,
		messages: [],
		url: null,
		done: false,
		failed: false,
		error: '',
	};
}

/**
 * Moves a run by one answer, as the classic done() handler does: an answer not done asks the
 * same runner's next page; a done one sets the progress and asks the next runner from page 1, or
 * ends the run after the last. Erasures gather each answer's removed and retained flags and its
 * messages. A last export answer's `url` is kept when it is http(s). Pure.
 *
 * @param {object} state  The state.
 * @param {object} answer The step's answer (`done`, `url`, `items_removed`, `items_retained`, `messages`).
 * @return {{state: object, next: ?{index: number, page: number}, progress: string, done: boolean}}
 *         The new state, the next call (null at the end), the progress and whether the run ended.
 */
export function advanced( state, answer ) {
	const next = { ...state, messages: [ ...state.messages ] };
	if ( next.kind === 'erase' ) {
		next.removed = next.removed || Boolean( answer?.items_removed );
		next.retained = next.retained || Boolean( answer?.items_retained );
		next.messages.push( ...list( answer?.messages ).filter( ( message ) => typeof message === 'string' ) );
	}
	if ( ! answer?.done ) {
		next.page = state.page + 1;
		return { state: next, next: { index: next.index, page: next.page }, progress: next.progress, done: false };
	}
	next.finished = state.index;
	next.progress = progressOf( next.count, next.finished );
	if ( state.index < next.count ) {
		next.index = state.index + 1;
		next.page = 1;
		return { state: next, next: { index: next.index, page: 1 }, progress: next.progress, done: false };
	}
	next.done = true;
	next.url = next.kind === 'export' && isFileUrl( answer?.url ) ? answer.url.trim() : null;
	return { state: next, next: null, progress: next.progress, done: true };
}

/**
 * A run that failed (a refused step, or one that never answered): onExportFailure() and
 * onErasureFailure(). Pure.
 *
 * @param {object} state   The state.
 * @param {string} message The error's message (inline markup or text); exports show it.
 * @return {object} The failed state.
 */
export const failedState = ( state, message ) => ( { ...state, done: true, failed: true, error: typeof message === 'string' ? message : '' } );

/**
 * The results row of an ended run. Pure.
 *
 * - An export that failed: "An error occurred while attempting to export personal data.", with
 *   its message; without a message classic adds no row (`shown` false).
 * - An export with a file: "This user’s personal data export file was downloaded."; mailed: "…
 *   link was sent."; neither (a download that made no file): the failure, with "No personal data
 *   export file was generated." (onExportDoneSuccess() then onExportFailure()).
 * - An erasure that failed: "An error occurred while attempting to find and erase personal data.".
 * - An erasure done: one of the four summaries of what was removed and retained (warning when
 *   something was retained), with every eraser's messages.
 *
 * @param {object} state The ended state.
 * @return {{failed: boolean, shown: boolean, classes: string, message: string, messages: string[]}} The summary.
 */
export function summary( state ) {
	const failure = ( message, messages ) => ( { failed: true, shown: true, classes: 'notice-error', message, messages } );
	if ( state.kind === 'export' ) {
		const exportFailed = () => __( 'An error occurred while attempting to export personal data.', 'default' );
		if ( state.failed ) {
			return { ...failure( exportFailed(), state.error ? [ state.error ] : [] ), shown: Boolean( state.error ) };
		}
		if ( state.url ) {
			return { failed: false, shown: true, classes: 'notice-success', message: decodeEntities( __( 'This user&#8217;s personal data export file was downloaded.', 'default' ) ), messages: [] };
		}
		if ( state.sendAsEmail ) {
			return { failed: false, shown: true, classes: 'notice-success', message: decodeEntities( __( 'This user&#8217;s personal data export link was sent.', 'default' ) ), messages: [] };
		}
		return failure( exportFailed(), [ __( 'No personal data export file was generated.', 'default' ) ] );
	}
	if ( state.failed ) {
		return failure( __( 'An error occurred while attempting to find and erase personal data.', 'default' ), [] );
	}
	let message = __( 'No personal data was found for this user.', 'default' );
	let classes = 'notice-success';
	if ( ! state.removed && state.retained ) {
		message = __( 'Personal data was found for this user but was not erased.', 'default' );
		classes = 'notice-warning';
	} else if ( state.removed && ! state.retained ) {
		message = __( 'All of the personal data found for this user was erased.', 'default' );
	} else if ( state.removed && state.retained ) {
		message = __( 'Personal data was found for this user but some of the personal data found was not erased.', 'default' );
		classes = 'notice-warning';
	}
	return { failed: false, shown: true, classes, message, messages: [ ...state.messages ] };
}
