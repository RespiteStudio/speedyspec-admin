/** @jest-environment jsdom */
// The importer install of Import, as updates.js runs it on import.php (installPlugin() with
// installImporterSuccess() and installImporterError()): Install Now queues `plugins/install` with
// the row's request; "Installing..." while it runs; the answer's `importer` replaces the row's
// action, with the success notice whose Run importer runs the same request; a failure's notice and
// Install Now again; the credentials pause and its cancel; Run Importer's activation, followed
// through the router; and the document events plugin scripts hear.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { IMPORTER_FILE, activateAnswer, activateRow, apiError, credentialsError, importData, installAnswer, installRow, loadContracts, mountImport, rowAt, settle, stubJQuery } from './data.mjs';

const INSTALL = 'wp-admin/v1/plugins/install';
const ACTIVATE = 'wp-admin/v1/plugins/activate';
const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;

let events;
beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	events = stubJQuery();
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	delete window.jQuery;
	jest.restoreAllMocks();
	resetContracts();
} );

/** An answer the test lets through when it wants: `{ promise, resolve, reject }`. */
function deferred() {
	let resolve;
	let reject;
	const promise = new Promise( ( ok, fail ) => {
		resolve = ok;
		reject = fail;
	} );
	return { promise, resolve, reject };
}

const installLink = ( wrapper ) => rowAt( wrapper, 0 ).find( 'span.importer-action a' );

async function pressInstall( answer ) {
	const pending = deferred();
	api.respondWith( async ( method, route ) => ( route === INSTALL ? pending.promise : answer ) );
	const wrapper = await mountImport( importData( { importers: [ installRow() ] } ) );
	await installLink( wrapper ).trigger( 'click' );
	await settle();
	return { wrapper, pending };
}

test( 'success: Install Now posts the row\'s request to plugins/install', async () => {
	const { pending } = await pressInstall();
	expect( api.calls ).toEqual( [ { method: 'POST', route: INSTALL, payload: { slug: 'detached-importer', screen: 'import' } } ] );
	pending.resolve( installAnswer() );
} );

test( 'success: while it runs the link shows Installing..., as updates.js marks it, and says so', async () => {
	const { wrapper, pending } = await pressInstall();
	const link = installLink( wrapper );
	expect( [ link.text(), link.classes(), link.attributes( 'aria-label' ), wrapper.record.spoken, events.map( ( [ name ] ) => name ) ] ).toEqual( [
		'Installing...', [ 'install-now', 'updating-message' ], 'Installing Detached...', [ 'Installing... please wait.' ], [ 'wp-plugin-installing' ],
	] );
	pending.resolve( installAnswer() );
} );

test( 'success: a second press while it runs queues nothing more', async () => {
	const { wrapper, pending } = await pressInstall();
	await installLink( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	pending.resolve( installAnswer() );
} );

test( 'success: the answer\'s importer replaces the row\'s action with Run Importer, and Details goes', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.resolve( installAnswer() );
	await settle();
	const links = rowAt( wrapper, 0 ).findAll( 'span.importer-action a' );
	expect( links.map( ( link ) => [ link.text(), link.classes(), link.attributes( 'aria-label' ) ] ) ).toEqual( [ [ 'Run Importer', [ 'activate-now' ], 'Run Detached Importer' ] ] );
} );

test( 'success: the notice reads "Importer installed successfully. Run importer", and it is spoken', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.resolve( installAnswer() );
	await settle();
	const notice = wrapper.find( '.wp-admin-import > #install-success.notice.notice-success.is-dismissible' );
	expect( [ notice.find( 'p' ).text(), notice.find( 'p a' ).text(), wrapper.record.spoken.at( -1 ) ] ).toEqual( [ 'Importer installed successfully. Run importer', 'Run importer', 'Installation completed successfully.' ] );
} );

test( 'success: an answer that names no importer (or one not listed) shows no success notice; the row keeps Install Now', async () => {
	for ( const answer of [ { ...installAnswer(), importer: undefined }, { ...installAnswer(), importer: { ...installAnswer().importer, slug: 'not-listed' } } ] ) {
		const { wrapper, pending } = await pressInstall();
		pending.resolve( answer );
		await settle();
		expect( [ wrapper.find( '#install-success' ).exists(), installLink( wrapper ).text() ] ).toEqual( [ false, 'Install Now' ] );
		wrapper.unmount();
	}
} );

test( 'success: wp-importer-install-success is triggered with the classic response shape', async () => {
	const { pending } = await pressInstall();
	pending.resolve( installAnswer() );
	await settle();
	expect( events ).toEqual( [
		[ 'wp-plugin-installing', { slug: 'detached-importer' } ],
		[ 'wp-importer-install-success', { install: 'plugin', slug: 'detached-importer', pluginName: 'Detached Importer', plugin: IMPORTER_FILE, activateUrl: '' } ],
	] );
} );

