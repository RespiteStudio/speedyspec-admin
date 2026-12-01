/** @jest-environment jsdom */
// "View version … details." on a plugin row of WordPress Updates opens the plugin information
// dialog (core/plugin-information) on its Changelog section, as classic's Thickbox link does
// (`plugin-install.php?tab=plugin-information&plugin=…&section=changelog`); closing it gives the
// focus back to the link. Its Update Now runs that plugin's update on the page.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { E2E_FILE, labels, loadContracts, mountUpdateCore, pluginAnswer, pluginsSection, request, settle, updateCoreData } from './data.mjs';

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

const information = ( button = null ) => ( {
	name: 'E2E Test Plugin',
	banners: {},
	sections: [ { name: 'description', title: 'Description', html: '<p>D</p>' }, { name: 'changelog', title: 'Changelog', html: '<p>Fixture release.</p>' } ],
	facts: {},
	rating: null,
	notices: [],
	button,
} );
const INFO = 'wp-admin/v1/plugins/information';

test( 'the details link opens the information dialog on the changelog, and closing it gives the focus back to the link', async () => {
	api.respondWith( async () => information() );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, plugins: pluginsSection(), labels: labels() } ) );
	const link = wrapper.find( 'a.open-plugin-details-modal' );
	link.element.focus();
	await link.trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'GET', route: INFO, payload: { slug: 'e2e-test-plugin', section: 'changelog' } } ] );
	expect( wrapper.find( '#plugin-information-tabs a.current' ).text() ).toBe( 'Changelog' );
	expect( wrapper.find( '#section-changelog' ).text() ).toBe( 'Fixture release.' );
	await wrapper.find( 'button.plugin-information-close' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( 'dialog#plugin-information' ).exists() ).toBe( false );
	expect( document.activeElement ).toBe( link.element );
} );

test( 'the dialog\'s Update Now closes it and runs that plugin\'s update on the page', async () => {
	const button = { action: 'update', label: 'Update Now', disabled: false, file: E2E_FILE, request: request( 'plugins/update', { plugin: E2E_FILE, screen: 'plugin-install' } ) };
	api.respondWith( async ( method, route ) => ( route === INFO ? information( button ) : pluginAnswer() ) );
	const wrapper = await mountUpdateCore( updateCoreData( { core: null, plugins: pluginsSection(), labels: labels() } ) );
	await wrapper.find( 'a.open-plugin-details-modal' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#plugin-information-footer button' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( 'dialog#plugin-information' ).exists() ).toBe( false );
	// The row's own request (the update-core screen), not the dialog's.
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/update', payload: { plugin: E2E_FILE, screen: 'update-core' } } ] );
	expect( wrapper.find( '.wp-admin-update-run' ).text() ).toContain( 'E2E Test Plugin updated successfully.' );
} );
