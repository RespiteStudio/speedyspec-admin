// The exporter and eraser loop of privacy-tools.js as a pure state (privacy-requests/runner-state.js):
// each answer moves to the next page of the same runner while it is not done, then to the next
// runner from page 1 (privacy-tools.js:181-221, :323-363); the progress is the share of the runners
// done; the summary is the results row's (privacy-tools.js:114-131, :254-278).
import { expect, test } from '@jest/globals';
import { advanced, failedState, runState, summary } from '../../../site/components/core/privacy-requests/runner-state.js';

/** Runs `answers` through the state, collecting each step's next call and progress. */
function walk( state, answers ) {
	const steps = [];
	for ( const answer of answers ) {
		const result = advanced( state, answer );
		steps.push( [ result.next, result.progress, result.done ] );
		state = result.state;
	}
	return { state, steps };
}

test( 'pages then exporters: a runner not done asks its next page, a done one the next runner from page 1; the progress counts the runners done', () => {
	const { steps } = walk( runState( { count: 2, kind: 'export', sendAsEmail: false } ), [
		{ done: false },
		{ done: true },
		{ done: false },
		{ done: true, url: 'http://localhost:8889/wp-content/uploads/wp-personal-data-exports/file.zip' },
	] );
	expect( steps ).toEqual( [
		[ { index: 1, page: 2 }, '0%', false ],
		[ { index: 2, page: 1 }, '50%', false ],
		[ { index: 2, page: 2 }, '50%', false ],
		[ null, '100%', true ],
	] );
} );

test( 'pages then exporters: the first call is exporter 1, page 1, and the start is 0%', () => {
	const state = runState( { count: 3, kind: 'export' } );
	expect( [ state.index, state.page, state.progress ] ).toEqual( [ 1, 1, '0%' ] );
} );

test( 'pages then exporters: the progress rounds as classic (1 of 3 is 33%)', () => {
	expect( advanced( runState( { count: 3, kind: 'erase' } ), { done: true } ).progress ).toBe( '33%' );
} );

test( 'pages then exporters: with no runners counted, the first done answer ends the run at 0%', () => {
	expect( advanced( runState( { count: 0, kind: 'export' } ), { done: true } ) ).toMatchObject( { next: null, progress: '0%', done: true } );
} );

test( 'pages then exporters: an answer without done is not done (classic\'s `! responseData.done`)', () => {
	expect( advanced( runState( { count: 1, kind: 'export' } ), {} ).next ).toEqual( { index: 1, page: 2 } );
} );

test( 'pages then exporters: the state is not changed in place', () => {
	const state = runState( { count: 1, kind: 'erase' } );
	advanced( state, { done: true, items_removed: true, messages: [ 'One' ] } );
	expect( [ state.index, state.page, state.removed, state.messages ] ).toEqual( [ 1, 1, false, [] ] );
} );

test( 'summaries: an export downloaded says the file was downloaded', () => {
	const { state } = walk( runState( { count: 1, kind: 'export', sendAsEmail: false } ), [ { done: true, url: 'http://localhost/file.zip' } ] );
	expect( summary( state ) ).toEqual( { failed: false, shown: true, classes: 'notice-success', message: 'This user’s personal data export file was downloaded.', messages: [] } );
} );

test( 'summaries: an export sent by email says the link was sent', () => {
	const { state } = walk( runState( { count: 1, kind: 'export', sendAsEmail: true } ), [ { done: true } ] );
	expect( summary( state ) ).toEqual( { failed: false, shown: true, classes: 'notice-success', message: 'This user’s personal data export link was sent.', messages: [] } );
} );

test( 'summaries: a download with no file URL fails with "No personal data export file was generated."', () => {
	const { state } = walk( runState( { count: 1, kind: 'export', sendAsEmail: false } ), [ { done: true } ] );
	expect( summary( state ) ).toEqual( { failed: true, shown: true, classes: 'notice-error', message: 'An error occurred while attempting to export personal data.', messages: [ 'No personal data export file was generated.' ] } );
} );

test( 'summaries: a failed export step shows its message; without one there is no results row', () => {
	const state = runState( { count: 1, kind: 'export' } );
	expect( [ summary( failedState( state, 'Fixture <em>failed</em>.' ) ), summary( failedState( state, '' ) ).shown ] ).toEqual( [
		{ failed: true, shown: true, classes: 'notice-error', message: 'An error occurred while attempting to export personal data.', messages: [ 'Fixture <em>failed</em>.' ] },
		false,
	] );
} );

test( 'summaries: a failed erase step always shows the erase failure, with no messages', () => {
	expect( summary( failedState( runState( { count: 2, kind: 'erase' } ), 'Ignored' ) ) ).toEqual( { failed: true, shown: true, classes: 'notice-error', message: 'An error occurred while attempting to find and erase personal data.', messages: [] } );
} );

test( 'summaries: the four erase outcomes, with every eraser\'s messages in order', () => {
	const outcome = ( answers ) => summary( walk( runState( { count: answers.length, kind: 'erase' } ), answers ).state );
	expect( [
		outcome( [ { done: true, items_removed: false, items_retained: false, messages: [] } ] ),
		outcome( [ { done: true, items_removed: false, items_retained: true, messages: [ 'Kept' ] } ] ),
		outcome( [ { done: true, items_removed: true, items_retained: false, messages: [] } ] ),
		outcome( [ { done: true, items_removed: true, items_retained: false, messages: [ 'First' ] }, { done: true, items_removed: false, items_retained: true, messages: [ 'Second' ] } ] ),
	] ).toEqual( [
		{ failed: false, shown: true, classes: 'notice-success', message: 'No personal data was found for this user.', messages: [] },
		{ failed: false, shown: true, classes: 'notice-warning', message: 'Personal data was found for this user but was not erased.', messages: [ 'Kept' ] },
		{ failed: false, shown: true, classes: 'notice-success', message: 'All of the personal data found for this user was erased.', messages: [] },
		{ failed: false, shown: true, classes: 'notice-warning', message: 'Personal data was found for this user but some of the personal data found was not erased.', messages: [ 'First', 'Second' ] },
	] );
} );

test( 'summaries: messages that are not strings are left out', () => {
	const { state } = walk( runState( { count: 1, kind: 'erase' } ), [ { done: true, items_retained: true, messages: [ 'Kept', 3, null ] } ] );
	expect( summary( state ).messages ).toEqual( [ 'Kept' ] );
} );
