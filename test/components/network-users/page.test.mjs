/** @jest-environment jsdom */
// The network Users page (core/network-users) as WordPress's data describes it
// (WP_MS_Users_List_Table, wp-admin/network/users.php): Add User and the search subtitle, the
// messages, the views, the search form, the list form `#form-user-list`, the sortable headers,
// the pagination, Screen Options, the refusal, the body class, and what plugins print.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { column, host, loadContracts, mountUsers, row, rowIds, settle, site, userRowOf, usersData, views } from './data.mjs';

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
	delete window.__siteRan;
	delete window.__cellRan;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: Add User, the header end, the search form and the list form of users.php, the rows, the title and the body class', async () => {
	const record = host();
	const wrapper = await mountUsers( usersData(), record );
	const add = wrapper.find( 'a.page-title-action' );
	expect( add.text() ).toBe( 'Add User' );
	expect( add.attributes( 'href' ) ).toBe( '/wp-admin/network/user-new.php' );
	expect( wrapper.find( 'hr.wp-header-end' ).exists() ).toBe( true );
	const search = wrapper.find( 'form.search-form' );
	expect( search.attributes( 'method' ) ).toBe( 'get' );
	expect( search.find( '#all-user-search-input' ).exists() ).toBe( true );
	expect( search.find( '#search-submit' ).element.value ).toBe( 'Search Users' );
	const listForm = wrapper.find( 'form#form-user-list' );
	expect( listForm.attributes( 'method' ) ).toBe( 'post' );
	expect( listForm.find( 'table.wp-list-table.users-network' ).exists() ).toBe( true );
	expect( rowIds( wrapper ) ).toEqual( [ 1, 2, 3, 4 ] );
	expect( wrapper.find( '#the-list input[type="checkbox"][value="2"]' ).attributes( 'name' ) ).toBe( 'allusers[]' );
	expect( record.titles ).toEqual( [ 'Users' ] );
	expect( document.body.classList.contains( 'users-php' ) ).toBe( true );
	wrapper.unmount();
	expect( document.body.classList.contains( 'users-php' ) ).toBe( false );
} );

test( 'page from data: no Add User without addNew', async () => {
	const wrapper = await mountUsers( usersData( { addNew: null } ) );
	expect( wrapper.find( 'a.page-title-action' ).exists() ).toBe( false );
} );

test( 'page from data: the columns and their sortable headers, in classic order', async () => {
	const wrapper = await mountUsers();
	expect( wrapper.findAll( 'thead th, thead td' ).map( ( th ) => th.attributes( 'id' ) ?? '' ) ).toEqual( [ 'cb', 'username', 'name', 'email', 'registered', 'blogs' ] );
	expect( wrapper.find( 'thead th#username a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/users.php?orderby=login&order=asc' );
	expect( wrapper.find( 'thead th#registered a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/users.php?orderby=id&order=asc' );
	expect( wrapper.find( 'thead th#blogs a' ).exists() ).toBe( false );
} );

test( 'page from data: the hidden headings of users.php', async () => {
	const pagination = { total: 5, totalText: '5 items', perPage: 2, page: 1, pages: 3, pagesText: '3', links: { first: null, prev: null, next: 'network/users.php?paged=2', last: 'network/users.php?paged=3' } };
	const wrapper = await mountUsers( usersData( { pagination } ) );
	expect( wrapper.findAll( 'h2.screen-reader-text' ).map( ( h2 ) => h2.text() ) ).toEqual( [ 'Filter users list', 'Users list navigation', 'Users list' ] );
} );

test( 'page from data: the views All and Super Admins with their counts; the current one is marked', async () => {
	const wrapper = await mountUsers( usersData( { views: views( 'super' ), query: { role: 'super' } } ) );
	const links = wrapper.findAll( 'ul.subsubsub li a' );
	expect( links.map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'All (4)', '/wp-admin/network/users.php' ],
		[ 'Super Admins (2)', '/wp-admin/network/users.php?role=super' ],
	] );
	expect( wrapper.find( 'ul.subsubsub li.super a' ).attributes( 'aria-current' ) ).toBe( 'page' );
} );

