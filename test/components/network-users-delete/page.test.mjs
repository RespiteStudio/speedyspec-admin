/** @jest-environment jsdom */
// The network delete confirmation (core/network-users-delete), as confirm_delete_users() prints it
// (wp-includes/admin/ms.php:858-1046): the intro, the table of users with each site's radios and
// reassign list, the users without sites, what plugins print, the outro and Confirm Deletion,
// which sends the DELETE and follows the answer; a failed answer, the refusal and the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { apiError, deleteData, host, loadContracts, mountDelete, settle, site, user } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ran;
	delete window.__formRan;
	jest.restoreAllMocks();
	resetContracts();
} );

/** Submits the form, as the browser does once its required radios are checked. */
const submit = async ( wrapper ) => {
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
};

test( 'page from data: the intro, the form, the user\'s row with its legend, each site with its two required radios and reassign list, the outro and Confirm Deletion; the title and body class', async () => {
	const record = host();
	const wrapper = await mountDelete( deleteData(), record );
	const root = wrapper.find( '.wp-admin-network-users-delete' );
	expect( root.find( ':scope > p' ).text() ).toBe( 'You have chosen to delete the user from all networks and sites.' );
	const form = root.find( 'form.delete-and-reassign-users-form' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	const tr = form.find( 'table.form-table[role="presentation"] tr' );
	expect( tr.find( 'th[scope="row"]' ).text() ).toBe( 'user7' );
	const outer = tr.find( 'td > fieldset' );
	expect( outer.find( ':scope > legend' ).text() ).toBe( 'user7 (ID #7): What should be done with the content owned by this user?' );
	expect( outer.find( ':scope > legend strong' ).text() ).toBe( 'user7' );
	const sites = outer.findAll( ':scope > fieldset' );
	expect( sites ).toHaveLength( 2 );
	expect( sites[ 0 ].find( 'legend' ).text() ).toBe( 'Site: Site 2' );
	expect( sites[ 0 ].find( 'legend a' ).attributes( 'href' ) ).toBe( 'http://localhost:8891/site-2/' );
	const radios = sites[ 0 ].findAll( 'input[type="radio"]' );
	expect( radios.map( ( radio ) => [ radio.attributes( 'id' ), radio.attributes( 'name' ), radio.element.value, radio.element.required ] ) ).toEqual( [
		[ 'delete_option_2_7', 'delete[2][7]', 'delete', true ],
		[ 'reassign_option_2_7', 'delete[2][7]', 'reassign', true ],
	] );
	expect( sites[ 0 ].findAll( 'label' ).map( ( label ) => label.text() ) ).toEqual( [ 'Delete all content.', 'Attribute all content to another user.', 'Select a user to attribute the content to.' ] );
	expect( sites[ 0 ].find( 'label.screen-reader-text' ).attributes( 'for' ) ).toBe( 'reassign_user_2_7' );
	const select = sites[ 0 ].find( 'select#reassign_user_2_7' );
	expect( select.attributes( 'name' ) ).toBe( 'blog[7][2]' );
	expect( select.findAll( 'option' ).map( ( option ) => [ option.element.value, option.text() ] ) ).toEqual( [ [ '-1', 'Select a user' ], [ '22', 'Member 22 (member22)' ] ] );
	expect( form.findAll( ':scope > p' ).map( ( p ) => p.text() ) ).toEqual( [ 'Once you hit “Confirm Deletion”, the user will be permanently removed.' ] );
	const button = form.find( 'input#confirm-users-deletion' );
	expect( button.attributes( 'type' ) ).toBe( 'submit' );
	expect( button.element.value ).toBe( 'Confirm Deletion' );
	expect( button.classes() ).toEqual( [ 'button', 'button-primary' ] );
	expect( record.titles ).toEqual( [ 'Users' ] );
	expect( document.body.classList.contains( 'users-php' ) ).toBe( true );
	wrapper.unmount();
	expect( document.body.classList.contains( 'users-php' ) ).toBe( false );
} );

test( 'page from data: a site without content is its "Site:" line and "This user does not have any content.", with no radio', async () => {
	const wrapper = await mountDelete( deleteData( { users: [ user( 7, { sites: [ site( 4, { hasContent: false } ) ] } ) ] } ) );
	const outer = wrapper.find( 'td > fieldset' );
	expect( outer.findAll( ':scope > p' ).map( ( p ) => p.text() ) ).toEqual( [ 'Site: Site 4', 'This user does not have any content.' ] );
	expect( outer.find( ':scope > p a' ).attributes( 'href' ) ).toBe( 'http://localhost:8891/site-4/' );
	expect( wrapper.findAll( 'input[type="radio"]' ) ).toHaveLength( 0 );
} );

test( 'page from data: site names and logins are text, the legend inline markup; nothing runs', async () => {
	const evil = '<img src=x onerror="window.__ran=1">';
	const theUser = user( 7, { login: evil, sites: [ site( 2, { name: evil } ) ] } );
	theUser.legend = '<strong>&lt;img src=x&gt;</strong> (ID #7): What should be done with the content owned by this user?<img src=x onerror="window.__ran=1">';
	const wrapper = await mountDelete( deleteData( { users: [ theUser ] } ) );
	await settle();
	expect( wrapper.find( 'th[scope="row"]' ).text() ).toBe( evil );
	expect( wrapper.find( 'fieldset fieldset legend a' ).text() ).toBe( evil );
	expect( wrapper.findAll( 'img' ) ).toHaveLength( 0 );
	expect( window.__ran ).toBeUndefined();
} );

test( 'page from data: choosing a user checks Attribute; Confirm Deletion sends the DELETE with the body in its query and follows the answer', async () => {
	const record = host();
	const answer = { redirect: 'network/users.php?updated=true&action=delete', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountDelete( deleteData(), record );
	await wrapper.find( 'select#reassign_user_2_7' ).setValue( '22' );
	expect( wrapper.find( '#reassign_option_2_7' ).element.checked ).toBe( true );
	await wrapper.find( '#delete_option_3_7' ).setValue( true );
	await submit( wrapper );
	expect( api.calls ).toEqual( [ { method: 'DELETE', route: 'wp-admin/v1/network/users?context=network&users%5B%5D=7&blogs%5B2%5D%5B7%5D%5Bmode%5D=reassign&blogs%5B2%5D%5B7%5D%5Breassign%5D=22&blogs%5B3%5D%5B7%5D%5Bmode%5D=delete', payload: undefined } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'page from data: what plugins print on delete_user_form runs, with the note that this screen does not save it', async () => {
	const wrapper = await mountDelete( deleteData( { formHtml: '<p class="acme">Plugin field</p><script>window.__formRan = 1;</script>' } ) );
	await settle();
	expect( wrapper.find( 'form .acme' ).text() ).toBe( 'Plugin field' );
	expect( wrapper.find( 'form .wp-admin-plugin-note' ).text() ).toBe( 'This screen does not save the fields plugins add to this form.' );
	expect( window.__formRan ).toBe( 1 );
} );

test( 'no sites: two users without sites, each "User has no sites or content and will be deleted.", the plural texts; Confirm sends both with no site', async () => {
	const answer = { redirect: 'network/users.php?updated=true&action=all_delete', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountDelete( deleteData( {
		intro: 'You have chosen to delete the following users from all networks and sites.',
		outro: 'Once you hit “Confirm Deletion”, these users will be permanently removed.',
		users: [ user( 7, { sites: [], noSites: true } ), user( 8, { sites: [], noSites: true } ) ],
	} ) );
	const rows = wrapper.findAll( 'table.form-table tr' );
	expect( rows.map( ( tr ) => [ tr.find( 'th' ).text(), tr.find( 'td' ).text() ] ) ).toEqual( [
		[ 'user7', 'User has no sites or content and will be deleted.' ],
		[ 'user8', 'User has no sites or content and will be deleted.' ],
	] );
	expect( wrapper.findAll( 'fieldset' ) ).toHaveLength( 0 );
	expect( wrapper.find( '.wp-admin-network-users-delete > p' ).text() ).toBe( 'You have chosen to delete the following users from all networks and sites.' );
	await submit( wrapper );
	expect( api.calls ).toEqual( [ { method: 'DELETE', route: 'wp-admin/v1/network/users?context=network&users%5B%5D=7&users%5B%5D=8', payload: undefined } ] );
} );

test( 'no sites: a user whose sites have no other member has the legend and no site, as classic', async () => {
	const wrapper = await mountDelete( deleteData( { users: [ user( 7, { sites: [] } ) ] } ) );
	expect( wrapper.find( 'td > fieldset > legend' ).exists() ).toBe( true );
	expect( wrapper.findAll( 'td > fieldset > fieldset' ) ).toHaveLength( 0 );
	expect( wrapper.find( 'td' ).text() ).not.toContain( 'User has no sites' );
} );

test( 'error: a failed Confirm is said in a page notice that takes the focus, nothing is followed, and the choices are kept', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Invalid site ID.', 400, 'invalid_site' );
	} );
	const wrapper = await mountDelete( deleteData(), record );
	await wrapper.find( '#delete_option_2_7' ).setValue( true );
	await wrapper.find( 'select#reassign_user_3_7' ).setValue( '23' );
	await submit( wrapper );
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Invalid site ID.' ] ] );
	expect( record.followed ).toEqual( [] );
	expect( wrapper.find( '#delete_option_2_7' ).element.checked ).toBe( true );
	expect( wrapper.find( '#reassign_option_3_7' ).element.checked ).toBe( true );
	expect( wrapper.find( 'select#reassign_user_3_7' ).element.value ).toBe( '23' );
	expect( wrapper.find( '#confirm-users-deletion' ).element.disabled ).toBe( false );
} );

test( 'error: the refusal shows classic\'s message, its login in em, instead of the form', async () => {
	const wrapper = await mountDelete( { refusal: { status: 403, heading: null, message: 'Warning! User cannot be deleted. The user boss is a network administrator.', markup: 'Warning! User cannot be deleted. The user <em>boss</em> is a network administrator.' }, title: 'Users' } );
	const error = wrapper.find( '.wp-admin-network-users-delete-error p' );
	expect( error.text() ).toBe( 'Warning! User cannot be deleted. The user boss is a network administrator.' );
	expect( error.find( 'em' ).text() ).toBe( 'boss' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'error: a failed read shows the generic text and no form', async () => {
	const wrapper = await mountDelete( { failed: true } );
	expect( wrapper.find( '.wp-admin-network-users-delete-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );
