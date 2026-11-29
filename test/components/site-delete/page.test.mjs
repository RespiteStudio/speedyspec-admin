/** @jest-environment jsdom */
// A site admin's Delete Site (core/site-delete), as wp-admin/ms-delete-site.php prints it: the
// paragraphs, the form with its checkbox and button, the email request only when checked, the
// text once sent, a failed request, the email link's outcome, the refusal and the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { noticeElementId } from '../../../site/runtime/notices.js';
import { ROUTE, SENT, apiError, formData, host, loadContracts, mountDelete, outcomeData, settle } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

/** Checks the "I'm sure" box. */
async function check( wrapper ) {
	const box = wrapper.find( 'input#confirmdelete' );
	box.element.checked = true;
	await box.trigger( 'change' );
}

test( 'page from data: the two paragraphs, the form with the checkbox, its label in strong and the button; the title and body class', async () => {
	const record = host();
	const wrapper = await mountDelete( formData(), record );
	const root = wrapper.find( '.wp-admin-site-delete' );
	const paragraphs = root.findAll( ':scope > p' );
	expect( paragraphs ).toHaveLength( 2 );
	expect( paragraphs[ 0 ].text() ).toBe( 'If you do not want to use your Detached Network site any more, you can delete it using the form below. When you click Delete My Site Permanently you will be sent an email with a link in it. Click on this link to delete your site.' );
	expect( paragraphs[ 0 ].find( 'strong' ).text() ).toBe( 'Delete My Site Permanently' );
	expect( paragraphs[ 1 ].text() ).toBe( 'Remember, once deleted your site cannot be restored.' );
	const form = root.find( 'form[name="deletedirect"]' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	const box = form.find( 'input#confirmdelete' );
	expect( [ box.attributes( 'type' ), box.attributes( 'name' ), box.attributes( 'value' ), box.element.checked ] ).toEqual( [ 'checkbox', 'confirmdelete', '1', false ] );
	expect( form.find( 'label[for="confirmdelete"] strong' ).text() ).toBe( 'I\'m sure I want to permanently delete my site, and I am aware I can never get it back or use localhost:8891/detached-s-0e7e5e57-delete/ again.' );
	const submit = form.find( 'p.submit input#submit' );
	expect( submit.element.value ).toBe( 'Delete My Site Permanently' );
	expect( submit.classes() ).toEqual( [ 'button', 'button-primary' ] );
	expect( record.titles ).toEqual( [ 'Delete Site' ] );
	expect( document.body.classList.contains( 'ms-delete-site-php' ) ).toBe( true );
} );

test( 'page from data: the intro is inline markup, the label text: a handler or script in them runs nothing', async () => {
	const payload = 'x<img src=x onerror="window.__ran=1"><script>window.__ran=2</script> {{ 7*7 }}';
	const wrapper = await mountDelete( formData( { intro: 'If you do not want to use your ' + payload + ' site any more.', confirmLabel: 'I\'m sure ' + payload } ) );
	await settle();
	expect( wrapper.find( 'img' ).exists() ).toBe( false );
	expect( wrapper.find( 'script' ).exists() ).toBe( false );
	expect( wrapper.find( 'label strong' ).text() ).toBe( 'I\'m sure ' + payload );
	expect( wrapper.find( '.wp-admin-site-delete > p' ).text() ).toContain( '{{ 7*7 }}' );
	expect( window.__ran ).toBeUndefined();
} );

test( 'posts the request: checked, Delete My Site Permanently posts confirm to the route, then shows the sent text in place of the form', async () => {
	api.respondWith( async () => SENT );
	const wrapper = await mountDelete();
	await check( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: ROUTE, payload: { confirm: true } } ] );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
	expect( wrapper.findAll( '.wp-admin-site-delete-sent > p' ).map( ( p ) => p.text() ) ).toEqual( [ SENT.markup ] );
	expect( wrapper.record.followed ).toEqual( [] );
} );

test( 'posts the request: unchecked, the submit sends nothing and the form stays', async () => {
	const wrapper = await mountDelete();
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toEqual( [] );
	expect( wrapper.find( 'form input#confirmdelete' ).exists() ).toBe( true );
} );

test( 'posts the request: a second submit while the first is on its way sends nothing more', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mountDelete();
	await check( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeDefined();
	release( SENT );
	await settle();
} );

test( 'posts the request: a failed answer is the server\'s text in a page notice that takes the focus; the form stays checked', async () => {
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
		throw apiError( 'Sorry, you are not allowed to delete this site.', 403, 'site_forbidden' );
	} );
	const wrapper = await mountDelete( formData(), record );
	await check( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Sorry, you are not allowed to delete this site.' ] ] );
	expect( document.activeElement?.id ).toBe( noticeElementId( 'notice-1' ) );
	expect( wrapper.find( 'input#confirmdelete' ).element.checked ).toBe( true );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeUndefined();
	expect( wrapper.find( '.wp-admin-site-delete-sent' ).exists() ).toBe( false );
} );

test( 'outcome: the email\'s link shows its text alone, the site deleted', async () => {
	const wrapper = await mountDelete( outcomeData( true ) );
	expect( wrapper.findAll( '.wp-admin-site-delete-outcome > p' ).map( ( p ) => p.text() ) ).toEqual( [ 'Thank you for using Detached Network, your site has been deleted. Happy trails to you until we meet again.' ] );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'outcome: a stale link shows the stale text alone', async () => {
	const wrapper = await mountDelete( outcomeData( false ) );
	expect( wrapper.find( '.wp-admin-site-delete-outcome > p' ).text() ).toBe( 'Sorry, the link you clicked is stale. Please select another option.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'new data shows the form again, unchecked', async () => {
	api.respondWith( async () => SENT );
	const wrapper = await mountDelete();
	await check( wrapper );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
	await wrapper.showData( formData() );
	expect( wrapper.find( '.wp-admin-site-delete-sent' ).exists() ).toBe( false );
	expect( wrapper.find( 'input#confirmdelete' ).element.checked ).toBe( false );
} );

test( 'the refusal: the classic message instead of the form', async () => {
	const wrapper = await mountDelete( { refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to delete this site.' }, title: 'Delete Site' } );
	expect( wrapper.find( '.wp-admin-site-delete-error p' ).text() ).toBe( 'Sorry, you are not allowed to delete this site.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'a page that could not be prepared says so', async () => {
	const wrapper = await mountDelete( { failed: true } );
	expect( wrapper.find( '.wp-admin-site-delete-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
} );
