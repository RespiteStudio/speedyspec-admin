/** @jest-environment jsdom */
// Add Themes in the network admin (core/theme-install 1.1.0, `network/theme-install.php`): the
// same page runs from its data's `context` (`network`). The directory, Favorites and the upload
// are read and posted with `context=network` (the routes the page builds itself), the addresses
// it shows are the network's, the install request WordPress gives carries the context already,
// and an installed theme's Network Enable (`button.action` `activate` with the network Themes
// list's status request) posts as given and follows the answer to that list.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { installPath } from '../../../site/components/core/theme-install.js';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { apiError, button, card, cardOf, directory, host, installAnswer, installData, loadContracts, mountInstall, request, settle, stubJQuery, uploadAnswer } from './data.mjs';

const bodyClass = document.body.className;
const NETWORK_DIRECTORY = 'wp-admin/v1/themes/directory';
const ENABLE_ROUTE = 'wp-admin/v1/network/themes/status?context=network';
const ENABLED = { redirect: 'network/themes.php?enabled=1', location: null };

/** Network Enable as WordPress gives it on a network card (wp_admin_theme_directory_card()). */
const networkEnable = ( slug = 'e2e-test-theme', name = 'E2E Test Theme' ) => ( { action: 'activate', label: 'Network Enable', ariaLabel: 'Network Enable ' + name, disabled: false, request: request( 'network/themes/status?context=network', { stylesheet: slug, action: 'enable' } ) } );
const networkInstall = ( slug = 'e2e-test-theme', name = 'E2E Test Theme' ) => ( { ...button( 'install', slug, name ), request: request( 'themes/install?context=network', { slug } ) } );
const networkCards = () => [
	card( 'e2e-test-theme', { button: networkInstall() } ),
	card( 'detached-enabled', { name: 'Detached Enabled', installed: true, button: networkEnable( 'detached-enabled', 'Detached Enabled' ), customize: null } ),
];
const networkData = ( over = {} ) => installData( { context: 'network', ...over } );
const networkHost = ( search = '' ) => host( { origin: 'http://localhost', pathname: '/wp-admin/network/theme-install.php', search } );
const directoryReads = () => api.calls.filter( ( call ) => call.route.startsWith( NETWORK_DIRECTORY ) ).map( ( call ) => [ call.route, call.payload ] );

beforeEach( async () => {
	api.reset();
	api.respondWith( async ( method, route ) => ( route.startsWith( NETWORK_DIRECTORY ) ? directory( networkCards() ) : {} ) );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	stubJQuery();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.jQuery;
	jest.useRealTimers();
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the directory is read with context=network in its route, and the addresses shown are the network\'s', async () => {
	const record = networkHost();
	const wrapper = await mountInstall( networkData( { query: {} } ), record );
	expect( directoryReads() ).toEqual( [ [ 'wp-admin/v1/themes/directory?browse=popular&context=network', undefined ] ] );
	expect( record.addressed ).toEqual( [ [ '/wp-admin/network/theme-install.php?browse=popular', { replace: true } ] ] );
	await wrapper.find( '.wp-filter .filter-links a[data-sort="new"]' ).trigger( 'click' );
	await settle();
	expect( directoryReads().at( -1 ) ).toEqual( [ 'wp-admin/v1/themes/directory?browse=new&context=network', undefined ] );
	expect( record.addressed.at( -1 ) ).toEqual( [ '/wp-admin/network/theme-install.php?browse=new', { replace: false } ] );
	expect( installPath( { theme: 'x' }, 'network' ) ).toBe( 'network/theme-install.php?theme=x' );
	expect( installPath( {} ) ).toBe( 'theme-install.php' );

	// The installed theme: Network Enable, and no Live Preview.
	const actions = cardOf( wrapper, 'detached-enabled' ).findAll( '.theme-actions a, .theme-actions button' );
	expect( actions.map( ( found ) => found.text() ) ).toEqual( [ 'Network Enable', 'Preview' ] );
	expect( actions[ 0 ].attributes( 'aria-label' ) ).toBe( 'Network Enable Detached Enabled' );
} );

test( 'network enable follows the answer: an installed theme\'s Network Enable posts the status request as given, then follows the answer to the network Themes list', async () => {
	const record = networkHost();
	api.respondWith( async ( method, route ) => ( route.startsWith( NETWORK_DIRECTORY ) ? directory( networkCards() ) : ENABLED ) );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'detached-enabled' ).find( '.theme-actions a.activate' ).trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: ENABLE_ROUTE, payload: { stylesheet: 'detached-enabled', action: 'enable' } } );
	expect( record.followed ).toEqual( [ ENABLED ] );
} );

