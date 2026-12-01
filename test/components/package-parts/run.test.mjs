/** @jest-environment jsdom */
// The runs of the plugin, theme and translation sections of WordPress Updates (U4): the checked
// plugins or themes are updated one at a time through the page's package queue, as updates.js
// runs them, and the bulk skin's texts show under the section's heading: "The update process is
// starting…", "Updating Plugin … (n/m)" for each, its success with "More details." and the log,
// or its error; at the end "All updates have been completed." and the complete actions, which
// open through the router. Each answer's menu counts go to the frame; the section is replaced by
// the last answer's. A translation run is one request: its log, results and fresh section, or the
// redirect WordPress answers. Credentials WordPress asks for open the Connection Information
// dialog; Cancel abandons. The leave warning is on while a run is active; updates.js's events are
// triggered with the classic shape.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { ref } from 'vue';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import {
	E2E_FILE, apiError, credentialsError, host, labels, loadContracts, menuCounts, mountUpdateCore, pluginAnswer, pluginRow, pluginsSection, settle,
	themeAnswer, themesSection, translationRow, translationsAnswer, translationsSection, updateCoreData,
} from '../update-core/data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const LEAVE = 'Updates may not complete if you navigate away from this page.';
const START = 'The update process is starting. This process may take a while on some hosts, so please be patient.';
const OFFER = 'detached-p-1a2b3c4d-offer.php';
const realJQuery = window.jQuery;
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

const runOf = ( wrapper, kind = 'plugins' ) => wrapper.find( `.wp-admin-update-core-${ kind } .wp-admin-update-run` );
const lines = ( found ) => found.findAll( 'h2, p' ).map( ( el ) => el.text().replace( /\s+/g, ' ' ).trim() );
const pluginsData = ( items = [ pluginRow() ] ) => updateCoreData( { core: null, plugins: pluginsSection( items ), labels: labels() } );

/** Checks every row (the head's select-all) and presses the top Update button of a section. */
async function updateAll( wrapper, kind = 'plugins' ) {
	await wrapper.find( `#${ kind }-select-all` ).trigger( 'click' );
	await wrapper.find( `#upgrade-${ kind }` ).trigger( 'click' );
	await settle();
}

/** Answers the test releases, one per request, in order. */
function held() {
	const waiting = [];
	api.respondWith( ( method, route, payload ) => new Promise( ( resolve, reject ) => waiting.push( { route, payload, resolve, reject } ) ) );
	return waiting;
}

test( 'plugins run: the start text, the item\'s heading, its success with More details. and the log, the end text and the complete actions; the section is the answer\'s', async () => {
	api.respondWith( async () => pluginAnswer() );
	const wrapper = await mountUpdateCore( pluginsData() );
	await updateAll( wrapper );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/update', payload: { plugin: E2E_FILE, screen: 'update-core' } } ] );
	const run = runOf( wrapper );
	expect( lines( run ) ).toEqual( [ START, 'Updating Plugin E2E Test Plugin (1/1)', 'E2E Test Plugin updated successfully. More details.', 'All updates have been completed.', 'Go to Plugins page | Go to WordPress Updates page' ] );
	// The log is hidden until More details. is pressed, as common.js toggles it.
	const toggle = run.find( 'button.js-update-details-toggle' );
	expect( [ toggle.attributes( 'aria-expanded' ), run.find( '.update-messages' ).exists() ] ).toEqual( [ 'false', false ] );
	await toggle.trigger( 'click' );
	expect( toggle.attributes( 'aria-expanded' ) ).toBe( 'true' );
	expect( run.find( '.update-messages p' ).text() ).toBe( 'Downloading update from detached-fixture://e2e-test-plugin-2.0…Plugin updated successfully.' );
	expect( run.find( '.update-messages p br' ).exists() ).toBe( true );
	// The section after the run: the answer's.
	const section = wrapper.find( '.wp-admin-update-core-plugins' );
	expect( [ section.find( 'h2' ).text(), section.find( 'form' ).exists(), section.find( '.wp-admin-update-run + p' ).text() ] ).toEqual( [ 'Plugins', false, 'Your plugins are all up to date.' ] );
} );

