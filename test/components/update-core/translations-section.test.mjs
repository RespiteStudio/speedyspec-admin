/** @jest-environment jsdom */
// The Translations section of WordPress Updates (list_translation_updates()): the heading with its
// count, then the form holding the two intro sentences, the top button, the table with
// `#translations-select-all` and `-2`, one row per translation update with its hidden
// `translations[]` field and its checkbox, checked unless deferred, and the bottom button; without
// updates (on a localized site), the empty text.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { TRANSLATIONS_INTRO, labels, loadContracts, mountUpdateCore, translationRow, translationsSection, updateCoreData } from './data.mjs';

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

const mountTranslations = ( section ) => mountUpdateCore( updateCoreData( { core: null, translations: section, labels: labels() } ) );
const sectionOf = ( wrapper ) => wrapper.find( '.wp-admin-update-core-translations' );
const decoded = ( markup ) => markup.replace( '&#8220;', '“' ).replace( '&#8221;', '”' );

test( 'the heading with its count, and the form with the intro, the buttons and the table with its select-all', async () => {
	const wrapper = await mountTranslations( translationsSection() );
	const section = sectionOf( wrapper );
	expect( section.find( 'h2' ).text() ).toBe( 'Translations (2)' );
	const form = section.find( 'h2 + form.upgrade[name="upgrade-translations"]' );
	expect( form.findAll( ':scope > p' ).map( ( p ) => p.text() ) ).toEqual( [ ...TRANSLATIONS_INTRO.map( decoded ), '', '' ] );
	expect( [ form.find( '#upgrade-translations' ).element.value, form.find( '#upgrade-translations-2' ).element.value ] ).toEqual( [ 'Update Translations', 'Update Translations' ] );
	expect( form.find( 'table#update-translations-table.widefat.updates-table' ).exists() ).toBe( true );
	expect( [ form.find( 'thead #translations-select-all' ).exists(), form.find( 'tfoot #translations-select-all-2' ).exists() ] ).toEqual( [ true, true ] );
} );

test( 'two rows, both checked: each with its hidden translations[] field, its checkbox, its label and its text', async () => {
	const wrapper = await mountTranslations( translationsSection() );
	const rows = wrapper.findAll( '#update-translations-table tbody.plugins tr' );
	expect( rows.map( ( row ) => [
		row.find( 'input[type="hidden"][name="translations[]"]' ).element.value,
		row.find( 'input[type="checkbox"][name="checked[]"]' ).attributes( 'id' ),
		row.find( 'input[type="checkbox"][name="checked[]"]' ).element.checked,
		row.find( '.screen-reader-text' ).text(),
		row.find( 'td.plugin-title > p' ).text().replace( /\s+/g, ' ' ).trim(),
	] ) ).toEqual( [ 'de_DE', 'fr_FR' ].map( ( locale ) => {
		const item = translationRow( locale );
		return [ item.id, item.checkboxId, true, item.selectLabel, 'Detached Admin Fixture ' + item.markup ];
	} ) );
	expect( wrapper.find( '#translations-select-all' ).element.checked ).toBe( true );
} );

test( 'a deferred row is unchecked and shows the deferral note; the select-all is unchecked', async () => {
	const deferred = translationRow( 'fr_FR', { checked: false, deferred: true, markup: 'Français translation is available for version 1.0. This translation update will remain available until you select it.' } );
	const wrapper = await mountTranslations( translationsSection( [ translationRow( 'de_DE' ), deferred ] ) );
	const rows = wrapper.findAll( '#update-translations-table tbody tr' );
	expect( rows.map( ( row ) => row.find( 'input[name="checked[]"]' ).element.checked ) ).toEqual( [ true, false ] );
	expect( rows[ 1 ].find( 'td.plugin-title' ).text() ).toContain( 'This translation update will remain available until you select it.' );
	expect( wrapper.find( '#translations-select-all' ).element.checked ).toBe( false );
} );

test( 'a translation name with markup is text', async () => {
	const wrapper = await mountTranslations( translationsSection( [ translationRow( 'de_DE', { name: '<img src=x onerror="window.__ran=1">Fixture' } ) ] ) );
	expect( wrapper.find( 'td.plugin-title strong' ).text() ).toBe( '<img src=x onerror="window.__ran=1">Fixture' );
	expect( wrapper.find( 'td.plugin-title img' ).exists() ).toBe( false );
} );

test( 'empty: the heading and Your translations are all up to date.', async () => {
	const wrapper = await mountTranslations( translationsSection( [] ) );
	const section = sectionOf( wrapper );
	expect( [ section.find( 'h2' ).text(), section.find( 'h2 + p' ).text(), section.find( 'form' ).exists() ] ).toEqual( [ 'Translations', 'Your translations are all up to date.', false ] );
} );

test( 'on an en_US site without translation updates there is no section (WordPress gives none)', async () => {
	const wrapper = await mountTranslations( null );
	expect( sectionOf( wrapper ).exists() ).toBe( false );
} );
