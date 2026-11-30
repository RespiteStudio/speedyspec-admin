/** @jest-environment jsdom */
// The results row after a request's row (privacy-requests/results.js, privacy-tools.js:53-82):
// `tr.request-results` with the request row's confirmed or failed status class, one `th` across
// the table with a `div.notice.inline.notice-alt` of the summary's class (role alert), the summary
// as text and each runner message as inline markup that runs nothing.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { mountPart } from '../../helpers/mount.mjs';
import Results from '../../../site/components/core/privacy-requests/results.js';
import { ERASE, loadContracts, mountRequests, requestsData, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

const mountRow = ( props ) => mountPart( { components: { Results }, data: () => props, template: '<table><tbody><Results :results="results" :row-classes="rowClasses" /></tbody></table>' } );

test( 'summaries: the classic markup, with the status class of a confirmed row', () => {
	const wrapper = mountRow( { results: { classes: 'notice-success', message: 'This user’s personal data export link was sent.', messages: [] }, rowClasses: [ 'status-request-confirmed' ] } );
	const tr = wrapper.find( 'tr' );
	expect( [ tr.classes(), tr.find( 'th' ).attributes( 'colspan' ), tr.find( 'th > div' ).classes(), tr.find( 'th > div' ).attributes( 'role' ), tr.find( 'p' ).text(), tr.find( 'ul' ).exists() ] ).toEqual( [
		[ 'request-results', 'status-request-confirmed' ],
		'5',
		[ 'notice', 'inline', 'notice-alt', 'notice-success' ],
		'alert',
		'This user’s personal data export link was sent.',
		false,
	] );
} );

test( 'summaries: a failed row keeps its class; a pending one adds none', () => {
	const failed = mountRow( { results: { classes: 'notice-error', message: 'x', messages: [] }, rowClasses: [ 'status-request-failed' ] } );
	const pending = mountRow( { results: { classes: 'notice-error', message: 'x', messages: [] }, rowClasses: [ 'status-request-pending' ] } );
	expect( [ failed.find( 'tr' ).classes(), pending.find( 'tr' ).classes() ] ).toEqual( [ [ 'request-results', 'status-request-failed' ], [ 'request-results' ] ] );
} );

test( 'summaries: the messages are a list of inline markup, running nothing', () => {
	const wrapper = mountRow( { results: { classes: 'notice-warning', message: 'Personal data was found for this user but some of the personal data found was not erased.', messages: [ 'Fixture retained <em>one</em> item <img src=x onerror="window.__ran=1">', '<script>window.__ran=1</script>Second' ] }, rowClasses: [] } );
	expect( [ wrapper.findAll( 'ul > li' ).map( ( li ) => li.text() ), wrapper.find( 'li em' ).text(), wrapper.find( 'img' ).exists(), wrapper.find( 'script' ).exists(), window.__ran ] ).toEqual( [
		[ 'Fixture retained one item', 'Second' ],
		'one',
		false,
		false,
		undefined,
	] );
} );

test( 'summaries: the summary itself is text', () => {
	const wrapper = mountRow( { results: { classes: 'notice-error', message: '<b>not bold</b>', messages: [] }, rowClasses: [] } );
	expect( [ wrapper.find( 'p' ).text(), wrapper.find( 'p b' ).exists() ] ).toEqual( [ '<b>not bold</b>', false ] );
} );

test( 'summaries: through the page, the erasers\' messages in the warning row', async () => {
	let page = 0;
	api.respondWith( async () => ( ++page === 1
		? { done: false, items_removed: true, items_retained: false, messages: [] }
		: { done: true, items_removed: false, items_retained: true, messages: [ 'Fixture retained <em>one</em> item <img src=x onerror="window.__ran=1">' ] } ) );
	const wrapper = await mountRequests( requestsData( ERASE, { runners: { count: 1 } } ) );
	await wrapper.find( '#request-7 .remove-personal-data-idle button' ).trigger( 'click' );
	await settle( 12 );
	const results = wrapper.find( '#request-7 + tr.request-results' );
	expect( [ results.find( '.notice' ).classes( 'notice-warning' ), results.find( 'p' ).text(), results.find( 'li' ).text(), results.find( 'img' ).exists(), window.__ran ] ).toEqual( [
		true,
		'Personal data was found for this user but some of the personal data found was not erased.',
		'Fixture retained one item',
		false,
		undefined,
	] );
} );
