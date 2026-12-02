/** @jest-environment jsdom */
// Edit Site Users' list writes, as wp-admin/network/site-users.php runs them (:118-202): a row's
// Remove and the bulk Remove, the role change from the top and the bottom controls (one role
// change: classic recognises only the top one), the bulk and row Send password reset, and a
// plugin's bulk action; each posts the data's bulk route (with `context=network`) with the list's
// query and follows the answer; common.js's checks first; a refused write is WordPress's message.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { promoteBody } from '../../../site/components/core/site-users.js';
import { BULK_ROUTE, ID, apiError, host, loadContracts, mountSiteUsers, settle, siteUsersData } from './data.mjs';

const LIST = { role: 'author' };
const answerFor = ( update ) => ( { redirect: `network/site-users.php?id=${ ID }&role=author&update=${ update }`, location: null } );

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = '';
	document.body.innerHTML = '';
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'remove: a row\'s Remove posts its request (action remove, the user) with the list\'s query, and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => answerFor( 'remove' ) );
	const wrapper = await mountSiteUsers( siteUsersData( { query: LIST } ), record );
	await wrapper.find( '#user-2 .row-actions span.remove a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: BULK_ROUTE, payload: { action: 'remove', users: [ 2 ], query: LIST } } ] );
	expect( record.followed ).toEqual( [ answerFor( 'remove' ) ] );
} );

test( 'remove: the bulk Remove posts the checked users; with none checked or no action, common.js\'s texts and nothing is posted', async () => {
	const record = host();
	api.respondWith( async () => answerFor( 'remove' ) );
	const wrapper = await mountSiteUsers( siteUsersData( { query: LIST } ), record );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'remove' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Please select a bulk action to perform.', 'Please select at least one item to perform this action on.' ] );
	expect( api.calls ).toEqual( [] );

	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#cb-select-3' ).trigger( 'click' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: BULK_ROUTE, payload: { action: 'remove', users: [ 2, 3 ], query: LIST } } ] );
	expect( record.followed ).toEqual( [ answerFor( 'remove' ) ] );
} );

test( 'remove: a failed answer is WordPress\'s message in a focused page notice; nothing is followed; the selection stays', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to remove users.', 403, 'remove_users' );
	} );
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-bottom' ).setValue( 'remove' );
	await wrapper.find( '#doaction2' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Sorry, you are not allowed to remove users.' ] ] );
	expect( record.followed ).toEqual( [] );
	expect( wrapper.find( '#cb-select-2' ).element.checked ).toBe( true );
} );

test( 'promote: promoteBody() is the one role change for either control', () => {
	expect( promoteBody( 'editor', [ 2, 3 ], LIST ) ).toEqual( { action: 'promote', role: 'editor', users: [ 2, 3 ], query: LIST } );
	expect( promoteBody( undefined, [], {} ) ).toEqual( { action: 'promote', role: '', users: [], query: {} } );
} );

test( 'promote: the top Change posts the top select\'s role, the bottom Change the bottom select\'s, for the checked users, and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => answerFor( 'promote' ) );
	const wrapper = await mountSiteUsers( siteUsersData( { query: LIST } ), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#new_role' ).setValue( 'editor' );
	await wrapper.find( '#new_role2' ).setValue( 'none' );
	await wrapper.find( '#changeit' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#changeit2' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [
		{ method: 'POST', route: BULK_ROUTE, payload: { action: 'promote', role: 'editor', users: [ 2 ], query: LIST } },
		{ method: 'POST', route: BULK_ROUTE, payload: { action: 'promote', role: 'none', users: [ 2 ], query: LIST } },
	] );
	expect( record.followed ).toEqual( [ answerFor( 'promote' ), answerFor( 'promote' ) ] );
} );

test( 'promote: a refusal (a user who is not a member) is WordPress\'s message; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'One of the selected users is not a member of this site.', 403, 'site_user_not_member' );
	} );
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#cb-select-3' ).trigger( 'click' );
	await wrapper.find( '#new_role' ).setValue( 'author' );
	await wrapper.find( '#changeit' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'One of the selected users is not a member of this site.' ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'resetpassword: the bulk Send password reset posts the checked users and follows the answer; a row\'s posts users/{id}/password-reset and shows the message', async () => {
	const record = host();
	api.respondWith( async ( method, route ) => ( route === BULK_ROUTE ? answerFor( 'resetpassword' ) : { message: 'A password reset link was emailed to First2 Last2.' } ) );
	const wrapper = await mountSiteUsers( siteUsersData( { query: LIST } ), record );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'resetpassword' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#user-2 .row-actions span.resetpassword a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [
		{ method: 'POST', route: BULK_ROUTE, payload: { action: 'resetpassword', users: [ 2 ], query: LIST } },
		{ method: 'POST', route: 'wp-admin/v1/users/2/password-reset?context=network', payload: {} },
	] );
	expect( record.followed ).toEqual( [ answerFor( 'resetpassword' ) ] );
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'success', 'A password reset link was emailed to First2 Last2.' ] ] );
} );

test( 'resetpassword: a failed answer of the row\'s request is WordPress\'s message in a focused page notice; no success notice; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Cannot send password reset, permission denied.', 403, 'edit_user' );
	} );
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#user-3 .row-actions span.resetpassword a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/users/3/password-reset?context=network', payload: {} } ] );
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] ) ).toEqual( [ [ 'error', 'Cannot send password reset, permission denied.', 'page' ] ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'a plugin\'s bulk action is posted as it is, with the checked users', async () => {
	api.respondWith( async () => answerFor( 'detached_fixture' ) );
	const wrapper = await mountSiteUsers( siteUsersData( { bulkActions: [ { value: 'remove', label: 'Remove' }, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) );
	await wrapper.find( '#cb-select-3' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'detached_fixture' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: BULK_ROUTE, payload: { action: 'detached_fixture', users: [ 3 ], query: {} } } ] );
} );
