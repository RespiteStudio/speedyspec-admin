/** @jest-environment jsdom */
// The update.php actions that are not updates (core/update-package): an install's success text,
// Activate and Live Preview from the answer, and the complete actions; an upload's result as Add
// Plugins shows it, with its overwrite, and a theme upload's as Add Themes shows it; a
// reactivation's texts and, after a fatal error, the error output in a frame that runs no script.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import {
	E2E_FILE, apiError, credentialsError, host, installPluginData, installPluginNetworkData, installThemeData, installThemeNetworkData, lines, loadContracts, mountUpdatePackage, reactivateData, settle, uploadAnswer, uploadPluginData, uploadThemeAnswer, uploadThemeData,
} from './data.mjs';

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
	document.body.className = '';
	jest.restoreAllMocks();
	resetContracts();
} );

const page = ( wrapper ) => wrapper.find( '.wp-admin-update-package' );
const linkNamed = ( wrapper, name ) => page( wrapper ).findAll( 'a' ).find( ( a ) => a.text() === name );

test( 'install-plugin: the install route, then the success text, Activate Plugin and Go to Plugin Installer', async () => {
	api.respondWith( async () => ( { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: { allowed: true, reason: null }, card: null } ) );
	const wrapper = await mountUpdatePackage( installPluginData() );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/install', payload: { slug: 'e2e-test-plugin', screen: 'plugin-install' } } ] );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin installed successfully.', 'Activate Plugin', 'Go to Plugin Installer' ] );
} );

test( 'install-plugin: Activate Plugin posts the activation of the installed file and follows where it leads', async () => {
	api.respondWith( async ( method, route ) => ( route.endsWith( 'plugins/install' )
		? { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: { allowed: true, reason: null } }
		: { redirect: 'plugins.php?activate=true', location: null } ) );
	const wrapper = await mountUpdatePackage( installPluginData() );
	await linkNamed( wrapper, 'Activate Plugin' ).trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: 'wp-admin/v1/plugins/activate', payload: { screen: 'plugins', plugin: E2E_FILE } } );
	expect( wrapper.record.followed ).toEqual( [ { redirect: 'plugins.php?activate=true', location: null } ] );
} );

test( 'install-plugin: in a site admin of a network the label WordPress gives, Network Activate, posts the same activation (classic\'s relative link lands on the site\'s plugins.php)', async () => {
	api.respondWith( async ( method, route ) => ( route.endsWith( 'plugins/install' )
		? { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: { allowed: true, reason: null } }
		: { redirect: 'network/plugins.php?activate=true', location: null } ) );
	const data = installPluginData();
	data.labels.install.activate = { ...data.labels.install.activate, key: 'network_activate', label: 'Network Activate' };
	const wrapper = await mountUpdatePackage( data );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin installed successfully.', 'Network Activate', 'Go to Plugin Installer' ] );
	await linkNamed( wrapper, 'Network Activate' ).trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: 'wp-admin/v1/plugins/activate', payload: { screen: 'plugins', plugin: E2E_FILE } } );
} );

test( 'install-plugin: in the network admin Network Activate (no request) opens the answer\'s networkPath, classic\'s network/plugins.php link, and posts nothing', async () => {
	const networkPath = 'network/plugins.php?action=activate&networkwide=1&plugin=e2e-test-plugin%2Fe2e-test-plugin.php&_wpnonce=abc';
	api.respondWith( async () => ( { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: { allowed: true, reason: null, networkPath } } ) );
	const wrapper = await mountUpdatePackage( installPluginNetworkData(), host( { origin: 'http://localhost', pathname: '/wp-admin/network/update.php', search: '' } ) );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin installed successfully.', 'Network Activate', 'Go to Plugin Installer' ] );
	const button = linkNamed( wrapper, 'Network Activate' );
	expect( button.attributes( 'href' ) ).toBe( '/wp-admin/' + networkPath );
	await button.trigger( 'click' );
	await settle();
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/' + networkPath ] );
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ 'wp-admin/v1/plugins/install' ] );
} );

