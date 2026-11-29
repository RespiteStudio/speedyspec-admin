/** @jest-environment jsdom */
// Edit Site's Users tab (core/site-users), as wp-admin/network/site-users.php prints it
// (:244-402): the tab strip with Users current, the message of update=, the search form with the
// site's id, the role views, the list form with the role change above and below the table, the
// table of the site's users (no Posts column), what plugins print after the list, and the two add
// forms with the site's roles; the search it submits, the refusal, the title and body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { ID, host, loadContracts, mountSiteUsers, row, rowIds, settle, siteUsersData } from './data.mjs';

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
	document.body.innerHTML = '';
	delete window.__detachedFixture;
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the tab strip with Users current, the search form, the views, the table without Posts, the role change, both add forms; the title and body class', async () => {
	const record = host();
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	const page = wrapper.find( '.wp-admin-site-users' );

	expect( page.find( 'nav.nav-tab-wrapper a.nav-tab-active' ).attributes( 'id' ) ).toBe( 'site-users' );
	expect( page.find( 'nav.nav-tab-wrapper a#site-users' ).attributes( 'data-native' ) ).toBe( 'true' );
	expect( page.find( '#message' ).exists() ).toBe( false );

	// As classic: the search form, then the views, then the list form.
	const search = page.find( 'form.search-form' );
	expect( search.find( '#user-search-input' ).exists() ).toBe( true );
	expect( search.find( 'input[type="hidden"][name="id"]' ).element.value ).toBe( String( ID ) );
	const order = [ ...page.element.querySelectorAll( 'form.search-form, ul.subsubsub, form.wp-admin-site-users-form' ) ].map( ( node ) => node.tagName + '.' + node.className.split( ' ' )[ 0 ] );
	expect( order ).toEqual( [ 'FORM.search-form', 'UL.subsubsub', 'FORM.wp-admin-site-users-form' ] );
	expect( page.findAll( 'ul.subsubsub a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'All (3)', `/wp-admin/network/site-users.php?id=${ ID }` ],
		[ 'Administrator (1)', `/wp-admin/network/site-users.php?id=${ ID }&role=administrator` ],
		[ 'Author (2)', `/wp-admin/network/site-users.php?id=${ ID }&role=author` ],
	] );

	const form = page.find( 'form.wp-admin-site-users-form' );
	expect( form.find( 'input[type="hidden"][name="id"]' ).element.value ).toBe( String( ID ) );
	expect( form.findAll( 'thead th, thead td' ).map( ( cell ) => cell.attributes( 'id' ) ?? 'cb' ) ).toEqual( [ 'cb', 'username', 'name', 'email', 'role' ] );
	expect( rowIds( wrapper ) ).toEqual( [ 1, 2, 3 ] );
	expect( form.findAll( '#the-list input[type="checkbox"]' ).map( ( input ) => input.attributes( 'name' ) ) ).toEqual( [ 'users[]', 'users[]', 'users[]' ] );
	const second = form.find( '#user-2' );
	expect( second.find( '.column-username strong a' ).attributes( 'href' ) ).toBe( `/wp-admin/network/user-edit.php?user_id=2&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fsite-users.php%3Fid%3D${ ID }` );
	expect( second.find( '.column-email a' ).attributes( 'href' ) ).toBe( 'mailto:user2@example.org' );
	expect( second.find( '.column-role' ).text() ).toBe( 'Author' );
	expect( second.findAll( '.row-actions > span' ).map( ( span ) => [ span.classes()[ 0 ], span.find( 'a' ).text() ] ) ).toEqual( [
		[ 'edit', 'Edit' ], [ 'remove', 'Remove' ], [ 'view', 'View' ], [ 'resetpassword', 'Send password reset' ],
	] );
	expect( form.find( 'h2.screen-reader-text' ).text() ).toBe( 'Site users list' );

	for ( const [ select, button ] of [ [ '#new_role', '#changeit' ], [ '#new_role2', '#changeit2' ] ] ) {
		expect( form.find( select ).findAll( 'option' ).map( ( option ) => option.attributes( 'value' ) ) ).toEqual( [ '', 'subscriber', 'author', 'editor', 'administrator', 'none' ] );
		expect( form.find( button ).element.value ).toBe( 'Change' );
	}
	expect( form.find( '#bulk-action-selector-top' ).findAll( 'option' ).map( ( option ) => option.attributes( 'value' ) ) ).toEqual( [ '-1', 'remove', 'resetpassword' ] );

	const existing = page.find( 'form#adduser' );
	expect( page.find( 'h2#add-existing-user' ).text() ).toBe( 'Add Existing User' );
	expect( existing.find( '#newuser' ).classes() ).toEqual( expect.arrayContaining( [ 'regular-text', 'wp-suggest-user' ] ) );
	expect( existing.find( '#new_role_adduser' ).element.value ).toBe( 'subscriber' );
	expect( existing.find( '#submit-add-existing-user' ).element.value ).toBe( 'Add User' );
	const created = page.find( 'form#add-new-user-form' );
	expect( page.find( 'h2#add-new-user' ).text() ).toBe( 'Add New User' );
	expect( [ created.find( '#user_username' ).attributes( 'name' ), created.find( '#user_email' ).attributes( 'name' ) ] ).toEqual( [ 'user[username]', 'user[email]' ] );
	expect( created.find( '#new_role_newuser' ).findAll( 'option' ).map( ( option ) => option.text() ) ).toEqual( [ 'Subscriber', 'Author', 'Editor', 'Administrator' ] );
	expect( created.find( 'td.td-full' ).text() ).toBe( 'A password reset link will be sent to the user via email.' );
	expect( created.find( '#submit-add-user' ).element.value ).toBe( 'Add User' );

	expect( record.titles ).toEqual( [ 'Edit Site: Detached 0e7e5e57 users' ] );
	expect( document.body.classList.contains( 'site-users-php' ) ).toBe( true );
} );

test( 'page from data: the message WordPress gives, its type, and the empty notice classic prints for a key it does not know; dismissing it', async () => {
	const wrapper = await mountSiteUsers( siteUsersData( { message: { type: 'success', text: 'User removed from this site.' } } ) );
	const message = wrapper.find( '#message' );
	expect( message.classes() ).toEqual( [ 'notice', 'notice-success', 'is-dismissible' ] );
	expect( message.find( 'p' ).text() ).toBe( 'User removed from this site.' );
	await message.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );

	await wrapper.showData( siteUsersData( { message: { type: 'error', text: '' } } ) );
	expect( wrapper.find( '#message' ).classes() ).toEqual( [ 'notice', 'notice-error', 'is-dismissible' ] );
	expect( wrapper.find( '#message p' ).text() ).toBe( '' );
} );

test( 'page from data: without the forms WordPress leaves out, none shows; without rows, no role change', async () => {
	const wrapper = await mountSiteUsers( siteUsersData( { addExisting: null, addNew: null, items: [], roleChange: null } ) );
	expect( wrapper.find( 'form#adduser' ).exists() ).toBe( false );
	expect( wrapper.find( 'form#add-new-user-form' ).exists() ).toBe( false );
	expect( wrapper.find( '#new_role' ).exists() ).toBe( false );
	expect( wrapper.find( '#the-list' ).text() ).toBe( 'No users found.' );
} );

