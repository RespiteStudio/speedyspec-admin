/** @jest-environment jsdom */
// The Site Health header (site-health/header.js), as site-health.php prints it and site-health.js
// changes it: the HTTPS notice of `https_updated`, dismissible; the score's ring and label (loading
// while the tests run, then the answer's); the tabs (`nav.health-check-tabs-wrapper`), more than four
// behind the ellipsis button, which toggles `visible`; then `hr.wp-header-end`.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { MANY_TABS, PHP_SESSIONS, PLUGIN_VERSION, host, loadContracts, mountSiteHealth, pluginTabData, resultAnswer, settle, statusData } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	api.respondWith( async ( method, route, payload ) => ( route === 'wp-admin/v1/site-health/result' ? resultAnswer( payload.counts ) : {} ) );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	resetContracts();
} );

const flat = ( found ) => found.text().replace( /\s+/g, ' ' ).trim();

test( 'header: the title section, the loading ring (hidden: a plugin tab with nothing stored), the tabs, then hr.wp-header-end; the page host\'s h1 is the only one', async () => {
	const wrapper = await mountSiteHealth( pluginTabData( { tabHtml: null } ) );
	const header = wrapper.find( 'div.health-check-header' );
	const ring = header.find( 'div.health-check-title-section.site-health-progress-wrapper' );
	const nav = header.find( 'nav' );
	expect( [
		header.exists(),
		wrapper.findAll( 'h1' ).length,
		ring.classes(),
		ring.find( '.site-health-progress' ).classes(),
		ring.findAll( 'svg circle' ).map( ( circle ) => [ circle.attributes( 'r' ), circle.attributes( 'stroke-dasharray' ) ] ),
		ring.find( 'svg circle#bar' ).exists(),
		flat( ring.find( '.site-health-progress-label' ) ),
		nav.classes(),
		nav.attributes( 'aria-label' ),
		nav.findAll( 'a.health-check-tab' ).map( ( a ) => [ a.text(), a.attributes( 'href' ), a.classes( 'active' ) ] ),
		nav.find( '.health-check-offscreen-nav-wrapper' ).exists(),
		header.element.nextElementSibling?.matches( 'hr.wp-header-end' ),
	] ).toEqual( [
		true,
		0,
		[ 'health-check-title-section', 'site-health-progress-wrapper', 'loading', 'hide-if-no-js' ],
		[ 'site-health-progress', 'hidden' ],
		[ [ '90', '565.48' ], [ '90', '565.48' ] ],
		true,
		'Results are still loading…',
		[ 'health-check-tabs-wrapper', 'hide-if-no-js', 'tab-count-2' ],
		'Secondary menu',
		[ [ 'Status', '/wp-admin/site-health.php?tab', true ], [ 'Info', '/wp-admin/site-health.php?tab=debug', false ] ],
		false,
		true,
	] );
} );

test( 'header: the ring and label show the answer\'s score once the tests ran', async () => {
	const wrapper = await mountSiteHealth( statusData( { status: { direct: [ PHP_SESSIONS, PLUGIN_VERSION ], async: [] } } ) );
	const ring = wrapper.find( '.site-health-progress-wrapper' );
	const answer = resultAnswer( { good: 1, recommended: 1 } );
	expect( [ ring.classes( 'loading' ), ring.classes( 'orange' ), ring.classes( 'green' ), ring.find( 'circle#bar' ).attributes( 'style' ), flat( ring.find( '.site-health-progress-label' ) ) ] ).toEqual( [
		false, true, false, `stroke-dashoffset: ${ answer.progress.dashOffset }px;`, 'Should be improved',
	] );
} );

test( 'header: a good score is green, labelled Good', async () => {
	const wrapper = await mountSiteHealth( statusData( { status: { direct: [ PHP_SESSIONS ], async: [] } } ) );
	const ring = wrapper.find( '.site-health-progress-wrapper' );
	expect( [ ring.classes( 'green' ), ring.classes( 'orange' ), ring.find( 'circle#bar' ).attributes( 'style' ), flat( ring.find( '.site-health-progress-label' ) ) ] ).toEqual( [ true, false, 'stroke-dashoffset: 0px;', 'Good' ] );
} );

