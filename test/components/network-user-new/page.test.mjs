/** @jest-environment jsdom */
// Add User of the network admin (core/network-user-new), as wp-admin/network/user-new.php prints
// it (:99-163): the form (`#adduser`, novalidate) with the required note, Username and Email, the
// static text, what plugins print on network_user_new_form with the note, Add User; the body it
// posts and the answer it follows, every error WordPress answers with the typed values kept, a
// failed answer, the message of update=added with its Edit user link, the refusal and the body
// class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { rebaseLinks } from '../../../site/components/core/network-user-new.js';
import { ROUTE, apiError, formErrors, host, loadContracts, mountUserNew, settle, userNewData } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ran;
	delete window.__detachedFixture_network_user_new_form;
	jest.restoreAllMocks();
	resetContracts();
} );

const posts = () => api.calls.filter( ( call ) => call.method === 'POST' );

/** Types the form's fields. */
async function fill( wrapper, { username = 'detachedu0e7e5e57new', email = 'detachedu0e7e5e57new@example.org' } = {} ) {
	await wrapper.find( '#username' ).setValue( username );
	await wrapper.find( '#email' ).setValue( email );
}

test( 'page from data: the form in classic order (required note, Username, Email, the text, Add User); the title and body class', async () => {
	const record = host();
	const wrapper = await mountUserNew( userNewData(), record );
	const form = wrapper.find( '.wp-admin-network-user-new form#adduser' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	expect( form.attributes( 'novalidate' ) ).toBeDefined();
	expect( form.find( ':scope > p' ).text() ).toBe( 'Required fields are marked *' );
	expect( form.find( ':scope > p .required-field-message' ).exists() ).toBe( true );
	const table = form.find( 'table.form-table' );
	expect( table.attributes( 'role' ) ).toBe( 'presentation' );
	const labels = table.findAll( 'th[scope="row"] label' ).map( ( label ) => [ label.attributes( 'for' ), label.text().replace( /\s+/g, ' ' ).trim() ] );
	expect( labels ).toEqual( [ [ 'username', 'Username *' ], [ 'email', 'Email *' ] ] );
	expect( table.findAll( 'tr.form-field.form-required' ) ).toHaveLength( 2 );
	const username = table.find( 'input#username' );
	expect( [ username.attributes( 'type' ), username.attributes( 'name' ), username.attributes( 'maxlength' ), username.attributes( 'autocapitalize' ), username.attributes( 'autocorrect' ) ] ).toEqual( [ 'text', 'user[username]', '60', 'none', 'off' ] );
	expect( username.classes() ).toEqual( [ 'regular-text' ] );
	expect( username.attributes( 'required' ) ).toBeDefined();
	const email = table.find( 'input#email' );
	expect( [ email.attributes( 'type' ), email.attributes( 'name' ), email.attributes( 'maxlength' ) ] ).toEqual( [ 'email', 'user[email]', undefined ] );
	expect( email.attributes( 'required' ) ).toBeDefined();
	const text = table.find( 'tr.form-field:not(.form-required) td.td-full' );
	expect( text.attributes( 'colspan' ) ).toBe( '2' );
	expect( text.text() ).toBe( 'A password reset link will be sent to the user via email.' );
	const submit = form.find( 'p.submit input#add-user' );
	expect( [ submit.attributes( 'type' ), submit.attributes( 'name' ), submit.element.value ] ).toEqual( [ 'submit', 'add-user', 'Add User' ] );
	expect( submit.classes() ).toEqual( [ 'button', 'button-primary' ] );
	// No password and no role, as classic.
	expect( form.findAll( 'input[type="password"], select' ) ).toHaveLength( 0 );
	expect( form.find( '.wp-admin-plugin-note' ).exists() ).toBe( false );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );
	expect( record.titles ).toEqual( [ 'Add User' ] );
	expect( document.body.classList.contains( 'user-new-php' ) ).toBe( true );
} );

test( 'page from data: labels and text are text, never markup', async () => {
	const wrapper = await mountUserNew( userNewData( {
		fields: [ { id: 'username', name: 'user[username]', label: 'Username <img src=x onerror="window.__ran=1">', type: 'text', maxlength: 60 } ],
		text: '<b>A</b>',
	} ) );
	expect( wrapper.find( 'label[for="username"]' ).text() ).toContain( 'Username <img src=x onerror="window.__ran=1">' );
	expect( wrapper.find( 'form img' ).exists() ).toBe( false );
	expect( wrapper.find( 'td.td-full' ).text() ).toBe( '<b>A</b>' );
	expect( window.__ran ).toBeUndefined();
} );

