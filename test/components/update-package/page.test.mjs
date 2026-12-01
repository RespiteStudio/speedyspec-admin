/** @jest-environment jsdom */
// The update.php actions (core/update-package) from their page data: a confirmed link runs its jobs
// once shown, one at a time, with the bulk skin's texts or the upgrader's lines and the complete
// actions; an expired link or a refusal shows its text and sends nothing; a failure shows the bulk
// skin's error text; credentials open the dialog; leaving while a job runs asks first.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import contract from '../../../site/contracts/core/update-package.js';
import { rowsOf, scrapeOf, stylesheets } from '../../../site/components/core/update-package.js';
import {
	E2E_FILE, END, EXPIRED, LEAVE, START, apiError, bulkPluginsData, bulkThemesData, credentialsError, lines, loadContracts, mountUpdatePackage, pluginAnswer, pluginJob,
	settle, themeAnswer, themeJob, upgradePluginData,
} from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const realJQuery = window.jQuery;
const OFFER = 'detached-p-1a2b3c4d-offer/detached-p-1a2b3c4d-offer.php';
let events;

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	events = [];
	window.jQuery = () => ( { trigger: ( name, detail ) => events.push( [ name, detail ] ) } );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = '';
	if ( realJQuery === undefined ) {
		delete window.jQuery;
	} else {
		window.jQuery = realJQuery;
	}
	jest.restoreAllMocks();
	resetContracts();
} );

const page = ( wrapper ) => wrapper.find( '.wp-admin-update-package' );

test( 'the contract is the page contract core/update-package 1.0.0, and the page needs no own stylesheet', () => {
	expect( contract ).toMatchObject( { id: 'core/update-package', version: '1.0.0', page: true, emits: [ 'saved' ] } );
	expect( stylesheets ).toEqual( [] );
} );

test( 'rowsOf: the jobs as WordPress Updates\' rows: a plugin\'s file and slug, a theme\'s stylesheet', () => {
	expect( rowsOf( [ pluginJob(), { name: 'no key' } ], 'plugins' ) ).toEqual( [ { file: E2E_FILE, name: 'E2E Test Plugin', request: pluginJob().request, details: { slug: 'e2e-test-plugin' } } ] );
	expect( rowsOf( [ themeJob() ], 'themes' ) ).toEqual( [ { stylesheet: 'e2e-test-theme', name: 'E2E Test Theme', request: themeJob().request } ] );
} );

test( 'scrapeOf: only a relative admin path', () => {
	expect( scrapeOf( { path: 'plugins.php?action=error_scrape&plugin=a.php&_wpnonce=1' } ) ).toBe( 'plugins.php?action=error_scrape&plugin=a.php&_wpnonce=1' );
	expect( scrapeOf( { path: 'network/plugins.php?action=error_scrape' } ) ).toBe( 'network/plugins.php?action=error_scrape' );
	expect( scrapeOf( { path: 'https://example.org/x.php' } ) ).toBeNull();
	expect( scrapeOf( null ) ).toBeNull();
} );

test( 'auto start: upgrade-plugin posts its job once shown, then shows the upgrader\'s lines and the complete actions; the body class and the title; no own heading', async () => {
	api.respondWith( async () => pluginAnswer() );
	const wrapper = await mountUpdatePackage( upgradePluginData() );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/update', payload: { plugin: E2E_FILE, screen: 'update-core' } } ] );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Downloading update from detached-fixture://e2e-test-plugin-2.0…', 'Plugin updated successfully.', 'Activate Plugin | Go to Plugins page' ] );
	expect( document.body.classList.contains( 'update-php' ) ).toBe( true );
	expect( wrapper.record.titles ).toEqual( [ 'Update Plugin' ] );
	expect( wrapper.find( 'h1' ).exists() ).toBe( false );
	expect( events.map( ( [ name ] ) => name ) ).toEqual( [ 'wp-plugin-updating', 'wp-plugin-update-success' ] );
} );