test( 'plugins run: a complete action opens its path through the router', async () => {
	const record = host();
	api.respondWith( async () => pluginAnswer() );
	const wrapper = await mountUpdateCore( pluginsData(), record );
	await updateAll( wrapper );
	const links = runOf( wrapper ).findAll( 'a' );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [ [ 'Go to Plugins page', '/wp-admin/plugins.php' ], [ 'Go to WordPress Updates page', '/wp-admin/update-core.php' ] ] );
	await links[ 0 ].trigger( 'click' );
	expect( record.navigated ).toEqual( [ '/wp-admin/plugins.php' ] );
} );

test( 'plugins run: the complete actions are the last answer\'s (a plugin filter\'s link included)', async () => {
	const actions = [ ...labels().completeActions.plugins, { label: 'Fixture complete action', path: 'tools.php', url: null } ];
	api.respondWith( async () => pluginAnswer( E2E_FILE, { completeActions: actions } ) );
	const wrapper = await mountUpdateCore( pluginsData() );
	await updateAll( wrapper );
	expect( runOf( wrapper ).findAll( 'a' ).map( ( a ) => a.text() ) ).toEqual( [ 'Go to Plugins page', 'Go to WordPress Updates page', 'Fixture complete action' ] );
} );

test( 'plugins run: updates.js\'s events with the classic shape', async () => {
	api.respondWith( async () => pluginAnswer() );
	const wrapper = await mountUpdateCore( pluginsData() );
	await updateAll( wrapper );
	expect( events ).toEqual( [
		[ 'wp-plugin-updating', { plugin: E2E_FILE, slug: 'e2e-test-plugin' } ],
		[ 'wp-plugin-update-success', { update: 'plugin', plugin: E2E_FILE, slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', oldVersion: 'Version 1.0', newVersion: 'Version 2.0' } ],
	] );
} );

test( 'sequential: two plugins update one after the other; the second\'s error shows the bulk error text and its log; the section is the first answer\'s', async () => {
	const waiting = held();
	const wrapper = await mountUpdateCore( pluginsData( [ pluginRow(), pluginRow( OFFER, { name: 'Offer' } ) ] ) );
	await updateAll( wrapper );
	expect( waiting.map( ( call ) => call.payload.plugin ) ).toEqual( [ E2E_FILE ] );
	expect( lines( runOf( wrapper ) ) ).toEqual( [ START, 'Updating Plugin E2E Test Plugin (1/2)' ] );
	const fresh = pluginsSection( [ pluginRow( OFFER, { name: 'Offer' } ) ] );
	waiting[ 0 ].resolve( pluginAnswer( E2E_FILE, { section: fresh } ) );
	await settle();
	expect( waiting.map( ( call ) => call.payload.plugin ) ).toEqual( [ E2E_FILE, OFFER ] );
	waiting[ 1 ].reject( apiError( 'Fixture: no such package.', 500, 'download_failed', { status: 500, log: [ 'Downloading update from <span class="code pre">detached-fixture://missing</span>&#8230;' ] } ) );
	await settle();
	const run = runOf( wrapper );
	expect( lines( run ) ).toEqual( [
		START,
		'Updating Plugin E2E Test Plugin (1/2)',
		'E2E Test Plugin updated successfully. More details.',
		'Updating Plugin Offer (2/2)',
		'Downloading update from detached-fixture://missing…',
		'An error occurred while updating Offer: Fixture: no such package.',
		'All updates have been completed.',
		'Go to Plugins page | Go to WordPress Updates page',
	] );
	expect( run.find( '.notice.notice-error strong' ).text() ).toBe( 'Fixture: no such package.' );
	expect( wrapper.findAll( '#update-plugins-table tbody tr' ).map( ( row ) => row.find( 'strong' ).text() ) ).toEqual( [ 'Offer' ] );
} );

test( 'sequential: a second run whose answer carries no section keeps the rows the first answer left (the updated plugin is not offered again)', async () => {
	api.respondWith( async ( method, route, payload ) => {
		if ( payload.plugin === E2E_FILE ) {
			return pluginAnswer( E2E_FILE, { section: pluginsSection( [ pluginRow( OFFER, { name: 'Offer' } ) ] ) } );
		}
		throw apiError( 'Fixture: no such package.', 500, 'download_failed', { status: 500 } );
	} );
	const wrapper = await mountUpdateCore( pluginsData( [ pluginRow(), pluginRow( OFFER, { name: 'Offer' } ) ] ) );
	await updateAll( wrapper );
	const names = () => wrapper.findAll( '#update-plugins-table tbody tr' ).map( ( row ) => row.find( 'strong' ).text() );
	expect( names() ).toEqual( [ 'Offer' ] );
	// The retry: only the offer is there to check, it fails again, and its answer has no section.
	await updateAll( wrapper );
	expect( api.calls.map( ( call ) => call.payload.plugin ) ).toEqual( [ E2E_FILE, OFFER, OFFER ] );
	expect( names() ).toEqual( [ 'Offer' ] );
} );

test( 'menu counts: each answer\'s menu counts go to the frame, and the answers are saved', async () => {
	const record = host();
	api.respondWith( async ( method, route, payload ) => pluginAnswer( payload.plugin, { menuCounts: payload.plugin === E2E_FILE ? menuCounts( 1, 1 ) : menuCounts( 0, 0 ) } ) );
	const wrapper = await mountUpdateCore( pluginsData( [ pluginRow(), pluginRow( OFFER, { name: 'Offer' } ) ] ), record );
	await updateAll( wrapper );
	expect( record.menuCounts ).toEqual( [ menuCounts( 1, 1 ), menuCounts( 0, 0 ) ] );
} );

test( 'failures: a failed update shows An error occurred while updating … with the message as text, and triggers wp-plugin-update-error', async () => {
	api.respondWith( async () => {
		throw apiError( '<img src=x onerror="window.__ran=1">Fixture failure.', 500, 'fixture_failure', { status: 500 } );
	} );
	const wrapper = await mountUpdateCore( pluginsData() );
	await updateAll( wrapper );
	const run = runOf( wrapper );
	expect( run.find( '.notice.notice-error p' ).text() ).toBe( 'An error occurred while updating E2E Test Plugin: <img src=x onerror="window.__ran=1">Fixture failure.' );
	expect( run.find( '.notice img' ).exists() ).toBe( false );
	expect( events.map( ( [ name ] ) => name ) ).toEqual( [ 'wp-plugin-updating', 'wp-plugin-update-error' ] );
	expect( events[ 1 ][ 1 ] ).toEqual( { update: 'plugin', plugin: E2E_FILE, slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', errorCode: 'fixture_failure', errorMessage: '<img src=x onerror="window.__ran=1">Fixture failure.' } );
	// Nothing was updated: the listing is back under the run.
	expect( wrapper.find( '#update-plugins-table' ).exists() ).toBe( true );
} );

test( 'failures: credentials open the Connection Information dialog; Cancel speaks Update canceled., triggers credential-modal-cancel and gives the listing back', async () => {
	const record = host();
	api.respondWith( async () => {
		throw credentialsError();
	} );
	const wrapper = await mountUpdateCore( pluginsData(), record );
	await updateAll( wrapper );
	expect( wrapper.find( 'dialog#request-filesystem-credentials-dialog' ).exists() ).toBe( true );
	expect( record.warnings.at( -1 ) ).toBe( LEAVE );
	await wrapper.find( 'dialog#request-filesystem-credentials-dialog button.cancel-button' ).trigger( 'click' );
	await settle();
	expect( record.spoken ).toContain( 'Update canceled.' );
	expect( events.at( -1 ) ).toEqual( [ 'credential-modal-cancel', { action: 'update-plugin', data: { plugin: E2E_FILE, slug: 'e2e-test-plugin' } } ] );
	expect( runOf( wrapper ).exists() ).toBe( false );
	expect( wrapper.find( '#update-plugins-table' ).exists() ).toBe( true );
	expect( record.warnings.at( -1 ) ).toBe( null );
} );

test( 'failures: credentials submitted resend the job with them as one credentials object', async () => {
	api.respondWith( async ( method, route, payload ) => {
		if ( ! payload.credentials ) {
			throw credentialsError();
		}
		return pluginAnswer();
	} );
	const wrapper = await mountUpdateCore( pluginsData() );
	await updateAll( wrapper );
	const dialog = wrapper.find( 'dialog#request-filesystem-credentials-dialog' );
	await dialog.find( '#username' ).setValue( 'ftp-user' );
	await dialog.find( '#password' ).setValue( 'secret' );
	await dialog.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload.credentials?.username ?? null ) ).toEqual( [ null, 'ftp-user' ] );
	expect( wrapper.text() ).not.toContain( 'secret' );
	expect( lines( runOf( wrapper ) ) ).toContain( 'E2E Test Plugin updated successfully. More details.' );
} );

test( 'failures: up_to_date shows the upgrader\'s text in the log and the success text, as the bulk skin does', async () => {
	api.respondWith( async () => {
		throw apiError( 'The plugin is at the latest version.', 400, 'up_to_date', { status: 400, plugin: E2E_FILE, slug: 'e2e-test-plugin', pluginName: 'E2E Test Plugin', errorMessage: 'The plugin is at the latest version.' } );
	} );
	const wrapper = await mountUpdateCore( pluginsData() );
	await updateAll( wrapper );
	const run = runOf( wrapper );
	expect( run.find( '.notice-error' ).exists() ).toBe( false );
	await run.find( 'button.js-update-details-toggle' ).trigger( 'click' );
	expect( lines( run ) ).toContain( 'E2E Test Plugin updated successfully. More details.' );
	expect( run.find( '.update-messages' ).text() ).toBe( 'The plugin is at the latest version.' );
} );

test( 'themes run: Update Themes posts the row\'s request, shows the theme texts and Go to Themes page, and triggers the theme events', async () => {
	const record = host();
	api.respondWith( async () => themeAnswer( 'e2e-test-theme', { menuCounts: menuCounts( 0, 0, 0 ) } ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, themes: themesSection(), labels: labels() } ), record );
	await updateAll( wrapper, 'themes' );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/themes/update', payload: { stylesheet: 'e2e-test-theme', screen: 'update-core' } } ] );
	expect( lines( runOf( wrapper, 'themes' ) ) ).toEqual( [ START, 'Updating Theme E2E Test Theme (1/1)', 'E2E Test Theme updated successfully. More details.', 'All updates have been completed.', 'Go to Themes page | Go to WordPress Updates page' ] );
	expect( events ).toEqual( [
		[ 'wp-theme-updating', { slug: 'e2e-test-theme' } ],
		[ 'wp-theme-update-success', { update: 'theme', slug: 'e2e-test-theme', themeName: 'E2E Test Theme', oldVersion: '1.0', newVersion: '2.0' } ],
	] );
	expect( record.menuCounts ).toEqual( [ menuCounts( 0, 0, 0 ) ] );
	expect( wrapper.find( '.wp-admin-update-core-themes .wp-admin-update-run + p' ).text() ).toBe( 'Your themes are all up to date.' );
} );

test( 'translations: one request; the results, the log and Go to WordPress Updates page show; the menu counts go to the frame; the section is the answer\'s (none on en_US)', async () => {
	const record = host();
	api.respondWith( async () => translationsAnswer( { menuCounts: menuCounts( 0 ) } ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ), record );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	const run = wrapper.find( '.wp-admin-update-core-translations .wp-admin-update-run' );
	expect( lines( run ) ).toEqual( [ 'Updating translations for Detached Admin Fixture (de_DE)…', 'Downloading translation from detached-fixture://detached-admin-fixture-de_DE…Translation updated successfully.', 'Go to WordPress Updates page' ] );
	expect( record.menuCounts ).toEqual( [ menuCounts( 0 ) ] );
	expect( wrapper.find( '#update-translations-table' ).exists() ).toBe( false );
	expect( wrapper.find( '.wp-admin-update-core-translations h2' ).text() ).not.toMatch( /^Translations/ );
} );

test( 'translations: after a run the answer\'s section lists what is left (a deferred row), unchecked', async () => {
	const left = translationsSection( [ translationRow( 'fr_FR', { checked: false, deferred: true, markup: 'Français translation is available for version 1.0. This translation update will remain available until you select it.' } ) ] );
	api.respondWith( async () => translationsAnswer( { section: left } ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ) );
	await wrapper.findAll( '#update-translations-table tbody input[name="checked[]"]' )[ 1 ].trigger( 'click' );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	const rows = wrapper.findAll( '#update-translations-table tbody tr' );
	expect( rows.map( ( row ) => [ row.find( 'td.plugin-title' ).text().includes( 'will remain available' ), row.find( 'input[name="checked[]"]' ).element.checked ] ) ).toEqual( [ [ true, false ] ] );
} );

test( 'translations: while it runs each checked translation\'s heading shows and the buttons are disabled', async () => {
	held();
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, plugins: pluginsSection(), translations: translationsSection( [ translationRow( 'de_DE' ), translationRow( 'fr_FR', { checked: false } ) ] ), labels: labels() } ) );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	expect( lines( wrapper.find( '.wp-admin-update-core-translations .wp-admin-update-run' ) ) ).toEqual( [ 'Updating translations for Detached Admin Fixture (Deutsch)…' ] );
	expect( wrapper.find( '#upgrade-plugins' ).element.disabled ).toBe( true );
} );

