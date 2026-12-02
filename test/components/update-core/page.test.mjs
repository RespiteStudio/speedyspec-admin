/** @jest-environment jsdom */
// WordPress Updates (update-core.php) from its page data: the intro, the notices of the query, the
// current version and the last-checked line with Check again, the core section, the preamble a
// plugin printed (core_upgrade_preamble, its script runs, as classic), the body class and the frame
// title; a page that could not be prepared says so.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import contract from '../../../site/contracts/core/update-core.js';
import { stylesheets } from '../../../site/components/core/update-core.js';
import { CURRENT, INTRO, autoUpdates, coreSection, host, loadContracts, mountUpdateCore, settle, updateCoreData } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;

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
	delete window.__detachedFixturePreamble;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'the contract is the page contract core/update-core 1.0.0, and the page needs no own stylesheet', () => {
	expect( contract ).toMatchObject( { id: 'core/update-core', version: '1.0.0', page: true, emits: [ 'saved' ] } );
	expect( stylesheets ).toEqual( [] );
} );

test( 'page from data: the intro, the current version, the last-checked line with Check again, the core section, the body class and the frame title', async () => {
	const record = host();
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	const page = wrapper.find( '.wp-admin-update-core' );
	expect( page.find( ':scope > p' ).text() ).toBe( INTRO );
	expect( page.find( 'h2.wp-current-version' ).text() ).toBe( 'Current version: ' + CURRENT );
	expect( page.find( 'p.update-last-checked' ).text() ).toBe( 'Last checked on November 30, 2026 at 9:15 am UTC. Check again.' );
	expect( page.find( 'p.update-last-checked a' ).attributes( 'href' ) ).toBe( '/wp-admin/update-core.php?force-check=1' );
	expect( page.find( 'p.auto-update-status' ).exists() ).toBe( true );
	expect( page.find( 'h2.response' ).text() ).toBe( 'An updated version of WordPress is available.' );
	// In classic's order: the auto-update box, then the heading of the offers.
	const order = [ ...page.element.querySelectorAll( 'h2.wp-current-version, p.update-last-checked, p.auto-update-status, h2.response, ul.core-updates' ) ].map( ( el ) => el.className );
	expect( order ).toEqual( [ 'wp-current-version', 'update-last-checked', 'auto-update-status', 'response', 'core-updates' ] );
	expect( document.body.classList.contains( 'update-core-php' ) ).toBe( true );
	expect( record.titles ).toEqual( [ 'WordPress Updates' ] );
	// The page host renders the top-level heading.
	expect( wrapper.find( 'h1' ).exists() ).toBe( false );
	wrapper.unmount();
	expect( document.body.classList.contains( 'update-core-php' ) ).toBe( false );
} );

test( 'page from data: the notices of the query show after the intro; a dismissible one closes', async () => {
	const notices = [
		{ type: 'success', markup: 'The unchecked translation updates will remain available until you select them.', dismissible: false },
		{ type: 'success', markup: 'Automatic updates for all WordPress versions have been enabled. Thank you!', dismissible: true },
	];
	const wrapper = await mountUpdateCore( updateCoreData( { notices } ) );
	const shown = wrapper.findAll( '.wp-admin-update-core > .notice.notice-success' );
	expect( shown.map( ( notice ) => notice.find( 'p' ).text() ) ).toEqual( notices.map( ( notice ) => notice.markup ) );
	expect( shown.map( ( notice ) => notice.classes( 'is-dismissible' ) ) ).toEqual( [ false, true ] );
	await shown[ 1 ].find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.findAll( '.wp-admin-update-core > .notice-success' ).map( ( notice ) => notice.text() ) ).toEqual( [ notices[ 0 ].markup ] );
} );

test( 'page from data: a notice shows with the class of its type: error, warning, info, success', async () => {
	const notices = [ 'error', 'warning', 'info', 'success', 'other' ].map( ( type ) => ( { type, markup: 'A ' + type + ' notice.', dismissible: false } ) );
	const wrapper = await mountUpdateCore( updateCoreData( { notices } ) );
	const classes = wrapper.findAll( '.wp-admin-update-core > .notice:not(.inline)' ).map( ( notice ) => notice.classes().filter( ( name ) => name.startsWith( 'notice-' ) ) );
	expect( classes ).toEqual( [ [ 'notice-error' ], [ 'notice-warning' ], [ 'notice-info' ], [ 'notice-success' ], [ 'notice-success' ] ] );
} );

test( 'page from data: without update_core there is no core section, the last-checked line still shows', async () => {
	const wrapper = await mountUpdateCore( updateCoreData( { core: null } ) );
	expect( wrapper.find( 'p.update-last-checked' ).exists() ).toBe( true );
	expect( wrapper.find( 'h2.response' ).exists() ).toBe( false );
	expect( wrapper.find( 'ul.core-updates' ).exists() ).toBe( false );
	expect( wrapper.find( 'p.auto-update-status' ).exists() ).toBe( false );
} );

test( 'page from data: a page that could not be prepared says so and shows nothing else', async () => {
	const wrapper = await mountUpdateCore( { failed: true } );
	expect( wrapper.find( '.wp-admin-update-core-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( '.wp-admin-update-core' ).exists() ).toBe( false );
} );

test( 'page from data: offer texts with markup run nothing', async () => {
	const wrapper = await mountUpdateCore( updateCoreData( { core: coreSection( { heading: 'An <img src=x onerror="window.__ran=1"> heading', footer: '<img src=x onerror="window.__ran=1"><script>window.__ran=1</script>Footer' } ) } ) );
	await settle();
	expect( wrapper.find( 'img' ).exists() ).toBe( false );
	expect( wrapper.find( 'script' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'check again: the link opens its path through the router, reads nothing itself and posts nothing', async () => {
	const record = host();
	const wrapper = await mountUpdateCore( updateCoreData(), record );
	await wrapper.find( 'p.update-last-checked a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/update-core.php?force-check=1' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'check again: on a network the link is the network admin\'s', async () => {
	const record = host( { origin: 'http://localhost', pathname: '/wp-admin/network/update-core.php', search: '' } );
	const data = updateCoreData( { context: 'network' } );
	data.lastChecked.checkAgain.path = 'network/update-core.php?force-check=1';
	const wrapper = await mountUpdateCore( data, record );
	await wrapper.find( 'p.update-last-checked a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/update-core.php?force-check=1' ] );
} );

test( 'plugin output: the preamble a plugin printed shows after the sections with its script run, and the after-settings output in the auto-update box', async () => {
	const data = updateCoreData( {
		core: coreSection( { autoUpdates: autoUpdates( { afterHtml: '<p class="detached-fixture-auto-updates">Fixture auto-updates</p>' } ) } ),
		preambleHtml: '<div class="detached-fixture-preamble">Fixture preamble<script>window.__detachedFixturePreamble = true;</script></div>',
	} );
	const wrapper = await mountUpdateCore( data );
	await settle();
	expect( wrapper.find( '.detached-fixture-preamble' ).element.firstChild.textContent ).toBe( 'Fixture preamble' );
	expect( window.__detachedFixturePreamble ).toBe( true );
	expect( wrapper.find( '.detached-fixture-auto-updates' ).text() ).toBe( 'Fixture auto-updates' );
	// The preamble is the last thing of the page, as `core_upgrade_preamble` fires after the tables.
	const last = [ ...wrapper.find( '.wp-admin-update-core' ).element.children ].filter( ( el ) => el.tagName !== 'DIALOG' ).pop();
	expect( last.querySelector( '.detached-fixture-preamble' ) ).not.toBeNull();
} );
