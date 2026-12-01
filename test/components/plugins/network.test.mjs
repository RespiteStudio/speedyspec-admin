/** @jest-environment jsdom */
// The Plugins list in the network admin (core/plugins 1.3.0, `network/plugins.php`): the same page
// runs from its data's `context` (`network`). Its addresses are the network's, Screen Options save
// for screen `plugins-network`, the routes the page builds itself (plugins/bulk, plugins/recent,
// plugins/information) carry `context=network`, the routes WordPress gives the rows carry it
// already, and plugin output (`network_admin_plugin_action_links`) shows as classic prints it.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { scrapePath } from '../../../site/components/core/plugins.js';
import { answerPart, autoUpdate, host, loadContracts, mountPlugins, pluginRow, pluginsData, row, settle, update } from './data.mjs';

// jsdom cannot navigate: a click on a link is stopped at the document, after the page has seen it.
const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;

const NETWORK_PAGE = { path: 'network/plugins.php', title: 'Plugins' };
const networkHost = () => host( { origin: 'http://localhost', pathname: '/wp-admin/network/plugins.php', search: '' } );
const request = ( path, body ) => ( { method: 'POST', path: path + '?context=network', body } );

/** A row of the network list: Network Activate and Delete, or Network Deactivate when network-active. */
const networkRow = ( slug, { active = false, ...over } = {} ) => {
	const file = slug + '/' + slug + '.php';
	const name = 'Plugin ' + slug;
	return row( slug, {
		active,
		actions: active
			? [ { action: 'deactivate', text: 'Network Deactivate', ariaLabel: 'Network Deactivate ' + name, htmlId: 'deactivate-' + slug, request: request( 'plugins/deactivate', { plugin: file } ), disabled: false, reason: null, confirm: null } ]
			: [
				{ action: 'activate', text: 'Network Activate', ariaLabel: 'Network Activate ' + name, htmlId: 'activate-' + slug, request: request( 'plugins/activate', { plugin: file } ), disabled: false, reason: null, confirm: null },
				{ action: 'delete', text: 'Delete', ariaLabel: 'Delete ' + name, htmlId: 'delete-' + slug, request: request( 'plugins/delete', { plugin: file } ), disabled: false, reason: null, confirm: 'Are you sure you want to delete ' + name + '?' },
			],
		autoUpdate: autoUpdate( file, false, { request: request( 'plugins/auto-updates', { plugin: file, state: 'enable' } ) } ),
		...over,
	} );
};

const view = ( key, label, count, current = false ) => ( { key, label: label + ' (' + count + ')', labelHtml: label + ' <span class="count">(' + count + ')</span>', count, url: 'network/plugins.php?plugin_status=' + key, current } );

/** The network list's data. `over` replaces any of its keys. */
const networkData = ( over = {} ) => pluginsData( {
	context: 'network',
	heading: { addNew: { label: 'Add Plugin', path: 'network/plugin-install.php' }, search: null },
	views: [ view( 'all', 'All', 3, true ), view( 'active', 'Active', 1 ), view( 'inactive', 'Inactive', 2 ), view( 'mustuse', 'Must-Use', 1 ), view( 'dropins', 'Drop-ins', 1 ) ],
	bulkActions: [
		{ value: 'activate-selected', label: 'Network Activate' },
		{ value: 'deactivate-selected', label: 'Network Deactivate' },
		{ value: 'update-selected', label: 'Update' },
		{ value: 'delete-selected', label: 'Delete' },
		{ value: 'enable-auto-update-selected', label: 'Enable Auto-updates' },
		{ value: 'disable-auto-update-selected', label: 'Disable Auto-updates' },
	],
	items: [ networkRow( 'alpha', { active: true } ), networkRow( 'beta' ), networkRow( 'gamma' ) ],
	...over,
} );

const mountNetwork = ( data = networkData(), record = networkHost(), provide = {} ) => mountPlugins( data, record, provide, NETWORK_PAGE );

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__nameRan;
	jest.useRealTimers();
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