test( 'success: the notice\'s Run importer runs the same request as the row, and follows the answer', async () => {
	const { wrapper, pending } = await pressInstall( activateAnswer() );
	pending.resolve( installAnswer() );
	await settle();
	await wrapper.find( '#install-success p a' ).trigger( 'click' );
	await settle();
	expect( [ api.calls.at( -1 ), wrapper.record.followed ] ).toEqual( [ { method: 'POST', route: ACTIVATE, payload: { plugin: IMPORTER_FILE, from: 'import', screen: 'plugins' } }, [ activateAnswer() ] ] );
} );

test( 'success: dismissing the notice removes it', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.resolve( installAnswer() );
	await settle();
	await wrapper.find( '#install-success .notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#install-success' ).exists() ).toBe( false );
} );

test( 'activate follows: Run Importer of an installed importer posts its request and follows the answer through the router', async () => {
	api.respondWith( async () => activateAnswer() );
	const wrapper = await mountImport( importData( { importers: [ activateRow() ] } ) );
	await rowAt( wrapper, 0 ).find( 'span.importer-action a' ).trigger( 'click' );
	await settle();
	expect( [ api.calls, wrapper.record.followed ] ).toEqual( [ [ { method: 'POST', route: ACTIVATE, payload: { plugin: IMPORTER_FILE, from: 'import', screen: 'plugins' } } ], [ activateAnswer() ] ] );
} );

test( 'activate follows: a failed activation is said in a page notice, and nothing is followed', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture activate failure.' );
	} );
	const wrapper = await mountImport( importData( { importers: [ activateRow() ] } ) );
	await rowAt( wrapper, 0 ).find( 'span.importer-action a' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ), wrapper.record.followed ] ).toEqual( [ [ [ 'error', 'Fixture activate failure.' ] ], [] ] );
} );

test( 'a failed answer: the error notice "Installation failed: %s", Install Now again with its label, said assertively', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( apiError( 'Fixture install failure.', 500, 'fixture_failure' ) );
	await settle();
	const link = installLink( wrapper );
	const notice = wrapper.find( '.wp-admin-import > #fixture_failure.notice.notice-error.is-dismissible' );
	expect( [ notice.find( 'p' ).text(), link.text(), link.classes(), link.attributes( 'aria-label' ), wrapper.record.spoken.at( -1 ) ] ).toEqual( [
		'Installation failed: Fixture install failure.', 'Install Now', [ 'install-now' ], 'Install Detached now', [ 'Installation failed: Fixture install failure.', 'assertive' ],
	] );
} );

test( 'a failed answer: wp-importer-install-error is triggered with the classic response shape', async () => {
	const { pending } = await pressInstall();
	pending.reject( apiError( 'Fixture install failure.', 500, 'fixture_failure' ) );
	await settle();
	expect( events.at( -1 ) ).toEqual( [ 'wp-importer-install-error', { install: 'plugin', slug: 'detached-importer', pluginName: 'Detached', errorCode: 'fixture_failure', errorMessage: 'Fixture install failure.' } ] );
} );

test( 'a failed answer: Install Now installs again', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( apiError( 'Fixture install failure.' ) );
	await settle();
	api.respondWith( async () => installAnswer() );
	await installLink( wrapper ).trigger( 'click' );
	await settle();
	expect( [ api.calls.length, installLink( wrapper ).text() ] ).toEqual( [ 2, 'Run Importer' ] );
} );

test( 'credentials: fs_credentials_required pauses the queue and opens the Connection Information dialog', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( credentialsError() );
	await settle();
	expect( [ wrapper.find( '#request-filesystem-credentials-dialog' ).exists(), installLink( wrapper ).text(), wrapper.find( '.notice-error' ).exists() ] ).toEqual( [ true, 'Installing...', false ] );
} );

test( 'credentials: submitted, the job posts again with them as one object', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( credentialsError() );
	await settle();
	api.respondWith( async () => installAnswer() );
	await wrapper.find( '#request-filesystem-credentials-dialog #username' ).setValue( 'u' );
	await wrapper.find( '#request-filesystem-credentials-dialog form' ).trigger( 'submit' );
	await settle();
	expect( [ api.calls.at( -1 ).payload.credentials?.username, installLink( wrapper ).text() ] ).toEqual( [ 'u', 'Run Importer' ] );
} );

test( 'credentials: Cancel restores Install Now and speaks "Update canceled."', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( credentialsError() );
	await settle();
	await wrapper.find( '#request-filesystem-credentials-dialog .cancel-button' ).trigger( 'click' );
	await settle();
	const link = installLink( wrapper );
	expect( [ link.text(), link.classes(), link.attributes( 'aria-label' ), wrapper.record.spoken.at( -1 ), wrapper.find( '#request-filesystem-credentials-dialog' ).exists(), events.at( -1 ) ] ).toEqual( [
		'Install Now', [ 'install-now' ], 'Install Detached now', 'Update canceled.', false, [ 'credential-modal-cancel', { action: 'install-plugin', data: { slug: 'detached-importer' } } ],
	] );
} );
