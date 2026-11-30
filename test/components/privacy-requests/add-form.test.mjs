/** @jest-environment jsdom */
// The add form of the request pages (export-personal-data.php:111-147): its heading, the required
// username or email field, the confirmation checkbox checked, Send Request; the request it posts
// (`privacy/requests` with the type, the user, the confirmation and the list's query), and the
// answer's notices and list, which replace the page's in place.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { ERASE, EXPORT, apiError, listData, loadContracts, mountRequests, requestsData, row, rowIds, settle } from './data.mjs';

const ROUTE = 'wp-admin/v1/privacy/requests';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
} );

async function send( wrapper, user, { confirm = true } = {} ) {
	await wrapper.find( '#username_or_email_for_privacy_request' ).setValue( user );
	await wrapper.find( '#send_confirmation_email' ).setValue( confirm );
	await wrapper.find( 'form.wp-privacy-request-form' ).trigger( 'submit' );
	await settle();
}

test( 'the form: the heading, the field (required), the confirmation checked, and Send Request', async () => {
	const wrapper = await mountRequests();
	const form = wrapper.find( 'form.wp-privacy-request-form' );
	expect( [
		form.find( 'h2' ).text(),
		form.find( 'label[for="username_or_email_for_privacy_request"]' ).text(),
		form.find( '#username_or_email_for_privacy_request' ).attributes( 'required' ),
		form.find( '#username_or_email_for_privacy_request' ).classes(),
		form.find( 'table.form-table tr:nth-child(2) th' ).text(),
		form.find( '#send_confirmation_email' ).element.checked,
		form.find( 'label[for="send_confirmation_email"]' ).text(),
		form.find( 'p.submit input#submit' ).attributes( 'value' ),
		form.find( 'p.submit input#submit' ).classes(),
	] ).toEqual( [ 'Add Data Export Request', 'Username or email address', '', [ 'regular-text', 'ltr' ], 'Confirmation email', true, 'Send personal data export confirmation email.', 'Send Request', [ 'button' ] ] );
} );

test( 'the form: on the erase screen, the erasure texts', async () => {
	const wrapper = await mountRequests( requestsData( ERASE ) );
	expect( [ wrapper.find( 'form.wp-privacy-request-form h2' ).text(), wrapper.find( 'label[for="send_confirmation_email"]' ).text() ] ).toEqual( [ 'Add Data Erasure Request', 'Send personal data erasure confirmation email.' ] );
} );

test( 'added: unchecked, posts the user without the confirmation; "Request added successfully." and the answer\'s list replace the page\'s, and the form is cleared', async () => {
	const fresh = listData( EXPORT, { items: [ row( 11, { email: 'new@example.org' } ), row( 7, { status: 'request-pending' } ) ] } );
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'username_or_email_for_privacy_request', markup: 'Request added successfully.' } ], list: fresh } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { query: { orderby: 'requester' } } ) } ) );
	await send( wrapper, 'new@example.org', { confirm: false } );
	expect( [
		api.calls,
		wrapper.find( '#setting-error-username_or_email_for_privacy_request p' ).text(),
		rowIds( wrapper ),
		wrapper.find( '#username_or_email_for_privacy_request' ).element.value,
		wrapper.find( '#send_confirmation_email' ).element.checked,
		wrapper.record.navigated,
	] ).toEqual( [
		[ { method: 'POST', route: ROUTE, payload: { type: EXPORT, user: 'new@example.org', confirm: false, query: { orderby: 'requester' } } } ],
		'Request added successfully.',
		[ 11, 7 ],
		'',
		true,
		[],
	] );
} );

test( 'initiated: checked, posts the confirmation; "Confirmation request initiated successfully."', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'username_or_email_for_privacy_request', markup: 'Confirmation request initiated successfully.' } ], list: listData() } ) );
	const wrapper = await mountRequests();
	await send( wrapper, 'admin' );
	expect( [ api.calls[ 0 ].payload, wrapper.find( '#setting-error-username_or_email_for_privacy_request' ).classes( 'notice-success' ), wrapper.record.spoken ] ).toEqual( [
		{ type: EXPORT, user: 'admin', confirm: true, query: {} },
		true,
		[ 'Confirmation request initiated successfully.' ],
	] );
} );

test( 'errors: the classic error notice shows, the list is the answer\'s', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'error', code: 'username_or_email_for_privacy_request', markup: 'Unable to add this request. A valid email address or username must be supplied.' } ], list: listData() } ) );
	const wrapper = await mountRequests();
	await send( wrapper, 'nobody-here' );
	const notice = wrapper.find( '#setting-error-username_or_email_for_privacy_request' );
	expect( [ notice.classes( 'notice-error' ), notice.find( 'p strong' ).text(), rowIds( wrapper ) ] ).toEqual( [ true, 'Unable to add this request. A valid email address or username must be supplied.', [ 7, 8, 9 ] ] );
} );

test( 'errors: a second answer\'s notices replace the first\'s, as the classic screen shows only its own', async () => {
	let answer = 0;
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'n' + ++answer, markup: 'Answer ' + answer } ], list: null } ) );
	const wrapper = await mountRequests();
	await send( wrapper, 'one@example.org' );
	await send( wrapper, 'two@example.org' );
	expect( wrapper.findAll( '.wp-admin-privacy-requests-notices .notice' ).map( ( notice ) => notice.attributes( 'id' ) ) ).toEqual( [ 'setting-error-n2' ] );
} );

test( 'a failed answer: said in a page notice; the values typed stay', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.', { status: 500, code: 'fixture_failure' } );
	} );
	const wrapper = await mountRequests();
	await send( wrapper, 'kept@example.org', { confirm: false } );
	expect( [
		wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ),
		wrapper.find( '#username_or_email_for_privacy_request' ).element.value,
		wrapper.find( '#send_confirmation_email' ).element.checked,
	] ).toEqual( [ [ [ 'error', 'Fixture failure.' ] ], 'kept@example.org', false ] );
} );

test( 'a failed answer: WordPress unreachable says so', async () => {
	api.respondWith( async () => {
		throw apiError( '', { status: 0, code: 'admin_upstream_unreachable' } );
	} );
	const wrapper = await mountRequests();
	await send( wrapper, 'kept@example.org' );
	expect( wrapper.record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'WordPress cannot be reached right now. Please try again in a moment.' ] );
} );

test( 'in flight: while Send Request waits, a second submit (a double Enter) posts nothing, and Send Request is marked disabled', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mountRequests();
	await send( wrapper, 'new@example.org' );
	await wrapper.find( 'form.wp-privacy-request-form' ).trigger( 'submit' );
	await settle();
	const submit = wrapper.find( 'form.wp-privacy-request-form #submit' );
	expect( [ api.calls.length, submit.classes(), submit.attributes( 'aria-disabled' ) ] ).toEqual( [ 1, [ 'button', 'disabled' ], 'true' ] );
	release( { notices: [], list: listData( EXPORT ) } );
	await settle();
	expect( [ submit.classes(), submit.attributes( 'aria-disabled' ) ] ).toEqual( [ [ 'button' ], undefined ] );
} );

test( 'in flight: after a failed Send Request the form sends again', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.', { status: 500, code: 'fixture_failure' } );
	} );
	const wrapper = await mountRequests();
	await send( wrapper, 'new@example.org' );
	await wrapper.find( 'form.wp-privacy-request-form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.length ).toBe( 2 );
} );