test( 'page from data: Add Plugin and the views open the network\'s pages; Must-Use, Drop-ins, the auto-updates column, the network row actions and bulk actions', async () => {
	const wrapper = await mountNetwork();
	expect( wrapper.find( 'a.page-title-action' ).attributes( 'href' ) ).toBe( '/wp-admin/network/plugin-install.php' );
	const links = wrapper.findAll( 'ul.subsubsub li a' );
	expect( links.map( ( link ) => link.text() ) ).toEqual( [ 'All (3)', 'Active (1)', 'Inactive (2)', 'Must-Use (1)', 'Drop-ins (1)' ] );
	expect( links[ 3 ].attributes( 'href' ) ).toBe( '/wp-admin/network/plugins.php?plugin_status=mustuse' );
	expect( wrapper.find( 'thead #auto-updates' ).exists() ).toBe( true );
	const activate = pluginRow( wrapper, 'beta/beta.php' ).find( '.row-actions span.activate a' );
	expect( activate.text() ).toBe( 'Network Activate' );
	expect( activate.attributes( 'aria-label' ) ).toBe( 'Network Activate Plugin beta' );
	expect( activate.attributes( 'id' ) ).toBe( 'activate-beta' );
	expect( pluginRow( wrapper, 'alpha/alpha.php' ).find( '.row-actions span.deactivate a' ).text() ).toBe( 'Network Deactivate' );
	expect( wrapper.findAll( '#bulk-action-selector-top option' ).map( ( option ) => option.text() ) ).toEqual( expect.arrayContaining( [ 'Network Activate', 'Network Deactivate' ] ) );
} );

test( 'page from data: the fatal activation\'s error output is the network\'s classic scrape, in a frame without scripts', async () => {
	const scrape = { path: 'network/plugins.php?action=error_scrape&plugin=detached-p-1%2Ffatal.php&_wpnonce=abc' };
	const wrapper = await mountNetwork( networkData( { messages: [ { markup: 'Plugin could not be activated because it triggered a <strong>fatal error</strong>.', type: 'error', dismissible: false, scrape } ] } ) );
	const frame = wrapper.find( '#message iframe' );
	expect( frame.attributes( 'src' ) ).toBe( '/wp-admin/network/plugins.php?action=error_scrape&plugin=detached-p-1%2Ffatal.php&_wpnonce=abc' );
	expect( frame.attributes( 'sandbox' ) ).toBe( '' );
	expect( scrapePath( { path: 'network/../evil.php' } ) ).toBeNull();
	expect( scrapePath( { path: 'user/x/plugins.php' } ) ).toBeNull();
} );

test( 'page from data: Screen Options save for screen plugins-network in the network context, with the network page as referer', async () => {
	let offered = null;
	const record = networkHost();
	api.respondWith( async ( method, route, payload ) => ( payload?.perPage ? { redirect: 'network/plugins.php', location: null } : {} ) );
	await mountNetwork( networkData( { screenOptions: { tableColumns: [ { key: 'description', label: 'Description', hidden: false } ], legend: 'Columns', perPage: { option: 'plugins_network_per_page', value: 999, label: 'Number of items per page:', min: 1, max: 999 }, viewMode: null, settingsHtml: null } } ), record, { screenOptions: { set: ( options ) => {
		offered = options;
		return () => {};
	} } } );
	await offered.onChange( 'hide-column', { key: 'description', hidden: true } );
	await offered.onApply( { perPage: 2 } );
	await settle();
	expect( api.calls ).toEqual( [
		{ method: 'POST', route: 'wp-admin/v1/screen-preferences/plugins-network?context=network', payload: { columnsHidden: [ 'description' ] } },
		{ method: 'POST', route: 'wp-admin/v1/screen-preferences/plugins-network?context=network', payload: { perPage: 2, referer: 'network/plugins.php' } },
	] );
	expect( record.followed ).toEqual( [ { redirect: 'network/plugins.php', location: null } ] );
} );

