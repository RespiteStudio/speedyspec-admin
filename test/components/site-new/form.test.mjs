/** @jest-environment jsdom */
// Add Site (core/site-new), as wp-admin/network/site-new.php prints it (:86-200): the required
// note, the form table (Site Address with the network's prefix or suffix, Site Title, the Site
// Language WordPress offers, Admin Email and its notes), what plugins print on
// network_site_new_form with the note, Add Site; the request it posts and the answer it follows,
// the errors WordPress answers with the typed values kept, a failed answer, the message of
// update=added, the refusal and the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { rebaseLinks } from '../../../site/components/core/site-new.js';
import { ROUTE, apiError, formError, host, languageData, loadContracts, mountSiteNew, settle, siteNewData } from './data.mjs';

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
	delete window.__detachedFixture;
	jest.restoreAllMocks();
	resetContracts();
} );

/** The requests sent to the write (typing the email also asks for suggestions). */
const posts = () => api.calls.filter( ( call ) => call.method === 'POST' );

/** Fills the form's fields. */
async function fill( wrapper, { domain = 'detached-s-0e7e5e57-new', title = 'Detached 0e7e5e57 new', email = 'detachedu1@example.org' } = {} ) {
	await wrapper.find( '#site-address' ).setValue( domain );
	await wrapper.find( '#site-title' ).setValue( title );
	await wrapper.find( '#admin-email' ).setValue( email );
}

test( 'page from data: the required note, the form table in classic order, the notes and Add Site; the title and body class', async () => {
	const record = host();
	const wrapper = await mountSiteNew( siteNewData(), record );
	const page = wrapper.find( '.wp-admin-site-new' );
	expect( page.find( ':scope > p' ).text() ).toBe( 'Required fields are marked *' );
	expect( page.find( ':scope > p .required' ).exists() ).toBe( true );
	const form = page.find( 'form' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	expect( form.attributes( 'novalidate' ) ).toBeDefined();
	const labels = form.findAll( 'table.form-table th label' ).map( ( label ) => label.text().replace( /\s+/g, ' ' ).trim() );
	expect( labels ).toEqual( [ 'Site Address (URL) *', 'Site Title *', 'Admin Email *' ] );
	expect( form.findAll( 'table.form-table th label' ).map( ( label ) => label.attributes( 'for' ) ) ).toEqual( [ 'site-address', 'site-title', 'admin-email' ] );
	expect( form.find( 'tr.form-field.form-required' ).exists() ).toBe( true );
	const address = form.find( '#site-address' );
	expect( address.attributes( 'name' ) ).toBe( 'blog[domain]' );
	expect( address.attributes( 'aria-describedby' ) ).toBe( 'site-address-desc' );
	expect( address.classes() ).toEqual( [ 'regular-text', 'code' ] );
	// A subdirectory network: the domain and path before the field.
	expect( form.find( 'span.code' ).element.firstElementChild.tagName ).toBe( 'CODE' );
	expect( form.find( 'span.code code.no-break' ).text() ).toBe( 'localhost:8891/' );
	expect( form.find( '#site-address-desc' ).text() ).toBe( 'Only lowercase letters (a-z), numbers, and hyphens are allowed.' );
	expect( form.find( '#site-title' ).attributes( 'name' ) ).toBe( 'blog[title]' );
	expect( form.find( '#site-language' ).exists() ).toBe( false );
	const email = form.find( '#admin-email' );
	expect( email.attributes( 'type' ) ).toBe( 'email' );
	expect( email.attributes( 'name' ) ).toBe( 'blog[email]' );
	expect( email.classes() ).toEqual( expect.arrayContaining( [ 'regular-text', 'wp-suggest-user' ] ) );
	expect( email.attributes( 'aria-describedby' ) ).toBe( 'site-admin-email' );
	expect( form.find( 'td.td-full p#site-admin-email' ).text() ).toBe( 'A new user will be created if the above email address is not in the database.The username and a link to set the password will be mailed to this email address.' );
	expect( form.find( 'p#site-admin-email br' ).exists() ).toBe( true );
	const submit = form.find( 'p.submit input#add-site' );
	expect( submit.attributes( 'name' ) ).toBe( 'add-site' );
	expect( submit.element.value ).toBe( 'Add Site' );
	expect( submit.classes() ).toEqual( [ 'button', 'button-primary' ] );
	expect( form.find( '.wp-admin-plugin-note' ).exists() ).toBe( false );
	expect( record.titles ).toEqual( [ 'Add Site' ] );
	expect( document.body.classList.contains( 'site-new-php' ) ).toBe( true );
} );

test( 'page from data: a subdomain network puts the domain after the field', async () => {
	const wrapper = await mountSiteNew( siteNewData( { address: { prefix: null, suffix: '.example.org', description: 'Only lowercase letters (a-z), numbers, and hyphens are allowed.' } } ) );
	const code = wrapper.find( 'span.code' );
	expect( code.element.firstElementChild.tagName ).toBe( 'INPUT' );
	expect( code.find( 'code.no-break' ).text() ).toBe( '.example.org' );
} );

test( 'page from data: the Site Language select WordPress offers, its selection, and the groups with translations to install', async () => {
	const wrapper = await mountSiteNew( languageData() );
	const select = wrapper.find( 'select#site-language' );
	expect( select.attributes( 'name' ) ).toBe( 'WPLANG' );
	expect( wrapper.find( 'label[for="site-language"]' ).text() ).toBe( 'Site Language' );
	expect( wrapper.find( 'label[for="site-language"] .dashicons-translation' ).exists() ).toBe( true );
	expect( select.findAll( 'option' ).map( ( option ) => [ option.element.value, option.text(), option.attributes( 'data-installed' ) ?? null ] ) ).toEqual( [
		[ '', 'English (United States)', '1' ],
		[ 'de_DE', 'Deutsch', '1' ],
	] );
	expect( select.element.value ).toBe( '' );
	expect( select.find( 'optgroup' ).exists() ).toBe( false );

	const grouped = await mountSiteNew( languageData( { language: {
		options: [
			{ value: '', label: 'English (United States)', installed: true },
			{ value: 'de_DE', label: 'Deutsch', installed: true },
			{ value: 'fr_FR', label: 'Français <img src=x onerror="window.__ran=1">', installed: false },
		],
		selected: 'de_DE',
		groups: { installed: 'Installed', available: 'Available' },
	} } ) );
	const groups = grouped.findAll( 'select#site-language optgroup' );
	expect( groups.map( ( group ) => group.attributes( 'label' ) ) ).toEqual( [ 'Installed', 'Available' ] );
	expect( groups[ 1 ].findAll( 'option' ).map( ( option ) => option.text() ) ).toEqual( [ 'Français <img src=x onerror="window.__ran=1">' ] );
	expect( grouped.find( 'select#site-language img' ).exists() ).toBe( false );
	expect( grouped.find( 'select#site-language' ).element.value ).toBe( 'de_DE' );
} );

test( 'posts the request: the typed fields as blog, no language without the select; follows the answer', async () => {
	const record = host();
	const answer = { redirect: 'network/site-new.php?update=added&id=9', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountSiteNew( siteNewData(), record );
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [ { method: 'POST', route: ROUTE, payload: { blog: { domain: 'detached-s-0e7e5e57-new', title: 'Detached 0e7e5e57 new', email: 'detachedu1@example.org' } } } ] );
	expect( record.followed.map( ( args ) => args[ 0 ] ) ).toEqual( [ answer ] );
} );

test( 'posts the request: the chosen language with the select', async () => {
	api.respondWith( async () => ( { redirect: 'network/site-new.php?update=added&id=9', location: null } ) );
	const wrapper = await mountSiteNew( languageData() );
	await fill( wrapper );
	await wrapper.find( 'select#site-language' ).setValue( 'de_DE' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts()[ 0 ].payload.language ).toBe( 'de_DE' );
} );

test( 'posts the request: a second submit while the first is on its way sends nothing more', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mountSiteNew();
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toHaveLength( 1 );
	expect( wrapper.find( 'input#add-site' ).attributes( 'disabled' ) ).toBeDefined();
	release( { redirect: null, location: null } );
	await settle();
} );