test( 'install-plugin: in the network admin no Network Activate without the answer\'s networkPath, or when the answer does not allow it', async () => {
	api.respondWith( async () => ( { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: { allowed: true, reason: null, networkPath: null } } ) );
	let wrapper = await mountUpdatePackage( installPluginNetworkData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin installed successfully.', 'Go to Plugin Installer' ] );
	wrapper.unmount();

	api.reset();
	api.respondWith( async () => ( { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: { allowed: false, reason: 'No.', networkPath: 'network/plugins.php?x=1' } } ) );
	wrapper = await mountUpdatePackage( installPluginNetworkData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin installed successfully.', 'Go to Plugin Installer' ] );
} );

test( 'install-plugin: no Activate Plugin when the answer offers none; a failure shows its message and the actions', async () => {
	api.respondWith( async () => ( { slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', plugin: E2E_FILE, activate: null } ) );
	let wrapper = await mountUpdatePackage( installPluginData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin installed successfully.', 'Go to Plugin Installer' ] );
	wrapper.unmount();

	api.reset();
	api.respondWith( async () => {
		throw apiError( 'Destination folder already exists.', 500, 'folder_exists' );
	} );
	wrapper = await mountUpdatePackage( installPluginData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Destination folder already exists.', 'Go to Plugin Installer' ] );
} );

test( 'install-theme: Live Preview and Activate from the answer, then Go to Theme Installer; Activate posts the answer\'s request', async () => {
	const activate = { method: 'POST', route: 'themes/activate', body: { stylesheet: 'e2e-test-theme' } };
	api.respondWith( async ( method, route ) => ( route.endsWith( 'themes/install' )
		? { slug: 'e2e-test-theme', themeName: 'E2E Test Theme', activate: { request: activate }, customize: { path: 'customize.php?theme=e2e-test-theme' }, blockTheme: false }
		: { redirect: 'themes.php?activated=true', location: null } ) );
	const wrapper = await mountUpdatePackage( installThemeData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Theme installed successfully.', 'Live Preview Activate', 'Go to Theme Installer' ] );
	await linkNamed( wrapper, 'Activate' ).trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: 'wp-admin/v1/themes/activate', payload: { stylesheet: 'e2e-test-theme' } } );
	expect( wrapper.record.followed ).toEqual( [ { redirect: 'themes.php?activated=true', location: null } ] );
	await linkNamed( wrapper, 'Live Preview' ).trigger( 'click' );
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/customize.php?theme=e2e-test-theme' ] );
} );

test( 'install-theme: in the network admin only the labels given show: Network Enable opens its path; no Live Preview or Activate though the answer has them', async () => {
	const activate = { method: 'POST', route: 'themes/activate', body: { stylesheet: 'e2e-test-theme' } };
	api.respondWith( async () => ( { slug: 'e2e-test-theme', themeName: 'E2E Test Theme', activate: { request: activate }, customize: { path: 'customize.php?theme=e2e-test-theme' }, blockTheme: false } ) );
	const wrapper = await mountUpdatePackage( installThemeNetworkData(), host( { origin: 'http://localhost', pathname: '/wp-admin/network/update.php', search: '' } ) );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Theme installed successfully.', 'Network Enable', 'Go to Theme Installer' ] );
	const enable = linkNamed( wrapper, 'Network Enable' );
	expect( enable.attributes( 'class' ) ?? '' ).toBe( '' );
	await enable.trigger( 'click' );
	await settle();
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/network/themes.php?action=enable&theme=e2e-test-theme&_wpnonce=abc' ] );
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ 'wp-admin/v1/themes/install' ] );
} );

test( 'upload: the package route with the overwrite, then the result as Add Plugins shows it: its heading, its log and its actions', async () => {
	api.respondWith( async () => uploadAnswer() );
	const wrapper = await mountUpdatePackage( uploadPluginData() );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/upload/42', payload: { overwrite: 'update-plugin' } } ] );
	const result = page( wrapper ).find( '.wp-admin-plugin-upload-result' );
	expect( lines( result ) ).toEqual( [ 'Installing plugin from uploaded file: e2e-test-plugin-1.0.zip', 'Unpacking the package…', 'Installing the plugin…', 'Plugin updated successfully.', 'Go to Plugin Installer' ] );
} );

test( 'upload: an overwrite comparison\'s Replace current with uploaded posts the package again with its overwrite', async () => {
	const comparison = { heading: 'This plugin is already installed.', columns: { current: 'Current', uploaded: 'Uploaded' }, rows: [], blocked: false, warnings: [ 'Back up first.' ], action: 'update-plugin', label: 'Replace current with uploaded', cancelLabel: 'Cancel and go back', expired: 'Expired.', tableHtml: null, actionsHtml: null };
	api.respondWith( async ( method, route, payload ) => ( payload.overwrite === '' ? uploadAnswer( { result: 'exists', overwrite: comparison, actions: [] } ) : uploadAnswer() ) );
	const wrapper = await mountUpdatePackage( uploadPluginData( '' ) );
	await page( wrapper ).find( 'a.update-from-upload-overwrite' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => [ call.route, call.payload.overwrite ] ) ).toEqual( [ [ 'wp-admin/v1/plugins/upload/42', '' ], [ 'wp-admin/v1/plugins/upload/42', 'update-plugin' ] ] );
	expect( lines( page( wrapper ) ) ).toContain( 'Plugin updated successfully.' );
} );

test( 'upload: credentials open the dialog; submitted, the package is sent again with them', async () => {
	api.respondWith( async ( method, route, payload ) => {
		if ( ! payload.credentials ) {
			throw credentialsError();
		}
		return uploadAnswer();
	} );
	const wrapper = await mountUpdatePackage( uploadPluginData() );
	const dialog = wrapper.find( 'dialog#request-filesystem-credentials-dialog' );
	await dialog.find( '#username' ).setValue( 'ftp-user' );
	await dialog.find( '#password' ).setValue( 'secret' );
	await dialog.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => [ call.route, call.payload.credentials?.username ?? null ] ) ).toEqual( [ [ 'wp-admin/v1/plugins/upload/42', null ], [ 'wp-admin/v1/plugins/upload/42', 'ftp-user' ] ] );
	expect( lines( page( wrapper ) ) ).toContain( 'Plugin updated successfully.' );
} );

test( 'upload-theme: the theme package route with the overwrite, then the result as Add Themes shows it', async () => {
	api.respondWith( async () => uploadThemeAnswer() );
	const wrapper = await mountUpdatePackage( uploadThemeData() );
	expect( [ api.calls, lines( page( wrapper ).find( '.wp-admin-theme-upload-result' ) ) ] ).toEqual( [
		[ { method: 'POST', route: 'wp-admin/v1/themes/upload/7', payload: { overwrite: 'update-theme' } } ],
		[ 'Installing theme from uploaded file: e2e-test-theme.zip', 'Unpacking the package…', 'Installing the theme…', 'Theme installed successfully.', 'Live Preview | Activate | Go to Themes page' ],
	] );
} );

test( 'upload-theme: the result\'s Live Preview opens its path through the router', async () => {
	api.respondWith( async () => uploadThemeAnswer() );
	const wrapper = await mountUpdatePackage( uploadThemeData() );
	await linkNamed( wrapper, 'Live Preview' ).trigger( 'click' );
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/customize.php?theme=e2e-test-theme' ] );
} );

test( 'upload-theme: the result\'s Activate posts the answer\'s request', async () => {
	api.respondWith( async ( method, route ) => ( route.includes( 'themes/upload' ) ? uploadThemeAnswer() : { redirect: 'themes.php?activated=true', location: null } ) );
	const wrapper = await mountUpdatePackage( uploadThemeData() );
	await linkNamed( wrapper, 'Activate' ).trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: 'wp-admin/v1/themes/activate', payload: { stylesheet: 'e2e-test-theme' } } );
} );

test( 'reactivate: the reactivation route, then update.php\'s success text', async () => {
	api.respondWith( async () => ( { reactivated: true } ) );
	const wrapper = await mountUpdatePackage( reactivateData() );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/reactivate', payload: { plugin: E2E_FILE, nonce: 'abc' } } ] );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin reactivated successfully.' ] );
	expect( page( wrapper ).find( 'iframe' ).exists() ).toBe( false );
} );

test( 'fatal: a reactivation that fatally fails shows update.php\'s failure text and the error output in a frame that runs no script', async () => {
	api.respondWith( async () => {
		throw apiError( 'Plugin failed to reactivate due to a fatal error.', 500, 'plugin_activation_fatal', { status: 500, redirect: 'plugins.php?error=true', location: null, scrape: { path: 'plugins.php?action=error_scrape&plugin=a%2Fa.php&_wpnonce=abc' } } );
	} );
	const wrapper = await mountUpdatePackage( reactivateData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Plugin failed to reactivate due to a fatal error.' ] );
	const frame = page( wrapper ).find( 'iframe' );
	expect( frame.attributes( 'sandbox' ) ).toBe( '' );
	expect( frame.attributes( 'title' ) ).toBe( 'Plugin Reactivation' );
	expect( frame.attributes( 'height' ) ).toBe( '70' );
	expect( frame.attributes( 'src' ) ).toBe( '/wp-admin/plugins.php?action=error_scrape&plugin=a%2Fa.php&_wpnonce=abc' );
	expect( wrapper.record.followed ).toEqual( [] );
} );

test( 'fatal: a scrape that is not an admin path gives no frame; any other failure shows its message', async () => {
	api.respondWith( async () => {
		throw apiError( 'Plugin failed to reactivate due to a fatal error.', 500, 'plugin_activation_fatal', { status: 500, scrape: { path: 'https://example.org/x' } } );
	} );
	let wrapper = await mountUpdatePackage( reactivateData() );
	expect( page( wrapper ).find( 'iframe' ).exists() ).toBe( false );
	wrapper.unmount();

	api.reset();
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to update plugins for this site.', 403, 'plugin_forbidden' );
	} );
	wrapper = await mountUpdatePackage( reactivateData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Sorry, you are not allowed to update plugins for this site.' ] );
} );
