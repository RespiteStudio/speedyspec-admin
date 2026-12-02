/** @jest-environment jsdom */
// Edit Site Users' add forms (core/site-users/add-forms.js), as wp-admin/network/site-users.php
// prints them (:334-402) and posts them (:62-116): Add Existing User with user-suggest.js's
// suggestions over users/suggest for the site's users-to-be (`site_id`, type `add`, field
// `user_login`), Add New User with the username, email and role; each posts the data's add route
// and follows the answer; a failed answer keeps the typed values.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { addBody, defaultRoleOf } from '../../../site/components/core/site-users/add-forms.js';
import { ADD_ROUTE, ID, SUGGEST_ROUTE, apiError, host, loadContracts, mountSiteUsers, settle, siteUsersData } from './data.mjs';

const posts = () => api.calls.filter( ( call ) => call.method === 'POST' );

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = '';
	document.body.innerHTML = '';
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'addBody and defaultRoleOf: what each form posts, and the role it opens with', () => {
	expect( addBody( 'existing', { login: 'detached', role: 'author' } ) ).toEqual( { mode: 'existing', login: 'detached', role: 'author' } );
	expect( addBody( 'new', { username: 'u', email: 'u@example.org', role: 'editor' } ) ).toEqual( { mode: 'new', username: 'u', email: 'u@example.org', role: 'editor' } );
	expect( defaultRoleOf( { roles: [ { value: 'a', label: 'A' }, { value: 'b', label: 'B' } ], defaultRole: 'b' } ) ).toBe( 'b' );
	expect( defaultRoleOf( { roles: [ { value: 'a', label: 'A' } ], defaultRole: 'gone' } ) ).toBe( 'a' );
	expect( defaultRoleOf( null ) ).toBe( '' );
} );

test( 'existing: two characters ask users/suggest for users not on the site (site_id, add, user_login); the labels are text; a click fills the field', async () => {
	api.respondWith( async ( method, route ) => ( route === SUGGEST_ROUTE ? [ { label: 'detached (detached@example.org)', value: 'detached' }, { label: '<img src=x onerror="window.__ran=1">', value: 'evil' } ] : {} ) );
	const wrapper = await mountSiteUsers();
	const field = wrapper.find( '#newuser' );
	expect( field.attributes( 'role' ) ).toBe( 'combobox' );
	await field.setValue( 'd' );
	await settle();
	expect( api.calls ).toEqual( [] );
	await field.setValue( 'de' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'GET', route: SUGGEST_ROUTE, payload: { term: 'de', autocomplete_type: 'add', autocomplete_field: 'user_login', site_id: ID } } ] );
	const items = wrapper.findAll( 'ul.ui-autocomplete li[role="option"]' );
	expect( items.map( ( item ) => item.text() ) ).toEqual( [ 'detached (detached@example.org)', '<img src=x onerror="window.__ran=1">' ] );
	expect( wrapper.find( 'ul.ui-autocomplete img' ).exists() ).toBe( false );
	await items[ 0 ].trigger( 'click' );
	await settle();
	expect( field.element.value ).toBe( 'detached' );
	expect( wrapper.find( 'ul.ui-autocomplete' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'existing: Down and Enter choose a suggestion; Escape closes; no suggestions when WordPress turns them off', async () => {
	api.respondWith( async () => [ { label: 'one (one@example.org)', value: 'one' }, { label: 'two (two@example.org)', value: 'two' } ] );
	const wrapper = await mountSiteUsers();
	const field = wrapper.find( '#newuser' );
	await field.setValue( 'tw' );
	await settle();
	await field.trigger( 'keydown', { key: 'ArrowDown' } );
	await field.trigger( 'keydown', { key: 'ArrowDown' } );
	await field.trigger( 'keydown', { key: 'Enter' } );
	expect( field.element.value ).toBe( 'two' );
	await field.setValue( 'on' );
	await settle();
	await field.trigger( 'keydown', { key: 'Escape' } );
	expect( wrapper.find( 'ul.ui-autocomplete' ).exists() ).toBe( false );

	api.reset();
	const data = siteUsersData();
	data.addExisting = { ...data.addExisting, suggest: { ...data.addExisting.suggest, enabled: false } };
	await wrapper.showData( data );
	await wrapper.find( '#newuser' ).setValue( 'detached' );
	await settle();
	expect( api.calls ).toEqual( [] );
	expect( wrapper.find( '#newuser' ).attributes( 'role' ) ).toBeUndefined();
} );

test( 'existing: Add User posts { mode: existing, login, role } to the add route, the default role unless changed, and follows the answer', async () => {
	const record = host();
	const answer = { redirect: `network/site-users.php?id=${ ID }&update=adduser`, location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#newuser' ).setValue( 'detachedmarked' );
	await wrapper.find( 'form#adduser' ).trigger( 'submit' );
	await settle();
	await wrapper.find( '#new_role_adduser' ).setValue( 'author' );
	await wrapper.find( 'form#adduser' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [
		{ method: 'POST', route: ADD_ROUTE, payload: { mode: 'existing', login: 'detachedmarked', role: 'subscriber' } },
		{ method: 'POST', route: ADD_ROUTE, payload: { mode: 'existing', login: 'detachedmarked', role: 'author' } },
	] );
	expect( record.followed ).toEqual( [ answer, answer ] );
} );

test( 'existing: a refused add (a role outside the editable roles) is WordPress\'s message in a page notice; the typed values stay; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to give users that role.', 403, 'role_forbidden', { field: 'new_role_adduser' } );
	} );
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#newuser' ).setValue( 'detachedmarked' );
	await wrapper.find( '#new_role_adduser' ).setValue( 'editor' );
	await wrapper.find( 'form#adduser' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] ) ).toEqual( [ [ 'error', 'Sorry, you are not allowed to give users that role.', 'page' ] ] );
	expect( record.followed ).toEqual( [] );
	expect( wrapper.find( '#newuser' ).element.value ).toBe( 'detachedmarked' );
	expect( wrapper.find( '#new_role_adduser' ).element.value ).toBe( 'editor' );
	expect( wrapper.find( '#submit-add-existing-user' ).element.disabled ).toBe( false );
} );