test( 'posts the fields: the typed username and email to the request\'s route; follows the answer', async () => {
	const record = host();
	const answer = { redirect: 'network/user-new.php?update=added&user_id=9', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountUserNew( userNewData(), record );
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [ { method: 'POST', route: ROUTE, payload: { username: 'detachedu0e7e5e57new', email: 'detachedu0e7e5e57new@example.org' } } ] );
	expect( record.followed.map( ( args ) => args[ 0 ] ) ).toEqual( [ answer ] );
} );

test( 'posts the fields: a second submit while the first is on its way sends nothing more', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mountUserNew();
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toHaveLength( 1 );
	expect( wrapper.find( 'input#add-user' ).attributes( 'disabled' ) ).toBeDefined();
	release( { redirect: null, location: null } );
	await settle();
} );

test( 'posts the fields: without a request (none in the data) Add User is disabled and nothing is sent', async () => {
	const wrapper = await mountUserNew( userNewData( { request: null } ) );
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [] );
	expect( wrapper.find( 'input#add-user' ).attributes( 'disabled' ) ).toBeDefined();
} );

test( 'errors: every message in one error notice (#message, a paragraph each), the first field focused and its row marked; the typed values stay; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw formErrors( [
			{ code: 'user_name', message: 'Sorry, that username already exists!', field: 'username' },
			{ code: 'user_email', message: 'Please enter a valid email address.', field: 'email' },
		] );
	} );
	const wrapper = await mountUserNew( userNewData(), record );
	await fill( wrapper, { username: 'taken', email: 'not-an-email' } );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	const notice = wrapper.find( '.wp-admin-network-user-new > #message.notice.notice-error.is-dismissible' );
	expect( notice.findAll( 'p' ).map( ( p ) => p.text() ) ).toEqual( [ 'Sorry, that username already exists!', 'Please enter a valid email address.' ] );
	expect( document.activeElement?.id ).toBe( 'username' );
	expect( wrapper.findAll( 'tr.form-invalid' ).map( ( row ) => row.find( 'input' ).attributes( 'id' ) ) ).toEqual( [ 'username', 'email' ] );
	expect( wrapper.find( '#username' ).element.value ).toBe( 'taken' );
	expect( wrapper.find( '#email' ).element.value ).toBe( 'not-an-email' );
	expect( record.followed ).toEqual( [] );
	expect( record.spoken ).toEqual( [ 'Sorry, that username already exists!' ] );
	expect( wrapper.find( 'input#add-user' ).attributes( 'disabled' ) ).toBeUndefined();

	await notice.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '.wp-admin-network-user-new > #message' ).exists() ).toBe( false );
} );

test( 'errors after update=added: only the errors show, as classic, not the message of the added user beside them', async () => {
	api.respondWith( async () => {
		throw formErrors( [ { code: 'user_name', message: 'Sorry, that username already exists!', field: 'username' } ] );
	} );
	const wrapper = await mountUserNew( userNewData( { message: { type: 'success', markup: 'User added.' } } ) );
	await fill( wrapper, { username: 'taken' } );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.findAll( '.wp-admin-network-user-new > #message' ).map( ( notice ) => notice.classes() ) ).toEqual( [ [ 'notice', 'notice-error', 'is-dismissible' ] ] );
} );

test( 'errors: an error that names no field focuses the notice; a new submit clears the old errors', async () => {
	api.respondWith( async () => {
		throw formErrors( [ { code: 'add_user_fail', message: 'Cannot add user.', field: null } ] );
	} );
	const wrapper = await mountUserNew();
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	const notice = wrapper.find( '.wp-admin-network-user-new > #message.notice-error' );
	expect( notice.text() ).toContain( 'Cannot add user.' );
	expect( wrapper.findAll( 'tr.form-invalid' ) ).toHaveLength( 0 );
	expect( document.activeElement ).toBe( notice.element );

	api.respondWith( async () => ( { redirect: 'network/user-new.php?update=added&user_id=9', location: null } ) );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.find( '.wp-admin-network-user-new > #message.notice-error' ).exists() ).toBe( false );
} );

test( 'errors: a failed answer that is not the form\'s errors says WordPress\'s message in a focused page notice; the values stay', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.' );
	} );
	const wrapper = await mountUserNew( userNewData(), record );
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] ) ).toEqual( [ [ 'error', 'Fixture failure.', 'page' ] ] );
	expect( wrapper.find( '.wp-admin-network-user-new > .notice-error' ).exists() ).toBe( false );
	expect( wrapper.find( '#username' ).element.value ).toBe( 'detachedu0e7e5e57new' );
} );

