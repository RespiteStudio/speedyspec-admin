/** @jest-environment jsdom */
// Add Plugins in the network admin (core/plugin-install 1.3.0, `network/plugin-install.php`): the
// same page runs from its data's `context` (`network`). Its addresses are the network's, the
// routes it builds itself (plugins/upload*, plugins/information, plugins/favorites-user) carry
// `context=network`, the routes WordPress gives the cards carry it already, and Network Activate
// (a card's, or the information dialog's footer) posts the network Plugins list's request as
// WordPress gave it and follows the answer to that list.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { searchPath } from '../../../site/components/core/plugin-install.js';
import { favoritesPath } from '../../../site/components/core/plugin-install/favorites.js';
import { informationPath } from '../../../site/components/core/plugin-install/cards.js';
import { apiError, button, card, cardOf, host, installAnswer, installData, loadContracts, mountInstall, settle, stubJQuery, uploadAnswer } from './data.mjs';
import { information } from '../plugin-information/data.mjs';

// jsdom cannot navigate: a click on a link is stopped at the document, after the page has seen it.
const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;
const FILE = 'e2e-test-plugin/e2e-test-plugin.php';
const NETWORK_ACTIVATE_ROUTE = 'wp-admin/v1/plugins/activate?context=network';
const ACTIVATED = { redirect: 'network/plugins.php?activate=true', location: null };

const networkRequest = ( path, body ) => ( { method: 'POST', path: path + '?context=network', body } );
/** Network Activate as WordPress gives it on a network card (wp_get_plugin_action_button()). */
const networkActivate = ( over = {} ) => button( 'activate', { label: 'Network Activate', ariaLabel: 'Network Activate E2E Test Plugin', request: networkRequest( 'plugins/activate', { plugin: FILE, screen: 'plugins' } ), ...over } );
const networkTabs = ( current = 'featured' ) => [ [ 'featured', 'Featured' ], [ 'popular', 'Popular' ], [ 'recommended', 'Recommended' ], [ 'favorites', 'Favorites' ] ].map( ( [ key, label ] ) => ( { key, label, path: 'network/plugin-install.php?tab=' + key, current: key === current } ) );

/** The network page's data for a tab. `over` replaces any of its keys. */
const networkData = ( tab = 'popular', over = {} ) => installData( tab, {
	context: 'network',
	query: { tab },
	tabs: tab === 'upload' ? [] : networkTabs( tab ),
	cards: tab === 'upload' ? [] : [
		card( 'e2e-test-plugin', { button: button( 'install', { request: networkRequest( 'plugins/install', { slug: 'e2e-test-plugin' } ) } ) } ),
		card( 'alpha', { button: networkActivate( { ariaLabel: 'Network Activate Plugin alpha', file: 'alpha/alpha.php', request: networkRequest( 'plugins/activate', { plugin: 'alpha/alpha.php', screen: 'plugins' } ) } ) } ),
	],
	popularTags: null,
	...over,
} );
const networkHost = ( search = '' ) => host( { origin: 'http://localhost', pathname: '/wp-admin/network/plugin-install.php', search } );

let events;
beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	events = stubJQuery();
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	delete window.jQuery;
	jest.useRealTimers();
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the toggle, the tabs and More Details open the network\'s addresses; a card says Network Activate', async () => {
	const wrapper = await mountInstall( networkData(), networkHost() );
	expect( wrapper.find( 'a.upload-view-toggle.page-title-action' ).attributes( 'href' ) ).toBe( '/wp-admin/network/plugin-install.php?tab=upload' );
	expect( wrapper.findAll( '.wp-filter ul.filter-links li a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [
		'/wp-admin/network/plugin-install.php?tab=featured',
		'/wp-admin/network/plugin-install.php?tab=popular',
		'/wp-admin/network/plugin-install.php?tab=recommended',
		'/wp-admin/network/plugin-install.php?tab=favorites',
	] );
	expect( cardOf( wrapper, 'alpha' ).find( 'h3 a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/plugin-install.php?tab=plugin-information&plugin=alpha' );
	const activate = cardOf( wrapper, 'alpha' ).find( 'a.activate-now' );
	expect( [ activate.text(), activate.attributes( 'aria-label' ) ] ).toEqual( [ 'Network Activate', 'Network Activate Plugin alpha' ] );
	expect( informationPath( 'a b', 'network' ) ).toBe( 'network/plugin-install.php?tab=plugin-information&plugin=a%20b' );
	expect( informationPath( 'a' ) ).toBe( 'plugin-install.php?tab=plugin-information&plugin=a' );

	// On the upload tab the toggle leads back to the network's page.
	wrapper.unmount();
	const upload = await mountInstall( networkData( 'upload' ), networkHost( '?tab=upload' ) );
	expect( upload.find( 'a.upload-view-toggle.page-title-action' ).attributes( 'href' ) ).toBe( '/wp-admin/network/plugin-install.php' );
} );

