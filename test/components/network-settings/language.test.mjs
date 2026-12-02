/** @jest-environment jsdom */
// Network Settings' Default Language (network/settings.php:419-449) and network_settings_add_js():
// the spinner shows after Save while the chosen language is not installed, and goes with the
// answer; an installed language or English shows none. WPLANG is posted with the form.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { installs } from '../../../site/components/core/network-settings/language.js';
import { baseSections, languageData, languageSection, loadContracts, menuSection, mountSettings, settingsData, settle } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	jest.restoreAllMocks();
	resetContracts();
} );

const withLanguage = ( selected = '' ) => settingsData( { sections: [ ...baseSections(), languageSection( selected ), menuSection() ], language: languageData( selected ) } );

/** Chooses `value`, submits with the answer held, and gives the release. */
async function saveHeld( wrapper, value ) {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	await wrapper.find( 'select#WPLANG' ).setValue( value );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	return ( answer ) => release( answer );
}

test( 'spinner: after Save, while a language that is not installed is chosen; gone with the answer', async () => {
	const wrapper = await mountSettings( withLanguage() );
	expect( wrapper.find( '.language-install-spinner' ).exists() ).toBe( false );
	const release = await saveHeld( wrapper, 'fr_FR' );
	const spinner = wrapper.find( 'p.submit .language-install-spinner' );
	expect( spinner.exists() ).toBe( true );
	expect( spinner.classes() ).toEqual( expect.arrayContaining( [ 'spinner', 'is-active' ] ) );
	// After #submit, as network_settings_add_js() puts it.
	expect( spinner.element.previousElementSibling.id ).toBe( 'submit' );
	expect( api.calls[ 0 ].payload.WPLANG ).toBe( 'fr_FR' );
	release( { ...withLanguage( 'fr_FR' ), notices: [ { type: 'success', message: 'Settings saved.' } ] } );
	await settle();
	expect( wrapper.find( '.language-install-spinner' ).exists() ).toBe( false );
	expect( wrapper.find( 'select#WPLANG' ).element.value ).toBe( 'fr_FR' );
} );

test( 'spinner: none for an installed language or English (United States), which posts an empty WPLANG', async () => {
	const wrapper = await mountSettings( withLanguage( 'de_DE' ) );
	let release = await saveHeld( wrapper, 'de_DE' );
	expect( wrapper.find( '.language-install-spinner' ).exists() ).toBe( false );
	expect( api.calls[ 0 ].payload.WPLANG ).toBe( 'de_DE' );
	release( { ...withLanguage( 'de_DE' ), notices: [] } );
	await settle();
	api.reset();
	release = await saveHeld( wrapper, '' );
	expect( wrapper.find( '.language-install-spinner' ).exists() ).toBe( false );
	expect( api.calls[ 0 ].payload.WPLANG ).toBe( '' );
	release( { ...withLanguage(), notices: [] } );
	await settle();
} );

test( 'spinner: none without the Language section, and WPLANG is not posted', async () => {
	api.respondWith( async () => ( { ...settingsData(), notices: [] } ) );
	const wrapper = await mountSettings();
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( Object.hasOwn( api.calls[ 0 ].payload, 'WPLANG' ) ).toBe( false );
	expect( wrapper.find( '.language-install-spinner' ).exists() ).toBe( false );
} );

test( 'installs(): only for an option WordPress marks not installed', () => {
	expect( installs( languageData(), 'fr_FR' ) ).toBe( true );
	expect( installs( languageData(), 'de_DE' ) ).toBe( false );
	expect( installs( languageData(), '' ) ).toBe( false );
	expect( installs( languageData(), 'xx_XX' ) ).toBe( false );
	expect( installs( null, 'fr_FR' ) ).toBe( false );
} );
