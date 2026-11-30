/** @jest-environment jsdom */
// My Sites as wp-admin/my-sites.php prints it: Add New Site and the header end, then form#myblogs
// with the Primary Site row (a select, the only site's address, or "Not available"), the list of
// sites (each name as text, Visit | Dashboard, or what a plugin's myblogs_blog_actions made), the
// plugins' output through LegacyHtml beside the note that their fields are not saved, and Save
// Changes when WordPress says it shows; classic's notice without any site; the die on a single
// site; the body class and the frame's title.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { loadContracts, mountMySites, mySitesData, site } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__mySitesRan;
	resetContracts();
} );

const text = ( node ) => node.text().replace( /\s+/g, ' ' ).trim();
const rows = ( wrapper ) => wrapper.findAll( 'form#myblogs ul.my-sites.striped > li' );

test( 'the header: Add New Site as a page title action, then the header end; no heading of its own', async () => {
	const wrapper = await mountMySites();
	const link = wrapper.find( 'a.page-title-action' );
	expect( [ link.text(), link.attributes( 'href' ) ] ).toEqual( [ 'Add New Site', 'http://localhost/wp-signup.php' ] );
	expect( wrapper.find( 'hr.wp-header-end' ).exists() ).toBe( true );
	expect( wrapper.find( 'h1' ).exists() ).toBe( false );
} );

test( 'without open registration there is no Add New Site', async () => {
	const wrapper = await mountMySites( mySitesData( { signUp: null } ) );
	expect( wrapper.find( 'a.page-title-action' ).exists() ).toBe( false );
} );

test( 'the Primary Site row: a form table with the label and the select of the sites\' addresses, the primary one chosen', async () => {
	const wrapper = await mountMySites();
	const table = wrapper.find( 'form#myblogs table.form-table' );
	expect( table.attributes( 'role' ) ).toBe( 'presentation' );
	expect( [ table.find( 'th[scope="row"] label' ).attributes( 'for' ), table.find( 'label' ).text() ] ).toEqual( [ 'primary_blog', 'Primary Site' ] );
	const select = table.find( 'select#primary_blog' );
	expect( select.attributes( 'name' ) ).toBe( 'primary_blog' );
	expect( select.findAll( 'option' ).map( ( option ) => [ option.attributes( 'value' ), option.text() ] ) ).toEqual( [
		[ '1', 'http://localhost/' ], [ '2', 'http://localhost/site-2/' ], [ '3', 'http://localhost/site-3/' ],
	] );
	expect( select.element.value ).toBe( '2' );
} );

test( 'one site: its address as text, no select; no site: "Not available"', async () => {
	let wrapper = await mountMySites( mySitesData( { primary: { kind: 'text', options: [], selected: 1, label: 'Primary Site', text: 'http://localhost/' }, sites: [ site( 1 ) ], showSave: false } ) );
	expect( wrapper.find( 'select' ).exists() ).toBe( false );
	expect( text( wrapper.find( 'table.form-table td' ) ) ).toBe( 'http://localhost/' );
	wrapper.unmount();
	wrapper = await mountMySites( mySitesData( { primary: { kind: 'none', options: [], selected: null, label: 'Primary Site', text: 'Not available' }, sites: [] } ) );
	expect( text( wrapper.find( 'table.form-table td' ) ) ).toBe( 'Not available' );
} );

test( 'the sites: each name in an h2, then Visit | Dashboard to the site\'s home and its admin-site address', async () => {
	const wrapper = await mountMySites();
	expect( rows( wrapper ).map( ( li ) => li.find( 'h2' ).text() ) ).toEqual( [ 'Site 1', 'Site 2', 'Site 3' ] );
	const actions = rows( wrapper )[ 1 ].find( 'p.my-sites-actions' );
	expect( text( actions ) ).toBe( 'Visit | Dashboard' );
	expect( actions.findAll( 'a' ).map( ( link ) => link.attributes( 'href' ) ) ).toEqual( [ 'http://localhost/site-2/', '/sites/2/wp-admin/' ] );
	expect( rows( wrapper )[ 0 ].findAll( 'p.my-sites-actions a' ).map( ( link ) => link.attributes( 'href' ) ) ).toEqual( [ 'http://localhost/', '/wp-admin/' ] );
} );

test( 'a site the user may not read there has Visit alone', async () => {
	const wrapper = await mountMySites( mySitesData( { sites: [ site( 1 ), site( 2, { dashboardPath: null } ) ] } ) );
	expect( text( rows( wrapper )[ 1 ].find( 'p.my-sites-actions' ) ) ).toBe( 'Visit' );
} );

test( 'a site\'s name is text: markup in it runs nothing', async () => {
	const wrapper = await mountMySites( mySitesData( { sites: [ site( 1, { name: 'Evil <img src=x onerror="window.__mySitesRan = 1">' } ) ] } ) );
	const heading = rows( wrapper )[ 0 ].find( 'h2' );
	expect( [ heading.text(), heading.find( 'img' ).exists(), window.__mySitesRan ] ).toEqual( [ 'Evil <img src=x onerror="window.__mySitesRan = 1">', false, undefined ] );
} );

