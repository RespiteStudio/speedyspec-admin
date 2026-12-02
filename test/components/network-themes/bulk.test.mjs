/** @jest-environment jsdom */
// Bulk actions, Update and Delete on the network Themes list: common.js's two checks; the bulk
// actions WordPress runs as one write (`network/themes/bulk`); Update and Delete as updates.js runs
// them on `themes-network`, one package job per theme through the package queue
// (package-parts/queue.js), with the classic confirm texts, the `wp-theme-*` events, the updated
// and deleted rows, the views and menu counts from the answer, and the Connection Information
// dialog when WordPress needs filesystem credentials.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { planBulk } from '../../../site/components/core/ms-themes-parts/rows.js';
import { BULK, DELETE, UPDATE, answerPart, apiError, credentialsError, host, loadContracts, mountThemes, row, settle, themeRow, themesData, update, updateRow } from './data.mjs';

const CAUTION = 'Caution: These themes may be active on other sites in the network. Are you sure you want to proceed?';

let events;
const realJQuery = window.jQuery;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	jest.spyOn( window, 'scrollTo' ).mockImplementation( () => {} );
	events = [];
	// A jQuery that records what updates.js listeners would hear.
	window.jQuery = () => ( { trigger: ( name, detail ) => events.push( [ name, detail ] ) } );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
	if ( realJQuery === undefined ) {
		delete window.jQuery;
	} else {
		window.jQuery = realJQuery;
	}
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

const withUpdate = ( id, over = {} ) => row( id, { classes: [ 'inactive', 'update' ], update: update( id, 'Theme ' + id ), ...over } );

test( 'common.js\'s checks: no action, then no row checked, say their texts and nothing is posted', async () => {
	const record = host();
	const wrapper = await mountThemes( themesData(), record );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	await apply( wrapper, 'enable-selected' );
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Please select a bulk action to perform.', 'Please select at least one item to perform this action on.' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'bulk: Enable posts the bulk route WordPress gives with the checked themes and the list, and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/themes.php?theme_status=disabled&enabled=2', location: null } ) );
	const wrapper = await mountThemes( themesData( { query: { theme_status: 'disabled' } } ), record );
	await check( wrapper, 'beta', 'gamma' );
	await apply( wrapper, 'enable-selected', 'bottom' );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + BULK, payload: { action: 'enable-selected', themes: [ 'beta', 'gamma' ], list: { theme_status: 'disabled' } } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/themes.php?theme_status=disabled&enabled=2', location: null } ] );
} );

test( 'bulk: a plugin\'s bulk action posts the same route', async () => {
	api.respondWith( async () => ( { redirect: 'network/themes.php?detached-fixture=done', location: null } ) );
	const wrapper = await mountThemes( themesData( { bulkActions: [ ...themesData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) );
	await check( wrapper, 'beta' );
	await apply( wrapper, 'detached_fixture' );
	expect( api.calls.map( ( call ) => [ call.route, call.payload.action, call.payload.themes ] ) ).toEqual( [ [ 'wp-admin/v1/' + BULK, 'detached_fixture', [ 'beta' ] ] ] );
} );

test( 'bulk: a failed answer is said, and nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.' );
	} );
	const wrapper = await mountThemes( themesData(), record );
	await check( wrapper, 'beta' );
	await apply( wrapper, 'disable-selected' );
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Fixture failure.' ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'planBulk: Update and Delete are jobs for the checked rows WordPress lets them run on; the others are one write', () => {
	const items = [ withUpdate( 'alpha', { classes: [ 'active', 'update' ], actions: row( 'alpha', { allowed: true } ).actions } ), row( 'beta' ), withUpdate( 'gamma' ) ];
	const ids = [ 'alpha', 'beta', 'gamma' ];
	expect( planBulk( 'update-selected', items, ids ) ).toEqual( { kind: 'update', ids: [ 'alpha', 'gamma' ] } );
	// An enabled theme has no Delete: it is left out, as WordPress would refuse it.
	expect( planBulk( 'delete-selected', items, ids ) ).toEqual( { kind: 'delete', ids: [ 'beta', 'gamma' ] } );
	expect( planBulk( 'enable-selected', items, ids ) ).toEqual( { kind: 'bulk', ids } );
} );

