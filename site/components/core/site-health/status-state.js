import { __, _n } from '../../../runtime/text.js';

/*
 * The functional core of the Status tab (Functional core / imperative shell: the runner,
 * site-health/runner.js, is the shell). Pure functions of the state site-health.js keeps in
 * `SiteHealth.site_status`:
 *
 * - validIssue(): validateIssueData(), the minimum a result must have to be shown;
 * - emptyStatus() and counted(): appendIssue()'s count of each group and the issues listed in it,
 *   in the order they came, with its placeholder name for an issue without one;
 * - heading(): the count heading of a group, the classic _n() string;
 * - nextAsync(): the next asynchronous test of maybeRunNextAsyncTest();
 * - unavailableIssue(): addFailedSiteHealthCheckNotice()'s issue.
 */

/** The groups, in the order the Status tab shows them. */
export const STATUSES = Object.freeze( [ 'critical', 'recommended', 'good' ] );

// validateIssueData()'s minimum: these fields, each a string.
const MINIMUM = [ 'test', 'label', 'description' ];

/**
 * Whether a result may be shown, as validateIssueData() decides it: an object whose `test`,
 * `label` and `description` are strings. Pure.
 *
 * @param {*} issue The result.
 * @return {boolean} Whether it is valid.
 */
export function validIssue( issue ) {
	if ( ! issue || typeof issue !== 'object' ) {
		return false;
	}
	return MINIMUM.every( ( key ) => typeof issue[ key ] === 'string' );
}

/** The state before any issue: no count, no issue listed. */
export const emptyStatus = () => ( {
	issues: { good: 0, recommended: 0, critical: 0 },
	lists: { critical: [], recommended: [], good: [] },
} );

/**
 * The state with one more issue, as appendIssue() counts it: its group's count goes up and the
 * issue is listed last in it; an issue without a `test` is named `<status><count>`. An issue of
 * another status changes nothing. Pure: the state given is not changed.
 *
 * @param {object} state The state (emptyStatus()).
 * @param {object} issue The issue, valid (validIssue()).
 * @return {object} The new state.
 */
export function counted( state, issue ) {
	const status = issue?.status;
	if ( ! STATUSES.includes( status ) ) {
		return state;
	}
	const count = state.issues[ status ] + 1;
	const named = typeof issue.test === 'undefined' ? { ...issue, test: status + count } : issue;
	return {
		issues: { ...state.issues, [ status ]: count },
		lists: { ...state.lists, [ status ]: [ ...state.lists[ status ], named ] },
	};
}

/**
 * The count heading of a group, as appendIssue() words it: the classic _n() string, its `%s` the
 * count (which the page shows in `span.issue-count`); '' for another status.
 *
 * @param {string} status `critical`, `recommended` or `good`.
 * @param {number} count  The group's count.
 * @return {string} The heading.
 */
export function heading( status, count ) {
	switch ( status ) {
		case 'critical':
			/* translators: %s: Number of critical issues found. */
			return _n( '%s critical issue', '%s critical issues', count, 'default' );
		case 'recommended':
			/* translators: %s: Number of recommended improvements. */
			return _n( '%s recommended improvement', '%s recommended improvements', count, 'default' );
		case 'good':
			/* translators: %s: Number of items with no issues. */
			return _n( '%s item with no issues detected', '%s items with no issues detected', count, 'default' );
		default:
			return '';
	}
}

/**
 * The next asynchronous test to run, as maybeRunNextAsyncTest() picks it: the first one not
 * `completed`, else null. Pure.
 *
 * @param {object[]} list The tests.
 * @return {?object} The test.
 */
export function nextAsync( list ) {
	return ( Array.isArray( list ) ? list : [] ).find( ( entry ) => entry && ! entry.completed ) ?? null;
}

const escapeText = ( value ) => String( value ?? '' ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' );

/**
 * The issue of a test that could not run, as addFailedSiteHealthCheckNotice() builds it: its
 * description is the address requested and why it failed, each as text in a paragraph (classic
 * inserts them as they are; here they are escaped, since the page shows it as markup).
 *
 * @param {string} url         The address requested ('' when none was).
 * @param {string} description Why it failed: the answer's message, or "No details available".
 * @return {object} The issue.
 */
export function unavailableIssue( url, description ) {
	return {
		status: 'recommended',
		label: __( 'A test is unavailable', 'default' ),
		badge: {
			color: 'red',
			label: __( 'Unavailable', 'default' ),
		},
		description: '<p>' + escapeText( url ) + '</p><p>' + escapeText( description ) + '</p>',
		actions: '',
	};
}