test( 'translations: a redirect answer (all unchecked: translation_updates=deferred) is followed through the router once the leave warning is off', async () => {
	const record = host();
	const target = { redirect: 'update-core.php?translation_updates=deferred', location: null };
	api.respondWith( async () => target );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ), record );
	await wrapper.find( '#translations-select-all' ).trigger( 'click' );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	expect( record.followed ).toEqual( [ target ] );
	expect( record.order ).toEqual( [ [ 'follow', null ] ] );
} );

test( 'translations failure: the log and the error\'s message show, as text', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.', 500, 'fixture_failure', { status: 500, log: [ 'Downloading translation&#8230;' ] } );
	} );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ) );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	expect( lines( wrapper.find( '.wp-admin-update-core-translations .wp-admin-update-run' ) ) ).toEqual( [ 'Downloading translation…', 'Fixture failure.' ] );
	expect( wrapper.find( '#update-translations-table' ).exists() ).toBe( true );
} );

test( 'translations failure: credentials open the dialog; Cancel speaks Update canceled. and gives the listing back', async () => {
	const record = host();
	api.respondWith( async () => {
		throw credentialsError();
	} );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ), record );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	await wrapper.find( 'dialog#request-filesystem-credentials-dialog button.cancel-button' ).trigger( 'click' );
	await settle();
	expect( record.spoken ).toContain( 'Update canceled.' );
	expect( wrapper.find( '.wp-admin-update-core-translations .wp-admin-update-run' ).exists() ).toBe( false );
	expect( wrapper.find( '#update-translations-table' ).exists() ).toBe( true );
} );

