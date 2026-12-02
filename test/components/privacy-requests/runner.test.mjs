/** @jest-environment jsdom */
// The exporter and eraser runs of a request row (privacy-requests/runner.js, privacy-tools.js:84-364):
// each step posts `privacy/requests/{id}/export` or `/erase` with the type, the runner's index and
// the page; while it runs the action shows its processing text and the progress, then its success
// or failed state (with Retry), and the results row follows the request's row. A last export answer
// with an http(s) `url` is followed with location.assign().
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { ERASE, EXPORT, apiError, listData, loadContracts, mountRequests, requestsData, row, settle, shownState } from './data.mjs';

const URL_ZIP = 'http://localhost:8889/wp-content/uploads/wp-personal-data-exports/wp-personal-data-file-abc.zip';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
} );

/** Answers each step from `answers` in order; records nothing else. */
const answering = ( answers ) => {
	let next = 0;
	return async () => {
		const answer = answers[ next++ ];
		if ( answer instanceof Error ) {
			throw answer;
		}
		return answer;
	};
};

const download = ( wrapper, id ) => wrapper.find( '#request-' + id + ' .row-actions .download-data .export-personal-data' );

test( 'export download: each exporter\'s pages in turn, then "Download personal data again", the results row, and the file followed', async () => {
	api.respondWith( answering( [ { done: false, data: [] }, { done: true, data: [] }, { done: true, data: [], url: URL_ZIP } ] ) );
	const wrapper = await mountRequests();
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle( 16 );
	expect( [
		api.calls.map( ( call ) => [ call.route, call.payload ] ),
		shownState( download( wrapper, 8 ) ),
		download( wrapper, 8 ).find( '.export-personal-data-success button' ).text(),
		wrapper.find( '#request-8 + tr.request-results .notice p' ).text(),
		wrapper.record.assigned,
	] ).toEqual( [
		[
			[ 'wp-admin/v1/privacy/requests/8/export', { type: EXPORT, exporter: 1, page: 1, sendAsEmail: false } ],
			[ 'wp-admin/v1/privacy/requests/8/export', { type: EXPORT, exporter: 1, page: 2, sendAsEmail: false } ],
			[ 'wp-admin/v1/privacy/requests/8/export', { type: EXPORT, exporter: 2, page: 1, sendAsEmail: false } ],
		],
		[ 'export-personal-data-success' ],
		'Download personal data again',
		'This user’s personal data export file was downloaded.',
		[ URL_ZIP ],
	] );
} );

test( 'export download: while it runs, "Downloading data..." with the progress, and the row actions processing', async () => {
	let release = null;
	api.respondWith( ( method, route, payload ) => ( payload.exporter === 2 ? new Promise( ( resolve ) => {
		release = () => resolve( { done: true, url: URL_ZIP } );
	} ) : Promise.resolve( { done: true } ) ) );
	const wrapper = await mountRequests();
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	const during = [ shownState( download( wrapper, 8 ) ), download( wrapper, 8 ).find( '.export-personal-data-processing' ).text(), wrapper.find( '#request-8 .row-actions' ).classes( 'processing' ) ];
	release();
	await settle();
	expect( [ ...during, wrapper.find( '#request-8 .row-actions' ).classes( 'processing' ) ] ).toEqual( [ [ 'export-personal-data-processing' ], 'Downloading data... 50%', true, false ] );
} );

