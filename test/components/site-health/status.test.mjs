/** @jest-environment jsdom */
// The Site Health page (core/site-health) and its Status tab (site-health/status.js), as
// site-health.php prints them and site-health.js fills them: the frame's title and the body classes,
// the three issue groups with their count headings, Passed tests, the all-clear block, a plugin tab's
// content (its script run), and a failed read.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import contract from '../../../site/contracts/core/site-health.js';
import * as page from '../../../site/components/core/site-health.js';
import { HTTPS_STATUS, PHP_SESSIONS, PLUGIN_VERSION, coreResult, host, loadContracts, mountSiteHealth, pluginTabData, resultAnswer, statusData } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	api.respondWith( async ( method, route, payload ) => ( route === 'wp-admin/v1/site-health/result' ? resultAnswer( payload.counts ) : {} ) );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__detachedFixtureTab;
	resetContracts();
} );

const flat = ( found ) => found.text().replace( /\s+/g, ' ' ).trim();
const group = ( wrapper, status ) => wrapper.find( '#health-check-issues-' + status );

test( 'the contract: a page, 1.0.0, data, the before and after slots; the page loads site-health.css', () => {
	expect( [ contract.id, contract.version, contract.page, Object.keys( contract.props ), contract.props.data.required, Object.keys( contract.slots ), contract.emits, page.stylesheets ] ).toEqual( [
		'core/site-health', '1.0.0', true, [ 'data', 'page' ], true, [ 'before-content', 'after-content' ], [], [ 'site-health' ],
	] );
} );

test( 'page from data: the frame title, the body classes while shown, the Status tab\'s heading and its groups', async () => {
	const wrapper = await mountSiteHealth( statusData( { status: { direct: [ HTTPS_STATUS, PHP_SESSIONS, PLUGIN_VERSION, coreResult( 'ssl_support', 'SSL', 'recommended' ) ], async: [] } } ) );
	const body = wrapper.find( 'div.health-check-body.health-check-status-tab' );
	expect( [
		wrapper.record.titles,
		document.body.classList.contains( 'site-health-php' ) && document.body.classList.contains( 'site-health' ),
		body.classes(),
		flat( body.find( '.site-status-has-issues > h2' ) ),
		flat( body.find( '.site-status-has-issues > p' ) ),
		[ 'critical', 'recommended', 'good' ].map( ( status ) => [ flat( group( wrapper, status ).find( 'h3.site-health-issue-count-title' ) ), group( wrapper, status ).find( 'h3 .issue-count' ).text(), group( wrapper, status ).classes( 'hidden' ) ] ),
		[ 'critical', 'recommended', 'good' ].map( ( status ) => wrapper.findAll( `#health-check-site-status-${ status }.health-check-accordion.issues .health-check-accordion-trigger .title` ).map( ( title ) => title.text() ) ),
	] ).toEqual( [
		[ 'Site Health - Status' ],
		true,
		[ 'health-check-body', 'health-check-status-tab', 'hide-if-no-js' ],
		'Site Health Status',
		'The site health check shows information about your WordPress configuration and items that may need your attention.',
		[ [ '1 critical issue', '1', false ], [ '2 recommended improvements', '2', false ], [ '1 item with no issues detected', '1', true ] ],
		[ [ 'Your website does not use HTTPS' ], [ 'You should remove inactive plugins', 'SSL' ], [ 'No PHP sessions detected' ] ],
	] );
	// The groups' descriptions, as classic prints them.
	expect( flat( group( wrapper, 'critical' ).find( ':scope > p' ) ) ).toBe( 'Critical issues are items that may have a high impact on your site’s performance or security. Resolving these issues should be prioritized.' );
	expect( group( wrapper, 'good' ).find( ':scope > p' ).exists() ).toBe( false );
	wrapper.unmount();
	expect( document.body.classList.contains( 'site-health-php' ) ).toBe( false );
} );

test( 'page from data: before the tests answer, the critical and recommended groups are hidden with zero counts', async () => {
	const wrapper = await mountSiteHealth( statusData( { status: { direct: [], async: [ { key: 'x', label: 'X', run: 'route', path: 'wp-admin/v1/site-health/tests/x', headers: [], core: true } ] } } ), host(), { held: true } );
	expect( [ 'critical', 'recommended', 'good' ].map( ( status ) => [ flat( group( wrapper, status ).find( 'h3' ) ), group( wrapper, status ).classes( 'hidden' ) ] ) ).toEqual( [
		[ '0 critical issues', true ], [ '0 recommended improvements', true ], [ '0 items with no issues detected', true ],
	] );
} );

test( 'page from data: the all-clear block shows at a score of 100, and the issues block hides', async () => {
	const wrapper = await mountSiteHealth( statusData( { status: { direct: [ PHP_SESSIONS ], async: [] } } ) );
	const clear = wrapper.find( '.site-status-all-clear' );
	expect( [ clear.classes( 'hide' ), wrapper.find( '.site-status-has-issues' ).classes( 'hide' ), flat( clear.find( '.encouragement' ) ), clear.find( '.dashicons.dashicons-smiley' ).exists(), flat( clear.findAll( 'p' ).at( 2 ) ) ] ).toEqual( [ false, true, 'Great job!', true, 'Everything is running smoothly here.' ] );
} );

test( 'page from data: with issues the all-clear block stays hidden', async () => {
	const wrapper = await mountSiteHealth();
	expect( [ wrapper.find( '.site-status-all-clear' ).classes( 'hide' ), wrapper.find( '.site-status-has-issues' ).classes( 'hide' ) ] ).toEqual( [ true, false ] );
} );

test( 'page from data: a plugin tab shows what site_health_tab_content printed, its script run, and no Status tab', async () => {
	const wrapper = await mountSiteHealth( pluginTabData() );
	expect( [ wrapper.find( '.detached-fixture-tab' ).text(), window.__detachedFixtureTab, wrapper.find( '.health-check-status-tab' ).exists(), wrapper.record.titles ] ).toEqual( [ 'Fixture tab detached-fixture', 'detached-fixture', false, [ 'Site Health - Fixture' ] ] );
} );

test( 'page from data: an unknown tab without content shows the header only', async () => {
	const wrapper = await mountSiteHealth( pluginTabData( { tab: 'nope', title: 'Site Health - Status', tabHtml: null } ) );
	expect( [ wrapper.find( '.health-check-header' ).exists(), wrapper.find( '.health-check-body' ).exists(), wrapper.find( '.wp-admin-site-health-tab' ).exists() ] ).toEqual( [ true, false, false ] );
} );

test( 'a failed read says so, and runs no test', async () => {
	const wrapper = await mountSiteHealth( { failed: true } );
	expect( [ wrapper.find( '.wp-admin-site-health-failed' ).text(), wrapper.find( '.health-check-header' ).exists(), api.calls.length ] ).toEqual( [ 'An error occurred while processing your request. Please try again later.', false, 0 ] );
} );