test( 'new data (the page read again after the write) opens the form empty, without the errors', async () => {
	api.respondWith( async () => {
		throw formErrors( [ { code: 'user_name', message: 'Please enter a username.', field: 'username' } ] );
	} );
	const wrapper = await mountUserNew();
	await fill( wrapper, { username: '' } );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	await wrapper.showData( userNewData( { message: { type: 'success', markup: 'User added.' } } ) );
	expect( wrapper.find( '#email' ).element.value ).toBe( '' );
	expect( wrapper.find( '.wp-admin-network-user-new > .notice-error' ).exists() ).toBe( false );
	expect( wrapper.find( '#message.notice-success' ).text() ).toContain( 'User added.' );
} );

test( 'the message of update=added: classic\'s text, Edit user to the network\'s Edit User in the admin site; dismissible', async () => {
	const href = 'network/user-edit.php?user_id=9&amp;wp_http_referer=%2Fwp-admin%2Fnetwork%2Fuser-new.php%3Fupdate%3Dadded%26user_id%3D9';
	const wrapper = await mountUserNew( userNewData( { message: { type: 'success', markup: 'User added. <a href="' + href + '">Edit user</a>' } } ) );
	const message = wrapper.find( '#message' );
	expect( message.classes() ).toEqual( [ 'notice', 'notice-success', 'is-dismissible' ] );
	expect( message.find( 'p' ).text() ).toBe( 'User added. Edit user' );
	expect( message.find( 'a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/user-edit.php?user_id=9&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fuser-new.php%3Fupdate%3Dadded%26user_id%3D9' );
	await message.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );
} );

test( 'rebaseLinks: an admin path becomes the admin site\'s address, an absolute URL stays, another scheme is dropped', () => {
	const where = { pathname: '/wp-admin/network/user-new.php', search: '' };
	expect( rebaseLinks( '<a href="network/user-edit.php?user_id=9">Edit user</a>', where ) ).toBe( '<a href="/wp-admin/network/user-edit.php?user_id=9">Edit user</a>' );
	expect( rebaseLinks( '<a href="http://example.org/wp-admin/">D</a>', where ) ).toBe( '<a href="http://example.org/wp-admin/">D</a>' );
	expect( rebaseLinks( '<a href="javascript:alert(1)">x</a>', where ) ).toBe( '<a href="">x</a>' );
} );

test( 'plugin form: what network_user_new_form prints runs its script, with the note that this screen does not save it, after the table and before Add User', async () => {
	const wrapper = await mountUserNew( userNewData( {
		formHtml: '<p class="detached-fixture-network-user-new">Fixture field</p><script>window.__detachedFixture_network_user_new_form = true;</script>',
		formNote: 'This screen does not save the fields plugins add to this form.',
	} ) );
	await settle();
	const form = wrapper.find( 'form' );
	expect( form.find( '.detached-fixture-network-user-new' ).text() ).toBe( 'Fixture field' );
	expect( window.__detachedFixture_network_user_new_form ).toBe( true );
	expect( form.find( '.wp-admin-plugin-note' ).text() ).toBe( 'This screen does not save the fields plugins add to this form.' );
	const after = ( first, second ) => Boolean( first.compareDocumentPosition( second ) & Node.DOCUMENT_POSITION_FOLLOWING );
	const table = form.find( 'table.form-table' ).element;
	const fixture = form.find( '.detached-fixture-network-user-new' ).element;
	const note = form.find( '.wp-admin-plugin-note' ).element;
	expect( [ after( table, fixture ), after( fixture, note ), after( note, form.find( 'p.submit' ).element ) ] ).toEqual( [ true, true, true ] );
} );

// The router refuses a user without create_users first (the registration's capability, with the
// menu's text), so no browser reaches this data; it is the facade's own refusal, for direct callers.
test( 'the refusal: the classic screen\'s text instead of the form', async () => {
	const wrapper = await mountUserNew( { refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to add users to this network.' }, title: 'Add User' } );
	expect( wrapper.find( '.wp-admin-network-user-new-error p' ).text() ).toBe( 'Sorry, you are not allowed to add users to this network.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'a page that could not be read says so, without the form', async () => {
	const wrapper = await mountUserNew( { failed: true } );
	expect( wrapper.find( '.wp-admin-network-user-new-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );
