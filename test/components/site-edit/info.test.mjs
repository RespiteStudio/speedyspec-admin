/** @jest-environment jsdom */
// Edit Site's Info tab (core/site-info), as wp-admin/network/site-info.php prints it (:72-237):
// the tab strip, the message of update=updated, the form table (Site Address, Registered, Last
// Updated, the Attributes WordPress gives, disabled where it says), what plugins print on
// network_site_info_form with the note, Save Changes; the request it posts and the answer it
// follows, a failed answer, the main site's address, the refusal, the title and body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { postedBody } from '../../../site/components/core/site-info.js';
import { ID, INFO_ROUTE, apiError, host, infoData, loadContracts, mountPage, settle } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;
const mount = ( data = infoData(), record = host() ) => mountPage( 'core/site-info', data, record );
const posts = () => api.calls.filter( ( call ) => call.method === 'POST' );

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
	delete window.__detachedFixture;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the tab strip, the form table in classic order, the attributes, Save Changes; the title and body class', async () => {
	const record = host();
	const wrapper = await mount( infoData(), record );
	const page = wrapper.find( '.wp-admin-site-info' );
	expect( page.find( 'nav.nav-tab-wrapper a.nav-tab-active' ).attributes( 'id' ) ).toBe( 'site-info' );
	expect( page.find( '#message' ).exists() ).toBe( false );
	const form = page.find( 'form' );
	expect( form.findAll( 'table.form-table > tr > th, table.form-table > tbody > tr > th' ).map( ( th ) => th.text() ) ).toEqual( [ 'Site Address (URL)', 'Registered', 'Last Updated', 'Attributes' ] );
	const url = form.find( '#url' );
	expect( [ url.attributes( 'name' ), url.attributes( 'type' ), url.element.value ] ).toEqual( [ 'blog[url]', 'url', 'http://localhost:8891/detached-s-0e7e5e57-edit/' ] );
	expect( url.element.closest( 'tr' ).className ).toBe( 'form-field form-required' );
	expect( form.find( '#blog_registered' ).attributes( 'name' ) ).toBe( 'blog[registered]' );
	expect( form.find( '#blog_registered' ).element.value ).toBe( '2026-01-02 03:04:05' );
	expect( form.find( '#blog_last_updated' ).element.value ).toBe( '2026-02-03 04:05:06' );
	expect( form.find( 'fieldset legend.screen-reader-text' ).text() ).toBe( 'Attributes' );
	expect( form.findAll( 'fieldset label' ).map( ( label ) => [ label.text(), label.find( 'input' ).attributes( 'name' ), label.find( 'input' ).element.checked ] ) ).toEqual( [
		[ 'Public', 'blog[public]', true ],
		[ 'Archived', 'blog[archived]', false ],
		[ 'Spam', 'blog[spam]', false ],
		[ 'Flagged for Deletion', 'blog[deleted]', false ],
		[ 'Mature', 'blog[mature]', false ],
	] );
	const submit = form.find( 'p.submit input#submit' );
	expect( [ submit.element.value, submit.classes() ] ).toEqual( [ 'Save Changes', [ 'button', 'button-primary' ] ] );
	expect( record.titles ).toEqual( [ 'Edit Site: Detached 0e7e5e57 edit' ] );
	expect( document.body.classList.contains( 'site-info-php' ) ).toBe( true );
} );

test( 'page from data: the main site\'s address in a code, not a field; only Public and Mature', async () => {
	const wrapper = await mount( infoData( {
		url: { editable: false, value: 'http://localhost:8891/' },
		attributes: [ { name: 'public', label: 'Public', checked: true, disabled: false }, { name: 'mature', label: 'Mature', checked: false, disabled: false } ],
	} ) );
	expect( wrapper.find( '#url' ).exists() ).toBe( false );
	expect( wrapper.find( 'table.form-table tr.form-field code' ).text() ).toBe( 'http://localhost:8891/' );
	expect( wrapper.findAll( 'fieldset input' ).map( ( input ) => input.attributes( 'name' ) ) ).toEqual( [ 'blog[public]', 'blog[mature]' ] );
} );

test( 'disabled attribute: a stored value other than 0 or 1 shows its checkbox disabled and is not posted', async () => {
	api.respondWith( async () => ( { redirect: `network/site-info.php?update=updated&id=${ ID }`, location: null } ) );
	const data = infoData();
	data.attributes[ 4 ] = { name: 'mature', label: 'Mature', checked: true, disabled: true };
	const wrapper = await mount( data );
	const mature = wrapper.find( 'input[name="blog[mature]"]' );
	expect( [ mature.element.disabled, mature.element.checked ] ).toEqual( [ true, true ] );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts()[ 0 ].payload.blog ).not.toHaveProperty( 'mature' );
} );

