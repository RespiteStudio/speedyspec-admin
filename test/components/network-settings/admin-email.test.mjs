/** @jest-environment jsdom */
// The network admin email's pending change on Network Settings (network/settings.php:104-160): the
// message above the form and the notice inside the address's row, each with "Cancel request"; the
// cancel deletes the data's cancelRoute and shows the fresh state; a failed cancel keeps the
// pending notice; a new address is posted as new_admin_email.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { CANCEL_ROUTE, SAVE_ROUTE, apiError, host, loadContracts, mountSettings, pendingData, settingsData, settle } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	jest.restoreAllMocks();
	resetContracts();
} );

const pendingMessage = ( wrapper ) => wrapper.find( '.wp-admin-network-settings > .notice.notice-info' );
const rowNotice = ( wrapper ) => wrapper.find( 'input#admin_email' ).element.closest( 'td' ).querySelector( '.notice.inline' );

test( 'the pending change: the message above the form and the inline notice in the row, each with Cancel request', async () => {
	const wrapper = await mountSettings( pendingData( 'new@example.org' ) );
	const message = pendingMessage( wrapper );
	expect( message.classes() ).toEqual( [ 'notice', 'notice-info' ] );
	expect( message.find( 'p code' ).text() ).toBe( 'new@example.org' );
	expect( message.text() ).toContain( 'The network admin email address has not been updated yet. Please check the inbox at new@example.org for a confirmation email.' );
	expect( message.find( 'button.notice-dismiss' ).exists() ).toBe( false );
	expect( message.find( 'button.wp-admin-network-settings-cancel' ).text() ).toBe( 'Cancel request' );
	const inline = rowNotice( wrapper );
	expect( [ ...inline.classList ] ).toEqual( [ 'notice', 'notice-info', 'inline', 'is-dismissible' ] );
	expect( inline.textContent ).toContain( 'There is a pending change of the network admin email to new@example.org.' );
	expect( inline.querySelector( 'button.wp-admin-network-settings-cancel' ).textContent ).toBe( 'Cancel request' );
	// The address field shows the current address, not the pending one.
	expect( wrapper.find( 'input#admin_email' ).element.value ).toBe( 'network@example.org' );
} );

test( 'Cancel request deletes the cancelRoute as given and shows the fresh state; the typed values stay', async () => {
	api.respondWith( async () => settingsData() );
	const wrapper = await mountSettings( pendingData() );
	await wrapper.find( 'input#site_name' ).setValue( 'Typed before cancel' );
	await pendingMessage( wrapper ).find( 'button.wp-admin-network-settings-cancel' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'DELETE', route: CANCEL_ROUTE, payload: undefined } ] );
	expect( wrapper.find( '.notice' ).exists() ).toBe( false );
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( 'Typed before cancel' );
} );

test( 'the row\'s Cancel request does the same', async () => {
	api.respondWith( async () => settingsData() );
	const wrapper = await mountSettings( pendingData() );
	rowNotice( wrapper ).querySelector( 'button.wp-admin-network-settings-cancel' ).click();
	await settle();
	expect( api.calls.map( ( call ) => [ call.method, call.route ] ) ).toEqual( [ [ 'DELETE', CANCEL_ROUTE ] ] );
	expect( wrapper.find( '.notice' ).exists() ).toBe( false );
} );

test( 'a failed cancel says WordPress\'s message; the pending notice stays', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure of network/settings/admin-email.' );
	} );
	const wrapper = await mountSettings( pendingData(), record );
	await pendingMessage( wrapper ).find( 'button.wp-admin-network-settings-cancel' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure of network/settings/admin-email.' ] ] );
	expect( pendingMessage( wrapper ).exists() ).toBe( true );
	expect( rowNotice( wrapper ) ).not.toBeNull();
	expect( pendingMessage( wrapper ).find( 'button.wp-admin-network-settings-cancel' ).attributes( 'disabled' ) ).toBeUndefined();
} );

test( 'a new address is posted as new_admin_email; the answer\'s pending state is shown', async () => {
	api.respondWith( async () => ( { ...pendingData( 'typed@example.org' ), notices: [ { type: 'success', message: 'Settings saved.' } ] } ) );
	const wrapper = await mountSettings();
	await wrapper.find( 'input#admin_email' ).setValue( 'typed@example.org' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls[ 0 ].route ).toBe( SAVE_ROUTE );
	expect( api.calls[ 0 ].payload.new_admin_email ).toBe( 'typed@example.org' );
	expect( pendingMessage( wrapper ).find( 'code' ).text() ).toBe( 'typed@example.org' );
	expect( wrapper.find( 'input#admin_email' ).element.value ).toBe( 'network@example.org' );
} );

test( 'without a cancelRoute the cancel sends nothing', async () => {
	const wrapper = await mountSettings( pendingData( 'new@example.org', { cancelRoute: null } ) );
	await pendingMessage( wrapper ).find( 'button.wp-admin-network-settings-cancel' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [] );
} );

describe( 'focus once the focused button is gone (classic loads a new page)', () => {
	/** The host's heading, as PageHost renders it. */
	function hostHeading() {
		const page = document.createElement( 'div' );
		page.id = 'wp-admin-page';
		page.innerHTML = '<h1 class="wp-heading-inline" tabindex="-1">Network Settings</h1>';
		document.body.append( page );
		return page.querySelector( 'h1' );
	}

	test( 'a successful Cancel request focuses the network admin email field', async () => {
		api.respondWith( async () => settingsData() );
		const wrapper = await mountSettings( pendingData() );
		const cancel = pendingMessage( wrapper ).find( 'button.wp-admin-network-settings-cancel' );
		cancel.element.focus();
		await cancel.trigger( 'click' );
		await settle();
		expect( document.activeElement ).toBe( wrapper.find( 'input#admin_email' ).element );
	} );

	test( 'a failed Cancel request keeps its notice, and focus is not moved', async () => {
		api.respondWith( async () => {
			throw apiError( 'Fixture failure of network/settings/admin-email.' );
		} );
		const wrapper = await mountSettings( pendingData() );
		const cancel = pendingMessage( wrapper ).find( 'button.wp-admin-network-settings-cancel' );
		cancel.element.focus();
		await cancel.trigger( 'click' );
		await settle();
		expect( pendingMessage( wrapper ).exists() ).toBe( true );
		expect( document.activeElement ).not.toBe( wrapper.find( 'input#admin_email' ).element );
	} );

	test( 'Dismiss on the row\'s notice focuses the network admin email field', async () => {
		const wrapper = await mountSettings( pendingData() );
		const dismiss = rowNotice( wrapper ).querySelector( 'button.notice-dismiss' );
		dismiss.focus();
		dismiss.click();
		await settle();
		expect( rowNotice( wrapper ) ).toBeNull();
		expect( document.activeElement ).toBe( wrapper.find( 'input#admin_email' ).element );
	} );

	test( 'Dismiss on a message above the form focuses the page heading', async () => {
		const heading = hostHeading();
		const wrapper = await mountSettings( settingsData( { messages: [ { type: 'success', markup: 'Settings saved.', dismissible: true, id: 'message', cancel: false } ] } ) );
		const dismiss = wrapper.find( '#message button.notice-dismiss' );
		dismiss.element.focus();
		await dismiss.trigger( 'click' );
		await settle();
		expect( wrapper.find( '#message' ).exists() ).toBe( false );
		expect( document.activeElement ).toBe( heading );
	} );
} );