test( 'plugin output: what network_site_users_after_list_table prints runs its script, after the list form; a plugin cell and navigation are their HTML', async () => {
	const data = siteUsersData( {
		afterListHtml: '<p class="detached-fixture-site-users">Fixture after list<script>window.__detachedFixture = true;</script></p>',
		extraNav: { restrict: { top: { html: '<span class="detached-restrict">Restrict top</span>', error: false }, bottom: { html: '', error: false } }, after: null },
	} );
	data.columns = [ ...data.columns, { key: 'detached_fixture', label: 'Fixture column', labelHtml: null, primary: false, hidden: false, num: false, core: false, sortable: null, sorted: null } ];
	data.items = [ row( 2, { cells: { detached_fixture: { html: '<em class="detached-cell">Fixture cell 2</em>', error: false } } } ) ];
	const wrapper = await mountSiteUsers( data );
	await settle();
	const after = wrapper.find( '.wp-admin-site-users > .detached-fixture-site-users, .wp-admin-site-users .detached-fixture-site-users' );
	expect( after.element.firstChild.textContent ).toBe( 'Fixture after list' );
	expect( window.__detachedFixture ).toBe( true );
	const form = wrapper.find( 'form.wp-admin-site-users-form' ).element;
	expect( form.compareDocumentPosition( after.element ) & Node.DOCUMENT_POSITION_FOLLOWING ).toBeTruthy();
	expect( wrapper.find( '#user-2 .detached-cell' ).text() ).toBe( 'Fixture cell 2' );
	expect( wrapper.find( '.tablenav.top .detached-restrict' ).text() ).toBe( 'Restrict top' );
} );

test( 'inert text: a login, a name and a site title holding markup are text, and nothing runs', async () => {
	const payload = '<img src=x onerror="window.__ran=1"><script>window.__ran=2</script> {{ 7*7 }}';
	const nav = siteUsersData().nav;
	nav.title = 'Edit Site: ' + payload;
	const wrapper = await mountSiteUsers( siteUsersData( {
		nav,
		title: 'Edit Site: ' + payload,
		items: [ row( 2, { login: 'detached' + payload, name: payload, roles: [ payload ] } ) ],
	} ) );
	await settle();
	expect( wrapper.find( '#user-2 .column-username strong a' ).text() ).toBe( 'detached' + payload );
	expect( wrapper.find( '#user-2 .column-name' ).text() ).toBe( payload );
	expect( wrapper.find( '#user-2 .column-role' ).text() ).toBe( payload );
	expect( wrapper.findAll( '.wp-admin-site-users img:not(.avatar), #the-list script' ) ).toHaveLength( 0 );
	expect( window.__ran ).toBeUndefined();
} );

test( 'search submits the search form\'s fields, the term then the site\'s id as classic\'s form orders them, to network/site-users.php through the router', async () => {
	const record = host();
	const wrapper = await mountSiteUsers( siteUsersData(), record );
	await wrapper.find( '#user-search-input' ).setValue( 'detached' );
	await wrapper.find( '#search-submit' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ `/wp-admin/network/site-users.php?s=detached&id=${ ID }` ] );
	expect( api.calls ).toEqual( [] );
} );

test( 'the refusal: the classic screen\'s message instead of the page; a failed read says so', async () => {
	const wrapper = await mountSiteUsers( { refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to edit this site.' }, title: 'Edit Site' } );
	expect( wrapper.find( '.wp-admin-site-users-error p' ).text() ).toBe( 'Sorry, you are not allowed to edit this site.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );

	await wrapper.showData( { failed: true } );
	expect( wrapper.find( '.wp-admin-site-users-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
} );

test( 'Screen Options: the table\'s columns and per page, saved for screen site-users-network in the network context', async () => {
	let offered = null;
	api.respondWith( async () => ( { perPage: 2, redirect: `network/site-users.php?id=${ ID }`, location: null } ) );
	const record = host();
	const wrapper = await mountSiteUsers( siteUsersData( {
		screenOptions: { tableColumns: [ { key: 'name', label: 'Name' } ], perPage: { option: 'site_users_network_per_page', value: 20, label: 'Number of items per page:' }, viewMode: null, legend: 'Columns' },
	} ), record, { screenOptions: { set: ( options ) => {
		offered = options;
		return () => {};
	} } } );
	expect( offered.pagination.option ).toBe( 'site_users_network_per_page' );
	await offered.onApply( { perPage: 2 } );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/screen-preferences/site-users-network?context=network', payload: { perPage: 2, referer: `network/site-users.php?id=${ ID }` } } ] );
	expect( wrapper.exists() ).toBe( true );
} );
