/** @jest-environment jsdom */
// The Manage Locations tab (L1–L3, L5), as nav-menus.php prints it and nav-menu.js
// initManageLocations() runs it: the intro, `table#menu-locations-table` with a
// `select#locations-<loc>` per location, the Edit link only while the original menu is selected,
// Use new menu, Save Changes posting `nav-menus/locations` and showing "Menu locations updated.",
// what `after_menu_locations_table` printed (kit/LegacyHtml), no Screen Options, and a failed
// answer said with the selections kept.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { apiError, host, loadContracts, locationsData, mountMenus, settle } from './data.mjs';

const ROUTE = 'wp-admin/v1/nav-menus/locations';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.__afterRan;
	jest.restoreAllMocks();
	resetContracts();
} );

const select = ( wrapper, key ) => wrapper.find( 'select#locations-' + key );
const editLink = ( wrapper, key ) => select( wrapper, key ).element.closest( 'td' ).querySelector( '.locations-edit-menu-link' );

describe( 'page', () => {
	test( 'the intro and the table: headers, a row per location with its label, select and links; no editor, no Screen Options', async () => {
		const record = host();
		const wrapper = await mountMenus( locationsData(), record );
		const table = wrapper.find( '#menu-locations-wrap form table.widefat.fixed#menu-locations-table' );
		expect( [
			wrapper.find( '#menu-locations-wrap' ).element.previousElementSibling.textContent,
			table.findAll( 'thead th' ).map( ( th ) => [ th.classes(), th.text() ] ),
			table.findAll( 'tbody.menu-locations > tr.menu-locations-row' ).map( ( row ) => [
				row.find( 'td.menu-location-title label' ).attributes( 'for' ),
				row.find( 'td.menu-location-title label' ).text(),
				row.find( 'td.menu-location-menus select' ).attributes( 'name' ),
				row.findAll( 'option' ).map( ( option ) => [ option.element.value, option.text(), option.attributes( 'data-orig' ) ?? null ] ),
				row.find( 'select' ).element.value,
				row.find( '.locations-row-links .locations-edit-menu-link a' ).exists() ? row.find( '.locations-edit-menu-link a' ).attributes( 'href' ) : null,
				row.find( '.locations-edit-menu-link a .screen-reader-text' ).exists() ? row.find( '.locations-edit-menu-link a' ).text() : null,
				row.find( '.locations-add-menu-link a' ).attributes( 'href' ),
				row.find( '.locations-add-menu-link a' ).text(),
			] ),
			wrapper.find( 'p.button-controls input#nav-menu-locations.button.button-primary.left[name="nav-menu-locations"]' ).element.value,
			wrapper.find( '#update-nav-menu' ).exists(),
			record.options.length,
		] ).toEqual( [
			'Your theme supports 2 menus. Select which menu appears in each location.',
			[ [ [ 'manage-column', 'column-locations' ], 'Menu Location' ], [ [ 'manage-column', 'column-menus' ], 'Assigned Menu' ] ],
			[
				[ 'locations-primary', 'Primary menu', 'menu-locations[primary]', [ [ '0', '— Select a Menu —', null ], [ '5', 'Main', 'true' ], [ '6', 'Footer links', null ] ], '5', '/wp-admin/nav-menus.php?action=edit&menu=5', 'Edit Edit selected menu', '/wp-admin/nav-menus.php?action=edit&menu=0&use-location=primary', 'Use new menu' ],
				[ 'locations-footer', 'Secondary menu', 'menu-locations[footer]', [ [ '0', '— Select a Menu —', null ], [ '5', 'Main', null ], [ '6', 'Footer links', null ] ], '0', null, null, '/wp-admin/nav-menus.php?action=edit&menu=0&use-location=footer', 'Use new menu' ],
			],
			'Save Changes',
			false,
			0,
		] );
	} );

	test( 'a changed location warns on leaving', async () => {
		const record = host();
		const wrapper = await mountMenus( locationsData(), record );
		await select( wrapper, 'footer' ).setValue( '6' );
		expect( record.leave.at( -1 ) ).toBe( 'The changes you made will be lost if you navigate away from this page.' );
	} );
} );

describe( 'links', () => {
	test( 'Edit shows only while the original menu is selected', async () => {
		const wrapper = await mountMenus( locationsData() );
		await select( wrapper, 'primary' ).setValue( '6' );
		const other = editLink( wrapper, 'primary' ).style.display;
		await select( wrapper, 'primary' ).setValue( '5' );
		expect( [ other, editLink( wrapper, 'primary' ).style.display ] ).toEqual( [ 'none', '' ] );
	} );
} );

describe( 'save', () => {
	test( 'Save Changes posts every location\'s menu and shows the answer\'s page and notice', async () => {
		const saved = locationsData();
		saved.locationsTable.rows[ 1 ].assigned = 6;
		saved.locationsTable.rows[ 1 ].editPath = 'nav-menus.php?action=edit&menu=6';
		api.respondWith( async () => ( { notices: [ { type: 'success', markup: 'Menu locations updated.' } ], page: saved } ) );
		const record = host();
		const wrapper = await mountMenus( locationsData(), record );
		await select( wrapper, 'footer' ).setValue( '6' );
		await wrapper.find( '#menu-locations-wrap form' ).trigger( 'submit' );
		await settle();
		expect( [
			api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ),
			wrapper.find( '#message.notice.updated' ).text(),
			record.spoken.at( -1 ),
			select( wrapper, 'footer' ).element.value,
			editLink( wrapper, 'footer' ) !== null,
			record.leave.at( -1 ),
		] ).toEqual( [
			[ [ 'POST', ROUTE, { locations: { primary: 5, footer: 6 } } ] ],
			'Menu locations updated.Dismiss this notice.',
			'Menu locations updated.',
			'6',
			true,
			null,
		] );
	} );

	test( 'a failed answer: said, the selections kept', async () => {
		api.respondWith( async () => {
			throw apiError( 'Fixture failure.' );
		} );
		const record = host();
		const wrapper = await mountMenus( locationsData(), record );
		await select( wrapper, 'primary' ).setValue( '0' );
		await wrapper.find( '#nav-menu-locations' ).trigger( 'click' );
		await settle();
		expect( [ record.notices.map( ( notice ) => notice.message ), select( wrapper, 'primary' ).element.value ] ).toEqual( [ [ 'Fixture failure.' ], '0' ] );
	} );
} );

describe( 'a failed answer', () => {
	test( 'after_menu_locations_table: its output shows, its script runs', async () => {
		const wrapper = await mountMenus( locationsData( { locationsTable: { ...locationsData().locationsTable, afterHtml: '<p class="fixture-after">After</p><script>window.__afterRan = 1;</script>' } } ) );
		await settle();
		expect( [ wrapper.find( '.fixture-after' ).text(), window.__afterRan ] ).toEqual( [ 'After', 1 ] );
	} );
} );
