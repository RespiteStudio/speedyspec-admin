// The Status tab's functional core (site-health/status-state.js), as site-health.js has it:
// validateIssueData(), appendIssue()'s count and its placeholder test name, the count headings, the
// next asynchronous test of maybeRunNextAsyncTest(), and addFailedSiteHealthCheckNotice()'s issue.
import { expect, test } from '@jest/globals';
import { counted, emptyStatus, heading, nextAsync, unavailableIssue, validIssue } from '../../../site/components/core/site-health/status-state.js';
import { PHP_SESSIONS, PLUGIN_VERSION, coreResult } from './data.mjs';

test( 'validIssue: test, label and description must be strings, as validateIssueData()', () => {
	expect( [
		validIssue( PHP_SESSIONS ),
		validIssue( { test: 'a', label: 'A', description: '' } ),
		validIssue( { label: 'A', description: '<p>A</p>' } ),
		validIssue( { test: 1, label: 'A', description: 'd' } ),
		validIssue( { test: 'a', label: 'A', description: null } ),
		validIssue( null ),
		validIssue( 'issue' ),
		validIssue( undefined ),
	] ).toEqual( [ true, true, false, false, false, false, false, false ] );
} );

test( 'counted: each issue is counted in its group and listed there, in order; the state is a new one', () => {
	const empty = emptyStatus();
	const one = counted( empty, PLUGIN_VERSION );
	const two = counted( one, PHP_SESSIONS );
	const three = counted( two, coreResult( 'ssl_support', 'SSL', 'recommended' ) );
	expect( [ empty.issues, three.issues, three.lists.recommended.map( ( issue ) => issue.test ), three.lists.good.map( ( issue ) => issue.test ), three.lists.critical ] ).toEqual( [
		{ good: 0, recommended: 0, critical: 0 },
		{ good: 1, recommended: 2, critical: 0 },
		[ 'plugin_version', 'ssl_support' ],
		[ 'php_sessions' ],
		[],
	] );
} );

test( 'counted: an issue without a test name gets <status><count>, as appendIssue() names it', () => {
	const state = counted( counted( emptyStatus(), { status: 'critical', label: 'A', description: '' } ), { status: 'critical', label: 'B', description: '' } );
	expect( state.lists.critical.map( ( issue ) => issue.test ) ).toEqual( [ 'critical1', 'critical2' ] );
} );

test( 'counted: an issue of another status is neither counted nor listed', () => {
	const state = counted( emptyStatus(), { test: 'x', status: 'unknown', label: 'X', description: '' } );
	expect( state ).toEqual( emptyStatus() );
} );

test( 'heading: the classic _n string of each group for its count', () => {
	expect( [
		heading( 'critical', 1 ),
		heading( 'critical', 2 ),
		heading( 'recommended', 1 ),
		heading( 'recommended', 0 ),
		heading( 'good', 1 ),
		heading( 'good', 3 ),
		heading( 'other', 1 ),
	] ).toEqual( [
		'%s critical issue',
		'%s critical issues',
		'%s recommended improvement',
		'%s recommended improvements',
		'%s item with no issues detected',
		'%s items with no issues detected',
		'',
	] );
} );

test( 'nextAsync: the first test not completed, else null', () => {
	const list = [ { key: 'a', completed: true }, { key: 'b', completed: false }, { key: 'c' } ];
	expect( [ nextAsync( list )?.key, nextAsync( [ { key: 'a', completed: true } ] ), nextAsync( [] ), nextAsync( null ) ] ).toEqual( [ 'b', null, null, null ] );
} );

test( 'unavailableIssue: classic\'s failed test issue, its URL and message as text', () => {
	expect( unavailableIssue( 'wp-admin/v1/site-health/tests/x', 'No details available' ) ).toEqual( {
		status: 'recommended',
		label: 'A test is unavailable',
		badge: { color: 'red', label: 'Unavailable' },
		description: '<p>wp-admin/v1/site-health/tests/x</p><p>No details available</p>',
		actions: '',
	} );
	expect( unavailableIssue( 'a?b=1&c=<x>', '<img src=x onerror="window.__ran=1">' ).description ).toBe( '<p>a?b=1&amp;c=&lt;x&gt;</p><p>&lt;img src=x onerror="window.__ran=1"&gt;</p>' );
} );
