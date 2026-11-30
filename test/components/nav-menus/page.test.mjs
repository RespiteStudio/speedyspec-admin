/** @jest-environment jsdom */
// The Menus page from its data (M1, M4, M11, M14): Manage with Live Preview, the tabs, the
// notices, the manage bar for no, one and several menus, the frame of the two columns, the
// refusals, the title and body classes; Select through the router; and Screen Options (the
// boxes and the advanced menu properties) given to the frame and saved for the user.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import * as page from '../../../site/components/core/nav-menus.js';
import { addNewData, editor, host, loadContracts, menusData, mountMenus, settle } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the classic stylesheet', () => {
	expect( page.stylesheets ).toEqual( [ 'nav-menus' ] );
} );

test( 'page from data: Live Preview, the header end, the tabs', async () => {
	const wrapper = await mountMenus();
	const live = wrapper.find( 'a.page-title-action.hide-if-no-customize' );
	const tabs = wrapper.findAll( 'nav.nav-tab-wrapper.wp-clearfix a.nav-tab' );
	expect( [
		live.text(),
		live.attributes( 'href' ),
		wrapper.find( 'hr.wp-header-end' ).exists(),
		wrapper.find( 'nav.nav-tab-wrapper' ).attributes( 'aria-label' ),
		tabs.map( ( tab ) => [ tab.text(), tab.attributes( 'href' ), tab.classes( 'nav-tab-active' ), tab.attributes( 'aria-current' ) ?? null ] ),
	] ).toEqual( [
		'Manage with Live Preview',
		'/wp-admin/customize.php?autofocus%5Bpanel%5D=nav_menus&return=%2Fwp-admin%2Fnav-menus.php',
		true,
		'Secondary menu',
		[ [ 'Edit Menus', '/wp-admin/nav-menus.php', true, 'page' ], [ 'Manage Locations', '/wp-admin/nav-menus.php?action=locations', false, null ] ],
	] );
} );

test( 'page from data: without customize no Live Preview; one tab without locations', async () => {
	const wrapper = await mountMenus( menusData( { liveLink: null, tabs: [ { key: 'edit', label: 'Edit Menus', path: 'nav-menus.php', current: true } ] } ) );
	expect( [ wrapper.find( '.page-title-action' ).exists(), wrapper.findAll( '.nav-tab' ).length ] ).toEqual( [ false, 1 ] );
} );

test( 'page from data: the title and the body classes', async () => {
	const record = host();
	await mountMenus( menusData(), record );
	expect( [ record.titles.at( -1 ), document.body.classList.contains( 'nav-menus-php' ), document.body.classList.contains( 'menu-max-depth-1' ) ] ).toEqual( [ 'Menus', true, true ] );
} );

test( 'page from data: the manage bar for several menus, the select with the locations', async () => {
	const wrapper = await mountMenus( menusData( { menus: [ ...menusData().menus, { id: 7, name: 'Long', truncated: 'Long', locations: [ 'A', 'B', 'C' ], moreLocations: true } ] } ) );
	const bar = wrapper.find( '.manage-menus form' );
	const select = bar.find( 'select#select-menu-to-edit[name="menu"]' );
	expect( [
		bar.find( 'input[type="hidden"][name="action"]' ).element.value,
		bar.find( 'label.selected-menu[for="select-menu-to-edit"]' ).text(),
		select.findAll( 'option' ).map( ( option ) => [ option.element.value, option.text() ] ),
		select.element.value,
		bar.find( '.submit-btn input.button[type="submit"]' ).element.value,
		bar.find( '.add-new-menu-action' ).text(),
		bar.find( '.add-new-menu-action a' ).attributes( 'href' ),
	] ).toEqual( [
		'edit',
		'Select a menu to edit:',
		[ [ '5', 'Main (Primary menu)' ], [ '6', 'Footer links' ], [ '7', 'Long (A, B, C …)' ] ],
		'5',
		'Select',
		'or create a new menu. Do not forget to save your changes! Click the Save Menu button to save your changes.',
		'nav-menus.php?action=edit&menu=0',
	] );
} );

test( 'page from data: the manage bar on the add-new screen starts with — Select —', async () => {
	const wrapper = await mountMenus( addNewData() );
	const select = wrapper.find( '#select-menu-to-edit' );
	expect( [ select.findAll( 'option' )[ 0 ].text(), select.findAll( 'option' )[ 0 ].element.value, select.element.value ] ).toEqual( [ '— Select —', '0', '0' ] );
} );

test( 'page from data: one menu, the edit message with its link', async () => {
	const wrapper = await mountMenus( menusData( { menus: [ menusData().menus[ 0 ] ], manage: { kind: 'one', markup: 'Edit your menu below, or <a href="nav-menus.php?action=edit&amp;menu=0">create a new menu</a>. Do not forget to save your changes!', srText: 'Click the Save Menu button to save your changes.' } } ) );
	const bar = wrapper.find( '.manage-menus .add-edit-menu-action' );
	expect( [ bar.find( 'a' ).text(), bar.find( '.screen-reader-text' ).text(), wrapper.find( '#select-menu-to-edit' ).exists() ] ).toEqual( [ 'create a new menu', 'Click the Save Menu button to save your changes.', false ] );
} );

