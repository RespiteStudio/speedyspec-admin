/** @jest-environment jsdom */
// The Site Health tabs, as site-health.php prints them: a plugin tab shows what
// site_health_tab_content printed (its script run) under the header, with WordPress's title; with
// more than four tabs three are inline and the others behind the ellipsis button; an unknown tab
// shows the header only, with the first tab's title. Neither runs a test; the ring shows the stored
// score, as recalculateProgression() does on load on every tab but Status.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { MANY_TABS, loadContracts, mountSiteHealth, pluginTabData, scored } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__detachedFixtureTab;
	resetContracts();
} );

const nav = ( wrapper ) => wrapper.find( 'nav.health-check-tabs-wrapper' );
const tabs = ( found ) => found.findAll( 'a.health-check-tab' ).map( ( a ) => [ a.text(), a.attributes( 'href' ), a.classes( 'active' ) ] );

test( 'a plugin tab: its content after the header, its script run, its title; no Status or Info body, no request, the ring loading', async () => {
	const wrapper = await mountSiteHealth( pluginTabData( { tabs: { ...MANY_TABS, inline: MANY_TABS.inline.map( ( tab ) => ( { ...tab, current: tab.slug === 'detached-fixture' } ) ), more: MANY_TABS.more.map( ( tab ) => ( { ...tab, current: false } ) ) } } ) );
	const content = wrapper.find( '.detached-fixture-tab' );
	expect( [
		content.text(),
		window.__detachedFixtureTab,
		wrapper.find( 'hr.wp-header-end' ).element.compareDocumentPosition( content.element ) & Node.DOCUMENT_POSITION_FOLLOWING,
		wrapper.find( '.health-check-body' ).exists(),
		wrapper.record.titles,
		api.calls.length,
		wrapper.find( '.site-health-progress-wrapper' ).classes( 'loading' ),
		nav( wrapper ).find( 'a.health-check-tab.active' ).text(),
	] ).toEqual( [ 'Fixture tab detached-fixture', 'detached-fixture', Node.DOCUMENT_POSITION_FOLLOWING, false, [ 'Site Health - Fixture' ], 0, true, 'Fixture' ] );
} );

test( 'a plugin tab: the ring shows the stored score as soon as the tab loads, spoken, and nothing is requested or stored', async () => {
	const stored = scored( { good: 15, recommended: 4, critical: 1 } );
	const wrapper = await mountSiteHealth( pluginTabData( { storedProgress: { ...stored, hasResults: true } } ) );
	const ring = wrapper.find( '.site-health-progress-wrapper' );
	expect( [
		ring.classes(),
		ring.find( '.site-health-progress' ).classes( 'hidden' ),
		ring.find( 'circle#bar' ).attributes( 'style' ),
		ring.find( '.site-health-progress-label' ).text(),
		wrapper.record.spoken,
		api.calls.length,
	] ).toEqual( [
		[ 'health-check-title-section', 'site-health-progress-wrapper', 'orange', 'hide-if-no-js' ],
		false,
		'stroke-dashoffset: ' + stored.progress.dashOffset + 'px;',
		'Should be improved',
		[ 'All site health tests have finished running. There are items that should be addressed.' ],
		0,
	] );
} );

test( 'many tabs: three inline, the other two behind the ellipsis button, which shows and hides them', async () => {
	const wrapper = await mountSiteHealth( pluginTabData( { tab: 'detached-fixture-3', title: 'Site Health - Fixture 3', tabs: MANY_TABS, tabHtml: null } ) );
	const button = nav( wrapper ).find( 'button.health-check-tab.health-check-offscreen-nav-wrapper' );
	expect( [
		nav( wrapper ).classes(),
		tabs( nav( wrapper ) ).slice( 0, 3 ),
		button.attributes( 'aria-haspopup' ),
		tabs( button.find( '.health-check-offscreen-nav' ) ),
		button.classes( 'visible' ),
	] ).toEqual( [
		[ 'health-check-tabs-wrapper', 'hide-if-no-js', 'tab-count-5' ],
		[ [ 'Status', '/wp-admin/site-health.php?tab', false ], [ 'Info', '/wp-admin/site-health.php?tab=debug', false ], [ 'Fixture', '/wp-admin/site-health.php?tab=detached-fixture', false ] ],
		'true',
		[ [ 'Fixture 2', '/wp-admin/site-health.php?tab=detached-fixture-2', false ], [ 'Fixture 3', '/wp-admin/site-health.php?tab=detached-fixture-3', true ] ],
		false,
	] );
	await button.trigger( 'click' );
	expect( button.classes( 'visible' ) ).toBe( true );
	await button.trigger( 'click' );
	expect( button.classes( 'visible' ) ).toBe( false );
} );

test( 'an unknown tab: the header only, with the Status title WordPress gives', async () => {
	const wrapper = await mountSiteHealth( pluginTabData( { tab: 'nope', title: 'Site Health - Status', tabHtml: null } ) );
	expect( [
		wrapper.find( '.health-check-header' ).exists(),
		wrapper.find( '.health-check-body' ).exists(),
		wrapper.find( '.wp-admin-site-health-tab' ).exists(),
		wrapper.record.titles,
		api.calls.length,
	] ).toEqual( [ true, false, false, [ 'Site Health - Status' ], 0 ] );
} );