test( 'new: Add User posts { mode: new, username, email, role } and follows the answer; new data opens the form empty with the default role', async () => {
	const record = host();
	const answer = { redirect: `network/site-users.php?id=${ ID }&update=newuser`, location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#user_username' ).setValue( 'detachednew' );
	await wrapper.find( '#user_email' ).setValue( 'detachednew@example.org' );
	await wrapper.find( '#new_role_newuser' ).setValue( 'editor' );
	await wrapper.find( 'form#add-new-user-form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [ { method: 'POST', route: ADD_ROUTE, payload: { mode: 'new', username: 'detachednew', email: 'detachednew@example.org', role: 'editor' } } ] );
	expect( record.followed ).toEqual( [ answer ] );

	await wrapper.showData( siteUsersData( { message: { type: 'success', text: 'User created.' } } ) );
	expect( wrapper.find( '#user_username' ).element.value ).toBe( '' );
	expect( wrapper.find( '#user_email' ).element.value ).toBe( '' );
	expect( wrapper.find( '#new_role_newuser' ).element.value ).toBe( 'subscriber' );
	expect( wrapper.find( '#message p' ).text() ).toBe( 'User created.' );
} );

test( 'new: a second submit while one is on its way sends nothing; the buttons wait', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = () => resolve( { redirect: `network/site-users.php?id=${ ID }&update=newuser`, location: null } );
	} ) );
	const wrapper = await mountSiteUsers();
	await wrapper.find( 'form#add-new-user-form' ).trigger( 'submit' );
	await settle();
	await wrapper.find( 'form#adduser' ).trigger( 'submit' );
	await settle();
	expect( wrapper.find( '#submit-add-user' ).element.disabled ).toBe( true );
	expect( wrapper.find( '#submit-add-existing-user' ).element.disabled ).toBe( true );
	release();
	await settle();
	expect( wrapper.find( '#submit-add-user' ).element.disabled ).toBe( false );
	expect( posts() ).toHaveLength( 1 );
} );
