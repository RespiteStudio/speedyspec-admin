/** @jest-environment jsdom */
// Enable, Disable and the bulk actions on Edit Site's Themes tab: a row's Enable and Disable post
// the request WordPress gives (`network/sites/{id}/themes/status`); common.js's two checks; the
// bulk actions post `bulkRequest` with the checked themes and the list; each answer is followed,
// and a failure is WordPress's message in a page notice.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { bulkBody } from '../../../site/components/core/site-themes.js';
import { BULK, ID, STATUS, apiError, host, loadContracts, mountSiteThemes, row, settle, themeRow, themesData } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

async function check( wrapper, ...ids ) {
	for ( const id of ids ) {
		await themeRow( wrapper, id ).find( 'input[name="checked[]"]' ).trigger( 'click' );
	}
}

async function apply( wrapper, action, which = 'top' ) {
	await wrapper.find( '#bulk-action-selector-' + which ).setValue( action );
	await wrapper.find( which === 'top' ? '#doaction' : '#doaction2' ).trigger( 'click' );
	await settle();
}

test( 'enable: a row\'s Enable posts the status request WordPress gives, with the list, and follows the answer', async () => {
	const record = host();
	const list = { theme_status: 'disabled', s: 'detached' };
	api.respondWith( async () => ( { redirect: `network/site-themes.php?id=${ ID }&theme_status=disabled&s=detached&enabled=1`, location: null } ) );
	const wrapper = await mountSiteThemes( themesData( { query: list, items: [ row( 'gamma', { list } ) ] } ), record );
	await themeRow( wrapper, 'gamma' ).find( '.row-actions span.enable a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + STATUS, payload: { stylesheet: 'gamma', action: 'enable', list } } ] );
	expect( record.followed ).toEqual( [ { redirect: `network/site-themes.php?id=${ ID }&theme_status=disabled&s=detached&enabled=1`, location: null } ] );
} );

test( 'enable: a row\'s Disable posts its request and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: `network/site-themes.php?id=${ ID }&disabled=1`, location: null } ) );
	const wrapper = await mountSiteThemes( themesData(), record );
	await themeRow( wrapper, 'alpha' ).find( '.row-actions span.disable a' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => [ call.route, call.payload.action, call.payload.stylesheet ] ) ).toEqual( [ [ 'wp-admin/v1/' + STATUS, 'disable', 'alpha' ] ] );
	expect( record.followed ).toHaveLength( 1 );
} );

test( 'enable: common.js\'s checks: no action, then no row checked, say their texts and nothing is posted', async () => {
	const record = host();
	const wrapper = await mountSiteThemes( themesData(), record );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	await apply( wrapper, 'enable-selected' );
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Please select a bulk action to perform.', 'Please select at least one item to perform this action on.' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'enable: bulk Enable posts the bulk route WordPress gives with the checked themes and the list, from either control, and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: `network/site-themes.php?id=${ ID }&theme_status=disabled&enabled=2`, location: null } ) );
	const wrapper = await mountSiteThemes( themesData( { query: { theme_status: 'disabled' } } ), record );
	await check( wrapper, 'gamma', 'beta' );
	await apply( wrapper, 'enable-selected', 'bottom' );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + BULK, payload: { action: 'enable-selected', themes: [ 'beta', 'gamma' ], list: { theme_status: 'disabled' } } } ] );
	expect( record.followed ).toEqual( [ { redirect: `network/site-themes.php?id=${ ID }&theme_status=disabled&enabled=2`, location: null } ] );
} );

test( 'enable: bulk Disable and a plugin\'s bulk action post the same route', async () => {
	api.respondWith( async () => ( { redirect: `network/site-themes.php?id=${ ID }&detached-fixture=done`, location: null } ) );
	const wrapper = await mountSiteThemes( themesData( { bulkActions: [ ...themesData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) );
	await check( wrapper, 'alpha' );
	await apply( wrapper, 'disable-selected' );
	await check( wrapper, 'beta' );
	await apply( wrapper, 'detached_fixture' );
	expect( api.calls.map( ( call ) => [ call.route, call.payload.action, call.payload.themes ] ) ).toEqual( [
		[ 'wp-admin/v1/' + BULK, 'disable-selected', [ 'alpha' ] ],
		[ 'wp-admin/v1/' + BULK, 'detached_fixture', [ 'alpha', 'beta' ] ],
	] );
} );

test( 'enable: a failed write is WordPress\'s message in a page notice; nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure of POST.' );
	} );
	const wrapper = await mountSiteThemes( themesData(), record );
	await themeRow( wrapper, 'gamma' ).find( '.row-actions span.enable a' ).trigger( 'click' );
	await settle();
	await check( wrapper, 'beta' );
	await apply( wrapper, 'enable-selected' );
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure of POST.' ], [ 'error', 'Fixture failure of POST.' ] ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'enable: bulkBody keeps the table\'s order and only rows shown', () => {
	expect( bulkBody( 'enable-selected', [ { id: 'a' }, { id: 'b' }, { id: 'c' } ], [ 'c', 'x', 'a' ], { s: 'q' } ) ).toEqual( { action: 'enable-selected', themes: [ 'a', 'c' ], list: { s: 'q' } } );
	expect( bulkBody( 'x', [], [], null ) ).toEqual( { action: 'x', themes: [], list: {} } );
} );
