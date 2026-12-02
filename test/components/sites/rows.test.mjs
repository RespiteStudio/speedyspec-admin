/** @jest-environment jsdom */
// The rows of All Sites (core/sites) as WP_MS_Sites_List_Table::display_rows() prints them from
// the row data (_wp_admin_sites_list_row()): the address with its states, the dates, the users
// link, the row actions (paths to the native confirmations, the Dashboard and Visit addresses),
// the main site, and plugin cells, states and row actions.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { action, actionsOf, column, host, loadContracts, mainRow, mountSites, row, settle, siteRowOf, sitesData } from './data.mjs';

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
	delete window.__cellRan;
	delete window.__detachedFixtureRestrict;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'cells from data: the address with its Edit link and states, the dates and the users link', async () => {
	const archived = row( 3, { classes: [ 'site-archived' ] } );
	archived.cells.blogname.states = [ { key: 'site-archived', label: 'Archived' }, { key: 'site-spammed', label: 'Spam' } ];
	const wrapper = await mountSites( sitesData( { items: [ archived ] } ) );
	const tr = siteRowOf( wrapper, 3 );
	expect( tr.classes() ).toContain( 'site-archived' );
	const name = tr.find( '.column-blogname' );
	expect( name.element.tagName ).toBe( 'TH' );
	expect( name.attributes( 'aria-label' ) ).toBe( 'Site 3' );
	expect( name.find( 'strong a.edit' ).text() ).toBe( 'localhost:8891/site-3' );
	expect( name.find( 'strong' ).text() ).toBe( 'localhost:8891/site-3 — Archived, Spam' );
	expect( name.findAll( 'strong span.post-state' ).map( ( span ) => span.text() ) ).toEqual( [ 'Archived,', 'Spam' ] );
	expect( tr.find( '.column-lastupdated' ).text() ).toBe( '2026/11/28 4:05:06 pm' );
	expect( tr.find( '.column-registered' ).text() ).toBe( '2026/11/01 9:00:00 am' );
	const users = tr.find( '.column-users a' );
	expect( users.text() ).toBe( '2' );
	expect( users.attributes( 'href' ) ).toBe( '/wp-admin/network/site-users.php?id=3' );
} );

