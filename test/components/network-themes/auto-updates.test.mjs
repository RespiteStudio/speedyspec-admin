/** @jest-environment jsdom */
// The Automatic Updates column of the network Themes list, as column_autoupdates() prints it and as
// updates.js changes it on `themes-network`: the toggle posts its request (`themes/auto-updates`
// with `context=network`) and shows the answer, with the views' counts; a cell a plugin filtered;
// a theme that cannot be toggled; and the bulk Enable and Disable Auto-updates, which WordPress runs.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { AUTO, BULK, apiError, autoUpdate, host, loadContracts, mountThemes, row, settle, themeRow, themesData } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

const cellOf = ( wrapper, id ) => themeRow( wrapper, id ).find( 'td.column-auto-updates' );

test( 'toggle: Enabling... while it runs, then the answer\'s text, the next update shown, the views\' counts and the speech', async () => {
	const record = host();
	let finish;
	api.respondWith( () => new Promise( ( resolve ) => {
		finish = resolve;
	} ) );
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { autoUpdate: autoUpdate( 'beta', false, { nextUpdate: 'Automatic update scheduled in 2 hours.' } ) } ) ] } ), record );
	const toggle = cellOf( wrapper, 'beta' ).find( 'a.toggle-auto-update' );
	expect( toggle.attributes( 'data-wp-action' ) ).toBe( 'enable' );
	expect( cellOf( wrapper, 'beta' ).find( '.auto-update-time' ).classes() ).toContain( 'hidden' );
	await toggle.trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + AUTO, payload: { stylesheet: 'beta', state: 'enable' } } ] );
	expect( toggle.find( '.label' ).text() ).toBe( 'Enabling...' );
	expect( toggle.find( '.dashicons-update' ).classes() ).not.toContain( 'hidden' );
	finish( { enabled: true, text: 'Disable auto-updates', nextUpdate: 'Automatic update scheduled in 2 hours.', nextUpdateShown: true } );
	await settle();
	expect( toggle.find( '.label' ).text() ).toBe( 'Disable auto-updates' );
	expect( toggle.attributes( 'data-wp-action' ) ).toBe( 'disable' );
	expect( cellOf( wrapper, 'beta' ).find( '.auto-update-time' ).classes() ).not.toContain( 'hidden' );
	expect( wrapper.find( 'ul.subsubsub li.auto-update-enabled a' ).text() ).toBe( 'Auto-updates Enabled (1)' );
	expect( wrapper.find( 'ul.subsubsub li.auto-update-disabled a' ).text() ).toBe( 'Auto-updates Disabled (2)' );
	expect( record.spoken ).toEqual( [ 'Auto-updates enabled' ] );
} );

test( 'toggle: the next click sends the other state', async () => {
	api.respondWith( async ( method, route, payload ) => ( { enabled: payload.state === 'enable', text: payload.state === 'enable' ? 'Disable auto-updates' : 'Enable auto-updates', nextUpdate: null, nextUpdateShown: false } ) );
	const wrapper = await mountThemes();
	const toggle = cellOf( wrapper, 'beta' ).find( 'a.toggle-auto-update' );
	await toggle.trigger( 'click' );
	await settle();
	await toggle.trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload.state ) ).toEqual( [ 'enable', 'disable' ] );
	expect( toggle.find( '.label' ).text() ).toBe( 'Enable auto-updates' );
} );

test( 'toggle: a failed answer shows WordPress\'s message in the cell\'s notice and keeps the toggle', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to modify themes.', 403, 'auto_updates_forbidden' );
	} );
	const wrapper = await mountThemes( themesData(), record );
	await cellOf( wrapper, 'beta' ).find( 'a.toggle-auto-update' ).trigger( 'click' );
	await settle();
	const notice = cellOf( wrapper, 'beta' ).find( '.notice.notice-error.notice-alt.inline' );
	expect( notice.classes() ).not.toContain( 'hidden' );
	expect( notice.find( 'p' ).text() ).toBe( 'Sorry, you are not allowed to modify themes.' );
	expect( cellOf( wrapper, 'beta' ).find( 'a.toggle-auto-update .label' ).text() ).toBe( 'Enable auto-updates' );
	expect( record.spoken ).toEqual( [ [ 'Sorry, you are not allowed to modify themes.', 'assertive' ] ] );
} );

test( 'toggle: a theme WordPress forces or that does not support updates shows its label only', async () => {
	const forced = autoUpdate( 'beta', true, { text: 'Auto-updates enabled', toggle: null } );
	const unsupported = autoUpdate( 'gamma', false, { text: '', toggle: null } );
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { autoUpdate: forced } ), row( 'gamma', { autoUpdate: unsupported } ) ] } ) );
	expect( cellOf( wrapper, 'beta' ).find( 'a' ).exists() ).toBe( false );
	expect( cellOf( wrapper, 'beta' ).find( 'span.label' ).text() ).toBe( 'Auto-updates enabled' );
	expect( cellOf( wrapper, 'gamma' ).find( 'span.label' ).text() ).toBe( '' );
} );

test( 'toggle: a cell a plugin filtered is its HTML with its script; its toggle link posts the request and reads the list again', async () => {
	const record = host();
	api.respondWith( async () => ( { enabled: true, text: 'Disable auto-updates', nextUpdate: null, nextUpdateShown: false } ) );
	const html = '<a href="themes.php?action=enable-auto-update&amp;theme=beta&amp;_wpnonce=abc" class="toggle-auto-update aria-button-if-js" data-wp-action="enable"><span class="label">Enable auto-updates</span></a> <em>Fixture</em><script>window.__ran = 1;</script>';
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { autoUpdate: autoUpdate( 'beta', false, { html } ) } ) ] } ), record );
	await settle();
	expect( window.__ran ).toBe( 1 );
	expect( cellOf( wrapper, 'beta' ).find( 'em' ).text() ).toBe( 'Fixture' );
	await cellOf( wrapper, 'beta' ).find( 'a.toggle-auto-update' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + AUTO, payload: { stylesheet: 'beta', state: 'enable' } } ] );
	expect( record.refreshed ).toBe( 1 );
} );

test( 'bulk: Enable Auto-updates posts the bulk route with the checked themes and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/themes.php?enabled-auto-update=2', location: null } ) );
	const wrapper = await mountThemes( themesData(), record );
	for ( const id of [ 'beta', 'gamma' ] ) {
		await themeRow( wrapper, id ).find( 'input[name="checked[]"]' ).trigger( 'click' );
	}
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'enable-auto-update-selected' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + BULK, payload: { action: 'enable-auto-update-selected', themes: [ 'beta', 'gamma' ], list: {} } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/themes.php?enabled-auto-update=2', location: null } ] );
} );