test( 'page from data: no menu yet, the first-menu message', async () => {
	const wrapper = await mountMenus( addNewData( { menus: [], manage: { kind: 'first', message: 'Create your first menu below.', srText: 'Fill in the Menu Name and click the Create Menu button to create your first menu.' } } ) );
	const bar = wrapper.find( '.manage-menus .first-menu-message' );
	expect( [ bar.text(), bar.find( '.screen-reader-text' ).text() ] ).toEqual( [ 'Create your first menu below. Fill in the Menu Name and click the Create Menu button to create your first menu.', 'Fill in the Menu Name and click the Create Menu button to create your first menu.' ] );
} );

test( 'page from data: the two columns, the settings column for the boxes', async () => {
	const wrapper = await mountMenus();
	expect( [
		wrapper.find( '#nav-menus-frame.wp-clearfix > #menu-settings-column.metabox-holder' ).exists(),
		wrapper.find( '#menu-settings-column' ).classes( 'metabox-holder-disabled' ),
		wrapper.find( '#menu-settings-column form#nav-menu-meta.nav-menu-meta h2' ).text(),
		wrapper.find( '#nav-menus-frame > #menu-management-liquid > #menu-management > form#update-nav-menu' ).exists(),
	] ).toEqual( [ true, false, 'Add menu items', true ] );
} );

test( 'page from data: the theme support notice', async () => {
	const wrapper = await mountMenus( menusData( { supportNotice: { markup: 'Your theme does not natively support menus, but you can use them in sidebars by adding a &#8220;Navigation Menu&#8221; widget on the <a href="widgets.php">Widgets</a> screen.' } } ) );
	const notice = wrapper.find( '.notice.updated.is-dismissible' );
	expect( [ notice.find( 'a' ).text(), notice.text(), notice.attributes( 'id' ) ] ).toEqual( [ 'Widgets', expect.stringContaining( 'Navigation Menu' ), 'message' ] );
} );

test( 'page from data: the theme support notice comes after a write\'s notices, as classic appends it', async () => {
	const support = { markup: 'Your theme does not natively support menus, but you can use them in sidebars by adding a &#8220;Navigation Menu&#8221; widget on the <a href="widgets.php">Widgets</a> screen.' };
	api.respondWith( async () => ( { notices: [ { type: 'success', markup: '<strong>Main</strong> has been updated.' } ], page: menusData( { supportNotice: support } ) } ) );
	const wrapper = await mountMenus( menusData( { supportNotice: support } ) );
	await wrapper.find( '#save_menu_footer' ).trigger( 'click' );
	await settle();
	const shown = wrapper.findAll( '.notice.is-dismissible' ).filter( ( notice ) => ! notice.classes( 'inline' ) );
	expect( shown.map( ( notice ) => [ notice.attributes( 'id' ) ?? null, notice.find( 'p' ).text().slice( 0, 12 ) ] ) ).toEqual( [ [ 'message', 'Main has bee' ], [ null, 'Your theme d' ] ] );
} );

test( 'page from data: a menu name runs nothing', async () => {
	const wrapper = await mountMenus( menusData( { menus: [ { id: 5, name: '<img src=x onerror="window.__ran=1">{{ 1+1 }}', truncated: '<img src=x onerror="window.__ran=1">{{ 1+1 }}', locations: [], moreLocations: false }, ...menusData().menus.slice( 1 ) ], menu: editor( { name: '<img src=x>{{ 1+1 }}' } ) } ) );
	await settle();
	expect( [ wrapper.find( '#select-menu-to-edit option' ).text(), wrapper.find( '#menu-name' ).element.value, wrapper.find( '.manage-menus img' ).exists(), window.__ran ] ).toEqual( [ '<img src=x onerror="window.__ran=1">{{ 1+1 }}', '<img src=x>{{ 1+1 }}', false, undefined ] );
} );

test( 'page from data: a refusal shows its text in place of the page', async () => {
	const wrapper = await mountMenus( { title: 'Menus', error: { kind: 'die', status: 500, heading: null, message: 'Your theme does not support navigation menus or widgets.' } } );
	expect( [ wrapper.find( '.wp-admin-nav-menus-error p' ).text(), wrapper.find( '#update-nav-menu' ).exists() ] ).toEqual( [ 'Your theme does not support navigation menus or widgets.', false ] );
} );

test( 'page from data: the capability refusal\'s heading and message', async () => {
	const wrapper = await mountMenus( { title: 'Menus', error: { kind: 'die', status: 403, heading: 'You need a higher level of permission.', message: 'Sorry, you are not allowed to edit theme options on this site.' } } );
	expect( [ wrapper.find( '.wp-admin-nav-menus-error h2' ).text(), wrapper.find( '.wp-admin-nav-menus-error p' ).text() ] ).toEqual( [ 'You need a higher level of permission.', 'Sorry, you are not allowed to edit theme options on this site.' ] );
} );

