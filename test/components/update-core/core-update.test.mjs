/** @jest-environment jsdom */
// The core update of WordPress Updates (do_core_upgrade()): Update and Re-install post the offer's
// request; while it runs the page shows Update WordPress, the buttons are disabled and leaving asks
// updates.js's question; a success shows the log and classic's texts, then follows the answer to the
// About screen; an error shows the log, the message and Installation failed. when WordPress gives it;
// credentials WordPress asks for open the Connection Information dialog.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { doneLines, failedLines } from '../../../site/components/core/update-core.js';
import { CURRENT, apiError, coreSection, credentialsError, host, loadContracts, mountUpdateCore, offerItems, reinstallOffer, settle, successAnswer, updateCoreData } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const LEAVE = 'Updates may not complete if you navigate away from this page.';

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = '';
	jest.restoreAllMocks();
	resetContracts();
} );

const runOf = ( wrapper ) => wrapper.find( '.wp-admin-update-core-run' );
const runLines = ( wrapper ) => runOf( wrapper ).findAll( 'p' ).map( ( p ) => p.text() );
const updateButton = ( wrapper ) => offerItems( wrapper )[ 0 ].find( 'input[name="upgrade"]' );

/** An answer the test releases. */
function held() {
	const state = {};
	api.respondWith( ( method, route, payload ) => new Promise( ( resolve, reject ) => {
		state.payload = payload;
		state.resolve = resolve;
		state.reject = reject;
	} ) );
	return state;
}

test( 'the lines of an answer: the log and the messages; for an error the log, the message as text, then failed', () => {
	expect( doneLines( successAnswer() ) ).toEqual( [ ...successAnswer().log, ...successAnswer().messages ].map( ( markup ) => ( { markup } ) ) );
	expect( failedLines( apiError( 'Fixture download failed.', 500, 'download_failed', { status: 500, failed: 'Installation failed.', log: [ 'Downloading&#8230;' ] } ) ) ).toEqual( [ { markup: 'Downloading&#8230;' }, { text: 'Fixture download failed.' }, { text: 'Installation failed.' } ] );
} );

test( 'while it runs: Update WordPress shows, every button is disabled, the page is dirty with the leave warning, and beforeunload asks it', async () => {
	const record = host();
	const answer = held();
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/updates/core', payload: { version: '99.0', locale: 'en_US', reinstall: false } } ] );
	expect( runOf( wrapper ).find( 'h2' ).text() ).toBe( 'Update WordPress' );
	expect( wrapper.findAll( 'form.upgrade input[type="submit"]' ).map( ( input ) => input.element.disabled ) ).toEqual( [ true, true ] );
	expect( record.dirty.at( -1 ) ).toBe( true );
	expect( record.warnings.at( -1 ) ).toBe( LEAVE );
	const leaving = new Event( 'beforeunload', { cancelable: true } );
	window.dispatchEvent( leaving );
	expect( leaving.defaultPrevented ).toBe( true );
	// A second click sends nothing.
	await wrapper.findAll( 'form.upgrade input[type="submit"]' )[ 1 ].trigger( 'click' );
	expect( api.calls ).toHaveLength( 1 );
	answer.reject( apiError( 'Fixture failure.' ) );
	await settle();
	expect( record.warnings.at( -1 ) ).toBe( null );
} );

test( 'a failed update: the log, the message, then Installation failed., in place of the listing; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture download failed.', 500, 'download_failed', { status: 500, failed: 'Installation failed.', log: [ 'Downloading update from detached-fixture://core-99.0&#8230;' ] } );
	} );
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( runOf( wrapper ).find( 'h2' ).text() ).toBe( 'Update WordPress' );
	expect( runLines( wrapper ) ).toEqual( [ 'Downloading update from detached-fixture://core-99.0…', 'Fixture download failed.', 'Installation failed.' ] );
	expect( wrapper.find( 'ul.core-updates' ).exists() ).toBe( false );
	expect( wrapper.find( 'p.update-last-checked' ).exists() ).toBe( false );
	expect( record.followed ).toEqual( [] );
	expect( record.warnings.at( -1 ) ).toBe( null );
} );

test( 'a failed update: up_to_date (500, no failed) shows its message and no Installation failed.', async () => {
	api.respondWith( async () => {
		throw apiError( 'WordPress is at the latest version.', 500, 'up_to_date', { status: 500, log: [] } );
	} );
	const wrapper = await mountUpdateCore( updateCoreData() );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( runLines( wrapper ) ).toEqual( [ 'WordPress is at the latest version.' ] );
} );

test( 'a failed update: an error message with markup is text', async () => {
	api.respondWith( async () => {
		throw apiError( '<img src=x onerror="window.__ran=1">Broken', 500, 'fixture_failure', { status: 500 } );
	} );
	const wrapper = await mountUpdateCore( updateCoreData() );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( runLines( wrapper ) ).toEqual( [ '<img src=x onerror="window.__ran=1">Broken' ] );
	expect( runOf( wrapper ).find( 'img' ).exists() ).toBe( false );
} );

