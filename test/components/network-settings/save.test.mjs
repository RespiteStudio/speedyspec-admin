/** @jest-environment jsdom */
// Network Settings' save (network/settings.php:74-89, F2): every field shown is posted to the
// data's saveRoute, as classic posts the whole form; checkboxes as booleans, the menus as an object
// of the checked ones; the answer's notice; a failed answer keeps the typed values; values are text.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { checkedMenus, classicFields, menusValue, settingsOf, withMenu } from '../../../site/components/core/network-settings/fields.js';
import { SAVE_ROUTE, apiError, baseSections, host, loadContracts, menuSection, mountSettings, settingsData, settle, unchangedBody } from './data.mjs';

const bodyClass = document.body.className;
const posts = () => api.calls.filter( ( call ) => call.method === 'POST' );

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

/** The answer of a save: the page data again, with "Settings saved.". */
const savedAnswer = ( data = settingsData() ) => ( { ...data, notices: [ { type: 'success', message: 'Settings saved.', code: 'settings_updated' } ] } );

test( 'posts every field: an unchanged form sends all of them to the data\'s saveRoute, menus as {}', async () => {
	const record = host();
	api.respondWith( async () => savedAnswer() );
	const wrapper = await mountSettings( settingsData(), record );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [ { method: 'POST', route: SAVE_ROUTE, payload: unchangedBody() } ] );
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'success', 'Settings saved.' ] ] );
} );

test( 'posts every field: each control\'s new value, checkboxes as booleans, the checked menus', async () => {
	api.respondWith( async () => savedAnswer() );
	const wrapper = await mountSettings();
	await wrapper.find( 'input#site_name' ).setValue( 'Renamed' );
	await wrapper.find( 'input#registration3' ).setValue( true );
	await wrapper.find( 'input#registrationnotification' ).setValue( false );
	await wrapper.find( 'input#add_new_users' ).setValue( true );
	await wrapper.find( 'input#illegal_names' ).setValue( 'www foo' );
	await wrapper.find( 'textarea#banned_email_domains' ).setValue( 'spam.example\nbad.example' );
	await wrapper.find( 'textarea#first_post' ).setValue( 'Hello' );
	await wrapper.find( 'input#upload_space_check_disabled' ).setValue( false );
	await wrapper.find( 'input#blog_upload_space' ).setValue( '50' );
	await wrapper.find( 'input#upload_filetypes' ).setValue( 'jpg png' );
	await wrapper.find( 'input#fileupload_maxk' ).setValue( '900' );
	await wrapper.find( 'input[name="menu_items[plugins]"]' ).setValue( true );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts()[ 0 ].payload ).toEqual( {
		...unchangedBody(),
		site_name: 'Renamed',
		registration: 'blog',
		registrationnotification: false,
		add_new_users: true,
		illegal_names: 'www foo',
		banned_email_domains: 'spam.example\nbad.example',
		first_post: 'Hello',
		upload_space_check_disabled: false,
		blog_upload_space: '50',
		upload_filetypes: 'jpg png',
		fileupload_maxk: '900',
		menu_items: { plugins: true },
	} );
} );

test( 'a save that changes one field still sends every checkbox (and every other field)', async () => {
	api.respondWith( async () => savedAnswer() );
	const wrapper = await mountSettings( settingsData( { sections: [ ...baseSections( { values: { registrationnotification: false, add_new_users: true, upload_space_check_disabled: false } } ), menuSection( [ 'plugins' ] ) ] } ) );
	await wrapper.find( 'input#site_name' ).setValue( 'Only the title' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	const [ { payload } ] = posts();
	expect( Object.keys( payload ).sort() ).toEqual( Object.keys( unchangedBody() ).sort() );
	expect( payload ).toMatchObject( { site_name: 'Only the title', registrationnotification: false, add_new_users: true, upload_space_check_disabled: false, menu_items: { plugins: true } } );
} );

test( 'posts every field: the answer\'s settings are shown; a second submit while one is on its way sends nothing', async () => {
	let release;
	api.respondWith( () => new Promise( ( resolve ) => {
		release = resolve;
	} ) );
	const wrapper = await mountSettings();
	await wrapper.find( 'input#site_name' ).setValue( 'Stored' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toHaveLength( 1 );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeDefined();
	release( savedAnswer( settingsData( { sections: [ ...baseSections( { values: { site_name: 'Stored by WordPress' } } ), menuSection() ] } ) ) );
	await settle();
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( 'Stored by WordPress' );
	expect( wrapper.find( 'input#submit' ).attributes( 'disabled' ) ).toBeUndefined();
} );

test( 'a failed answer says WordPress\'s message and keeps the typed values', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure of network/settings.' );
	} );
	const wrapper = await mountSettings( settingsData(), record );
	await wrapper.find( 'input#site_name' ).setValue( 'Typed title' );
	await wrapper.find( 'input#add_new_users' ).setValue( true );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure of network/settings.' ] ] );
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( 'Typed title' );
	expect( wrapper.find( 'input#add_new_users' ).element.checked ).toBe( true );
} );

test( 'a write error with the fresh settings shows them read from the sections, not an empty form', async () => {
	const record = host();
	const fresh = settingsData( { sections: [ ...baseSections( { values: { site_name: 'Fresh' } } ), menuSection() ] } );
	api.respondWith( async () => {
		throw apiError( 'The write failed.', 400, 'admin_settings_errors', { errors: [ { type: 'error', message: 'The write failed.', code: 'network_settings' } ], settings: fresh } );
	} );
	const wrapper = await mountSettings( settingsData(), record );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'The write failed.' ] );
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( 'Fresh' );
	expect( wrapper.find( 'input#admin_email' ).element.value ).toBe( 'network@example.org' );
} );

test( 'values are text: stored markup in the title, first post and welcome email is posted back as the same text', async () => {
	const evil = '<img src=x onerror="window.__ran=1"> {{ 7 * 7 }}';
	api.respondWith( async () => savedAnswer() );
	const wrapper = await mountSettings( settingsData( { sections: [ ...baseSections( { values: { site_name: evil, first_post: evil, welcome_email: evil } } ), menuSection() ] } ) );
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( evil );
	expect( wrapper.find( 'form img' ).exists() ).toBe( false );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts()[ 0 ].payload ).toMatchObject( { site_name: evil, first_post: evil, welcome_email: evil } );
	expect( window.__ran ).toBeUndefined();
} );

test( 'fields: settingsOf() reads the rows (and the nested number) to the top level; classicFields() sends the checked menus only', () => {
	const settings = settingsOf( settingsData( { sections: [ ...baseSections(), menuSection( [ 'plugins', 'unknown' ] ) ], menuItems: [ { key: 'plugins', label: 'Plugins' }, { key: 'detached', label: 'Fixture menu' } ] } ) );
	expect( settings.blog_upload_space ).toBe( '100' );
	expect( settings.upload_space_check_disabled ).toBe( true );
	// The menus are held as one string of the checked keys WordPress offers, so equal menus compare equal.
	expect( checkedMenus( settings.menu_items ) ).toEqual( [ 'plugins' ] );
	expect( withMenu( withMenu( settings.menu_items, 'detached', true ), 'detached', false ) ).toBe( settings.menu_items );
	expect( withMenu( settings.menu_items, 'detached', true ) ).toBe( menusValue( [ 'plugins', 'detached' ] ) );
	expect( checkedMenus( 'not json' ) ).toEqual( [] );
	expect( settings.sections ).toHaveLength( 5 );
	expect( Object.hasOwn( settings, 'WPLANG' ) ).toBe( false );
	expect( classicFields( { menu_items: menusValue( [ 'detached' ] ), site_name: 'A' } ) ).toEqual( { site_name: 'A', menu_items: { detached: true } } );
	expect( classicFields( { menu_items: menusValue( [] ) } ) ).toEqual( { menu_items: {} } );
} );

describe( 'unsaved changes', () => {
	const dirty = ( record ) => record.dirty.at( -1 ) ?? false;

	test( 'clean on load, with the Menu section shown (a menu checked or not)', async () => {
		const record = host();
		await mountSettings( settingsData(), record );
		expect( dirty( record ) ).toBe( false );
		const checked = host();
		await mountSettings( settingsData( { sections: [ ...baseSections(), menuSection( [ 'plugins' ] ) ] } ), checked );
		expect( dirty( checked ) ).toBe( false );
	} );

	test( 'dirty after checking a menu, clean again after unchecking it', async () => {
		const record = host();
		const wrapper = await mountSettings( settingsData(), record );
		const plugins = wrapper.find( 'input[name="menu_items[plugins]"]' );
		await plugins.setValue( true );
		await settle();
		expect( dirty( record ) ).toBe( true );
		await plugins.setValue( false );
		await settle();
		expect( dirty( record ) ).toBe( false );
		expect( plugins.element.checked ).toBe( false );
	} );

	test( 'clean after a save, the menus as the answer gives them', async () => {
		const record = host();
		api.respondWith( async () => savedAnswer( settingsData( { sections: [ ...baseSections(), menuSection( [ 'plugins' ] ) ] } ) ) );
		const wrapper = await mountSettings( settingsData(), record );
		await wrapper.find( 'input[name="menu_items[plugins]"]' ).setValue( true );
		await wrapper.find( 'input#site_name' ).setValue( 'Renamed' );
		await settle();
		expect( dirty( record ) ).toBe( true );
		await wrapper.find( 'form' ).trigger( 'submit' );
		await settle();
		expect( posts()[ 0 ].payload.menu_items ).toEqual( { plugins: true } );
		expect( dirty( record ) ).toBe( false );
		expect( wrapper.find( 'input[name="menu_items[plugins]"]' ).element.checked ).toBe( true );
	} );
} );