test( 'page from data: the search subtitle shows the term in <strong> and runs nothing', async () => {
	const wrapper = await mountUsers( usersData( {
		query: { s: 'x' },
		searchTitle: 'Search results for: <img src=x onerror="window.__ran=1">',
		searchTitleMarkup: 'Search results for: <strong>&lt;img src=x onerror="window.__ran=1"&gt;</strong><img src=x onerror="window.__ran=1">',
	} ) );
	expect( wrapper.find( '.subtitle strong' ).text() ).toBe( '<img src=x onerror="window.__ran=1">' );
	expect( wrapper.findAll( '.subtitle img' ) ).toHaveLength( 0 );
	await settle();
	expect( window.__ran ).toBeUndefined();
} );

test( 'page from data: the search navigates to users.php with the term and the kept fields, posting nothing', async () => {
	const record = host();
	const wrapper = await mountUsers( usersData( { search: { shown: true, value: '', label: 'Search Users', inputId: 'all-user-search-input', keep: [ { name: 'role', value: 'super' } ] } } ), record );
	await wrapper.find( '#all-user-search-input' ).setValue( 'detached' );
	await wrapper.find( '#search-submit' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/users.php?role=super&s=detached' ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'page from data: each message is a dismissible #message notice of its type, its markup inline', async () => {
	const wrapper = await mountUsers( usersData( { messages: [
		{ type: 'success', markup: 'Users marked as spam.' },
		{ type: 'error', markup: 'No users were deleted because no user was selected for content reassignment.' },
	] } ) );
	const notices = wrapper.findAll( '#message' );
	expect( notices.map( ( notice ) => notice.find( 'p' ).text() ) ).toEqual( [ 'Users marked as spam.', 'No users were deleted because no user was selected for content reassignment.' ] );
	expect( notices[ 0 ].classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-success', 'is-dismissible' ] ) );
	expect( notices[ 1 ].classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-error', 'is-dismissible' ] ) );
	await notices[ 0 ].find( '.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.findAll( '#message' ) ).toHaveLength( 1 );
} );

test( 'page from data: a plugin action\'s empty message is the empty notice classic prints', async () => {
	const wrapper = await mountUsers( usersData( { messages: [ { type: 'success', markup: '' } ] } ) );
	const notice = wrapper.find( '#message' );
	expect( notice.exists() ).toBe( true );
	expect( notice.find( 'p' ).text() ).toBe( '' );
} );

test( 'page from data: the pagination links go through the admin', async () => {
	const pagination = { total: 5, totalText: '5 items', perPage: 2, page: 2, pages: 3, pagesText: '3', links: { first: 'network/users.php', prev: 'network/users.php', next: 'network/users.php?paged=3', last: 'network/users.php?paged=3' } };
	const wrapper = await mountUsers( usersData( { pagination } ) );
	expect( wrapper.find( '.tablenav.top .displaying-num' ).text() ).toBe( '5 items' );
	expect( wrapper.find( '.tablenav.top a.next-page' ).attributes( 'href' ) ).toBe( '/wp-admin/network/users.php?paged=3' );
} );

test( 'page from data: Screen Options offer the per page for screen users-network, and Apply saves it there in the network context', async () => {
	let offered = null;
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/users.php', location: null } ) );
	await mountUsers( usersData( { screenOptions: { tableColumns: [ { key: 'name', label: 'Name', hidden: false } ], legend: 'Columns', perPage: { option: 'users_network_per_page', value: 20, label: 'Number of items per page:' }, viewMode: null, settingsHtml: null } } ), record, { screenOptions: { set: ( options ) => {
		offered = options;
		return () => {};
	} } } );
	expect( offered.pagination.option ).toBe( 'users_network_per_page' );
	await offered.onApply( { perPage: 2 } );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/screen-preferences/users-network?context=network', payload: { perPage: 2, referer: 'network/users.php' } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/users.php', location: null } ] );
} );

test( 'page from data: "No users found." without rows', async () => {
	const wrapper = await mountUsers( usersData( { items: [] } ) );
	expect( wrapper.find( '#the-list tr.no-items td' ).text() ).toBe( 'No users found.' );
} );

test( 'page from data: the refusal shows the classic message instead of the list', async () => {
	const wrapper = await mountUsers( { query: {}, refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to access this page.' }, title: 'Users' } );
	expect( wrapper.find( '.wp-admin-network-users-error p' ).text() ).toBe( 'Sorry, you are not allowed to access this page.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'page from data: a failed read shows the generic text and no list', async () => {
	const wrapper = await mountUsers( { failed: true } );
	expect( wrapper.find( '.wp-admin-network-users-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'plugin output: a plugin column and its cell run as HTML, with their scripts', async () => {
	const columns = [ ...usersData().columns, column( 'detached_fixture', 'Fixture column', { core: false } ) ];
	const user = row( 2, { cells: { detached_fixture: { html: '<em class="acme">Fixture cell 2</em><script>window.__cellRan = 1;</script>', error: false } } } );
	const wrapper = await mountUsers( usersData( { columns, items: [ user ] } ) );
	await settle();
	expect( wrapper.find( 'thead th#detached_fixture' ).text() ).toBe( 'Fixture column' );
	expect( userRowOf( wrapper, 2 ).find( 'td.column-detached_fixture em.acme' ).text() ).toBe( 'Fixture cell 2' );
	expect( window.__cellRan ).toBe( 1 );
} );

test( 'plugin output: a plugin row action is inline markup (its link kept, its handler dropped) and the page runs nothing for it', async () => {
	const record = host();
	const user = row( 2, { rowActions: [ ...row( 2 ).rowActions, { action: 'detached_fixture', label: 'Fixture', href: null, classes: [], html: '<a href="users.php?detached-fixture=2" class="detached-fixture-row">Fixture <img src=x onerror="window.__ran=1"></a>' } ] } );
	const wrapper = await mountUsers( usersData( { items: [ user ] } ), record );
	await settle();
	const link = userRowOf( wrapper, 2 ).find( '.row-actions span.detached_fixture a' );
	expect( link.attributes( 'href' ) ).toBe( 'users.php?detached-fixture=2' );
	expect( link.find( 'img' ).exists() ).toBe( false );
	await link.trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [] );
	expect( window.__ran ).toBeUndefined();
} );

test( 'plugin output: a plugin site action is its HTML with its script, and the plugin site class is on the site\'s span', async () => {
	const theSite = site( 2, { classes: [ 'site-1', 'detached-fixture-site' ] } );
	theSite.actions = [ ...theSite.actions, { key: 'detached_fixture', label: 'Fixture site 2', href: null, classes: [], html: '<a href="sites.php?detached-fixture-site=2" class="detached-fixture-site-link">Fixture site 2</a><script>window.__siteRan = 1;</script>' } ];
	const wrapper = await mountUsers( usersData( { items: [ row( 2, { sites: [ theSite ] } ) ] } ) );
	await settle();
	const cell = userRowOf( wrapper, 2 ).find( 'td.column-blogs' );
	expect( cell.find( 'span.detached-fixture-site' ).classes() ).toEqual( [ 'site-1', 'detached-fixture-site' ] );
	expect( cell.find( 'span.detached_fixture a.detached-fixture-site-link' ).attributes( 'href' ) ).toBe( 'sites.php?detached-fixture-site=2' );
	expect( window.__siteRan ).toBe( 1 );
} );

test( 'plugin output: a plugin bulk action is offered', async () => {
	const wrapper = await mountUsers( usersData( { bulkActions: [ ...usersData().bulkActions, { value: 'detached_fixture', label: 'Fixture bulk' } ] } ) );
	expect( wrapper.findAll( '#bulk-action-selector-top option' ).map( ( option ) => option.text() ) ).toContain( 'Fixture bulk' );
} );