test( 'auto start: a complete action opens its path through the router', async () => {
	api.respondWith( async () => pluginAnswer() );
	const wrapper = await mountUpdatePackage( upgradePluginData() );
	await page( wrapper ).findAll( 'a' ).find( ( a ) => a.text() === 'Go to Plugins page' ).trigger( 'click' );
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/plugins.php' ] );
} );

test( 'a11y: a complete action with WordPress\'s screen reader text (ariaLabel) names its link with it; one without has no aria-label', async () => {
	api.respondWith( async () => pluginAnswer() );
	const wrapper = await mountUpdatePackage( upgradePluginData( {
		completeActions: [
			{ key: 'activate', label: 'Activate', path: 'themes.php?action=activate&stylesheet=e2e-test-theme&_wpnonce=abc', url: null, ariaLabel: 'Activate “E2E Test Theme”' },
			{ key: 'themes_page', label: 'Go to Themes page', path: 'themes.php', url: null, ariaLabel: null },
		],
	} ) );
	const links = page( wrapper ).findAll( 'a' ).filter( ( a ) => [ 'Activate', 'Go to Themes page' ].includes( a.text() ) );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'aria-label' ) ?? null ] ) ).toEqual( [ [ 'Activate', 'Activate “E2E Test Theme”' ], [ 'Go to Themes page', null ] ] );
} );

test( 'auto start: a failed single update shows its log, its message and the failed actions (no Activate Plugin)', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture: no such package.', 500, 'plugin_update_failed', { status: 500, log: [ 'Downloading update from <span class="code pre">detached-fixture://missing</span>&#8230;' ] } );
	} );
	const wrapper = await mountUpdatePackage( upgradePluginData() );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Downloading update from detached-fixture://missing…', 'Fixture: no such package.', 'Go to Plugins page' ] );
} );

test( 'auto start (U2): update-selected runs each listed plugin in order, one at a time, with the bulk skin\'s texts and the last answer\'s actions', async () => {
	const waiting = [];
	api.respondWith( ( method, route, payload ) => new Promise( ( resolve ) => waiting.push( { payload, resolve } ) ) );
	const wrapper = await mountUpdatePackage( bulkPluginsData( [ pluginJob(), pluginJob( OFFER, 'Offer' ) ] ) );
	expect( waiting.map( ( entry ) => entry.payload.plugin ) ).toEqual( [ E2E_FILE ] );
	waiting[ 0 ].resolve( pluginAnswer() );
	await settle();
	expect( waiting.map( ( entry ) => entry.payload.plugin ) ).toEqual( [ E2E_FILE, OFFER ] );
	waiting[ 1 ].resolve( pluginAnswer( OFFER, { pluginName: 'Offer', completeActions: [ { label: 'Go to WordPress Updates page', path: 'update-core.php', url: null } ] } ) );
	await settle();
	expect( lines( page( wrapper ) ) ).toEqual( [
		START,
		'Updating Plugin E2E Test Plugin (1/2)', 'E2E Test Plugin updated successfully. More details.',
		'Updating Plugin Offer (2/2)', 'Offer updated successfully. More details.',
		END, 'Go to WordPress Updates page',
	] );
} );

test( 'auto start: update-selected-themes runs each listed theme with the theme texts and events', async () => {
	api.respondWith( async ( method, route, payload ) => themeAnswer( payload.stylesheet ) );
	const wrapper = await mountUpdatePackage( bulkThemesData( [ themeJob(), themeJob( 'other', 'Other' ) ] ) );
	expect( api.calls.map( ( call ) => [ call.route, call.payload.stylesheet ] ) ).toEqual( [ [ 'wp-admin/v1/themes/update', 'e2e-test-theme' ], [ 'wp-admin/v1/themes/update', 'other' ] ] );
	expect( lines( page( wrapper ) ) ).toContain( 'Updating Theme Other (2/2)' );
	expect( events.map( ( [ name ] ) => name ) ).toEqual( [ 'wp-theme-updating', 'wp-theme-update-success', 'wp-theme-updating', 'wp-theme-update-success' ] );
} );

