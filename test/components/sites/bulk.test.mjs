/** @jest-environment jsdom */
// Bulk actions of All Sites: common.js's two checks with their texts, then `network/sites/bulk`
// (with `context=network`) with the checked sites and the list's query, and the page goes where
// the answer leads (wp-admin/network/sites.php:201-277): the list with its message, or the bulk
// Delete confirmation, which WordPress answers.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { apiError, host, loadContracts, mountSites, settle, sitesData } from './data.mjs';

const BULK = 'wp-admin/v1/network/sites/bulk?context=network';
const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

test( 'no action chosen, then no site checked: common.js\'s texts, and nothing is posted', async () => {
	const record = host();
	const wrapper = await mountSites( sitesData(), record );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'spam' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Please select a bulk action to perform.', 'Please select at least one item to perform this action on.' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'Mark as spam with checked sites posts the bulk route in the network context with them and the list\'s query, and follows the answer', async () => {
	const record = host();
	const answer = { redirect: 'http://localhost/wp-admin/network/sites.php?s=detached&updated=all_spam', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountSites( sitesData( { query: { s: 'detached' } } ), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#cb-select-4' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-bottom' ).setValue( 'spam' );
	await wrapper.find( '#doaction2' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: BULK, payload: { action: 'spam', ids: [ 2, 4 ], query: { s: 'detached' } } } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'select all checks every site but the main one; Delete follows the answer to the bulk confirmation', async () => {
	const record = host();
	const answer = { redirect: 'http://localhost/wp-admin/network/sites.php?action=confirm&action2=delete_sites&ids=2,3,4', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountSites( sitesData(), record );
	await wrapper.find( '#cb-select-all-1' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'delete' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ].payload ).toEqual( { action: 'delete', ids: [ 2, 3, 4 ], query: {} } );
	expect( record.followed ).toEqual( [ answer ] );
	expect( record.refreshed ).toBe( 0 );
} );

test( 'a plugin\'s bulk action is posted as chosen', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'http://localhost/wp-admin/network/sites.php?updated=detached_fixture', location: null } ) );
	const wrapper = await mountSites( sitesData( { bulkActions: [ ...sitesData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ), record );
	await wrapper.find( '#cb-select-3' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'detached_fixture' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ] ).toEqual( { method: 'POST', route: BULK, payload: { action: 'detached_fixture', ids: [ 3 ], query: {} } } );
	expect( record.followed ).toHaveLength( 1 );
} );

test( 'a failed answer is said in a page notice with the server\'s text, and nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to change the current site.', 403, 'site_forbidden' );
	} );
	const wrapper = await mountSites( sitesData(), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'notspam' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Sorry, you are not allowed to change the current site.' ] ] );
	expect( record.followed ).toEqual( [] );
} );