test( 'plugin output: the list\'s options, the global settings under their heading, a site\'s actions and options, through LegacyHtml with their scripts, beside the note', async () => {
	const wrapper = await mountMySites( mySitesData( {
		allBlogsHtml: '<p class="fixture" data-hook="myblogs_allblogs_options">All</p><script>window.__mySitesRan = ( window.__mySitesRan || 0 ) + 1;</script>',
		globalHtml: '<p class="fixture" data-hook="global">Global</p>',
		sites: [
			site( 1, { actionsHtml: '<a href=\'http://localhost/\'>Visit</a> | <span class="fixture" data-hook="myblogs_blog_actions">Fixture action 1</span>', optionsHtml: '<p class="fixture" data-hook="blog-1">Options 1</p>' } ),
			site( 2 ),
		],
		note: true,
	} ) );
	const form = wrapper.find( 'form#myblogs' );
	expect( form.find( 'table.form-table + .wp-admin-legacy-html [data-hook="myblogs_allblogs_options"]' ).exists() ).toBe( true );
	expect( window.__mySitesRan ).toBe( 1 );
	const list = form.find( 'ul.my-sites' );
	expect( list.element.firstElementChild.outerHTML ).toBe( '<h2>Global Settings</h2>' );
	expect( list.find( 'h2 + .wp-admin-legacy-html [data-hook="global"]' ).exists() ).toBe( true );
	const first = rows( wrapper )[ 0 ];
	expect( first.find( 'p.my-sites-actions > span.wp-admin-legacy-html [data-hook="myblogs_blog_actions"]' ).exists() ).toBe( true );
	expect( text( first.find( 'p.my-sites-actions' ) ) ).toBe( 'Visit | Fixture action 1' );
	expect( first.find( 'p.my-sites-actions + .wp-admin-legacy-html [data-hook="blog-1"]' ).exists() ).toBe( true );
	expect( text( rows( wrapper )[ 1 ].find( 'p.my-sites-actions' ) ) ).toBe( 'Visit | Dashboard' );
	expect( form.find( '.wp-admin-plugin-note' ).text() ).toBe( 'This screen does not save the fields plugins add to this form.' );
} );

test( 'without plugin output: no Global Settings, no plugin island, no note', async () => {
	const wrapper = await mountMySites();
	expect( [ wrapper.find( 'ul.my-sites > h2' ).exists(), wrapper.find( '.wp-admin-legacy-html' ).exists(), wrapper.find( '.wp-admin-plugin-note' ).exists() ] ).toEqual( [ false, false, false ] );
} );

test( 'Save Changes, a primary submit button in p.submit, only when WordPress says it shows', async () => {
	let wrapper = await mountMySites();
	const button = wrapper.find( 'form#myblogs p.submit input#submit' );
	expect( [ button.attributes( 'type' ), button.attributes( 'value' ), button.classes() ] ).toEqual( [ 'submit', 'Save Changes', [ 'button', 'button-primary' ] ] );
	wrapper.unmount();
	wrapper = await mountMySites( mySitesData( { showSave: false } ) );
	expect( wrapper.find( 'input#submit' ).exists() ).toBe( false );
} );

test( 'no site: classic\'s error notice, its markup kept inline, and no form', async () => {
	const wrapper = await mountMySites( mySitesData( {
		empty: { markup: '<strong>You must be a member of at least one site to use this page.</strong><img src=x onerror="window.__mySitesRan = 1">' },
		primary: { kind: 'none', options: [], selected: null, label: 'Primary Site', text: 'Not available' },
		sites: [],
		showSave: false,
	} ) );
	const notice = wrapper.find( '.notice.notice-error.is-dismissible' );
	expect( notice.find( 'p strong' ).text() ).toBe( 'You must be a member of at least one site to use this page.' );
	expect( [ notice.find( 'img' ).exists(), window.__mySitesRan ] ).toEqual( [ false, undefined ] );
	expect( [ wrapper.find( 'form' ).exists(), wrapper.find( 'hr.wp-header-end' ).exists(), wrapper.find( 'a.page-title-action' ).exists() ] ).toEqual( [ false, false, true ] );
	await notice.find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '.notice-error' ).exists() ).toBe( false );
} );

test( 'on a single site: classic\'s die, "Multisite support is not enabled."', async () => {
	const wrapper = await mountMySites( { error: { kind: 'die', status: 500, heading: null, message: 'Multisite support is not enabled.' } } );
	expect( wrapper.find( '.wp-admin-my-sites-error p' ).text() ).toBe( 'Multisite support is not enabled.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );

test( 'a page that could not be prepared says so', async () => {
	const wrapper = await mountMySites( { failed: true } );
	expect( wrapper.find( '.wp-admin-my-sites-failed' ).text() ).toBe( 'The My Sites page could not be loaded.' );
} );

test( 'the body class and the frame\'s title while it is shown', async () => {
	const wrapper = await mountMySites();
	expect( [ document.body.classList.contains( 'my-sites-php' ), wrapper.record.titles.at( -1 ) ] ).toEqual( [ true, 'My Sites' ] );
	wrapper.unmount();
	expect( document.body.classList.contains( 'my-sites-php' ) ).toBe( false );
} );