test( 'network activate: a card\'s Network Activate posts the network Plugins list\'s request as WordPress gave it, then follows the answer to that list', async () => {
	const record = networkHost();
	api.respondWith( async () => ACTIVATED );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'alpha' ).find( 'a.activate-now' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: NETWORK_ACTIVATE_ROUTE, payload: { plugin: 'alpha/alpha.php', screen: 'plugins' } } ] );
	expect( record.followed ).toEqual( [ ACTIVATED ] );
	expect( events.map( ( [ name ] ) => name ) ).toEqual( [ 'wp-plugin-activate-success' ] );
} );

test( 'network activate: after an install the fresh card\'s Network Activate follows the answer; the install posts plugins/install with context=network for this screen', async () => {
	jest.useFakeTimers();
	const record = networkHost();
	api.respondWith( async ( method, route ) => ( route.startsWith( 'wp-admin/v1/plugins/install' ) ? installAnswer( { card: card( 'e2e-test-plugin', { button: networkActivate() } ) } ) : ACTIVATED ) );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'e2e-test-plugin' ).find( 'a.install-now' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ] ).toEqual( { method: 'POST', route: 'wp-admin/v1/plugins/install?context=network', payload: { slug: 'e2e-test-plugin', screen: 'plugin-install', query: { tab: 'popular' } } } );
	jest.advanceTimersByTime( 1000 );
	await settle();
	const activate = cardOf( wrapper, 'e2e-test-plugin' ).find( 'a.activate-now' );
	expect( activate.text() ).toBe( 'Network Activate' );
	await activate.trigger( 'click' );
	await settle();
	expect( api.calls[ 1 ] ).toEqual( { method: 'POST', route: NETWORK_ACTIVATE_ROUTE, payload: { plugin: FILE, screen: 'plugins' } } );
	expect( record.followed ).toEqual( [ ACTIVATED ] );
} );

test( 'network activate: a failed answer says Activation failed. on the card and follows nothing', async () => {
	const record = networkHost();
	api.respondWith( async () => {
		throw apiError( 'Fixture network activate failure.' );
	} );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'alpha' ).find( 'a.activate-now' ).trigger( 'click' );
	await settle();
	expect( cardOf( wrapper, 'alpha' ).find( '.button-disabled' ).text() ).toBe( 'Activation failed.' );
	expect( record.spoken ).toContainEqual( [ 'Activation failed: Fixture network activate failure.', 'assertive' ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'details: the dialog reads plugins/information with context=network; its footer\'s Network Activate posts as given and follows the answer', async () => {
	const record = networkHost();
	api.respondWith( async ( method, route ) => ( method === 'POST' ? ACTIVATED : information( { button: { action: 'activate', label: 'Network Activate', ariaLabel: null, disabled: false, file: FILE, request: networkRequest( 'plugins/activate', { plugin: FILE, screen: 'plugins' } ) } } ) ) );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'e2e-test-plugin' ).find( 'h3 a' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ] ).toEqual( { method: 'GET', route: 'wp-admin/v1/plugins/information?slug=e2e-test-plugin&section=description&context=network', payload: undefined } );
	const footer = wrapper.find( '#plugin-information-footer .activate-now' );
	expect( footer.text() ).toBe( 'Network Activate' );
	await footer.trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: NETWORK_ACTIVATE_ROUTE, payload: { plugin: FILE, screen: 'plugins' } } );
	expect( record.followed ).toEqual( [ ACTIVATED ] );
} );