test( 'success follows: the log, WordPress updated successfully. and the welcome line, then the answer is followed with the leave warning off', async () => {
	const record = host();
	api.respondWith( async () => successAnswer() );
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( runLines( wrapper ) ).toEqual( [
		'Downloading update from detached-fixture://core-99.0…',
		'Installing the latest version…',
		'WordPress updated successfully.',
		'Welcome to WordPress 99.0. You will be redirected to the About WordPress screen. If not, click here.',
	] );
	expect( record.followed ).toEqual( [ successAnswer() ] );
	expect( record.order ).toEqual( [ [ 'follow', null ] ] );
} );

test( 'success follows a location: an About screen out of the admin (redirect null, its URL in location) is followed as WordPress gives it', async () => {
	const record = host();
	const answer = successAnswer( { redirect: null, location: 'http://admin.example.org/wp-admin/network/about.php?updated' } );
	api.respondWith( async () => answer );
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'reinstall: Re-install sends reinstall true; download_failed shows its message and Installation failed.', async () => {
	api.respondWith( async () => {
		throw apiError( 'Download failed.', 400, 'download_failed', { status: 400, failed: 'Installation failed.', log: [] } );
	} );
	const wrapper = await mountUpdateCore( updateCoreData( { core: coreSection( { heading: 'You have the latest version of WordPress.', notice: null, offers: [ reinstallOffer() ], footer: null } ) } ) );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload ) ).toEqual( [ { version: CURRENT, locale: 'en_US', reinstall: true } ] );
	expect( runLines( wrapper ) ).toEqual( [ 'Download failed.', 'Installation failed.' ] );
} );

test( 'credentials: the dialog opens with the core form (h2), shows no version or locale field, and Submit retries with the credentials and the offer', async () => {
	api.respondWith( async ( method, route, payload ) => {
		if ( ! payload.credentials ) {
			throw credentialsError();
		}
		throw credentialsError( 'Failed to connect to FTP Server ftp.example.org:21' );
	} );
	const wrapper = await mountUpdateCore( updateCoreData() );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	const dialog = wrapper.find( 'dialog#request-filesystem-credentials-dialog' );
	expect( dialog.exists() ).toBe( true );
	expect( dialog.find( 'h2' ).text() ).toBe( 'Connection Information' );
	expect( dialog.find( '[name="version"]' ).exists() ).toBe( false );
	expect( dialog.find( '[name="locale"]' ).exists() ).toBe( false );
	await dialog.find( '#hostname' ).setValue( 'ftp.example.org' );
	await dialog.find( '#username' ).setValue( 'deploy' );
	await dialog.find( '#password' ).setValue( 's3cret' );
	await dialog.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload ) ).toEqual( [
		{ version: '99.0', locale: 'en_US', reinstall: false },
		{ version: '99.0', locale: 'en_US', reinstall: false, credentials: { hostname: 'ftp.example.org', username: 'deploy', password: 's3cret', connection_type: 'ftp' } },
	] );
	// A failed connection asks again, with WordPress's error.
	expect( wrapper.find( 'dialog#request-filesystem-credentials-dialog .notice-error' ).text() ).toBe( 'Failed to connect to FTP Server ftp.example.org:21' );
	expect( wrapper.text() ).not.toContain( 's3cret' );
} );

test( 'credentials: Cancel speaks Update canceled., closes the dialog and gives the listing back with its buttons', async () => {
	const record = host();
	api.respondWith( async () => {
		throw credentialsError();
	} );
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( record.warnings.at( -1 ) ).toBe( LEAVE );
	await wrapper.find( 'dialog#request-filesystem-credentials-dialog button.cancel-button' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( 'dialog#request-filesystem-credentials-dialog' ).exists() ).toBe( false );
	expect( record.spoken ).toContain( 'Update canceled.' );
	expect( runOf( wrapper ).exists() ).toBe( false );
	expect( wrapper.findAll( 'form.upgrade input[type="submit"]' ).map( ( input ) => input.element.disabled ) ).toEqual( [ false, false ] );
	expect( record.warnings.at( -1 ) ).toBe( null );
	// The update can be started again.
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 2 );
} );

test( 'a failed answer: WordPress cannot be reached shows the classic retry text', async () => {
	api.respondWith( async () => {
		throw apiError( '', 0, 'admin_upstream_unreachable' );
	} );
	const wrapper = await mountUpdateCore( updateCoreData() );
	await updateButton( wrapper ).trigger( 'click' );
	await settle();
	expect( runLines( wrapper ) ).toEqual( [ 'WordPress cannot be reached right now. Please try again in a moment.' ] );
} );
