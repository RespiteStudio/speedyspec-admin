/** @jest-environment jsdom */
// Bulk actions of the network Users list: common.js's two checks with their texts, then
// `network/users/bulk` (with `context=network`) with the checked users and the list's query, and
// the page goes where the answer leads (wp-admin/network/users.php:49-184): the list with its
// message, or the delete confirmation of the selected users, which WordPress answers.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { apiError, host, loadContracts, mountUsers, settle, usersData } from './data.mjs';

const BULK = 'wp-admin/v1/network/users/bulk?context=network';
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

test( 'no action chosen, then no user checked: common.js\'s texts, and nothing is posted', async () => {
	const record = host();
	const wrapper = await mountUsers( usersData(), record );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'spam' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Please select a bulk action to perform.', 'Please select at least one item to perform this action on.' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'spam: Mark as spam with two checked users posts the bulk route in the network context with them and the list\'s query, and follows the answer', async () => {
	const record = host();
	const answer = { redirect: 'network/users.php?s=detached&updated=true&action=all_spam', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountUsers( usersData( { query: { s: 'detached' } } ), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#cb-select-4' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-bottom' ).setValue( 'spam' );
	await wrapper.find( '#doaction2' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: BULK, payload: { action: 'spam', ids: [ 2, 4 ], query: { s: 'detached' } } } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'spam: Not spam is posted as notspam', async () => {
	api.respondWith( async () => ( { redirect: 'network/users.php?updated=true&action=all_notspam', location: null } ) );
	const wrapper = await mountUsers();
	await wrapper.find( '#cb-select-3' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'notspam' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ].payload ).toEqual( { action: 'notspam', ids: [ 3 ], query: {} } );
} );

test( 'delete: select all checks every user but the super admin; Delete follows the answer to the confirmation', async () => {
	const record = host();
	const answer = { redirect: 'network/users.php?action=deleteuser&ids=2,3,4', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountUsers( usersData(), record );
	await wrapper.find( '#cb-select-all-1' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'delete' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: BULK, payload: { action: 'delete', ids: [ 2, 3, 4 ], query: {} } } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'a plugin\'s bulk action is posted as chosen', async () => {
	api.respondWith( async () => ( { redirect: 'network/users.php?updated=true&action=detached_fixture', location: null } ) );
	const wrapper = await mountUsers( usersData( { bulkActions: [ ...usersData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) );
	await wrapper.find( '#cb-select-3' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'detached_fixture' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ] ).toEqual( { method: 'POST', route: BULK, payload: { action: 'detached_fixture', ids: [ 3 ], query: {} } } );
} );

test( 'a refused answer is said in a page notice with the server\'s text, and nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Warning! User cannot be modified. The user boss is a network administrator.', 403, 'user_is_super_admin' );
	} );
	const wrapper = await mountUsers( usersData(), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'spam' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Warning! User cannot be modified. The user boss is a network administrator.' ] ] );
	expect( record.followed ).toEqual( [] );
} );
