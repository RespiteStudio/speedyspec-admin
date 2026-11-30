/** @jest-environment jsdom */
// The actions of Press This: Install Now queues `plugins/install` with the prompt's request through
// the package queue ("Installing..." while it runs; the answer's action replaces it, and
// "Installation completed successfully." is spoken); a failure says "Installation failed: %s" and
// restores Install Now; the credentials pause opens core/filesystem-credentials; Activate Press
// This posts its request and follows the answer through the router.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { PLUGIN_FILE, actionLink, activateAction, activateAnswer, apiError, credentialsError, installAnswer, loadContracts, mountPressThis, pressThisData, settle } from './data.mjs';

const INSTALL = 'wp-admin/v1/plugins/install';
const ACTIVATE = 'wp-admin/v1/plugins/activate';
const stopNavigation = ( event ) => event.preventDefault();

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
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

async function pressInstall( answer ) {
	const pending = deferred();
	api.respondWith( async ( method, route ) => ( route === INSTALL ? pending.promise : answer ) );
	const wrapper = await mountPressThis();
	await actionLink( wrapper ).trigger( 'click' );
	await settle();
	return { wrapper, pending };
}

test( 'success: Install Now posts the prompt\'s request to plugins/install', async () => {
	const { pending } = await pressInstall();
	expect( api.calls ).toEqual( [ { method: 'POST', route: INSTALL, payload: { slug: 'press-this', screen: 'press-this' } } ] );
	pending.resolve( installAnswer() );
} );

test( 'success: while it runs the link shows Installing..., marked as updates.js marks it, and says so', async () => {
	const { wrapper, pending } = await pressInstall();
	const link = actionLink( wrapper );
	expect( [ link.text(), link.classes(), wrapper.record.spoken ] ).toEqual( [ 'Installing...', [ 'install-now', 'updating-message' ], [ 'Installing... please wait.' ] ] );
	pending.resolve( installAnswer() );
} );

test( 'success: a second press while it runs queues nothing more', async () => {
	const { wrapper, pending } = await pressInstall();
	await actionLink( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	pending.resolve( installAnswer() );
} );

test( 'success: the answer\'s action replaces Install Now with Activate Press This, and it is spoken', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.resolve( installAnswer() );
	await settle();
	const link = actionLink( wrapper );
	expect( [ link.text(), link.attributes( 'aria-label' ), wrapper.record.spoken.at( -1 ) ] ).toEqual( [ 'Activate Press This', 'Activate Press This', 'Installation completed successfully.' ] );
} );

test( 'activate follows: Activate Press This posts its request and follows the answer through the router', async () => {
	api.respondWith( async () => activateAnswer() );
	const wrapper = await mountPressThis( pressThisData( { action: activateAction() } ) );
	await actionLink( wrapper ).trigger( 'click' );
	await settle();
	expect( [ api.calls, wrapper.record.followed ] ).toEqual( [ [ { method: 'POST', route: ACTIVATE, payload: { plugin: PLUGIN_FILE, from: 'press-this', screen: 'plugins' } } ], [ activateAnswer() ] ] );
} );

test( 'activate follows: the Activate Press This an install answered activates too', async () => {
	const { wrapper, pending } = await pressInstall( activateAnswer() );
	pending.resolve( installAnswer() );
	await settle();
	await actionLink( wrapper ).trigger( 'click' );
	await settle();
	expect( [ api.calls.at( -1 ), wrapper.record.followed ] ).toEqual( [ { method: 'POST', route: ACTIVATE, payload: { plugin: PLUGIN_FILE, from: 'press-this', screen: 'plugins' } }, [ activateAnswer() ] ] );
} );

test( 'activate follows: a failed activation is said in a page notice, and nothing is followed', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture activate failure.' );
	} );
	const wrapper = await mountPressThis( pressThisData( { action: activateAction() } ) );
	await actionLink( wrapper ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ), wrapper.record.followed, actionLink( wrapper ).text() ] ).toEqual( [ [ [ 'error', 'Fixture activate failure.' ] ], [], 'Activate Press This' ] );
} );

test( 'a failed answer: "Installation failed: %s" in an error notice, said assertively, and Install Now restored', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( apiError( 'Fixture install failure.', 500, 'fixture_failure' ) );
	await settle();
	const link = actionLink( wrapper );
	const notice = wrapper.find( '.wp-admin-press-this > .notice.notice-error' );
	expect( [ notice.find( 'p' ).text(), link.text(), link.classes(), wrapper.record.spoken.at( -1 ) ] ).toEqual( [
		'Installation failed: Fixture install failure.', 'Install Now', [ 'install-now' ], [ 'Installation failed: Fixture install failure.', 'assertive' ],
	] );
} );

test( 'a failed answer: Install Now installs again', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( apiError( 'Fixture install failure.' ) );
	await settle();
	api.respondWith( async () => installAnswer() );
	await actionLink( wrapper ).trigger( 'click' );
	await settle();
	expect( [ api.calls.length, actionLink( wrapper ).text(), wrapper.find( '.notice-error' ).exists() ] ).toEqual( [ 2, 'Activate Press This', false ] );
} );

test( 'credentials: fs_credentials_required pauses the queue and opens the Connection Information dialog', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( credentialsError() );
	await settle();
	expect( [ wrapper.find( '#request-filesystem-credentials-dialog' ).exists(), actionLink( wrapper ).text(), wrapper.find( '.notice-error' ).exists() ] ).toEqual( [ true, 'Installing...', false ] );
} );

test( 'credentials: submitted, the job posts again with them as one object', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( credentialsError() );
	await settle();
	api.respondWith( async () => installAnswer() );
	await wrapper.find( '#request-filesystem-credentials-dialog #username' ).setValue( 'u' );
	await wrapper.find( '#request-filesystem-credentials-dialog form' ).trigger( 'submit' );
	await settle();
	expect( [ api.calls.at( -1 ).payload.credentials?.username, actionLink( wrapper ).text() ] ).toEqual( [ 'u', 'Activate Press This' ] );
} );

test( 'credentials: Cancel restores Install Now and speaks "Update canceled."', async () => {
	const { wrapper, pending } = await pressInstall();
	pending.reject( credentialsError() );
	await settle();
	await wrapper.find( '#request-filesystem-credentials-dialog .cancel-button' ).trigger( 'click' );
	await settle();
	expect( [ actionLink( wrapper ).text(), wrapper.record.spoken.at( -1 ), wrapper.find( '#request-filesystem-credentials-dialog' ).exists() ] ).toEqual( [ 'Install Now', 'Update canceled.', false ] );
} );
