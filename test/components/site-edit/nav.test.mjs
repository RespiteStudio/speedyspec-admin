/** @jest-environment jsdom */
// The Edit Site tab strip (core/site-edit-nav), as network_edit_site_nav() prints it
// (wp-includes/admin/ms.php:1088-1182) with the header's Visit and Dashboard links: the tabs
// WordPress gives, in its order, the current one marked, each opened through the router (a tab
// that is not native, such as Themes, is the classic screen in the frame, as WordPress's router
// answers it), a plugin's tab from network_edit_site_nav_links, labels as text.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { tabsOf } from '../../../site/components/core/site-edit-nav.js';
import { ID, host, loadContracts, mountNav, navData } from './data.mjs';

beforeEach( async () => {
	await loadContracts();
} );
afterEach( () => {
	document.body.innerHTML = '';
	delete window.__ran;
	resetContracts();
} );

test( 'page from data: Visit | Dashboard, then the four tabs in classic markup, Info current', async () => {
	const wrapper = await mountNav( navData( 'site-info' ) );
	const actions = wrapper.find( 'p.edit-site-actions' );
	expect( actions.text().replace( /\s+/g, ' ' ) ).toBe( 'Visit | Dashboard' );
	expect( actions.findAll( 'a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [ 'http://localhost:8891/detached-s-0e7e5e57-edit/', 'http://localhost:8891/detached-s-0e7e5e57-edit/wp-admin/' ] );
	const nav = wrapper.find( 'nav.nav-tab-wrapper.wp-clearfix' );
	expect( nav.attributes( 'aria-label' ) ).toBe( 'Secondary menu' );
	const tabs = nav.findAll( 'a.nav-tab' );
	expect( tabs.map( ( a ) => [ a.attributes( 'id' ), a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'site-info', 'Info', `/wp-admin/network/site-info.php?id=${ ID }` ],
		[ 'site-users', 'Users', `/wp-admin/network/site-users.php?id=${ ID }` ],
		[ 'site-themes', 'Themes', `/wp-admin/network/site-themes.php?id=${ ID }` ],
		[ 'site-settings', 'Settings', `/wp-admin/network/site-settings.php?id=${ ID }` ],
	] );
	expect( nav.findAll( 'a.nav-tab-active' ).map( ( a ) => [ a.attributes( 'id' ), a.attributes( 'aria-current' ) ] ) ).toEqual( [ [ 'site-info', 'page' ] ] );
	expect( tabs.map( ( a ) => a.attributes( 'data-native' ) ) ).toEqual( [ 'true', 'false', 'false', 'true' ] );
} );

test( 'a tab opens through the router, a native one and one WordPress sends as classic alike; a modified click is the browser\'s', async () => {
	const record = host();
	const wrapper = await mountNav( navData( 'site-info' ), record );
	await wrapper.find( 'a#site-settings' ).trigger( 'click', { button: 0 } );
	await wrapper.find( 'a#site-themes' ).trigger( 'click', { button: 0 } );
	await wrapper.find( 'a#site-users' ).trigger( 'click', { button: 0, ctrlKey: true } );
	expect( record.navigated ).toEqual( [ `/wp-admin/network/site-settings.php?id=${ ID }`, `/wp-admin/network/site-themes.php?id=${ ID }` ] );
} );

test( 'filtered tabs: a plugin\'s tab shows where WordPress puts it; WordPress leaving a tab out leaves it out; labels are text', async () => {
	const nav = navData( 'site-settings' );
	nav.tabs = [
		nav.tabs[ 0 ],
		nav.tabs[ 3 ],
		{ id: 'detached-fixture', label: 'Fixture <img src=x onerror="window.__ran=1">', path: `network/site-info.php?detached-fixture-tab=1&id=${ ID }`, current: false, native: true },
	];
	const wrapper = await mountNav( nav );
	const tabs = wrapper.findAll( 'a.nav-tab' );
	expect( tabs.map( ( a ) => a.attributes( 'id' ) ) ).toEqual( [ 'site-info', 'site-settings', 'detached-fixture' ] );
	expect( tabs[ 2 ].text() ).toBe( 'Fixture <img src=x onerror="window.__ran=1">' );
	expect( tabs[ 2 ].attributes( 'href' ) ).toBe( `/wp-admin/network/site-info.php?detached-fixture-tab=1&id=${ ID }` );
	expect( wrapper.find( 'nav img' ).exists() ).toBe( false );
	expect( wrapper.find( 'a.nav-tab-active' ).attributes( 'id' ) ).toBe( 'site-settings' );
} );

test( 'tabsOf: an address another scheme gives is no tab', () => {
	const where = { pathname: '/wp-admin/network/site-info.php', search: '' };
	expect( tabsOf( { tabs: [ { id: 'x', label: 'X', path: 'javascript:alert(1)', current: false, native: false }, { id: 'y', label: 'Y', path: 'network/y.php', current: true, native: false } ] }, where ) )
		.toEqual( [ { id: 'y', label: 'Y', href: '/wp-admin/network/y.php', current: true, native: false } ] );
} );

test( 'a label WordPress decoded as classic\'s esc_html() shows it ("&", not "&amp;") is shown as that text', async () => {
	const nav = navData( 'site-info' );
	nav.tabs = [ ...nav.tabs, { id: 'detached-amp', label: 'Fixture & <tab> –', path: `network/site-info.php?detached-amp=1&id=${ ID }`, current: false, native: true } ];
	const wrapper = await mountNav( nav );
	const tab = wrapper.find( 'a#detached-amp' );
	expect( tab.text() ).toBe( 'Fixture & <tab> –' );
	expect( tab.element.innerHTML ).toBe( 'Fixture &amp; &lt;tab&gt; –' );
} );