test( 'expired: a link WordPress did not confirm shows the expired text and sends nothing', async () => {
	const wrapper = await mountUpdatePackage( upgradePluginData( { confirmed: false, autoStart: false, jobs: [], expired: { markup: EXPIRED } } ) );
	expect( lines( page( wrapper ) ) ).toEqual( [ EXPIRED ] );
	expect( api.calls ).toEqual( [] );
	expect( wrapper.record.warnings.filter( Boolean ) ).toEqual( [] );
} );

test( 'expired: a refusal (another user\'s package) shows its text and sends nothing', async () => {
	const wrapper = await mountUpdatePackage( upgradePluginData( { autoStart: false, jobs: [], refusal: { markup: 'Please select a file' } } ) );
	expect( lines( page( wrapper ) ) ).toEqual( [ 'Please select a file' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'a page that could not be prepared says so', async () => {
	const wrapper = await mountUpdatePackage( { failed: true, action: 'upgrade-plugin' } );
	expect( wrapper.find( '.wp-admin-update-package-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( api.calls ).toEqual( [] );
} );

test( 'failures (U8): a failed bulk job shows the bulk skin\'s error text with the message, and the run ends', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture: no such package.', 500, 'plugin_update_failed', { status: 500, pluginName: 'E2E Test Plugin' } );
	} );
	const wrapper = await mountUpdatePackage( bulkPluginsData() );
	expect( page( wrapper ).find( '.notice.notice-error' ).text() ).toBe( 'An error occurred while updating E2E Test Plugin: Fixture: no such package.' );
	expect( lines( page( wrapper ) ) ).toContain( END );
	expect( events.at( -1 )[ 0 ] ).toBe( 'wp-plugin-update-error' );
} );

test( 'failures (U8): credentials open the dialog; submitted, the job is sent again with them', async () => {
	api.respondWith( async ( method, route, payload ) => {
		if ( ! payload.credentials ) {
			throw credentialsError();
		}
		return pluginAnswer();
	} );
	const wrapper = await mountUpdatePackage( upgradePluginData() );
	const dialog = wrapper.find( 'dialog#request-filesystem-credentials-dialog' );
	expect( dialog.exists() ).toBe( true );
	await dialog.find( '#username' ).setValue( 'ftp-user' );
	await dialog.find( '#password' ).setValue( 'secret' );
	await dialog.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload.credentials?.username ?? null ) ).toEqual( [ null, 'ftp-user' ] );
	expect( wrapper.text() ).not.toContain( 'secret' );
	expect( lines( page( wrapper ) ) ).toContain( 'Plugin updated successfully.' );
} );

test( 'failures (U8): the dialog cancelled drops the job: credential-modal-cancel, and nothing more is sent', async () => {
	api.respondWith( async () => {
		throw credentialsError();
	} );
	const wrapper = await mountUpdatePackage( upgradePluginData() );
	await wrapper.find( 'dialog#request-filesystem-credentials-dialog button.cancel-button' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	expect( events.at( -1 ) ).toEqual( [ 'credential-modal-cancel', { action: 'update-plugin', data: { plugin: E2E_FILE, slug: 'e2e-test-plugin' } } ] );
	expect( wrapper.record.spoken ).toContain( 'Update canceled.' );
} );

test( 'leave warning: while a job runs, leaving asks updates.js\'s question; off once it ends', async () => {
	let finish;
	api.respondWith( () => new Promise( ( resolve ) => {
		finish = resolve;
	} ) );
	const wrapper = await mountUpdatePackage( upgradePluginData() );
	expect( wrapper.record.warnings.at( -1 ) ).toBe( LEAVE );
	finish( pluginAnswer() );
	await settle();
	expect( wrapper.record.warnings.at( -1 ) ).toBe( null );
} );