test( 'page from data: data that could not be prepared', async () => {
	const wrapper = await mountMenus( { failed: true } );
	expect( wrapper.find( '.wp-admin-nav-menus-failed' ).text() ).toBe( 'The menus could not be loaded.' );
} );

test( 'selection: Select opens the chosen menu through the router', async () => {
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await wrapper.find( '#select-menu-to-edit' ).setValue( '6' );
	await wrapper.find( '.manage-menus form' ).trigger( 'submit' );
	await settle();
	expect( [ record.navigated, api.calls ] ).toEqual( [ [ '/wp-admin/nav-menus.php?action=edit&menu=6' ], [] ] );
} );

test( 'selection: the chosen menu follows new data', async () => {
	const { ref, h, nextTick } = await import( 'vue' );
	const { mountPart } = await import( '../../helpers/mount.mjs' );
	const Contracted = ( await import( '../../../site/runtime/Contracted.js' ) ).default;
	const data = ref( menusData() );
	const record = host();
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/nav-menus', data: data.value, page: { path: 'nav-menus.php', title: 'Menus' } } ) }, { provide: record.provide } );
	await settle();
	data.value = menusData( { selection: { ...menusData().selection, menuId: 6 }, menu: editor( { id: 6, name: 'Footer links', items: [] } ) } );
	await nextTick();
	await settle();
	expect( [ wrapper.find( '#select-menu-to-edit' ).element.value, wrapper.find( '#menu-name' ).element.value, wrapper.findAll( '#menu-to-edit > li' ).length ] ).toEqual( [ '6', 'Footer links', 0 ] );
} );

test( 'screen options: the boxes and the advanced menu properties go to the frame', async () => {
	const record = host();
	await mountMenus( menusData(), record );
	const options = record.options.at( -1 );
	expect( [
		options.sections.map( ( section ) => [ section.legend, section.items.map( ( entry ) => [ entry.id, entry.label, entry.checked ] ) ] ),
		options.sections[ 0 ].description,
		options.tableColumns.map( ( column ) => [ column.key, column.hidden ] ),
		options.tableColumnsLegend,
	] ).toEqual( [
		[ [ 'Screen elements', [ [ 'add-post-type-page', 'Pages', true ], [ 'add-post-type-post', 'Posts', true ], [ 'add-custom-links', 'Custom Links', true ], [ 'add-category', 'Categories', true ], [ 'add-post_tag', 'Tags', false ] ] ] ],
		'Some screen elements can be shown or hidden by using the checkboxes. Expand or collapse the elements by clicking on their headings, and arrange them by dragging their headings or by clicking on the up and down arrows.',
		[ [ 'link-target', true ], [ 'title-attribute', true ], [ 'css-classes', true ], [ 'xfn', true ], [ 'description', true ] ],
		'Show advanced menu properties',
	] );
} );

test( 'screen options: hiding Posts saves the hidden boxes for the user', async () => {
	const record = host();
	await mountMenus( menusData(), record );
	await record.options.at( -1 ).onChange( 'add-post-type-post', false );
	await settle();
	expect( [ api.calls, record.options.at( -1 ).sections[ 0 ].items[ 1 ].checked ] ).toEqual( [ [ { method: 'POST', route: 'wp-admin/v1/screen-preferences/nav-menus', payload: { hidden: [ 'add-post-type-post', 'add-post_tag' ] } } ], false ] );
} );

test( 'screen options: showing CSS Classes shows the field in every item and saves the hidden columns', async () => {
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await record.options.at( -1 ).onChange( 'hide-column', { key: 'css-classes', hidden: false } );
	await settle();
	expect( [
		wrapper.findAll( '.field-css-classes' ).map( ( field ) => field.classes( 'hidden-field' ) ),
		wrapper.find( '.field-xfn' ).classes( 'hidden-field' ),
		api.calls,
		record.options.at( -1 ).tableColumns.find( ( column ) => column.key === 'css-classes' ).hidden,
	] ).toEqual( [ [ false, false, false, false ], true, [ { method: 'POST', route: 'wp-admin/v1/screen-preferences/nav-menus', payload: { columnsHidden: [ 'link-target', 'title-attribute', 'xfn', 'description' ] } } ], false ] );
} );

test( 'screen options: none on the Manage Locations tab', async () => {
	const record = host();
	await mountMenus( menusData( { tab: 'locations', menu: null, screenOptions: { ...menusData().screenOptions, show: false }, locationsTable: { intro: 'Your theme supports 2 menus. Select which menu appears in each location.', rows: [], afterHtml: null } } ), record );
	expect( record.options ).toEqual( [] );
} );

test( 'screen options: a failed save is said', async () => {
	api.respondWith( async () => {
		throw Object.assign( new Error( 'Fixture failure.' ), { status: 500, code: 'fixture_failure' } );
	} );
	const record = host();
	await mountMenus( menusData(), record );
	await record.options.at( -1 ).onChange( 'add-post-type-post', false );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Fixture failure.' ] );
} );