test( 'update: "update now" in the update row runs the update job: Updating..., then Updated!, the fresh row, the views, the menu count and the events', async () => {
	const record = host();
	let finish;
	api.respondWith( () => new Promise( ( resolve ) => {
		finish = resolve;
	} ) );
	const wrapper = await mountThemes( themesData( { items: [ withUpdate( 'beta' ) ] } ), record );
	const tr = updateRow( wrapper, 'beta' );
	expect( tr.attributes( 'id' ) ).toBe( 'beta-update' );
	expect( tr.find( 'td.plugin-update.colspanchange' ).attributes( 'colspan' ) ).toBe( '4' );
	expect( tr.find( '.update-message' ).classes() ).toEqual( [ 'update-message', 'notice', 'inline', 'notice-warning', 'notice-alt' ] );
	await tr.find( '.update-message a[href="#"]' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + UPDATE, payload: { stylesheet: 'beta', screen: 'themes-network', query: {} } } ] );
	expect( updateRow( wrapper, 'beta' ).find( '.update-message' ).classes() ).toContain( 'updating-message' );
	expect( updateRow( wrapper, 'beta' ).find( '.update-message p' ).text() ).toBe( 'Updating...' );
	expect( themeRow( wrapper, 'beta' ).classes() ).toContain( 'is-enqueued' );
	finish( { slug: 'beta', themeName: 'Theme beta', oldVersion: '1.0', newVersion: '2.0', ...answerPart( { row: row( 'beta', { meta: [ { kind: 'version', text: 'Version 2.0', url: null, ariaLabel: null } ] } ) } ) } );
	await settle();
	expect( updateRow( wrapper, 'beta' ).find( '.update-message' ).classes() ).toEqual( [ 'update-message', 'notice', 'inline', 'updated-message', 'notice-success', 'notice-alt' ] );
	expect( updateRow( wrapper, 'beta' ).find( '.update-message p' ).text() ).toBe( 'Updated!' );
	expect( themeRow( wrapper, 'beta' ).find( '.theme-version-author-uri' ).text() ).toBe( 'Version 2.0' );
	expect( wrapper.find( 'ul.subsubsub li.all a' ).text() ).toBe( 'All (2)' );
	expect( record.menuCounts ).toEqual( [ { 'themes.php': 0 } ] );
	expect( record.spoken ).toEqual( [ 'Updating... please wait.', 'Update completed successfully.' ] );
	expect( events ).toEqual( [
		[ 'wp-theme-updating', { slug: 'beta' } ],
		[ 'wp-theme-update-success', { update: 'theme', slug: 'beta', themeName: 'Theme beta', oldVersion: '1.0', newVersion: '2.0' } ],
	] );
} );

test( 'update: a failed update says "Update failed:" with WordPress\'s message in the update row, and announces it', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Download failed.', 500, 'download_failed' );
	} );
	const wrapper = await mountThemes( themesData( { items: [ withUpdate( 'beta' ) ] } ), record );
	await updateRow( wrapper, 'beta' ).find( '.update-message a[href="#"]' ).trigger( 'click' );
	await settle();
	const notice = updateRow( wrapper, 'beta' ).find( '.update-message' );
	expect( notice.classes() ).toContain( 'notice-error' );
	expect( notice.find( 'p' ).text() ).toBe( 'Update failed: Download failed.' );
	expect( record.spoken ).toContainEqual( [ 'Update failed: Download failed.', 'assertive' ] );
	expect( events.at( -1 ) ).toEqual( [ 'wp-theme-update-error', { update: 'theme', slug: 'beta', errorCode: 'download_failed', errorMessage: 'Download failed.' } ] );
} );

test( 'update: bulk Update runs one job per checked theme with an update, one after the other; a theme without one is unchecked', async () => {
	api.respondWith( async ( method, route, payload ) => ( { slug: payload.stylesheet, themeName: 'Theme ' + payload.stylesheet, oldVersion: '1.0', newVersion: '2.0', ...answerPart( { row: row( payload.stylesheet ) } ) } ) );
	const wrapper = await mountThemes( themesData( { items: [ withUpdate( 'alpha' ), row( 'beta' ), withUpdate( 'gamma' ) ] } ) );
	await check( wrapper, 'alpha', 'beta', 'gamma' );
	await apply( wrapper, 'update-selected' );
	await settle();
	expect( api.calls.map( ( call ) => [ call.route, call.payload.stylesheet ] ) ).toEqual( [ [ 'wp-admin/v1/' + UPDATE, 'alpha' ], [ 'wp-admin/v1/' + UPDATE, 'gamma' ] ] );
	expect( themeRow( wrapper, 'beta' ).find( 'input[name="checked[]"]' ).element.checked ).toBe( false );
	expect( updateRow( wrapper, 'alpha' ).find( '.update-message p' ).text() ).toBe( 'Updated!' );
	expect( updateRow( wrapper, 'gamma' ).find( '.update-message p' ).text() ).toBe( 'Updated!' );
} );

