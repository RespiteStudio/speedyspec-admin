/** @jest-environment jsdom */
// Details of an importer not installed: the plugin information dialog (core/plugin-information) on
// the row's slug, as classic's Thickbox opens plugin-install.php?tab=plugin-information&from=import;
// closed, the focus returns to Details; its footer Install Now runs the row's install.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { information } from '../plugin-information/data.mjs';
import { importData, installAnswer, installRow, loadContracts, mountImport, rowAt, settle } from './data.mjs';

const INFORMATION = 'wp-admin/v1/plugins/information';
const INSTALL = 'wp-admin/v1/plugins/install';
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
	jest.restoreAllMocks();
	resetContracts();
} );

const details = ( wrapper ) => rowAt( wrapper, 0 ).find( 'a.open-plugin-details-modal' );
const detachedInformation = ( over = {} ) => information( { slug: 'detached-importer', name: 'Detached Importer', ...over } );

async function openDetails() {
	api.respondWith( async ( method, route ) => ( route === INFORMATION ? detachedInformation() : installAnswer() ) );
	const wrapper = await mountImport( importData( { importers: [ installRow() ] } ) );
	details( wrapper ).element.focus();
	await details( wrapper ).trigger( 'click' );
	await settle();
	return wrapper;
}

test( 'Details opens the plugin information dialog on the row\'s slug', async () => {
	const wrapper = await openDetails();
	expect( [ wrapper.find( 'dialog#plugin-information' ).exists(), api.calls[ 0 ], wrapper.find( '#plugin-information-name' ).text() ] ).toEqual( [
		true, { method: 'GET', route: INFORMATION, payload: { slug: 'detached-importer', section: 'description' } }, 'Detached Importer',
	] );
} );

test( 'Close removes the dialog and the focus returns to Details', async () => {
	const wrapper = await openDetails();
	await wrapper.find( '#plugin-information .plugin-information-close' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.find( 'dialog#plugin-information' ).exists(), document.activeElement === details( wrapper ).element ] ).toEqual( [ false, true ] );
} );

test( 'the footer\'s Install Now installs through the row\'s request, and the row shows Run Importer', async () => {
	const wrapper = await openDetails();
	await wrapper.find( '#plugin-information-footer #plugin_install_from_iframe' ).trigger( 'click' );
	await settle();
	expect( [ api.calls.filter( ( call ) => call.route === INSTALL ).map( ( call ) => call.payload ), rowAt( wrapper, 0 ).find( 'span.importer-action a' ).text() ] ).toEqual( [ [ { slug: 'detached-importer', screen: 'import' } ], 'Run Importer' ] );
} );
