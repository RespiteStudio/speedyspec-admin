/** @jest-environment jsdom */
// Saving Permalink Settings: every core field and the selection are posted at each save, as the classic form posts them
// all (the endpoint's `unshown`); the answer's notices are shown and the page re-renders from its data, the rules block
// included; a failure keeps what was typed.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { fillContracts, resetContracts } from '../../helpers/contracts-table.mjs';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { CONTRACTS, networkData, permalinkData, permalinkPage, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await fillContracts( CONTRACTS );
} );

afterEach( () => resetContracts() );

const saveCall = () => api.calls.find( ( call ) => call.method === 'POST' );

async function submit( wrapper ) {
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
}

function noticeSink() {
	const added = [];
	return { added, notices: { add: ( notice ) => {
		added.push( notice );
		return 'n' + added.length;
	} } };
}

test( 'an unchanged form posts every field and the selection', async () => {
	api.respondWith( async () => ( { ...permalinkData(), notices: [] } ) );
	const wrapper = await permalinkPage( permalinkData() );
	await submit( wrapper );
	expect( saveCall().route ).toBe( 'wp-admin/v1/settings/permalink' );
	expect( saveCall().payload ).toEqual( { selection: '/%postname%/', permalink_structure: '/%postname%/', category_base: '', tag_base: '' } );
} );

test( 'a chosen structure posts its value as the selection, and the field with it', async () => {
	api.respondWith( async () => ( { ...permalinkData(), notices: [] } ) );
	const wrapper = await permalinkPage( permalinkData() );
	await wrapper.find( '#permalink-input-numeric' ).setValue( true );
	await wrapper.find( '#category_base' ).setValue( 'topics' );
	await submit( wrapper );
	expect( saveCall().payload ).toEqual( { selection: '/archives/%post_id%', permalink_structure: '/archives/%post_id%', category_base: 'topics', tag_base: '' } );
} );

test( 'a typed structure posts custom, and the Random base when the site has it', async () => {
	api.respondWith( async () => ( { ...networkData(), notices: [] } ) );
	const wrapper = await permalinkPage( networkData() );
	await wrapper.find( '#permalink_structure' ).setValue( '/%category%/%postname%/' );
	await wrapper.find( '#wp_random_base' ).setValue( 'lucky' );
	await submit( wrapper );
	expect( saveCall().payload ).toEqual( { selection: 'custom', permalink_structure: '/%category%/%postname%/', category_base: '/topics', tag_base: '', wp_random_base: 'lucky' } );
} );

test( 'the answer\'s notices are shown', async () => {
	const sink = noticeSink();
	api.respondWith( async () => ( { ...permalinkData(), notices: [ { type: 'success', message: 'You should update your .htaccess file now.', markup: 'You should update your <code>.htaccess</code> file now.' } ] } ) );
	const wrapper = await permalinkPage( permalinkData(), { notices: sink.notices } );
	await submit( wrapper );
	expect( sink.added ).toEqual( [ { type: 'success', message: 'You should update your .htaccess file now.', markup: 'You should update your <code>.htaccess</code> file now.', dismissible: true, scope: 'page' } ] );
} );

test( 'fresh data re-renders the page: the checked structure, the field, the buttons and the rules block', async () => {
	const fresh = permalinkData( {
		selection: '/%year%/%monthnum%/%postname%/',
		permalink_structure: '/%year%/%monthnum%/%postname%/',
		checked: 'month-name',
		custom: { value: '/%year%/%monthnum%/%postname%/', urlBase: 'http://example.org' },
		category_base: '/topics',
		rules: { kind: 'htaccess', rules: '# BEGIN WordPress\n' },
	} );
	api.respondWith( async () => ( { ...fresh, notices: [ { type: 'success', message: 'Permalink structure updated.' } ] } ) );
	const wrapper = await permalinkPage( permalinkData() );
	expect( wrapper.find( '#rules' ).exists() ).toBe( false );
	await wrapper.find( '#permalink-input-month-name' ).setValue( true );
	await wrapper.find( '#category_base' ).setValue( '#topics' );
	await submit( wrapper );
	expect( wrapper.find( '#permalink-input-month-name' ).element.checked ).toBe( true );
	expect( wrapper.find( '#permalink_structure' ).element.value ).toBe( '/%year%/%monthnum%/%postname%/' );
	expect( wrapper.find( '#category_base' ).element.value ).toBe( '/topics' );
	const year = wrapper.findAll( '.available-structure-tags button' ).find( ( found ) => found.text() === '%year%' );
	expect( year.classes() ).toContain( 'active' );
	expect( wrapper.find( '#rules' ).element.value ).toBe( '# BEGIN WordPress\n' );
} );

test( 'an error keeps the input and shows its message', async () => {
	const sink = noticeSink();
	api.respondWith( async () => {
		throw Object.assign( new Error( 'The server failed.' ), { code: 'internal_server_error', status: 500 } );
	} );
	const wrapper = await permalinkPage( permalinkData(), { notices: sink.notices } );
	await wrapper.find( '#permalink_structure' ).setValue( '/%author%/%postname%/' );
	await wrapper.find( '#tag_base' ).setValue( 'labels' );
	await submit( wrapper );
	expect( wrapper.find( '#permalink_structure' ).element.value ).toBe( '/%author%/%postname%/' );
	expect( wrapper.find( '#custom_selection' ).element.checked ).toBe( true );
	expect( wrapper.find( '#tag_base' ).element.value ).toBe( 'labels' );
	expect( sink.added.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'The server failed.' ] ] );
} );

test( 'a plugin\'s error answers the stored settings: they are shown with the error, without the success message', async () => {
	const sink = noticeSink();
	const stored = permalinkData( { selection: 'custom', checked: 'custom', permalink_structure: '/%author%/%postname%/', custom: { value: '/%author%/%postname%/', urlBase: 'http://example.org' } } );
	api.respondWith( async () => {
		throw Object.assign( new Error( 'Acme says no.' ), { code: 'admin_settings_errors', status: 400, data: { errors: [ { setting: 'acme', code: 'acme', message: 'Acme says no.', type: 'error', field: null } ], settings: stored } } );
	} );
	const wrapper = await permalinkPage( permalinkData(), { notices: sink.notices } );
	await wrapper.find( '#permalink_structure' ).setValue( '/%author%/%postname%/' );
	await submit( wrapper );
	expect( wrapper.find( '#permalink_structure' ).element.value ).toBe( '/%author%/%postname%/' );
	expect( wrapper.find( '#custom_selection' ).element.checked ).toBe( true );
	expect( sink.added.map( ( notice ) => notice.message ) ).toEqual( [ 'Acme says no.' ] );
} );