test( 'posts the request: the typed address, dates and checked checkboxes as blog; follows the answer', async () => {
	const record = host();
	const answer = { redirect: `network/site-info.php?update=updated&id=${ ID }`, location: null };
	api.respondWith( async () => answer );
	const wrapper = await mount( infoData(), record );
	await wrapper.find( '#url' ).setValue( 'http://localhost:8891/detached-s-0e7e5e57-moved/' );
	await wrapper.find( '#blog_registered' ).setValue( '2026-03-04 05:06:07' );
	await wrapper.find( 'input[name="blog[public]"]' ).setValue( false );
	await wrapper.find( 'input[name="blog[archived]"]' ).setValue( true );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [ { method: 'POST', route: INFO_ROUTE, payload: { blog: { url: 'http://localhost:8891/detached-s-0e7e5e57-moved/', registered: '2026-03-04 05:06:07', last_updated: '2026-02-03 04:05:06', archived: '1' } } } ] );
	expect( record.followed.map( ( args ) => args[ 0 ] ) ).toEqual( [ answer ] );
} );

test( 'posts the request: the main site posts no address; a second submit while one is on its way sends nothing', async () => {
	expect( postedBody( { url: 'x', registered: 'r', lastUpdated: 'l', checked: { public: true } }, { url: { editable: false }, attributes: [ { name: 'public' } ] } ) )
		.toEqual( { blog: { registered: 'r', last_updated: 'l', public: '1' } } );

	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mount();
	await wrapper.find( 'form' ).trigger( 'submit' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toHaveLength( 1 );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeDefined();
	release( { redirect: null, location: null } );
	await settle();
} );

test( 'a failed answer: a focused page notice with WordPress\'s message; the typed values stay; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'The requested site does not exist.', 404, 'site_not_found' );
	} );
	const wrapper = await mount( infoData(), record );
	await wrapper.find( '#blog_registered' ).setValue( 'typed' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] ) ).toEqual( [ [ 'error', 'The requested site does not exist.', 'page' ] ] );
	expect( wrapper.find( '#blog_registered' ).element.value ).toBe( 'typed' );
	expect( record.followed ).toEqual( [] );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeUndefined();
} );

test( 'the message of update=updated: classic\'s text, dismissible; new data opens the form with the stored values', async () => {
	const wrapper = await mount();
	await wrapper.find( '#blog_registered' ).setValue( 'typed' );
	await wrapper.showData( infoData( { message: { type: 'success', text: 'Site info updated.' }, registered: '2026-09-09 09:09:09' } ) );
	const message = wrapper.find( '#message' );
	expect( message.classes() ).toEqual( [ 'notice', 'notice-success', 'is-dismissible' ] );
	expect( message.find( 'p' ).text() ).toBe( 'Site info updated.' );
	expect( wrapper.find( '#blog_registered' ).element.value ).toBe( '2026-09-09 09:09:09' );
	await message.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );
} );

test( 'plugin fields: what network_site_info_form prints runs its script, after the table, with the note', async () => {
	const wrapper = await mount( infoData( {
		formHtml: '<p class="detached-fixture-network_site_info_form">Fixture network_site_info_form<script>window.__detachedFixture = true;</script></p>',
		formNote: 'This screen does not save the fields plugins add to this form.',
	} ) );
	await settle();
	const form = wrapper.find( 'form' );
	expect( form.find( '.detached-fixture-network_site_info_form' ).exists() ).toBe( true );
	expect( window.__detachedFixture ).toBe( true );
	expect( form.find( '.wp-admin-plugin-note' ).text() ).toBe( 'This screen does not save the fields plugins add to this form.' );
	const after = ( first, second ) => Boolean( first.compareDocumentPosition( second ) & Node.DOCUMENT_POSITION_FOLLOWING );
	expect( after( form.find( 'table.form-table' ).element, form.find( '.detached-fixture-network_site_info_form' ).element ) ).toBe( true );
} );

test( 'the refusal: the classic screen\'s text instead of the form and the tab strip', async () => {
	const wrapper = await mount( { refusal: { status: 404, heading: null, message: 'The requested site does not exist.' }, title: 'Edit Site' } );
	expect( wrapper.find( '.wp-admin-site-info-error p' ).text() ).toBe( 'The requested site does not exist.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
	expect( wrapper.find( 'nav.nav-tab-wrapper' ).exists() ).toBe( false );
} );

test( 'a page that could not be read says so, without the form', async () => {
	const wrapper = await mount( { failed: true } );
	expect( wrapper.find( '.wp-admin-site-info-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
} );