test( 'delete: row Delete asks the action\'s question; Cancel sends nothing; OK runs the job and shows the deleted row', async () => {
	const record = host();
	const confirm = jest.spyOn( window, 'confirm' ).mockReturnValueOnce( false ).mockReturnValueOnce( true );
	let finish;
	api.respondWith( () => new Promise( ( resolve ) => {
		finish = resolve;
	} ) );
	const wrapper = await mountThemes( themesData(), record );
	const link = themeRow( wrapper, 'beta' ).find( '.row-actions span.delete a' );
	await link.trigger( 'click' );
	await settle();
	expect( confirm ).toHaveBeenLastCalledWith( 'Are you sure you want to delete Theme beta?' );
	expect( api.calls ).toEqual( [] );
	await link.trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + DELETE, payload: { stylesheet: 'beta', screen: 'themes-network', query: {} } } ] );
	expect( themeRow( wrapper, 'beta' ).find( '.row-actions span.delete a' ).text() ).toBe( 'Deleting...' );
	finish( { slug: 'beta', themeName: 'Theme beta', ...answerPart() } );
	await settle();
	expect( themeRow( wrapper, 'beta' ).exists() ).toBe( false );
	const deleted = wrapper.find( '#the-list tr.plugin-deleted-tr.inactive.deleted' );
	expect( deleted.attributes( 'id' ) ).toBe( 'beta-deleted' );
	expect( deleted.attributes( 'data-slug' ) ).toBe( 'beta' );
	expect( deleted.find( 'td.plugin-update.colspanchange' ).attributes( 'colspan' ) ).toBe( '4' );
	expect( deleted.text() ).toBe( 'Theme beta was successfully deleted.' );
	expect( deleted.find( 'strong' ).text() ).toBe( 'Theme beta' );
	expect( wrapper.find( 'ul.subsubsub li.disabled a' ).text() ).toBe( 'Disabled (1)' );
	expect( record.menuCounts ).toEqual( [ { 'themes.php': 0 } ] );
	expect( record.spoken ).toEqual( [ 'Deleting...', 'Deleted!' ] );
	expect( events ).toEqual( [ [ 'wp-theme-deleting', { slug: 'beta' } ], [ 'wp-theme-delete-success', { delete: 'theme', slug: 'beta' } ] ] );
} );

test( 'delete: a failed delete says "Deletion failed:" in an update row under the theme, and announces it', async () => {
	const record = host();
	jest.spyOn( window, 'confirm' ).mockReturnValue( true );
	api.respondWith( async () => {
		throw apiError( 'You cannot delete a theme while it is active on the main site.', 400, 'theme_active' );
	} );
	const wrapper = await mountThemes( themesData(), record );
	await themeRow( wrapper, 'beta' ).find( '.row-actions span.delete a' ).trigger( 'click' );
	await settle();
	expect( themeRow( wrapper, 'beta' ).exists() ).toBe( true );
	expect( themeRow( wrapper, 'beta' ).find( '.row-actions span.delete a' ).text() ).toBe( 'Delete' );
	expect( updateRow( wrapper, 'beta' ).find( '.notice-error p' ).text() ).toBe( 'Deletion failed: You cannot delete a theme while it is active on the main site.' );
	expect( record.spoken ).toContainEqual( [ 'Deletion failed: You cannot delete a theme while it is active on the main site.', 'assertive' ] );
	expect( events.at( -1 ) ).toEqual( [ 'wp-theme-delete-error', { delete: 'theme', slug: 'beta', errorCode: 'theme_active', errorMessage: 'You cannot delete a theme while it is active on the main site.' } ] );
} );

test( 'delete: bulk Delete asks updates.js\'s network question once, then runs one job per checked theme WordPress gives Delete', async () => {
	const confirm = jest.spyOn( window, 'confirm' ).mockReturnValueOnce( false ).mockReturnValue( true );
	api.respondWith( async ( method, route, payload ) => ( { slug: payload.stylesheet, ...answerPart() } ) );
	const wrapper = await mountThemes();
	await check( wrapper, 'alpha', 'beta', 'gamma' );
	await apply( wrapper, 'delete-selected' );
	expect( confirm ).toHaveBeenLastCalledWith( CAUTION );
	expect( api.calls ).toEqual( [] );
	await apply( wrapper, 'delete-selected' );
	await settle();
	expect( confirm ).toHaveBeenCalledTimes( 2 );
	expect( api.calls.map( ( call ) => [ call.route, call.payload.stylesheet ] ) ).toEqual( [ [ 'wp-admin/v1/' + DELETE, 'beta' ], [ 'wp-admin/v1/' + DELETE, 'gamma' ] ] );
	expect( wrapper.findAll( '#the-list tr.plugin-deleted-tr' ).map( ( tr ) => tr.attributes( 'data-slug' ) ) ).toEqual( [ 'beta', 'gamma' ] );
} );

test( 'credentials: a job WordPress answers fs_credentials_required opens the Connection Information dialog; cancelled, the job is dropped and announced', async () => {
	jest.spyOn( window, 'confirm' ).mockReturnValue( true );
	api.respondWith( async () => {
		throw credentialsError();
	} );
	const wrapper = await mountThemes();
	await themeRow( wrapper, 'beta' ).find( '.row-actions span.delete a' ).trigger( 'click' );
	await settle();
	const dialog = wrapper.find( '#request-filesystem-credentials-dialog' );
	expect( dialog.exists() ).toBe( true );
	await dialog.find( '.cancel-button' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '#request-filesystem-credentials-dialog' ).exists() ).toBe( false );
	expect( events.at( -1 ) ).toEqual( [ 'credential-modal-cancel', { action: 'delete-theme', data: { slug: 'beta' } } ] );
	expect( themeRow( wrapper, 'beta' ).find( '.row-actions span.delete a' ).text() ).toBe( 'Delete' );
} );
