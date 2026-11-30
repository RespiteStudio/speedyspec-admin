/** @jest-environment jsdom */
// The rows of the network Users list (core/network-users) as WP_MS_Users_List_Table prints them
// from the row data (_wp_admin_network_users_list_row()): the avatar and login with the super
// admin mark, the name, the email, the registration date, the user's sites with their links and
// actions, and the row actions (Edit and Delete through the router).
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { host, loadContracts, mountUsers, row, settle, site, superRow, userRowOf, usersData } from './data.mjs';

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

test( 'cells: the avatar and the login linking to its edit screen, the name, the email link and the date', async () => {
	const wrapper = await mountUsers( usersData( { items: [ row( 2 ) ] } ) );
	const tr = userRowOf( wrapper, 2 );
	const username = tr.find( '.column-username' );
	expect( username.element.tagName ).toBe( 'TH' );
	expect( username.attributes( 'aria-label' ) ).toBe( 'user2' );
	expect( username.find( 'img.avatar' ).attributes( 'src' ) ).toBe( 'http://localhost:8891/avatar/2.png' );
	expect( username.find( 'strong a' ).text() ).toBe( 'user2' );
	expect( username.find( 'strong a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/user-edit.php?user_id=2&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fusers.php' );
	expect( tr.find( '.column-name' ).text() ).toBe( 'First2 Last2' );
	expect( tr.find( '.column-email a' ).attributes( 'href' ) ).toBe( 'mailto:user2@example.org' );
	expect( tr.find( '.column-email a' ).text() ).toBe( 'user2@example.org' );
	expect( tr.find( '.column-registered' ).text() ).toBe( '2026/11/01 9:00:00 am' );
	expect( tr.find( '.check-column label .screen-reader-text' ).text() ).toBe( 'Select user2' );
} );

test( 'cells: a super admin has " — Super Admin", no checkbox and no Delete', async () => {
	const wrapper = await mountUsers( usersData( { items: [ superRow( 5, 'boss' ) ] } ) );
	const tr = userRowOf( wrapper, 5 );
	expect( tr.find( '.column-username strong' ).text() ).toBe( 'boss — Super Admin' );
	expect( tr.find( 'input[type="checkbox"]' ).exists() ).toBe( false );
	expect( tr.find( '.row-actions' ).text() ).toBe( 'Edit' );
} );

test( 'cells: an unknown name is classic\'s dash, "Unknown" for screen readers; a user without edit_user has no link', async () => {
	const user = row( 2, { name: 'Unknown', nameUnknown: true } );
	user.username.editUrl = null;
	user.rowActions = [];
	const wrapper = await mountUsers( usersData( { items: [ user ] } ) );
	const tr = userRowOf( wrapper, 2 );
	expect( tr.find( '.column-name span[aria-hidden="true"]' ).text() ).toBe( '—' );
	expect( tr.find( '.column-name .screen-reader-text' ).text() ).toBe( 'Unknown' );
	expect( tr.find( '.column-username strong a' ).exists() ).toBe( false );
	expect( tr.find( '.column-username strong' ).text() ).toBe( 'user2' );
} );

test( 'cells: a spammed user\'s row has the class site-spammed', async () => {
	const wrapper = await mountUsers( usersData( { items: [ row( 2, { classes: [ 'site-spammed' ] } ) ] } ) );
	expect( userRowOf( wrapper, 2 ).classes() ).toContain( 'site-spammed' );
} );

test( 'sites: each site of the user, its link to Edit Site, Edit and View in small.row-actions, a <br> after each', async () => {
	const user = row( 2, { sites: [ site( 2 ), site( 3, { label: 'other/' } ) ] } );
	const wrapper = await mountUsers( usersData( { items: [ user ] } ) );
	const cell = userRowOf( wrapper, 2 ).find( 'td.column-blogs' );
	const spans = cell.findAll( ':scope > span' );
	expect( spans ).toHaveLength( 2 );
	expect( spans[ 0 ].classes() ).toEqual( [ 'site-1' ] );
	expect( spans[ 0 ].find( ':scope > a' ).text() ).toBe( 'site-2/' );
	expect( spans[ 0 ].find( ':scope > a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/site-info.php?id=2' );
	expect( spans[ 1 ].find( ':scope > a' ).text() ).toBe( 'other/' );
	const actions = spans[ 0 ].find( 'small.row-actions' );
	expect( actions.text() ).toBe( 'Edit | View' );
	expect( actions.findAll( ':scope > span' ).map( ( span ) => span.classes() ) ).toEqual( [ [ 'edit' ], [ 'view' ] ] );
	expect( actions.find( '.edit a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/site-info.php?id=2' );
	expect( actions.find( '.view a' ).attributes( 'href' ) ).toBe( 'http://localhost:8891/site-2/' );
	expect( cell.findAll( 'br' ) ).toHaveLength( 2 );
} );

test( 'sites: a spammed site\'s View link has its status classes; a site without classes has a bare span', async () => {
	const user = row( 2, { sites: [ site( 2, { status: [ 'site-spammed', 'site-archived' ], classes: [] } ) ] } );
	const wrapper = await mountUsers( usersData( { items: [ user ] } ) );
	const cell = userRowOf( wrapper, 2 ).find( 'td.column-blogs' );
	expect( cell.find( '.view a' ).classes() ).toEqual( [ 'site-spammed', 'site-archived' ] );
	expect( cell.find( ':scope > span' ).attributes( 'class' ) ).toBeUndefined();
} );

test( 'sites: the site\'s link and Edit open Edit Site through the router; View is left to the browser', async () => {
	const record = host();
	const wrapper = await mountUsers( usersData( { items: [ row( 2 ) ] } ), record );
	const cell = userRowOf( wrapper, 2 ).find( 'td.column-blogs' );
	await cell.find( ':scope > span > a' ).trigger( 'click' );
	await cell.find( '.edit a' ).trigger( 'click' );
	await cell.find( '.view a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [ '/wp-admin/network/site-info.php?id=2', '/wp-admin/network/site-info.php?id=2' ] );
} );

test( 'sites: a site label holding markup is text and runs nothing', async () => {
	const evil = '<img src=x onerror="window.__ran=1">';
	const wrapper = await mountUsers( usersData( { items: [ row( 2, { sites: [ site( 2, { label: evil } ) ] } ) ] } ) );
	await settle();
	const cell = userRowOf( wrapper, 2 ).find( 'td.column-blogs' );
	expect( cell.find( ':scope > span > a' ).text() ).toBe( evil );
	expect( cell.find( 'img' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'actions: Edit then Delete in their spans, Delete with its class, both as admin paths', async () => {
	const wrapper = await mountUsers( usersData( { items: [ row( 2 ) ] } ) );
	const actions = userRowOf( wrapper, 2 ).find( '.column-username .row-actions' );
	expect( actions.text() ).toBe( 'Edit | Delete' );
	expect( actions.findAll( ':scope > span' ).map( ( span ) => span.classes() ) ).toEqual( [ [ 'edit' ], [ 'delete' ] ] );
	expect( actions.find( '.edit a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/user-edit.php?user_id=2&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fusers.php' );
	expect( actions.find( '.delete a' ).attributes( 'href' ) ).toBe( '/wp-admin/network/users.php?action=deleteuser&id=2' );
	expect( actions.find( '.delete a' ).classes() ).toEqual( [ 'delete' ] );
} );

test( 'actions: Edit, the login and Delete open their pages through the router, with no request', async () => {
	const record = host();
	const wrapper = await mountUsers( usersData( { items: [ row( 2 ) ] } ), record );
	const tr = userRowOf( wrapper, 2 );
	await tr.find( '.row-actions .edit a' ).trigger( 'click' );
	await tr.find( '.column-username strong a' ).trigger( 'click' );
	await tr.find( '.row-actions .delete a' ).trigger( 'click' );
	await settle();
	expect( record.navigated ).toEqual( [
		'/wp-admin/network/user-edit.php?user_id=2&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fusers.php',
		'/wp-admin/network/user-edit.php?user_id=2&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fusers.php',
		'/wp-admin/network/users.php?action=deleteuser&id=2',
	] );
	expect( api.calls ).toEqual( [] );
} );

test( 'actions: a click with a modifier key is left to the browser', async () => {
	const record = host();
	const wrapper = await mountUsers( usersData( { items: [ row( 2 ) ] } ), record );
	await userRowOf( wrapper, 2 ).find( '.row-actions .delete a' ).trigger( 'click', { ctrlKey: true } );
	await settle();
	expect( record.navigated ).toEqual( [] );
} );

test( 'names as text: a login and a name holding markup show as written and run nothing', async () => {
	const evil = '<img src=x onerror="window.__ran=1">';
	const wrapper = await mountUsers( usersData( { items: [ row( 2, { login: evil, name: evil } ) ] } ) );
	await settle();
	const tr = userRowOf( wrapper, 2 );
	expect( tr.find( '.column-username strong a' ).text() ).toBe( evil );
	expect( tr.find( '.column-name' ).text() ).toBe( evil );
	expect( tr.findAll( 'img:not(.avatar)' ) ).toHaveLength( 0 );
	expect( window.__ran ).toBeUndefined();
} );