test( 'favorites and search: Get Favorites posts plugins/favorites-user with context=network and opens the network\'s tab; the live search opens the network\'s search', async () => {
	const record = networkHost();
	api.respondWith( async () => ( { saved: true } ) );
	const wrapper = await mountInstall( networkData( 'favorites', { favorites: { user: '', label: 'Your WordPress.org username:', help: 'Help.', submitLabel: 'Get Favorites' } } ), record );
	await wrapper.find( '#user' ).setValue( 'fan' );
	await wrapper.find( 'p.favorites-username' ).element.closest( 'form' ).dispatchEvent( new Event( 'submit' ) );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/favorites-user?context=network', payload: { user: 'fan' } } ] );
	expect( record.navigated ).toEqual( [ '/wp-admin/network/plugin-install.php?tab=favorites&user=fan' ] );
	expect( favoritesPath( 'a', 'network' ) ).toBe( 'network/plugin-install.php?tab=favorites&user=a' );
	expect( searchPath( 'seo', 'tag', 'network' ) ).toBe( 'network/plugin-install.php?tab=search&type=tag&s=seo' );
	wrapper.unmount();

	jest.useFakeTimers();
	const searched = networkHost();
	const page = await mountInstall( networkData(), searched );
	const input = page.find( '#search-plugins' );
	input.element.value = 'contact';
	await input.trigger( 'input' );
	jest.advanceTimersByTime( 1000 );
	await settle();
	expect( searched.navigated ).toEqual( [ [ '/wp-admin/network/plugin-install.php?tab=search&type=term&s=contact', { replace: true, inPlace: true } ] ] );
} );

test( 'upload: the package posts plugins/upload with context=network; Network Activate from the complete actions follows the answer to the network Plugins list', async () => {
	const record = networkHost( '?tab=upload' );
	const answer = uploadAnswer( 'installed', { actions: [
		{ key: 'network_activate', label: 'Network Activate', path: null, request: { method: 'POST', route: 'plugins/activate?context=network', body: { plugin: FILE, screen: 'plugins' } } },
		{ key: 'plugins_page', label: 'Go to Plugin Installer', path: 'network/plugin-install.php', request: null },
	] } );
	api.respondWith( async ( method, route ) => ( route.startsWith( 'wp-admin/v1/plugins/upload' ) ? answer : ACTIVATED ) );
	const wrapper = await mountInstall( networkData( 'upload' ), record );
	const input = wrapper.find( '#pluginzip' );
	Object.defineProperty( input.element, 'files', { value: [ new File( [ 'PK' ], 'e2e-test-plugin-1.0.zip', { type: 'application/zip' } ) ], configurable: true } );
	await input.trigger( 'change' );
	await wrapper.find( 'form.wp-upload-form' ).trigger( 'submit' );
	await settle();
	expect( api.calls[ 0 ].route ).toBe( 'wp-admin/v1/plugins/upload?context=network' );
	const actions = wrapper.findAll( '.wp-admin-plugin-upload-result p:last-child a' );
	expect( actions.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [ [ 'Network Activate', '#' ], [ 'Go to Plugin Installer', '/wp-admin/network/plugin-install.php' ] ] );
	await actions[ 0 ].trigger( 'click' );
	await settle();
	expect( api.calls[ 1 ] ).toEqual( { method: 'POST', route: NETWORK_ACTIVATE_ROUTE, payload: { plugin: FILE, screen: 'plugins' } } );
	expect( record.followed ).toEqual( [ ACTIVATED ] );
} );

test( 'the site\'s page is unchanged: a card\'s Activate posts with this screen and the query, and the routes the page builds carry no context', async () => {
	const record = host();
	api.respondWith( async ( method ) => ( method === 'GET' ? information() : { activate: 'plugin', slug: 'e2e-test-plugin', card: card( 'e2e-test-plugin', { button: button( 'active' ) } ) } ) );
	const wrapper = await mountInstall( installData( 'featured', { cards: [ card( 'e2e-test-plugin', { button: button( 'activate' ) } ) ] } ), record );
	await cardOf( wrapper, 'e2e-test-plugin' ).find( 'a.activate-now' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 0 ] ).toEqual( { method: 'POST', route: 'wp-admin/v1/plugins/activate', payload: { plugin: FILE, screen: 'plugin-install', query: { tab: 'featured' } } } );
	expect( record.followed ).toEqual( [] );
	await cardOf( wrapper, 'e2e-test-plugin' ).find( 'h3 a' ).trigger( 'click' );
	await settle();
	expect( api.calls[ 1 ] ).toEqual( { method: 'GET', route: 'wp-admin/v1/plugins/information', payload: { slug: 'e2e-test-plugin', section: 'description' } } );
} );
