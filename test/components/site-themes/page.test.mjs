/** @jest-environment jsdom */
// Edit Site's Themes tab (core/site-themes) as WordPress's data describes it
// (WP_MS_Themes_List_Table in site-themes-network, wp-admin/network/site-themes.php): the tab
// strip with Visit and Dashboard, the messages, the note, the search form with the site's id, the
// views, the list form, the site's active theme, the refusal, the body class, and what plugins
// print.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { ID, STATUS, TITLE, host, loadContracts, mountSiteThemes, navData, row, rowIds, settle, themeRow, themesData, views } from './data.mjs';

// jsdom cannot navigate: a click on a link is stopped at the document, after the page has seen it.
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
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

test( 'page from data: the tab strip with Visit and Dashboard, Themes current, then the note, the search form, the views and the list form of network/site-themes.php; the title and the body class', async () => {
	const wrapper = await mountSiteThemes();
	const root = wrapper.find( '.wp-admin-site-themes' );
	expect( root.findAll( 'p.edit-site-actions a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( navData().actions.map( ( action ) => [ action.label, action.href ] ) );
	expect( root.findAll( 'nav.nav-tab-wrapper a.nav-tab' ).map( ( a ) => [ a.attributes( 'id' ), a.attributes( 'data-native' ) ] ) ).toEqual( [ [ 'site-info', 'true' ], [ 'site-users', 'true' ], [ 'site-themes', 'true' ], [ 'site-settings', 'true' ] ] );
	expect( root.find( 'a#site-themes' ).classes() ).toContain( 'nav-tab-active' );
	expect( root.find( 'p.wp-admin-site-themes-note' ).text() ).toBe( 'Network enabled themes are not shown on this screen.' );
	const order = [ ...root.element.children ].map( ( node ) => node.tagName.toLowerCase() + ( node.className && typeof node.className === 'string' ? '.' + node.className.split( ' ' )[ 0 ] : '' ) );
	expect( order.indexOf( 'nav.nav-tab-wrapper' ) ).toBeLessThan( order.indexOf( 'p.wp-admin-site-themes-note' ) );
	expect( order.indexOf( 'p.wp-admin-site-themes-note' ) ).toBeLessThan( order.indexOf( 'form.wp-admin-site-themes-search' ) );
	expect( order.indexOf( 'form.wp-admin-site-themes-search' ) ).toBeLessThan( order.indexOf( 'ul.subsubsub' ) );
	expect( order.indexOf( 'ul.subsubsub' ) ).toBeLessThan( order.indexOf( 'form.wp-admin-site-themes-form' ) );
	const search = wrapper.find( 'form.wp-admin-site-themes-search' );
	expect( search.attributes( 'method' ) ).toBe( 'get' );
	expect( search.find( '#theme-search-input' ).exists() ).toBe( true );
	expect( search.find( 'input[type="hidden"][name="id"]' ).element.value ).toBe( String( ID ) );
	const form = wrapper.find( 'form.wp-admin-site-themes-form' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	expect( form.attributes( 'action' ) ).toBeUndefined();
	expect( form.find( 'input[type="hidden"][name="id"]' ).element.value ).toBe( String( ID ) );
	expect( form.find( 'table.wp-list-table.widefat.plugins' ).exists() ).toBe( true );
	expect( wrapper.findAll( 'thead tr > *' ).map( ( cell ) => cell.attributes( 'id' ) ?? '' ) ).toEqual( [ 'cb', 'name', 'description' ] );
	expect( rowIds( wrapper ) ).toEqual( [ 'alpha', 'beta', 'gamma' ] );
	expect( wrapper.findAll( 'h2.screen-reader-text' ).map( ( h2 ) => h2.text() ) ).toEqual( [ 'Filter site themes list', 'Site themes list' ] );
	expect( wrapper.record.titles ).toContain( TITLE );
	expect( document.body.classList.contains( 'site-themes-php' ) ).toBe( true );
	wrapper.unmount();
	expect( document.body.classList.contains( 'site-themes-php' ) ).toBe( false );
} );

test( 'page from data: each row\'s Enable or Disable as classic labels it, no Delete, no update row and no auto-updates cell', async () => {
	const wrapper = await mountSiteThemes();
	expect( themeRow( wrapper, 'alpha' ).findAll( '.row-actions > span' ).map( ( span ) => [ span.classes(), span.find( 'a' ).text(), span.find( 'a' ).attributes( 'aria-label' ) ] ) ).toEqual( [ [ [ 'disable' ], 'Disable', 'Disable Theme alpha' ] ] );
	expect( themeRow( wrapper, 'gamma' ).findAll( '.row-actions > span' ).map( ( span ) => span.find( 'a' ).text() ) ).toEqual( [ 'Enable' ] );
	expect( wrapper.findAll( '#the-list .row-actions span.delete' ) ).toHaveLength( 0 );
	expect( wrapper.findAll( '#the-list tr.plugin-update-tr' ) ).toHaveLength( 0 );
	expect( wrapper.findAll( '#the-list td.column-auto-updates' ) ).toHaveLength( 0 );
	expect( themeRow( wrapper, 'alpha' ).classes() ).toContain( 'active' );
	expect( themeRow( wrapper, 'gamma' ).classes() ).toContain( 'inactive' );
} );

test( 'active label: the site\'s theme shows " — Active Theme" after its name, a child " — Active Child Theme", as text', async () => {
	const items = [ row( 'base', { name: 'Base', activeLabel: 'Active Theme' } ), row( 'kid', { name: 'Kid', activeLabel: 'Active Child Theme' } ), row( 'other', { name: 'Other' } ) ];
	const wrapper = await mountSiteThemes( themesData( { items } ) );
	expect( themeRow( wrapper, 'base' ).find( '.theme-title strong' ).text() ).toBe( 'Base — Active Theme' );
	expect( themeRow( wrapper, 'kid' ).find( '.theme-title strong' ).text() ).toBe( 'Kid — Active Child Theme' );
	expect( themeRow( wrapper, 'other' ).find( '.theme-title strong' ).text() ).toBe( 'Other' );
	expect( themeRow( wrapper, 'base' ).find( '.theme-title' ).attributes( 'aria-label' ) ).toBe( 'Base' );
} );

test( 'page from data: the views link to the tab with the site\'s id, the current one marked', async () => {
	const wrapper = await mountSiteThemes( themesData( { views: views( 'disabled' ), query: { theme_status: 'disabled' } } ) );
	expect( wrapper.findAll( 'ul.subsubsub li a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'All (3)', `/wp-admin/network/site-themes.php?id=${ ID }&theme_status=all` ],
		[ 'Enabled (1)', `/wp-admin/network/site-themes.php?id=${ ID }&theme_status=enabled` ],
		[ 'Disabled (2)', `/wp-admin/network/site-themes.php?id=${ ID }&theme_status=disabled` ],
	] );
	expect( wrapper.find( 'ul.subsubsub li.disabled a' ).attributes( 'aria-current' ) ).toBe( 'page' );
} );

test( 'page from data: the search navigates to network/site-themes.php with the term and the site\'s id, posting nothing', async () => {
	const record = host();
	const wrapper = await mountSiteThemes( themesData(), record );
	await wrapper.find( '#theme-search-input' ).setValue( 'detached' );
	await wrapper.find( '#search-submit' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toHaveLength( 1 );
	const url = new URL( record.navigated[ 0 ], 'http://localhost' );
	expect( url.pathname ).toBe( '/wp-admin/network/site-themes.php' );
	expect( Object.fromEntries( url.searchParams ) ).toEqual( { s: 'detached', id: String( ID ) } );
	expect( api.calls ).toEqual( [] );
} );

test( 'page from data: each message is a dismissible #message notice of its type, its markup inline', async () => {
	const wrapper = await mountSiteThemes( themesData( { messages: [ { markup: '2 themes enabled.', type: 'success', dismissible: true }, { markup: 'No theme selected.', type: 'error', dismissible: true } ] } ) );
	const notices = wrapper.findAll( '#message' );
	expect( notices.map( ( notice ) => notice.find( 'p' ).text() ) ).toEqual( [ '2 themes enabled.', 'No theme selected.' ] );
	expect( notices[ 0 ].classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-success', 'is-dismissible' ] ) );
	expect( notices[ 1 ].classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-error', 'is-dismissible' ] ) );
	await notices[ 0 ].find( '.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.findAll( '#message' ) ).toHaveLength( 1 );
} );

test( 'page from data: Screen Options offer the per page for screen site-themes-network, saved there in the network context', async () => {
	let offered = null;
	const record = host();
	api.respondWith( async () => ( { redirect: `network/site-themes.php?id=${ ID }`, location: null } ) );
	await mountSiteThemes( themesData( { screenOptions: { tableColumns: [ { key: 'description', label: 'Description', hidden: false } ], legend: 'Columns', perPage: { option: 'site_themes_network_per_page', value: 999, label: 'Number of items per page:' }, viewMode: null, settingsHtml: null } } ), record, { screenOptions: { set: ( options ) => {
		offered = options;
		return () => {};
	} } } );
	expect( offered.pagination.option ).toBe( 'site_themes_network_per_page' );
	await offered.onApply( { perPage: 2 } );
	await settle();
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ 'wp-admin/v1/screen-preferences/site-themes-network?context=network' ] );
} );

test( 'refusal: the tab\'s classic message instead of the tab', async () => {
	const wrapper = await mountSiteThemes( { context: 'network', query: {}, refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to manage themes for this site.' }, title: 'Edit Site' } );
	expect( wrapper.find( '.wp-admin-site-themes-error p' ).text() ).toBe( 'Sorry, you are not allowed to manage themes for this site.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
	expect( wrapper.find( 'nav.nav-tab-wrapper' ).exists() ).toBe( false );
} );

test( 'refusal: a failed read shows the generic text and no tab', async () => {
	const wrapper = await mountSiteThemes( { failed: true } );
	expect( wrapper.find( '.wp-admin-site-themes-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'plugin output: filtered row actions are their HTML, the plugin\'s link shown and its script run; the classic Disable link in them posts the row\'s request', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: `network/site-themes.php?id=${ ID }&disabled=1`, location: null } ) );
	const actionsHtml = `<span class="disable"><a href="site-themes.php?id=${ ID }&amp;action=disable&amp;theme=alpha&amp;_wpnonce=abc" aria-label="Disable Theme alpha">Disable</a> | </span><span class="detached_fixture"><a href="plugins.php?detached-fixture=1" class="detached-fixture-link">Fixture</a><script>window.__ran = 1;</script></span>`;
	const wrapper = await mountSiteThemes( themesData( { items: [ row( 'alpha', { allowed: true, actionsHtml } ) ] } ), record );
	await settle();
	const link = themeRow( wrapper, 'alpha' ).find( '.row-actions a.detached-fixture-link' );
	expect( link.text() ).toBe( 'Fixture' );
	expect( window.__ran ).toBe( 1 );
	await themeRow( wrapper, 'alpha' ).find( '.row-actions span.disable a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + STATUS, payload: { stylesheet: 'alpha', action: 'disable', list: {} } } ] );
	expect( record.followed ).toEqual( [ { redirect: `network/site-themes.php?id=${ ID }&disabled=1`, location: null } ] );
} );

test( 'plugin output: a site name holding markup is the frame\'s title as text, never an element', async () => {
	const title = 'Edit Site: <img src=x onerror="window.__ran=1"><script>window.__ran=2</script> {{ 7*7 }}';
	const nav = { ...navData(), title };
	const wrapper = await mountSiteThemes( themesData( { title, heading: { title }, nav } ) );
	await settle();
	expect( wrapper.record.titles ).toContain( title );
	expect( document.querySelectorAll( '.wp-admin-site-themes img, .wp-admin-site-themes script' ) ).toHaveLength( 0 );
	expect( document.body.innerHTML ).not.toContain( '49' );
	expect( window.__ran ).toBeUndefined();
} );