test( 'network enable follows the answer: an install posts themes/install with context=network; the answer\'s card offers Network Enable, which follows its answer', async () => {
	jest.useFakeTimers();
	const record = networkHost();
	api.respondWith( async ( method, route ) => {
		if ( route.startsWith( NETWORK_DIRECTORY ) ) {
			return directory( networkCards() );
		}
		if ( route.startsWith( 'wp-admin/v1/themes/install' ) ) {
			return installAnswer( 'e2e-test-theme', { activate: { request: networkEnable().request }, customize: null, card: { installed: true, active: false, blockTheme: false, button: networkEnable(), customize: null, preview: { label: 'Preview', disabled: false } } } );
		}
		return ENABLED;
	} );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'e2e-test-theme' ).find( '.theme-actions a.theme-install' ).trigger( 'click' );
	await settle();
	expect( api.calls.find( ( call ) => call.method === 'POST' ) ).toEqual( { method: 'POST', route: 'wp-admin/v1/themes/install?context=network', payload: { slug: 'e2e-test-theme', screen: 'theme-install', query: { browse: 'popular' } } } );
	jest.advanceTimersByTime( 1000 );
	await settle();
	const enable = cardOf( wrapper, 'e2e-test-theme' ).find( '.theme-actions a.activate' );
	expect( enable.text() ).toBe( 'Network Enable' );
	await enable.trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: ENABLE_ROUTE, payload: { stylesheet: 'e2e-test-theme', action: 'enable' } } );
	expect( record.followed ).toEqual( [ ENABLED ] );
} );

test( 'network enable: a failed answer is WordPress\'s message in a page notice, and nothing is followed', async () => {
	const record = networkHost();
	api.respondWith( async ( method, route ) => {
		if ( route.startsWith( NETWORK_DIRECTORY ) ) {
			return directory( networkCards() );
		}
		throw apiError( 'Fixture enable failure.' );
	} );
	const wrapper = await mountInstall( networkData(), record );
	await cardOf( wrapper, 'detached-enabled' ).find( '.theme-actions a.activate' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Fixture enable failure.' ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'favorites, search and upload: themes/favorites-user, the directory and themes/upload carry context=network, and the search address is the network\'s', async () => {
	jest.useFakeTimers();
	const record = networkHost();
	api.respondWith( async ( method, route ) => {
		if ( route.startsWith( NETWORK_DIRECTORY ) ) {
			return directory( networkCards() );
		}
		if ( route.startsWith( 'wp-admin/v1/themes/upload' ) ) {
			return uploadAnswer( 'installed', { actions: [
				{ key: 'network_enable', label: 'Network Enable', path: null, request: networkEnable().request },
				{ key: 'themes_page', label: 'Go to Themes page', path: 'network/themes.php', request: null },
			] } );
		}
		return method === 'POST' && route.includes( 'network/themes/status' ) ? ENABLED : { saved: true };
	} );
	const wrapper = await mountInstall( networkData(), record );

	const input = wrapper.find( '#wp-filter-search-input' );
	input.element.value = 'dark';
	await input.trigger( 'input' );
	jest.advanceTimersByTime( 500 );
	await settle();
	expect( directoryReads().at( -1 ) ).toEqual( [ 'wp-admin/v1/themes/directory?search=dark&context=network', undefined ] );
	expect( record.addressed.at( -1 ) ).toEqual( [ '/wp-admin/network/theme-install.php?search=dark', { replace: true } ] );

	await wrapper.find( '.wp-filter .filter-links a[data-sort="favorites"]' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#wporg-username-input' ).setValue( 'fan' );
	await wrapper.find( 'input.favorites-form-submit' ).trigger( 'click' );
	await settle();
	expect( api.calls.filter( ( call ) => call.route.includes( 'favorites-user' ) ) ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/themes/favorites-user?context=network', payload: { user: 'fan' } } ] );
	expect( directoryReads().at( -1 ) ).toEqual( [ 'wp-admin/v1/themes/directory?browse=favorites&user=fan&context=network', undefined ] );

	await wrapper.find( 'button.upload-view-toggle' ).trigger( 'click' );
	const file = wrapper.find( '#themezip' );
	Object.defineProperty( file.element, 'files', { value: [ new File( [ 'PK' ], 'e2e-test-theme.zip', { type: 'application/zip' } ) ], configurable: true } );
	await file.trigger( 'change' );
	await wrapper.find( '.upload-theme form.wp-upload-form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.filter( ( call ) => call.route.includes( 'themes/upload' ) ).map( ( call ) => call.route ) ).toEqual( [ 'wp-admin/v1/themes/upload?context=network' ] );
	const enable = wrapper.findAll( '.upload-theme a' ).find( ( a ) => a.text() === 'Network Enable' );
	await enable.trigger( 'click' );
	await settle();
	expect( api.calls.at( -1 ) ).toEqual( { method: 'POST', route: ENABLE_ROUTE, payload: { stylesheet: 'e2e-test-theme', action: 'enable' } } );
	expect( record.followed ).toEqual( [ ENABLED ] );
} );

test( 'the site\'s page is unchanged: the directory is read with its query as parameters and no context', async () => {
	api.respondWith( async () => directory() );
	await mountInstall( installData(), host() );
	expect( api.calls.filter( ( call ) => call.route === NETWORK_DIRECTORY ) ).toEqual( [ { method: 'GET', route: NETWORK_DIRECTORY, payload: { browse: 'popular' } } ] );
} );