test( 'errors keep values: WordPress\'s text in an error notice, its field focused and its row marked; the typed values stay; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw formError( 'site_title', 'Missing site title.', 'site-title' );
	} );
	const wrapper = await mountSiteNew( siteNewData(), record );
	await fill( wrapper, { title: '' } );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.find( '.wp-admin-site-new > div.notice.notice-error' ).text() ).toBe( 'Missing site title.' );
	expect( document.activeElement?.id ).toBe( 'site-title' );
	expect( wrapper.findAll( 'tr.form-invalid' ).map( ( row ) => row.find( 'input' ).attributes( 'id' ) ) ).toEqual( [ 'site-title' ] );
	expect( wrapper.find( '#site-address' ).element.value ).toBe( 'detached-s-0e7e5e57-new' );
	expect( wrapper.find( '#admin-email' ).element.value ).toBe( 'detachedu1@example.org' );
	expect( record.followed ).toEqual( [] );
	expect( record.spoken ).toEqual( [ 'Missing site title.' ] );
	expect( wrapper.find( 'input#add-site' ).attributes( 'disabled' ) ).toBeUndefined();
} );

test( 'errors keep values: the reserved names keep their code markup; an error without a field focuses the notice', async () => {
	api.respondWith( async () => {
		throw formError( 'site_reserved', 'The following words are reserved for use by WordPress functions and cannot be used as site names: <code>page</code>, <code>wp-admin</code>', 'site-address' );
	} );
	const wrapper = await mountSiteNew();
	await fill( wrapper, { domain: 'wp-admin' } );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.findAll( '.notice-error code' ).map( ( code ) => code.text() ) ).toEqual( [ 'page', 'wp-admin' ] );
	expect( document.activeElement?.id ).toBe( 'site-address' );

	api.respondWith( async () => {
		throw formError( 'site_user_failed', 'There was an error creating the user.', null );
	} );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.find( '.notice-error' ).text() ).toBe( 'There was an error creating the user.' );
	expect( wrapper.findAll( 'tr.form-invalid' ) ).toHaveLength( 0 );
	expect( document.activeElement ).toBe( wrapper.find( '.notice-error' ).element );
} );

