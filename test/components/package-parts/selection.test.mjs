/** @jest-environment jsdom */
// What the classic Updates forms submit (update-core.php's `checked[]` and `translations[]`): only
// the checked rows that have a checkbox, in row order; nothing checked sends nothing and shows
// classic's text (U6); a row without a checkbox (an update that needs a newer PHP) is never sent,
// even by Select All; the translation form sends every row and the checked ones, so that WordPress
// defers the others (wp_process_translation_update_selection()).
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { checkboxKeys, rowKey, submitted, translationBody } from '../../../site/components/core/package-parts/selection.js';
import { E2E_FILE, host, labels, loadContracts, mountUpdateCore, pluginRow, pluginsSection, settle, themeRow, themesSection, translationRow, translationsSection, updateCoreData } from '../update-core/data.mjs';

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

const OFFER = 'detached-p-1a2b3c4d-offer.php';
const PHP99 = 'detached-p-1a2b3c4d-php99.php';
const plugins = () => [ pluginRow(), pluginRow( OFFER, { name: 'Offer' } ), pluginRow( PHP99, { name: 'PHP 99', checkbox: false } ) ];

test( 'rowKey: a plugin by its file, a theme by its stylesheet, a translation by its id', () => {
	expect( [ rowKey( 'plugins', pluginRow() ), rowKey( 'themes', themeRow() ), rowKey( 'translations', translationRow() ) ] ).toEqual( [ E2E_FILE, 'e2e-test-theme', 'plugin|detached-admin-fixture|de_DE' ] );
} );

test( 'submitted: the checked rows with a checkbox, in row order', () => {
	expect( submitted( 'plugins', plugins(), [ OFFER, E2E_FILE ] ) ).toEqual( [ E2E_FILE, OFFER ] );
} );

test( 'nothing checked: submitted gives nothing', () => {
	expect( submitted( 'plugins', plugins(), [] ) ).toEqual( [] );
} );

test( 'nothing checked: Update Plugins shows Please select one or more plugins to update. and sends nothing', async () => {
	const record = host();
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, plugins: pluginsSection( plugins() ), labels: labels() } ), record );
	await wrapper.find( '#upgrade-plugins' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [] );
	expect( wrapper.find( '.wp-admin-update-core > .notice.notice-error p' ).text() ).toBe( 'Please select one or more plugins to update.' );
} );

test( 'nothing checked: Update Themes (the bottom button) shows the themes text', async () => {
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, themes: themesSection(), labels: labels() } ) );
	await wrapper.find( '#upgrade-themes-2' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '.wp-admin-update-core > .notice.notice-error p' ).text() ).toBe( 'Please select one or more themes to update.' );
} );

test( 'no checkbox: checkboxKeys leaves out a row without a checkbox', () => {
	expect( checkboxKeys( 'plugins', plugins() ) ).toEqual( [ E2E_FILE, OFFER ] );
} );

test( 'no checkbox: a key of a row without a checkbox is never submitted', () => {
	expect( submitted( 'plugins', plugins(), [ PHP99, E2E_FILE ] ) ).toEqual( [ E2E_FILE ] );
} );

test( 'no checkbox: the row has no checkbox, Select All checks the others, and the update sends only them', async () => {
	api.respondWith( async () => new Promise( () => {} ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, plugins: pluginsSection( plugins() ), labels: labels() } ) );
	const rows = wrapper.findAll( '#update-plugins-table tbody tr' );
	expect( rows.map( ( row ) => row.find( 'input[name="checked[]"]' ).exists() ) ).toEqual( [ true, true, false ] );
	await wrapper.find( '#plugins-select-all' ).trigger( 'click' );
	expect( wrapper.findAll( 'tbody input[name="checked[]"]' ).map( ( input ) => input.element.checked ) ).toEqual( [ true, true ] );
	expect( wrapper.find( '#plugins-select-all-2' ).element.checked ).toBe( true );
	await wrapper.find( '#upgrade-plugins' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload.plugin ) ).toEqual( [ E2E_FILE ] );
} );

test( 'translation body: every row\'s id as translations, the checked ones as checked', () => {
	const items = [ translationRow( 'de_DE' ), translationRow( 'fr_FR' ) ];
	expect( translationBody( items, [ 'plugin|detached-admin-fixture|de_DE' ] ) ).toEqual( {
		translations: [ 'plugin|detached-admin-fixture|de_DE', 'plugin|detached-admin-fixture|fr_FR' ],
		checked: [ 'plugin|detached-admin-fixture|de_DE' ],
	} );
} );

test( 'translation body: fr_FR unchecked sends both rows and de_DE checked, with the section\'s screen', async () => {
	api.respondWith( async () => new Promise( () => {} ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ) );
	await wrapper.findAll( '#update-translations-table tbody input[name="checked[]"]' )[ 1 ].trigger( 'click' );
	await wrapper.find( '#upgrade-translations' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ {
		method: 'POST',
		route: 'wp-admin/v1/updates/translations',
		payload: { screen: 'update-core', translations: [ 'plugin|detached-admin-fixture|de_DE', 'plugin|detached-admin-fixture|fr_FR' ], checked: [ 'plugin|detached-admin-fixture|de_DE' ] },
	} ] );
} );

test( 'translation body: all unchecked is still sent (WordPress defers them all), and shows no text of its own', async () => {
	api.respondWith( async () => new Promise( () => {} ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, translations: translationsSection(), labels: labels() } ) );
	await wrapper.find( '#translations-select-all' ).trigger( 'click' );
	await wrapper.find( '#upgrade-translations-2' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload.checked ) ).toEqual( [ [] ] );
	expect( wrapper.find( '.wp-admin-update-core > .notice.notice-error' ).exists() ).toBe( false );
} );
