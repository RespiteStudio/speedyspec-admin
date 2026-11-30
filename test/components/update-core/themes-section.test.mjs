/** @jest-environment jsdom */
// The Themes section of WordPress Updates (list_theme_updates()): the heading with its count, the
// intro and the child themes note, the form with `#upgrade-themes` and `#upgrade-themes-2`, the
// table with `#themes-select-all` and `-2`, one row per update with its checkbox (none for an
// incompatible update), screenshot, name and texts; without updates, the empty text.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { labels, loadContracts, mountUpdateCore, themeRow, themesSection, updateCoreData } from './data.mjs';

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

const mountThemes = ( section ) => mountUpdateCore( updateCoreData( { core: null, themes: section, labels: labels() } ) );
const sectionOf = ( wrapper ) => wrapper.find( '.wp-admin-update-core-themes' );

test( 'the heading with its count, the intro, the child themes note, then the form with its buttons and table', async () => {
	const wrapper = await mountThemes( themesSection() );
	const section = sectionOf( wrapper );
	expect( section.find( 'h2' ).text() ).toBe( 'Themes (1)' );
	expect( section.findAll( ':scope > p' ).map( ( p ) => p.text() ) ).toEqual( [
		'The following themes have new versions available. Check the ones you want to update and then click “Update Themes”.',
		'Please Note: Any customizations you have made to theme files will be lost. Please consider using child themes for modifications.',
	] );
	expect( section.find( ':scope > p strong' ).text() ).toBe( 'Please Note:' );
	const form = section.find( 'form.upgrade[name="upgrade-themes"]' );
	expect( [ form.find( '#upgrade-themes' ).element.value, form.find( '#upgrade-themes-2' ).element.value ] ).toEqual( [ 'Update Themes', 'Update Themes' ] );
	expect( form.find( 'table#update-themes-table.widefat.updates-table' ).exists() ).toBe( true );
	expect( [ form.find( 'thead #themes-select-all' ).exists(), form.find( 'tfoot #themes-select-all-2' ).exists() ] ).toEqual( [ true, true ] );
} );

test( 'a row: the checkbox with the stylesheet as its value, the screenshot, the name and the texts', async () => {
	const wrapper = await mountThemes( themesSection() );
	const row = wrapper.find( '#update-themes-table tbody.plugins tr' );
	const checkbox = row.find( 'input[name="checked[]"]' );
	expect( [ checkbox.attributes( 'id' ), checkbox.element.value ] ).toEqual( [ themeRow().checkboxId, 'e2e-test-theme' ] );
	expect( row.find( '.screen-reader-text' ).text() ).toBe( 'Select E2E Test Theme' );
	expect( row.find( 'img.updates-table-screenshot' ).attributes() ).toMatchObject( { src: themeRow().screenshot, width: '85', height: '64', alt: '' } );
	expect( row.find( 'td.plugin-title strong' ).text() ).toBe( 'E2E Test Theme' );
	expect( row.find( 'td.plugin-title > p' ).text().replace( /\s+/g, ' ' ).trim() ).toBe( 'E2E Test Theme You have version 1.0 installed. Update to 2.0.' );
	// Themes have no details link on this screen.
	expect( row.find( 'a.open-plugin-details-modal' ).exists() ).toBe( false );
} );

test( 'an incompatible update has no checkbox, and its texts follow a line break', async () => {
	const row = themeRow( 'e2e-test-theme', { checkbox: false, lines: [ 'This update does not work with your version of WordPress.&nbsp;<a href="http://localhost:8911/wp-admin/update-core.php">Please update WordPress</a>.' ] } );
	const wrapper = await mountThemes( themesSection( [ row ] ) );
	const tr = wrapper.find( '#update-themes-table tbody tr' );
	expect( tr.find( 'input' ).exists() ).toBe( false );
	expect( tr.find( 'td.plugin-title br' ).exists() ).toBe( true );
	expect( tr.find( 'td.plugin-title a' ).text() ).toBe( 'Please update WordPress' );
} );

test( 'empty: the heading and Your themes are all up to date.', async () => {
	const wrapper = await mountThemes( themesSection( [] ) );
	const section = sectionOf( wrapper );
	expect( [ section.find( 'h2' ).text(), section.find( 'h2 + p' ).text(), section.find( 'form' ).exists() ] ).toEqual( [ 'Themes', 'Your themes are all up to date.', false ] );
} );
