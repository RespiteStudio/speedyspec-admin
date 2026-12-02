/** @jest-environment jsdom */
// The confirmation of All Sites (core/sites-confirm), as wp-admin/network/sites.php prints it for
// a row action (:113-145) and for the bulk Delete (:210-242): the warning, the message, the list
// of sites, the button that sends the data's request and follows the answer, Cancel, a failed
// answer, the refusal and the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { noticeElementId } from '../../../site/runtime/notices.js';
import { deleteRoute } from '../../../site/components/core/sites-confirm.js';
import { apiError, bulkData, deleteData, host, loadContracts, mountConfirm, settle, statusData } from './data.mjs';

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
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'a status action: the warning, then the message with the address in strong, then Confirm; the title and body class', async () => {
	const record = host();
	const wrapper = await mountConfirm( statusData(), record );
	const form = wrapper.find( 'form' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	expect( form.find( 'div.notice.notice-warning.inline p' ).text() ).toBe( 'Archiving a site makes the site unavailable to its users and visitors. This is a reversible action.' );
	const message = form.findAll( ':scope > p' )[ 0 ];
	expect( message.text() ).toBe( 'You are about to archive the site localhost:8891/site-2.' );
	expect( message.find( 'strong' ).text() ).toBe( 'localhost:8891/site-2' );
	expect( form.find( 'ul' ).exists() ).toBe( false );
	const submit = form.find( 'p.submit input#submit' );
	expect( submit.element.value ).toBe( 'Confirm' );
	expect( submit.classes() ).toEqual( [ 'button', 'button-primary' ] );
	expect( record.titles ).toEqual( [ 'Sites' ] );
	expect( document.body.classList.contains( 'sites-php' ) ).toBe( true );
} );

test( 'no warning where the data gives none (Spam, Not Spam, Unarchive)', async () => {
	const wrapper = await mountConfirm( statusData( { warning: null, message: { markup: 'You are about to mark the site <strong>localhost:8891/site-2</strong> as spam.' } } ) );
	expect( wrapper.find( '.notice-warning' ).exists() ).toBe( false );
} );

test( 'the message is inline markup: a handler or image in it runs nothing', async () => {
	const wrapper = await mountConfirm( statusData( { message: { markup: 'You are about to archive the site <strong>x<img src=x onerror="window.__ran=1"></strong>.' } } ) );
	await settle();
	expect( wrapper.find( 'img' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'confirms with the request: a status action posts its route and body, then follows the answer', async () => {
	const record = host();
	const answer = { redirect: 'http://localhost/wp-admin/network/sites.php?status=public&updated=archiveblog', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountConfirm( statusData(), record );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/network/sites/2/status?context=network', payload: { action: 'archiveblog', query: { status: 'public' } } } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'confirms with the request: Delete this site permanently sends the DELETE with its body in the query', async () => {
	const record = host();
	const answer = { redirect: 'http://localhost/wp-admin/network/sites.php?updated=delete', location: null };
	api.respondWith( async () => answer );
	const wrapper = await mountConfirm( deleteData(), record );
	expect( wrapper.find( 'input#submit' ).element.value ).toBe( 'Delete this site permanently' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'DELETE', route: 'wp-admin/v1/network/sites?context=network&action=deleteblog&ids%5B%5D=2', payload: undefined } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'confirms with the request: the bulk Delete lists the sites and sends delete_sites with every id and the list\'s query', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'http://localhost/wp-admin/network/sites.php?s=detached&updated=all_delete', location: null } ) );
	const wrapper = await mountConfirm( bulkData(), record );
	expect( wrapper.find( 'form > p' ).text() ).toBe( 'You are about to delete the following sites:' );
	expect( wrapper.findAll( 'form ul.ul-disc li' ).map( ( li ) => li.text() ) ).toEqual( [ 'localhost:8891/site-2', 'localhost:8891/site-3' ] );
	expect( wrapper.find( 'input#submit' ).element.value ).toBe( 'Delete these sites permanently' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls[ 0 ].route ).toBe( 'wp-admin/v1/network/sites?context=network&action=delete_sites&ids%5B%5D=2&ids%5B%5D=3&query%5Bs%5D=detached' );
	expect( record.followed ).toHaveLength( 1 );
} );

test( 'confirms with the request: a second submit while the first is on its way sends nothing more', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mountConfirm( statusData() );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeDefined();
	release( { redirect: null, location: null } );
	await settle();
} );

test( 'cancel: Cancel links to the list the confirmation came from and opens it through the router, sending nothing', async () => {
	const record = host();
	const wrapper = await mountConfirm( statusData(), record );
	const cancel = wrapper.find( 'p.submit a.button' );
	expect( cancel.text() ).toBe( 'Cancel' );
	expect( cancel.attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?status=public' );
	await cancel.trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/sites.php?status=public' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'a failed answer: the server\'s text in a page notice that takes the focus, nothing followed, and the button usable again', async () => {
	const record = host();
	record.provide.notices = {
		add: ( notice ) => {
			record.notices.push( notice );
			const element = document.createElement( 'div' );
			element.id = noticeElementId( 'notice-1' );
			element.tabIndex = -1;
			document.body.appendChild( element );
			return 'notice-1';
		},
	};
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to change the current site.', 403, 'site_forbidden' );
	} );
	const wrapper = await mountConfirm( statusData(), record );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Sorry, you are not allowed to change the current site.' ] ] );
	expect( document.activeElement?.id ).toBe( noticeElementId( 'notice-1' ) );
	expect( record.followed ).toEqual( [] );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeUndefined();
} );

test( 'the refusal: the classic message instead of the form', async () => {
	const wrapper = await mountConfirm( { refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to change the current site.' }, title: 'Sites' } );
	expect( wrapper.find( '.wp-admin-sites-confirm-error p' ).text() ).toBe( 'Sorry, you are not allowed to change the current site.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'deleteRoute: the body in the route\'s query, lists and objects in brackets, as PHP reads them', () => {
	expect( deleteRoute( { route: 'wp-admin/v1/network/sites?context=network', body: { action: 'delete_sites', ids: [ 2, 3 ], query: { status: 'spam', s: 'a b' } } } ) )
		.toBe( 'wp-admin/v1/network/sites?context=network&action=delete_sites&ids%5B%5D=2&ids%5B%5D=3&query%5Bstatus%5D=spam&query%5Bs%5D=a+b' );
} );