test( 'header: on a plugin tab with nothing stored the ring hides and stays loading, as recalculateProgression() leaves it', async () => {
	const wrapper = await mountSiteHealth( pluginTabData() );
	expect( [ wrapper.find( '.site-health-progress-wrapper' ).classes( 'loading' ), wrapper.find( '.site-health-progress' ).classes( 'hidden' ), api.calls.length, wrapper.record.spoken ] ).toEqual( [ true, true, 0, [] ] );
} );

test( 'notice: https_updated=1 is the dismissible success notice, =0 the error notice; Dismiss removes it', async () => {
	const success = await mountSiteHealth( statusData( { notice: { type: 'success', markup: 'Site URLs switched to HTTPS.' } } ) );
	const notice = success.find( '.health-check-header div#message' );
	expect( [ notice.classes(), flat( notice.find( 'p' ) ), notice.find( 'button.notice-dismiss .screen-reader-text' ).text() ] ).toEqual( [
		[ 'notice', 'notice-success', 'is-dismissible' ], 'Site URLs switched to HTTPS.', 'Dismiss this notice.',
	] );
	await notice.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( success.find( 'div#message' ).exists() ).toBe( false );

	const error = await mountSiteHealth( statusData( { notice: { type: 'error', markup: 'Site URLs could not be switched to HTTPS.' } } ), host() );
	expect( [ error.find( 'div#message' ).classes(), flat( error.find( 'div#message p' ) ) ] ).toEqual( [ [ 'notice', 'notice-error', 'is-dismissible' ], 'Site URLs could not be switched to HTTPS.' ] );
} );

test( 'notice: its markup runs nothing', async () => {
	const wrapper = await mountSiteHealth( statusData( { notice: { type: 'success', markup: 'Done <img src=x onerror="window.__ran=1"><script>window.__ran=1</script>' } } ) );
	expect( [ wrapper.find( '#message img' ).exists(), wrapper.find( '#message script' ).exists(), window.__ran ] ).toEqual( [ false, false, undefined ] );
} );

test( 'tabs: more than four, three inline and the others behind the ellipsis button, which toggles visible', async () => {
	const wrapper = await mountSiteHealth( pluginTabData( { tabs: MANY_TABS, tab: 'detached-fixture-3', tabHtml: null } ) );
	const nav = wrapper.find( 'nav.health-check-tabs-wrapper' );
	const button = nav.find( 'button.health-check-tab.health-check-offscreen-nav-wrapper' );
	expect( [
		nav.classes( 'tab-count-5' ),
		nav.findAll( ':scope > a.health-check-tab' ).map( ( a ) => a.text() ),
		[ button.attributes( 'type' ), button.attributes( 'aria-haspopup' ) ],
		button.find( '.dashicons.dashicons-ellipsis' ).exists(),
		flat( button.find( '.screen-reader-text' ) ),
		button.findAll( '.health-check-offscreen-nav a.health-check-tab' ).map( ( a ) => [ a.text(), a.attributes( 'href' ), a.classes( 'active' ) ] ),
		button.classes( 'visible' ),
	] ).toEqual( [
		true,
		[ 'Status', 'Info', 'Fixture' ],
		[ 'button', 'true' ],
		true,
		'Show or hide extra menu items',
		[ [ 'Fixture 2', '/wp-admin/site-health.php?tab=detached-fixture-2', false ], [ 'Fixture 3', '/wp-admin/site-health.php?tab=detached-fixture-3', true ] ],
		false,
	] );
	await button.trigger( 'click' );
	expect( button.classes( 'visible' ) ).toBe( true );
	await button.trigger( 'click' );
	await settle();
	expect( button.classes( 'visible' ) ).toBe( false );
} );