test( 'page from data: the live search and its submit open the network list, with the view kept', async () => {
	jest.useFakeTimers();
	const record = networkHost();
	const wrapper = await mountNetwork( networkData( { query: { plugin_status: 'inactive' } } ), record );
	await wrapper.find( '#plugin-search-input' ).setValue( 'jazz' );
	jest.advanceTimersByTime( 500 );
	await settle();
	expect( record.navigated ).toEqual( [ [ '/wp-admin/network/plugins.php?s=jazz&plugin_status=inactive', { replace: true, inPlace: true } ] ] );
	jest.useRealTimers();
	await wrapper.find( 'form.search-plugins #search-submit' ).trigger( 'click' );
	await settle();
	expect( record.navigated[ 1 ] ).toBe( '/wp-admin/network/plugins.php?s=jazz&plugin_status=inactive' );
} );

test( 'routes carry context: Network Activate and Network Deactivate post the route their row gives, with the list\'s query, and follow the answer', async () => {
	const record = networkHost();
	api.respondWith( async () => ( { redirect: 'network/plugins.php?activate=true&plugin_status=all&paged=1&s=', location: null } ) );
	const wrapper = await mountNetwork( networkData( { query: { plugin_status: 'all' } } ), record );
	await pluginRow( wrapper, 'beta/beta.php' ).find( '.row-actions span.activate a' ).trigger( 'click' );
	await settle();
	await pluginRow( wrapper, 'alpha/alpha.php' ).find( '.row-actions span.deactivate a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [
		{ method: 'POST', route: 'wp-admin/v1/plugins/activate?context=network', payload: { plugin: 'beta/beta.php', list: { plugin_status: 'all' } } },
		{ method: 'POST', route: 'wp-admin/v1/plugins/deactivate?context=network', payload: { plugin: 'alpha/alpha.php', list: { plugin_status: 'all' } } },
	] );
	expect( record.followed[ 0 ] ).toEqual( { redirect: 'network/plugins.php?activate=true&plugin_status=all&paged=1&s=', location: null } );
} );

test( 'routes carry context: bulk Network Activate posts plugins/bulk with context=network', async () => {
	api.respondWith( async () => ( { redirect: 'network/plugins.php?activate-multi=true', location: null } ) );
	const wrapper = await mountNetwork( networkData( { query: { plugin_status: 'all' } } ) );
	await pluginRow( wrapper, 'beta/beta.php' ).find( 'input[name="checked[]"]' ).trigger( 'click' );
	await wrapper.find( '#bulk-action-selector-top' ).setValue( 'activate-selected' );
	await wrapper.find( '#doaction' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/bulk?context=network', payload: { action: 'activate-selected', plugins: [ 'beta/beta.php' ], list: { plugin_status: 'all' } } } ] );
} );

test( 'routes carry context: Clear List deletes plugins/recent with the list\'s query and context=network', async () => {
	const record = networkHost();
	api.respondWith( async () => ( { redirect: 'network/plugins.php?plugin_status=recently_activated', location: null } ) );
	const wrapper = await mountNetwork( networkData( { recent: { label: 'Clear List' }, query: { plugin_status: 'recently_activated' }, items: [ networkRow( 'beta' ) ] } ), record );
	await wrapper.find( 'input#clear-recent-list' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'DELETE', route: 'wp-admin/v1/plugins/recent?list%5Bplugin_status%5D=recently_activated&context=network', payload: undefined } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/plugins.php?plugin_status=recently_activated', location: null } ] );
} );

test( 'routes carry context: View details reads plugins/information with context=network', async () => {
	api.respondWith( async () => ( { name: 'Plugin beta', banners: {}, sections: [ { name: 'description', title: 'Description', html: '<p>D</p>' } ], facts: {}, rating: null, notices: [], button: null } ) );
	const beta = networkRow( 'beta', { meta: [ { kind: 'details', text: 'View details', url: null, slug: 'beta', ariaLabel: 'More information about Plugin beta' } ] } );
	const wrapper = await mountNetwork( networkData( { items: [ beta ] } ) );
	await pluginRow( wrapper, 'beta/beta.php' ).find( 'a.open-plugin-details-modal' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'GET', route: 'wp-admin/v1/plugins/information?slug=beta&section=description&context=network', payload: undefined } ] );
} );

