/** @jest-environment jsdom */
// The network Themes page (core/network-themes) as WordPress's data describes it
// (WP_MS_Themes_List_Table, wp-admin/network/themes.php): Add Theme and the search subtitle, the
// messages, the search form, the views and the Broken view's note, the list form
// `#bulk-action-form`, the sortable header, the pagination, Screen Options, the refusal, the body
// class, and what plugins print.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { host, loadContracts, mountThemes, row, rowIds, settle, themeRow, themesData, views } from './data.mjs';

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
	delete window.__metaRan;
	delete window.__afterRan;
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

test( 'page from data: Add Theme, the header end, the search form, the views, then the list form of network/themes.php, the title and the body class', async () => {
	const wrapper = await mountThemes();
	const add = wrapper.find( 'a.page-title-action' );
	expect( add.text() ).toBe( 'Add Theme' );
	expect( add.attributes( 'href' ) ).toBe( '/wp-admin/network/theme-install.php' );
	expect( wrapper.find( 'hr.wp-header-end' ).exists() ).toBe( true );
	const root = wrapper.find( '.wp-admin-network-themes' );
	const order = [ ...root.element.children ].map( ( node ) => node.tagName.toLowerCase() + ( node.id ? '#' + node.id : '' ) + ( node.className && typeof node.className === 'string' ? '.' + node.className.split( ' ' )[ 0 ] : '' ) );
	expect( order.indexOf( 'form.search-form' ) ).toBeLessThan( order.indexOf( 'ul.subsubsub' ) );
	expect( order.indexOf( 'ul.subsubsub' ) ).toBeLessThan( order.indexOf( 'form#bulk-action-form' ) );
	expect( wrapper.find( 'form.search-form' ).attributes( 'method' ) ).toBe( 'get' );
	expect( wrapper.find( 'form.search-form #theme-search-input' ).exists() ).toBe( true );
	const form = wrapper.find( 'form#bulk-action-form' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	expect( form.find( 'input[type="hidden"][name="theme_status"]' ).element.value ).toBe( 'all' );
	expect( form.find( 'input[type="hidden"][name="paged"]' ).element.value ).toBe( '1' );
	expect( form.find( 'table.wp-list-table.widefat.plugins' ).exists() ).toBe( true );
	expect( rowIds( wrapper ) ).toEqual( [ 'alpha', 'beta', 'gamma' ] );
	expect( wrapper.record.titles ).toContain( 'Themes' );
	expect( document.body.classList.contains( 'themes-php' ) ).toBe( true );
	wrapper.unmount();
	expect( document.body.classList.contains( 'themes-php' ) ).toBe( false );
} );

test( 'page from data: no Add Theme without addNew', async () => {
	const wrapper = await mountThemes( themesData( { heading: { addNew: null, search: null } } ) );
	expect( wrapper.find( 'a.page-title-action' ).exists() ).toBe( false );
} );

test( 'page from data: the columns in classic order, Theme sortable through the admin', async () => {
	const wrapper = await mountThemes();
	expect( wrapper.findAll( 'thead tr > *' ).map( ( cell ) => cell.attributes( 'id' ) ?? '' ) ).toEqual( [ 'cb', 'name', 'description', 'auto-updates' ] );
	expect( wrapper.find( 'thead td#cb input#cb-select-all-1' ).exists() ).toBe( true );
	expect( wrapper.find( 'tfoot td input#cb-select-all-2' ).exists() ).toBe( true );
	expect( wrapper.find( 'thead th#name' ).classes() ).toEqual( [ 'manage-column', 'column-name', 'column-primary', 'sortable', 'desc' ] );
	expect( wrapper.find( 'thead th#name a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/themes.php?orderby=name&order=asc' );
	expect( wrapper.find( 'thead th#name a span' ).text() ).toBe( 'Theme' );
} );

test( 'page from data: the hidden headings of network/themes.php', async () => {
	const pagination = { total: 5, totalText: '5 items', perPage: 2, page: 1, pages: 3, pagesText: '3', links: { first: null, prev: null, next: 'network/themes.php?paged=2', last: 'network/themes.php?paged=3' } };
	const wrapper = await mountThemes( themesData( { pagination } ) );
	expect( wrapper.findAll( 'h2.screen-reader-text' ).map( ( h2 ) => h2.text() ) ).toEqual( [ 'Filter themes list', 'Themes list navigation', 'Themes list' ] );
} );

test( 'page from data: the views with their counts, the current one marked', async () => {
	const wrapper = await mountThemes( themesData( { views: views( 'disabled' ), query: { theme_status: 'disabled' } } ) );
	expect( wrapper.findAll( 'ul.subsubsub li a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'All (3)', '/wp-admin/network/themes.php?theme_status=all' ],
		[ 'Enabled (1)', '/wp-admin/network/themes.php?theme_status=enabled' ],
		[ 'Disabled (2)', '/wp-admin/network/themes.php?theme_status=disabled' ],
		[ 'Auto-updates Enabled (0)', '/wp-admin/network/themes.php?theme_status=auto-update-enabled' ],
		[ 'Auto-updates Disabled (3)', '/wp-admin/network/themes.php?theme_status=auto-update-disabled' ],
	] );
	expect( wrapper.find( 'ul.subsubsub li.disabled a' ).attributes( 'aria-current' ) ).toBe( 'page' );
	expect( wrapper.find( 'form#bulk-action-form input[name="theme_status"]' ).element.value ).toBe( 'disabled' );
} );

test( 'page from data: the Broken view\'s note after the views, as classic prints it', async () => {
	const wrapper = await mountThemes( themesData( { brokenNote: 'The following themes are installed but incomplete.' } ) );
	expect( wrapper.find( 'p.clear' ).text() ).toBe( 'The following themes are installed but incomplete.' );
} );

test( 'page from data: the search subtitle shows the term in strong, as text', async () => {
	const wrapper = await mountThemes( themesData( { heading: { addNew: null, search: '<img src=x onerror="window.__ran=1">' } } ) );
	expect( wrapper.find( '.subtitle' ).text() ).toBe( 'Search results for: <img src=x onerror="window.__ran=1">' );
	expect( wrapper.find( '.subtitle strong' ).text() ).toBe( '<img src=x onerror="window.__ran=1">' );
	expect( wrapper.findAll( '.subtitle img' ) ).toHaveLength( 0 );
} );

test( 'page from data: the search navigates to network/themes.php with the term and the kept fields, posting nothing', async () => {
	const record = host();
	const wrapper = await mountThemes( themesData( { search: { shown: true, value: '', label: 'Search installed themes', inputId: 'theme-search-input', keep: [ { name: 'theme_status', value: 'disabled' } ] } } ), record );
	await wrapper.find( '#theme-search-input' ).setValue( 'detached' );
	await wrapper.find( '#search-submit' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/themes.php?theme_status=disabled&s=detached' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'page from data: each message is a dismissible #message notice of its type, its markup inline', async () => {
	const wrapper = await mountThemes( themesData( { messages: [ { markup: '2 themes enabled.', type: 'success', dismissible: true }, { markup: 'No theme selected.', type: 'error', dismissible: true } ] } ) );
	const notices = wrapper.findAll( '#message' );
	expect( notices.map( ( notice ) => notice.find( 'p' ).text() ) ).toEqual( [ '2 themes enabled.', 'No theme selected.' ] );
	expect( notices[ 0 ].classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-success', 'is-dismissible' ] ) );
	expect( notices[ 1 ].classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-error', 'is-dismissible' ] ) );
	await notices[ 0 ].find( '.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.findAll( '#message' ) ).toHaveLength( 1 );
} );

test( 'page from data: the pagination links go through the admin', async () => {
	const pagination = { total: 5, totalText: '5 items', perPage: 2, page: 2, pages: 3, pagesText: '3', links: { first: 'network/themes.php', prev: 'network/themes.php', next: 'network/themes.php?paged=3', last: 'network/themes.php?paged=3' } };
	const wrapper = await mountThemes( themesData( { pagination } ) );
	expect( wrapper.find( '.tablenav.top .displaying-num' ).text() ).toBe( '5 items' );
	expect( wrapper.find( '.tablenav.top a.next-page' ).attributes( 'href' ) ).toBe( '/wp-admin/network/themes.php?paged=3' );
	expect( wrapper.find( 'form#bulk-action-form input[name="paged"]' ).element.value ).toBe( '2' );
} );

test( 'page from data: Screen Options offer the per page for screen themes-network, and Apply saves it there in the network context', async () => {
	let offered = null;
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/themes.php', location: null } ) );
	await mountThemes( themesData( { screenOptions: { tableColumns: [ { key: 'description', label: 'Description', hidden: false } ], legend: 'Columns', perPage: { option: 'themes_network_per_page', value: 999, label: 'Number of items per page:' }, viewMode: null, settingsHtml: null } } ), record, { screenOptions: { set: ( options ) => {
		offered = options;
		return () => {};
	} } } );
	expect( offered.pagination.option ).toBe( 'themes_network_per_page' );
	await offered.onApply( { perPage: 2 } );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/screen-preferences/themes-network?context=network', payload: { perPage: 2, referer: 'network/themes.php' } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/themes.php', location: null } ] );
} );

test( 'page from data: a hidden column hides its cells', async () => {
	const columns = themesData().columns.map( ( column ) => ( column.key === 'description' ? { ...column, hidden: true } : column ) );
	const wrapper = await mountThemes( themesData( { columns } ) );
	expect( wrapper.find( 'thead th#description' ).classes() ).toContain( 'hidden' );
	expect( themeRow( wrapper, 'beta' ).find( 'td.column-description' ).classes() ).toContain( 'hidden' );
} );

test( 'page from data: "No themes found." without rows', async () => {
	const wrapper = await mountThemes( themesData( { items: [] } ) );
	const cell = wrapper.find( '#the-list tr.no-items td.colspanchange' );
	expect( cell.text() ).toBe( 'No themes found.' );
	expect( cell.attributes( 'colspan' ) ).toBe( '4' );
} );

test( 'page from data: the refusal shows the classic message instead of the list', async () => {
	const wrapper = await mountThemes( { context: 'network', query: {}, refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to manage network themes.' }, title: 'Themes' } );
	expect( wrapper.find( '.wp-admin-network-themes-error p' ).text() ).toBe( 'Sorry, you are not allowed to manage network themes.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'page from data: a failed read shows the generic text and no list', async () => {
	const wrapper = await mountThemes( { failed: true } );
	expect( wrapper.find( '.wp-admin-network-themes-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'plugin output: a plugin column\'s header shows, and the plugin bulk action is offered', async () => {
	const columns = [ ...themesData().columns, { key: 'detached_fixture', label: 'Fixture column', labelHtml: null, primary: false, hidden: false, num: false, core: false, sortable: null, sorted: null } ];
	const wrapper = await mountThemes( themesData( { columns, bulkActions: [ ...themesData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) );
	expect( wrapper.find( 'thead th#detached_fixture' ).text() ).toBe( 'Fixture column' );
	expect( wrapper.findAll( '#bulk-action-selector-top option' ).map( ( option ) => option.text() ) ).toContain( 'Fixture bulk' );
} );

test( 'plugin output: filtered row actions are their HTML, the plugin\'s link shown and its script run', async () => {
	const actionsHtml = '<span class="disable"><a href="themes.php?action=disable&amp;theme=alpha&amp;_wpnonce=abc" aria-label="Network Disable Theme alpha">Network Disable</a> | </span><span class="detached_fixture"><a href="plugins.php?detached-fixture=1" class="detached-fixture-link">Fixture</a><script>window.__ran = 1;</script></span>';
	const wrapper = await mountThemes( themesData( { items: [ row( 'alpha', { allowed: true, actionsHtml } ) ] } ) );
	await settle();
	const link = themeRow( wrapper, 'alpha' ).find( '.row-actions.visible a.detached-fixture-link' );
	expect( link.text() ).toBe( 'Fixture' );
	expect( link.attributes( 'href' ) ).toBe( 'plugins.php?detached-fixture=1' );
	expect( window.__ran ).toBe( 1 );
} );

test( 'plugin output: the row meta a plugin filtered and the rows after a theme\'s are their HTML, with their scripts', async () => {
	const items = [ row( 'beta', {
		metaHtml: 'Version 1.0 | By Author | Fixture meta<script>window.__metaRan = 1;</script>',
		afterHtml: '<tr class="detached-fixture-after"><td colspan="4">Fixture after row<script>window.__afterRan = 1;</script></td></tr>',
	} ) ];
	const wrapper = await mountThemes( themesData( { items } ) );
	await settle();
	expect( themeRow( wrapper, 'beta' ).find( '.theme-version-author-uri' ).text() ).toMatch( /^Version 1\.0 \| By Author \| Fixture meta/ );
	expect( wrapper.find( '#the-list tr.detached-fixture-after td' ).text() ).toMatch( /^Fixture after row/ );
	expect( window.__metaRan ).toBe( 1 );
	expect( window.__afterRan ).toBe( 1 );
} );