test( 'leave warning: on while a run is active (and every Update button disabled), off when it ends', async () => {
	const record = host();
	const waiting = held();
	const wrapper = await mountUpdateCore( updateCoreData( { plugins: pluginsSection(), themes: themesSection(), labels: labels() } ), record );
	await updateAll( wrapper );
	expect( [ record.dirty.at( -1 ), record.warnings.at( -1 ) ] ).toEqual( [ true, LEAVE ] );
	expect( [ '#upgrade-themes', 'form.upgrade input[name="upgrade"]' ].map( ( selector ) => wrapper.find( selector ).element.disabled ) ).toEqual( [ true, true ] );
	const leaving = new Event( 'beforeunload', { cancelable: true } );
	window.dispatchEvent( leaving );
	expect( leaving.defaultPrevented ).toBe( true );
	waiting[ 0 ].resolve( pluginAnswer() );
	await settle();
	expect( [ record.dirty.at( -1 ), record.warnings.at( -1 ) ] ).toEqual( [ false, null ] );
	expect( wrapper.find( '#upgrade-themes' ).element.disabled ).toBe( false );
} );

test( 'new data drops a finished run: the section is the data\'s again', async () => {
	api.respondWith( async () => pluginAnswer() );
	const data = ref( pluginsData() );
	const wrapper = await mountUpdateCore( data );
	await updateAll( wrapper );
	expect( runOf( wrapper ).exists() ).toBe( true );
	data.value = pluginsData();
	await settle();
	expect( runOf( wrapper ).exists() ).toBe( false );
	expect( wrapper.find( '#update-plugins-table' ).exists() ).toBe( true );
} );