test( 'row actions: each in its span in classic order, the confirmations and Edit as admin paths, Dashboard and Visit as their addresses', async () => {
	const wrapper = await mountSites( sitesData( { items: [ row( 2 ) ] } ) );
	const actions = siteRowOf( wrapper, 2 ).find( '.row-actions' );
	expect( actions.text() ).toBe( 'Edit | Dashboard | Flag for Deletion | Archive | Spam | Delete Permanently | Visit' );
	expect( actions.findAll( ':scope > span' ).map( ( span ) => span.classes() ) ).toEqual( [ [ 'edit' ], [ 'backend' ], [ 'deactivate' ], [ 'archive' ], [ 'spam' ], [ 'delete' ], [ 'visit' ] ] );
	expect( actions.find( '.edit a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/site-info.php?id=2' );
	expect( actions.find( '.archive a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?action=confirm&action2=archiveblog&id=2' );
	expect( actions.find( '.backend a' ).attributes( 'href' ) ).toBe( 'http://localhost:8891/site-2/wp-admin/' );
	expect( actions.find( '.backend a' ).classes() ).toEqual( [ 'edit' ] );
	expect( actions.find( '.visit a' ).attributes( 'href' ) ).toBe( 'http://localhost:8891/site-2/' );
	expect( actions.find( '.visit a' ).attributes( 'rel' ) ).toBe( 'bookmark' );
} );

test( 'row actions: a confirmation opens its path through the router, with no request', async () => {
	const record = host();
	const query = '&status=archived';
	const wrapper = await mountSites( sitesData( { items: [ row( 2, { rowActions: actionsOf( 2, query ) } ) ] } ), record );
	await siteRowOf( wrapper, 2 ).find( '.row-actions .delete a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/sites.php?action=confirm&action2=deleteblog&id=2&status=archived' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'row actions: Edit and the users count open their screens through the router', async () => {
	const record = host();
	const wrapper = await mountSites( sitesData( { items: [ row( 2 ) ] } ), record );
	await siteRowOf( wrapper, 2 ).find( '.column-blogname strong a.edit' ).trigger( 'click' );
	await siteRowOf( wrapper, 2 ).find( '.column-users a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/site-info.php?id=2', '/wp-admin/network/site-users.php?id=2' ] );
} );

test( 'row actions: Dashboard and Visit are left to the browser', async () => {
	const record = host();
	const wrapper = await mountSites( sitesData( { items: [ row( 2 ) ] } ), record );
	await siteRowOf( wrapper, 2 ).find( '.row-actions .visit a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [] );
} );

test( 'main site: no checkbox, the Main state, and only Edit, Dashboard and Visit', async () => {
	const wrapper = await mountSites( sitesData( { items: [ mainRow(), row( 2 ) ] } ) );
	const main = siteRowOf( wrapper, 1 );
	expect( main.find( 'input[type="checkbox"]' ).exists() ).toBe( false );
	expect( main.find( '.column-blogname strong' ).text() ).toBe( 'localhost:8891 — Main' );
	expect( main.find( '.row-actions' ).text() ).toBe( 'Edit | Dashboard | Visit' );
	expect( main.find( '.column-registered' ).text() ).toBe( '—' );
	expect( siteRowOf( wrapper, 2 ).find( 'input[type="checkbox"]' ).attributes( 'id' ) ).toBe( 'cb-select-2' );
	expect( siteRowOf( wrapper, 2 ).find( '.check-column label .screen-reader-text' ).text() ).toBe( 'Select localhost:8891/site-2' );
} );

test( 'plugin cells and links: a plugin column and wpmublogsaction cell run as HTML; a plugin action and state show inert', async () => {
	const columns = [ ...sitesData().columns, column( 'detached_fixture', 'Fixture column', { core: false } ), column( 'plugins', 'Actions' ) ];
	const site = row( 2, {
		rowActions: [ ...actionsOf( 2 ), action( 'detached_fixture', 'Fixture', { markup: '<a href="sites.php?detached-fixture=2">Fixture </a>' } ) ],
	} );
	site.cells.blogname.states = [ { key: 'detached_fixture', label: 'Fixture <script>window.__ran=1</script> state' } ];
	site.cells.detached_fixture = { html: '<em class="acme">Fixture cell 2</em>', error: false };
	site.cells.plugins = { html: '<span class="acme-actions">Actions</span><script>window.__cellRan = 1;</script>', error: false };
	const wrapper = await mountSites( sitesData( { columns, items: [ site ] } ) );
	await settle();
	const tr = siteRowOf( wrapper, 2 );
	expect( tr.find( 'td.column-detached_fixture em.acme' ).text() ).toBe( 'Fixture cell 2' );
	expect( tr.find( 'td.column-plugins span.acme-actions' ).text() ).toBe( 'Actions' );
	expect( window.__cellRan ).toBe( 1 );
	const fixture = tr.find( '.row-actions span.detached_fixture a' );
	expect( fixture.attributes( 'href' ) ).toBe( 'sites.php?detached-fixture=2' );
	expect( tr.find( '.row-actions img' ).exists() ).toBe( false );
	expect( tr.find( 'span.post-state' ).text() ).toBe( 'Fixture <script>window.__ran=1</script> state' );
	expect( tr.find( '.column-blogname script' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'plugin cells and links: a plugin action\'s link is not run by the page', async () => {
	const record = host();
	const site = row( 2, { rowActions: [ action( 'detached_fixture', 'Fixture', { markup: '<a href="sites.php?detached-fixture=2">Fixture</a>' } ) ] } );
	const wrapper = await mountSites( sitesData( { items: [ site ] } ), record );
	await siteRowOf( wrapper, 2 ).find( '.row-actions span.detached_fixture a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [] );
	expect( api.calls ).toEqual( [] );
} );

test( 'plugin cells and links: restrict_manage_sites runs above the table with the Filter button, which submits the fields of the list form (the page input too, as classic posts it) through the router', async () => {
	const record = host();
	const extraNav = {
		restrict: { top: { html: '<select name="detached_fixture_filter"><option value="">All</option><option value="1" selected>Fixture filter</option></select><script>window.__detachedFixtureRestrict = true;</script>', error: false }, bottom: null, filter: 'Filter' },
		after: { top: { html: '<div class="detached-fixture-after">After</div>', error: false }, bottom: { html: '<div class="detached-fixture-after">After</div>', error: false } },
	};
	const wrapper = await mountSites( sitesData( { extraNav } ), record );
	await settle();
	expect( wrapper.find( '.tablenav.top .alignleft.actions select[name="detached_fixture_filter"]' ).exists() ).toBe( true );
	expect( wrapper.find( '.tablenav.bottom select[name="detached_fixture_filter"]' ).exists() ).toBe( false );
	expect( window.__detachedFixtureRestrict ).toBe( true );
	expect( wrapper.findAll( '.detached-fixture-after' ) ).toHaveLength( 2 );
	const filter = wrapper.find( '.tablenav.top #site-query-submit' );
	expect( filter.attributes( 'name' ) ).toBe( 'filter_action' );
	expect( filter.element.value ).toBe( 'Filter' );
	await wrapper.find( '#cb-select-2' ).trigger( 'click' );
	await filter.trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/sites.php?detached_fixture_filter=1&paged=1&filter_action=Filter' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'names as text: an address holding <img onerror> shows as written and runs nothing', async () => {
	const evil = '<img src=x onerror="window.__ran=1">';
	const site = row( 2, { url: evil, rowHeaderLabel: evil, checkboxLabel: 'Select ' + evil } );
	const wrapper = await mountSites( sitesData( { items: [ site ] } ) );
	await settle();
	expect( wrapper.find( '#the-list img' ).exists() ).toBe( false );
	expect( siteRowOf( wrapper, 2 ).find( '.column-blogname a.edit' ).text() ).toBe( evil );
	expect( window.__ran ).toBeUndefined();
} );