test( 'export download: "Download personal data again" runs it again, the old results row replaced', async () => {
	api.respondWith( async () => ( { done: true, url: URL_ZIP } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	await download( wrapper, 8 ).find( '.export-personal-data-success button' ).trigger( 'click' );
	await settle();
	expect( [ api.calls.length, wrapper.findAll( 'tr.request-results' ).length, wrapper.record.assigned ] ).toEqual( [ 2, 1, [ URL_ZIP, URL_ZIP ] ] );
} );

test( 'export download: a file URL that is not http(s) is never followed, and the download fails as with none', async () => {
	api.respondWith( async () => ( { done: true, url: 'javascript:alert(1)' } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.assigned, shownState( download( wrapper, 8 ) ), wrapper.find( '#request-8 + tr.request-results li' ).text() ] ).toEqual( [ [], [ 'export-personal-data-failed' ], 'No personal data export file was generated.' ] );
} );

test( 'send as email: Send export link posts sendAsEmail, then "Email sent." and the link-sent results; nothing followed', async () => {
	api.respondWith( async () => ( { done: true } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	const step = wrapper.find( '#request-8 td.column-next_steps .export-personal-data' );
	await step.find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	expect( [
		api.calls.map( ( call ) => call.payload ),
		shownState( step ),
		step.find( '.export-personal-data-success' ).text(),
		wrapper.find( '#request-8 + tr.request-results .notice p' ).text(),
		wrapper.record.assigned,
	] ).toEqual( [ [ { type: EXPORT, exporter: 1, page: 1, sendAsEmail: true } ], [ 'export-personal-data-success' ], 'Email sent.', 'This user’s personal data export link was sent.', [] ] );
} );

test( 'force erase: Force erase personal data posts each eraser\'s pages, then "Erasure completed." and the summary', async () => {
	api.respondWith( answering( [ { done: true, items_removed: true, items_retained: false, messages: [] }, { done: true, items_removed: false, items_retained: false, messages: [] } ] ) );
	const wrapper = await mountRequests( requestsData( ERASE ) );
	const action = wrapper.find( '#request-7 .row-actions .remove-data .remove-personal-data' );
	await action.find( '.remove-personal-data-idle button' ).trigger( 'click' );
	await settle( 12 );
	expect( [
		api.calls.map( ( call ) => [ call.route, call.payload ] ),
		shownState( action ),
		action.find( '.remove-personal-data-success' ).text(),
		wrapper.find( '#request-7 + tr.request-results .notice' ).classes(),
		wrapper.find( '#request-7 + tr.request-results .notice p' ).text(),
	] ).toEqual( [
		[
			[ 'wp-admin/v1/privacy/requests/7/erase', { type: ERASE, eraser: 1, page: 1 } ],
			[ 'wp-admin/v1/privacy/requests/7/erase', { type: ERASE, eraser: 2, page: 1 } ],
		],
		[ 'remove-personal-data-success' ],
		'Erasure completed.',
		[ 'notice', 'inline', 'notice-alt', 'notice-success' ],
		'All of the personal data found for this user was erased.',
	] );
} );

test( 'force erase: Erase personal data, the confirmed request\'s next step, runs the same loop', async () => {
	api.respondWith( async () => ( { done: true, items_removed: false, items_retained: false, messages: [] } ) );
	const wrapper = await mountRequests( requestsData( ERASE, { runners: { count: 1 } } ) );
	const step = wrapper.find( '#request-8 td.column-next_steps .remove-personal-data' );
	await step.find( '.remove-personal-data-idle button' ).trigger( 'click' );
	await settle();
	expect( [ api.calls[ 0 ].route, shownState( step ), wrapper.find( '#request-8 + tr.request-results p' ).text() ] ).toEqual( [ 'wp-admin/v1/privacy/requests/8/erase', [ 'remove-personal-data-success' ], 'No personal data was found for this user.' ] );
} );

test( 'a failed answer: an export step\'s error shows "Download failed." with Retry and its message; Retry runs again', async () => {
	api.respondWith( answering( [ apiError( 'Fixture <em>failed</em>.' ), { done: true, url: URL_ZIP } ] ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	const failed = [
		shownState( download( wrapper, 8 ) ),
		download( wrapper, 8 ).find( '.export-personal-data-failed' ).text(),
		wrapper.find( '#request-8 + tr.request-results .notice' ).classes( 'notice-error' ),
		wrapper.find( '#request-8 + tr.request-results p' ).text(),
		wrapper.find( '#request-8 + tr.request-results li em' ).text(),
	];
	await download( wrapper, 8 ).find( '.export-personal-data-failed button' ).trigger( 'click' );
	await settle();
	expect( [ ...failed, shownState( download( wrapper, 8 ) ) ] ).toEqual( [
		[ 'export-personal-data-failed' ],
		'Download failed. Retry',
		true,
		'An error occurred while attempting to export personal data.',
		'failed',
		[ 'export-personal-data-success' ],
	] );
} );

test( 'a failed answer: an erase step\'s error shows "Force erasure has failed." and the erase error', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture <em>failed</em>.' );
	} );
	const wrapper = await mountRequests( requestsData( ERASE ) );
	const action = wrapper.find( '#request-7 .row-actions .remove-data .remove-personal-data' );
	await action.find( '.remove-personal-data-idle button' ).trigger( 'click' );
	await settle();
	expect( [ action.find( '.remove-personal-data-failed' ).text(), wrapper.find( '#request-7 + tr.request-results p' ).text(), wrapper.findAll( '#request-7 + tr.request-results li' ).length ] ).toEqual( [
		'Force erasure has failed. Retry',
		'An error occurred while attempting to find and erase personal data.',
		0,
	] );
} );

test( 'a failed answer: WordPress unreachable is the export error\'s message', async () => {
	api.respondWith( async () => {
		throw apiError( '', { status: 0, code: 'admin_upstream_unreachable' } );
	} );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '#request-8 + tr.request-results li' ).text() ).toBe( 'WordPress cannot be reached right now. Please try again in a moment.' );
} );

test( 'a run is dropped when new page data comes: no state and no results from the old list', async () => {
	let release = null;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = () => resolve( { done: true, url: URL_ZIP } );
	} ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	await wrapper.show( requestsData( EXPORT, { runners: { count: 1 }, list: listData( EXPORT, { items: [ row( 8 ) ] } ) } ) );
	release();
	await settle();
	expect( [ shownState( download( wrapper, 8 ) ), wrapper.find( 'tr.request-results' ).exists(), wrapper.record.assigned ] ).toEqual( [ [ 'export-personal-data-idle' ], false, [] ] );
} );

test( 'a run stops when the page goes away: no step posted after it, and no file followed', async () => {
	let release = null;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = () => resolve( { done: true, url: URL_ZIP } );
	} ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 2 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	wrapper.unmount();
	release();
	await settle( 8 );
	expect( [ api.calls.length, wrapper.record.assigned ] ).toEqual( [ 1, [] ] );
} );

test( 'a last step answered after the page went away: the file is not followed', async () => {
	let release = null;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = () => resolve( { done: true, url: URL_ZIP } );
	} ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	await download( wrapper, 8 ).find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	wrapper.unmount();
	release();
	await settle( 8 );
	expect( [ api.calls.length, wrapper.record.assigned ] ).toEqual( [ 1, [] ] );
} );

test( 'a next step\'s run (Send export link) leaves the row actions without processing, as classic\'s .parents( \'.row-actions\' ) finds none', async () => {
	let release = null;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = () => resolve( { done: true } );
	} ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { runners: { count: 1 } } ) );
	const step = wrapper.find( '#request-8 td.column-next_steps .export-personal-data' );
	await step.find( '.export-personal-data-idle button' ).trigger( 'click' );
	await settle();
	const during = [ shownState( step ), wrapper.find( '#request-8 .row-actions' ).classes( 'processing' ) ];
	release();
	await settle();
	expect( during ).toEqual( [ [ 'export-personal-data-processing' ], false ] );
} );
