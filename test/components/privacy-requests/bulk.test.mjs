/** @jest-environment jsdom */
// Bulk actions of the request lists (class-wp-privacy-requests-table.php:214-361): common.js's two
// checks with their texts, then `privacy/requests/bulk` with the type, the action, the checked rows
// and the list's query; the answer's notices and list replace the page's in place.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { ERASE, EXPORT, apiError, listData, loadContracts, mountRequests, requestsData, row, rowIds, settle } from './data.mjs';

const BULK = 'wp-admin/v1/privacy/requests/bulk';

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

test( 'the classic select: Bulk actions, then the three actions WordPress lists', async () => {
	const wrapper = await mountRequests();
	expect( wrapper.findAll( '#bulk-action-selector-top option' ).map( ( option ) => [ option.attributes( 'value' ), option.text() ] ) ).toEqual( [
		[ '-1', 'Bulk actions' ],
		[ 'resend', 'Resend confirmation requests' ],
		[ 'complete', 'Mark requests as completed' ],
		[ 'delete', 'Delete requests' ],
	] );
} );

test( 'no action chosen, then no row checked: common.js\'s texts, and nothing is posted', async () => {
	const wrapper = await mountRequests();
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'resend' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => notice.message ), api.calls ] ).toEqual( [ [ 'Please select a bulk action to perform.', 'Please select at least one item to perform this action on.' ], [] ] );
} );

test( 'Resend with checked rows posts them with the type and the query; the notice and the fresh list show', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'bulk_action', markup: '2 confirmation requests re-sent successfully.' } ], list: listData( EXPORT, { items: [ row( 7, { status: 'request-pending' } ) ] } ) } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { query: { s: 'detached-r-abc' } } ) } ) );
	await wrapper.find( '#cb-select-7' ).trigger( 'click' );
	await wrapper.find( '#cb-select-9' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'resend' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( [ api.calls, wrapper.find( '#setting-error-bulk_action p' ).text(), rowIds( wrapper ), wrapper.find( '#bulk-action-selector-top' ).element.value ] ).toEqual( [
		[ { method: 'POST', route: BULK, payload: { type: EXPORT, action: 'resend', ids: [ 7, 9 ], query: { s: 'detached-r-abc' } } } ],
		'2 confirmation requests re-sent successfully.',
		[ 7 ],
		'-1',
	] );
} );

test( 'select all and Delete from the bottom select, on the erase screen', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'bulk_action', markup: '3 requests deleted successfully.' } ], list: listData( ERASE, { items: [] } ) } ) );
	const wrapper = await mountRequests( requestsData( ERASE ) );
	await wrapper.find( '#cb-select-all-1' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#bulk-action-selector-bottom' ).setValue( 'delete' );
	await wrapper.find( '#doaction2' ).trigger( 'click' );
	await settle();
	expect( [ api.calls[ 0 ].payload, wrapper.find( '#the-list .no-items' ).text() ] ).toEqual( [ { type: ERASE, action: 'delete', ids: [ 7, 8, 9 ], query: {} }, 'No items found.' ] );
} );

test( 'a plugin\'s bulk action is posted as chosen', async () => {
	api.respondWith( async () => {
		throw apiError( 'Invalid personal data action.', { status: 400, code: 'privacy_bulk_unknown' } );
	} );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { bulkActions: [ ...listData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) } ) );
	await wrapper.find( '#cb-select-8' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'detached_fixture' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( [ api.calls[ 0 ].payload.action, wrapper.record.notices.map( ( notice ) => notice.message ), rowIds( wrapper ) ] ).toEqual( [ 'detached_fixture', [ 'Invalid personal data action.' ], [ 7, 8, 9 ] ] );
} );

test( 'a failed answer is said in a page notice, and the rows stay checked', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.', { status: 500, code: 'fixture_failure' } );
	} );
	const wrapper = await mountRequests();
	await wrapper.find( '#cb-select-7' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'complete' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ), wrapper.find( '#cb-select-7' ).element.checked ] ).toEqual( [ [ [ 'error', 'Fixture failure.' ] ], true ] );
} );