test( 'routes carry context: the toggle, Delete and "update now" use the routes WordPress gives, with screen plugins', async () => {
	jest.spyOn( window, 'confirm' ).mockReturnValue( true );
	api.respondWith( async ( method, route ) => ( route.includes( 'auto-updates' ) ? { enabled: true, text: 'Disable auto-updates', nextUpdate: null } : answerPart() ) );
	const gamma = networkRow( 'gamma', { classes: [ 'inactive', 'update' ], update: update( 'gamma/gamma.php', 'gamma', 'Plugin gamma', '2.0', { request: request( 'plugins/update', { plugin: 'gamma/gamma.php' } ) } ) } );
	const wrapper = await mountNetwork( networkData( { query: { plugin_status: 'all' }, items: [ networkRow( 'beta' ), gamma ] } ) );
	await pluginRow( wrapper, 'beta/beta.php' ).find( 'a.toggle-auto-update' ).trigger( 'click' );
	await settle();
	await pluginRow( wrapper, 'beta/beta.php' ).find( '.row-actions span.delete a' ).trigger( 'click' );
	await settle();
	await wrapper.find( 'tr.plugin-update-tr[data-plugin="gamma/gamma.php"] .update-message a[href="#"]' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [
		{ method: 'POST', route: 'wp-admin/v1/plugins/auto-updates?context=network', payload: { plugin: 'beta/beta.php', state: 'enable' } },
		{ method: 'POST', route: 'wp-admin/v1/plugins/delete?context=network', payload: { plugin: 'beta/beta.php', screen: 'plugins', query: { plugin_status: 'all' } } },
		{ method: 'POST', route: 'wp-admin/v1/plugins/update?context=network', payload: { plugin: 'gamma/gamma.php', screen: 'plugins', query: { plugin_status: 'all' } } },
	] );
} );

test( 'plugin output: the network_admin_plugin_action_links link shows as classic prints it, its script runs, and its core link runs natively; a name with markup is text', async () => {
	const record = networkHost();
	api.respondWith( async () => ( { redirect: 'network/plugins.php?activate=true', location: null } ) );
	const name = '<img src=x onerror="window.__nameRan=1">';
	const hooked = networkRow( 'hooked', {
		name,
		rowHeaderLabel: name,
		actionsHtml: '<span class=\'activate\'><a href="plugins.php?action=activate&amp;plugin=hooked%2Fhooked.php&amp;_wpnonce=x" id="activate-hooked" class="edit" aria-label="Network Activate Plugin hooked">Network Activate</a> | </span><span class=\'detached_fixture\'><a class="detached-fixture-link" href="settings.php">Fixture network link</a><script>window.__ran = ( window.__ran || 0 ) + 1;</script></span>',
	} );
	const wrapper = await mountNetwork( networkData( { items: [ hooked ] } ), record );
	await settle();
	const tr = pluginRow( wrapper, 'hooked/hooked.php' );
	expect( tr.find( '.row-actions.visible a.detached-fixture-link' ).text() ).toBe( 'Fixture network link' );
	expect( window.__ran ).toBe( 1 );
	expect( tr.find( 'th.plugin-title strong' ).text() ).toBe( name );
	expect( tr.find( 'th.plugin-title img' ).exists() ).toBe( false );
	expect( window.__nameRan ).toBeUndefined();
	await tr.find( '#activate-hooked' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ 'wp-admin/v1/plugins/activate?context=network' ] );
} );
