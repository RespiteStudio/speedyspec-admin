/** @jest-environment jsdom */
// The All Sites page (core/sites) as WordPress's data describes it (WP_MS_Sites_List_Table,
// wp-admin/network/sites.php): the heading's Add Site and search subtitle, the message, the
// views, the search form `#ms-search`, the list form `#form-site-list`, the sortable headers, the
// pagination, Screen Options, the refusal and the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { host, loadContracts, mountSites, rowIds, settle, sitesData, views } from './data.mjs';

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
} );

test( 'page from data: Add Site, the header end, the two forms of sites.php, the rows and the body class', async () => {
	const record = host();
	const wrapper = await mountSites( sitesData(), record );
	const add = wrapper.find( 'a.page-title-action' );
	expect( add.text() ).toBe( 'Add Site' );
	expect( add.attributes( 'href' ) ).toBe( '/wp-admin/network/site-new.php' );
	expect( wrapper.find( 'hr.wp-header-end' ).exists() ).toBe( true );
	const search = wrapper.find( 'form#ms-search' );
	expect( search.attributes( 'method' ) ).toBe( 'get' );
	expect( search.classes() ).toContain( 'wp-clearfix' );
	expect( search.find( '#site-search-input' ).exists() ).toBe( true );
	expect( search.find( '#search-submit' ).element.value ).toBe( 'Search Sites' );
	const listForm = wrapper.find( 'form#form-site-list' );
	expect( listForm.find( 'table.wp-list-table.sites' ).exists() ).toBe( true );
	expect( rowIds( wrapper ) ).toEqual( [ 1, 2, 3, 4 ] );
	expect( wrapper.find( '#the-list input[type="checkbox"][value="2"]' ).attributes( 'name' ) ).toBe( 'allblogs[]' );
	expect( record.titles ).toEqual( [ 'Sites' ] );
	expect( document.body.classList.contains( 'sites-php' ) ).toBe( true );
	wrapper.unmount();
	expect( document.body.classList.contains( 'sites-php' ) ).toBe( false );
} );

test( 'page from data: no Add Site without addNew', async () => {
	const wrapper = await mountSites( sitesData( { addNew: null } ) );
	expect( wrapper.find( 'a.page-title-action' ).exists() ).toBe( false );
} );

test( 'page from data: the hidden headings of sites.php', async () => {
	const pagination = { total: 5, totalText: '5 items', perPage: 2, page: 1, pages: 3, pagesText: '3', links: { first: null, prev: null, next: 'network/sites.php?paged=2', last: 'network/sites.php?paged=3' } };
	const wrapper = await mountSites( sitesData( { pagination } ) );
	expect( wrapper.findAll( 'h2.screen-reader-text' ).map( ( h2 ) => h2.text() ) ).toEqual( [ 'Filter items list', 'Sites list navigation', 'Sites list' ] );
} );

test( 'search subtitle: the markup WordPress gives shows the term in <strong>, as classic prints it, and runs nothing', async () => {
	const wrapper = await mountSites( sitesData( {
		searchTitle: 'Search results for: <img src=x onerror="window.__ran=1">',
		searchTitleMarkup: 'Search results for: <strong>&lt;img src=x onerror="window.__ran=1"&gt;</strong><img src=x onerror="window.__ran=1"><script>window.__ran=2</script>',
		query: { s: 'x' },
	} ) );
	expect( wrapper.findAll( '.subtitle' ) ).toHaveLength( 1 );
	expect( wrapper.find( '.subtitle strong' ).text() ).toBe( '<img src=x onerror="window.__ran=1">' );
	expect( wrapper.find( '.subtitle' ).text() ).toBe( 'Search results for: <img src=x onerror="window.__ran=1">' );
	expect( wrapper.findAll( '.subtitle img, .subtitle script' ) ).toHaveLength( 0 );
	expect( window.__ran ).toBeUndefined();
} );