test( 'a failed answer that is not the form\'s errors: a focused page notice with WordPress\'s message; the values stay', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.' );
	} );
	const wrapper = await mountSiteNew( siteNewData(), record );
	await fill( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] ) ).toEqual( [ [ 'error', 'Fixture failure.', 'page' ] ] );
	expect( wrapper.find( '.wp-admin-site-new > .notice-error' ).exists() ).toBe( false );
	expect( wrapper.find( '#site-title' ).element.value ).toBe( 'Detached 0e7e5e57 new' );
} );

test( 'new data (the page read again after the write) opens the form empty, without the errors', async () => {
	api.respondWith( async () => {
		throw formError( 'site_title', 'Missing site title.', 'site-title' );
	} );
	const wrapper = await mountSiteNew();
	await fill( wrapper, { title: '' } );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	await wrapper.showData( siteNewData( { message: { type: 'success', markup: 'Site added.' } } ) );
	expect( wrapper.find( '#site-address' ).element.value ).toBe( '' );
	expect( wrapper.find( '.wp-admin-site-new > .notice-error' ).exists() ).toBe( false );
} );

test( 'the message of update=added: classic\'s text, Visit Dashboard to the site\'s admin, Edit Site to its Info in the admin; dismissible', async () => {
	const wrapper = await mountSiteNew( siteNewData( { message: { type: 'success', markup: 'Site added. <a href="http://localhost:8891/detached-s-x/wp-admin/">Visit Dashboard</a> or <a href="network/site-info.php?id=9">Edit Site</a>' } } ) );
	const message = wrapper.find( '#message' );
	expect( message.classes() ).toEqual( [ 'notice', 'notice-success', 'is-dismissible' ] );
	expect( message.find( 'p' ).text() ).toBe( 'Site added. Visit Dashboard or Edit Site' );
	expect( message.findAll( 'a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [ 'http://localhost:8891/detached-s-x/wp-admin/', '/wp-admin/network/site-info.php?id=9' ] );
	await message.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );
} );

test( 'rebaseLinks: an admin path becomes the admin site\'s address, an absolute URL stays, another scheme is dropped', () => {
	const where = { pathname: '/wp-admin/network/site-new.php', search: '' };
	expect( rebaseLinks( '<a href="network/site-info.php?id=9">Edit</a>', where ) ).toBe( '<a href="/wp-admin/network/site-info.php?id=9">Edit</a>' );
	expect( rebaseLinks( '<a href="http://example.org/wp-admin/">D</a>', where ) ).toBe( '<a href="http://example.org/wp-admin/">D</a>' );
	expect( rebaseLinks( '<a href="javascript:alert(1)">x</a>', where ) ).toBe( '<a href="">x</a>' );
} );

test( 'plugin fields: what network_site_new_form prints runs its script, with the note that this screen does not save them', async () => {
	const wrapper = await mountSiteNew( siteNewData( {
		formHtml: '<p class="detached-fixture-network_site_new_form">Fixture network_site_new_form<script>window.__detachedFixture = true;</script></p>',
		formNote: 'This screen does not save the fields plugins add to this form.',
	} ) );
	await settle();
	const form = wrapper.find( 'form' );
	expect( form.find( '.detached-fixture-network_site_new_form' ).element.firstChild.textContent ).toBe( 'Fixture network_site_new_form' );
	expect( window.__detachedFixture ).toBe( true );
	expect( form.find( '.wp-admin-plugin-note' ).text() ).toBe( 'This screen does not save the fields plugins add to this form.' );
	// After the table, before Add Site, as classic fires the hook.
	const after = ( first, second ) => Boolean( first.compareDocumentPosition( second ) & Node.DOCUMENT_POSITION_FOLLOWING );
	const table = form.find( 'table.form-table' ).element;
	const fixture = form.find( '.detached-fixture-network_site_new_form' ).element;
	const note = form.find( '.wp-admin-plugin-note' ).element;
	expect( [ after( table, fixture ), after( fixture, note ), after( note, form.find( 'p.submit' ).element ) ] ).toEqual( [ true, true, true ] );
} );

// The router refuses a user without create_sites first (the registration's capability, with the
// menu's text), so no browser reaches this data; it is the facade's own refusal, for direct callers.
test( 'the refusal: the classic screen\'s text instead of the form', async () => {
	const wrapper = await mountSiteNew( { refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to add sites to this network.' }, title: 'Add Site' } );
	expect( wrapper.find( '.wp-admin-site-new-error p' ).text() ).toBe( 'Sorry, you are not allowed to add sites to this network.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'a page that could not be read says so, without the form', async () => {
	const wrapper = await mountSiteNew( { failed: true } );
	expect( wrapper.find( '.wp-admin-site-new-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );
