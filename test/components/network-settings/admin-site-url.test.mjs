/** @jest-environment jsdom */
// Network Settings' Admin Address (URL): on a network the detached admin's address is a network
// setting. WordPress gives the row as a `url` field after the network admin email; the page shows
// it as a url input and sends it with the rest of the form.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { SAVE_ROUTE, baseSections, field, host, loadContracts, mountSettings, settingsData, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.innerHTML = '';
	jest.restoreAllMocks();
	resetContracts();
} );

const adminField = () => field( { name: 'admin_site_url', id: 'admin_site_url', label: 'Admin Address (URL)', type: 'url', value: 'http://localhost:8892', description: 'Enter the address of the WordPress admin.' } );

/** The sections with the Admin Address row after the network admin email. */
const sectionsWithAdmin = () => {
	const sections = baseSections();
	sections[ 0 ] = { ...sections[ 0 ], fields: [ ...sections[ 0 ].fields, adminField() ] };
	return sections;
};

test( 'a url field shows as a url input with its value, label and description', async () => {
	const wrapper = await mountSettings( settingsData( { sections: sectionsWithAdmin() } ), host() );
	const input = wrapper.find( 'input#admin_site_url' );
	expect( input.exists() ).toBe( true );
	expect( input.attributes( 'type' ) ).toBe( 'url' );
	expect( input.attributes( 'name' ) ).toBe( 'admin_site_url' );
	expect( input.element.value ).toBe( 'http://localhost:8892' );
	expect( wrapper.find( 'label[for="admin_site_url"]' ).text() ).toBe( 'Admin Address (URL)' );
	expect( wrapper.text() ).toContain( 'Enter the address of the WordPress admin.' );
} );

test( 'the Admin Address is sent with the form', async () => {
	api.respondWith( async () => ( { ...settingsData( { sections: sectionsWithAdmin() } ), notices: [] } ) );
	const wrapper = await mountSettings( settingsData( { sections: sectionsWithAdmin() } ), host() );
	await wrapper.find( 'input#admin_site_url' ).setValue( 'https://admin.example.org' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	const post = api.calls.find( ( call ) => call.method === 'POST' );
	expect( post.route ).toBe( SAVE_ROUTE );
	expect( post.payload.admin_site_url ).toBe( 'https://admin.example.org' );
} );