test( 'search subtitle: the text WordPress gives, as text; the search navigates to sites.php with it, without the classic action field', async () => {
	const record = host();
	const wrapper = await mountSites( sitesData( { searchTitle: 'Search results for: <b>x</b>', query: { s: '<b>x</b>' }, search: { shown: true, value: '<b>x</b>', label: 'Search Sites', inputId: 'site-search-input', keep: [ { name: 'orderby', value: 'blogname' } ] } } ), record );
	expect( wrapper.find( '.subtitle' ).text() ).toBe( 'Search results for: <b>x</b>' );
	expect( wrapper.find( '.subtitle strong' ).exists() ).toBe( false );
	await wrapper.find( '#site-search-input' ).setValue( 'detached' );
	await wrapper.find( '#search-submit' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/sites.php?orderby=blogname&s=detached' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'message: the updated= notice, success and dismissible, its markup inline', async () => {
	const wrapper = await mountSites( sitesData( { message: { type: 'success', markup: 'Fixture <em>done</em> <img src=x onerror="window.__ran=1">' } } ) );
	const notice = wrapper.find( '#message' );
	expect( notice.classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-success', 'is-dismissible' ] ) );
	expect( notice.find( 'p em' ).text() ).toBe( 'done' );
	expect( notice.find( 'img' ).exists() ).toBe( false );
	await settle();
	expect( window.__ran ).toBeUndefined();
	await notice.find( '.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );
} );

test( 'message: the notice class follows the type WordPress gives', async () => {
	const wrapper = await mountSites( sitesData( { message: { type: 'error', markup: 'Sorry, you are not allowed to delete that site.' } } ) );
	expect( wrapper.find( '#message' ).classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-error', 'is-dismissible' ] ) );
	expect( wrapper.find( '#message' ).classes() ).not.toContain( 'notice-success' );
} );

test( 'views: each view links to its list with its count; the current one is marked', async () => {
	const wrapper = await mountSites( sitesData( { views: views( 'archived' ), query: { status: 'archived' } } ) );
	const links = wrapper.findAll( 'ul.subsubsub li a' );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'All (4)', '/wp-admin/network/sites.php' ],
		[ 'Public (4)', '/wp-admin/network/sites.php?status=public' ],
		[ 'Archived (1)', '/wp-admin/network/sites.php?status=archived' ],
		[ 'Spam (1)', '/wp-admin/network/sites.php?status=spam' ],
	] );
	expect( wrapper.find( 'ul.subsubsub li.archived a' ).attributes( 'aria-current' ) ).toBe( 'page' );
	expect( wrapper.find( 'ul.subsubsub li.archived .count' ).text() ).toBe( '(1)' );
} );

test( 'sortable headers: URL, Last Updated and Registered link to the sorted list; Users does not', async () => {
	const wrapper = await mountSites();
	expect( wrapper.find( 'thead th#blogname a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?orderby=blogname&order=asc' );
	expect( wrapper.find( 'thead th#lastupdated a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?orderby=lastupdated&order=desc' );
	expect( wrapper.find( 'thead th#registered a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?orderby=blog_id&order=desc' );
	expect( wrapper.find( 'thead th#users a' ).exists() ).toBe( false );
} );

test( 'pagination: the page links go through the admin', async () => {
	const pagination = { total: 5, totalText: '5 items', perPage: 2, page: 2, pages: 3, pagesText: '3', links: { first: 'network/sites.php', prev: 'network/sites.php', next: 'network/sites.php?paged=3', last: 'network/sites.php?paged=3' } };
	const wrapper = await mountSites( sitesData( { pagination, query: { paged: '2' } } ) );
	expect( wrapper.find( '.tablenav.top .displaying-num' ).text() ).toBe( '5 items' );
	expect( wrapper.find( '.tablenav.top a.next-page' ).attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?paged=3' );
	expect( wrapper.find( '.tablenav.bottom a.last-page' ).attributes( 'href' ) ).toBe( '/wp-admin/network/sites.php?paged=3' );
} );

test( 'screen options: the per page is offered for screen sites-network and Apply saves it there, then follows the answer', async () => {
	let offered = null;
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/sites.php', location: null } ) );
	await mountSites( sitesData( { screenOptions: { tableColumns: [ { key: 'lastupdated', label: 'Last Updated', hidden: false } ], legend: 'Columns', perPage: { option: 'sites_network_per_page', value: 20, label: 'Number of items per page:' }, viewMode: null, settingsHtml: null } } ), record, { screenOptions: { set: ( options ) => {
		offered = options;
		return () => {};
	} } } );
	expect( offered.pagination ).toEqual( { option: 'sites_network_per_page', value: 20, label: 'Number of items per page:' } );
	await offered.onApply( { perPage: 2 } );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/screen-preferences/sites-network?context=network', payload: { perPage: 2, referer: 'network/sites.php' } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/sites.php', location: null } ] );
} );

test( 'noItems: "No sites found." and the bulk actions hidden without rows', async () => {
	const wrapper = await mountSites( sitesData( { items: [] } ) );
	expect( wrapper.find( '#the-list tr.no-items td' ).text() ).toBe( 'No sites found.' );
	expect( wrapper.find( '.tablenav.top .bulkactions' ).classes() ).toContain( 'hidden' );
} );

test( 'the refusal shows the classic message instead of the list', async () => {
	const wrapper = await mountSites( { query: {}, refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to access this page.' }, title: 'Sites' } );
	expect( wrapper.find( '.wp-admin-sites-error p' ).text() ).toBe( 'Sorry, you are not allowed to access this page.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'a failed read shows the skeleton text and no list', async () => {
	const wrapper = await mountSites( { failed: true } );
	expect( wrapper.find( '.wp-admin-sites-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );
