/** @jest-environment jsdom */
// The Widgets page from its data (W1, W2, W8, W18): Manage with Live Preview, the accessibility
// link, the messages, the left column (Available Widgets, Inactive Widgets with Clear Inactive
// Widgets, the orphaned sidebars), the right column in one or two columns with the first sidebar
// open, the sidebars opening and closing, plugin output, the refusals, the title and body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import * as page from '../../../site/components/core/widgets.js';
import { apiError, availableOf, host, loadContracts, mountWidgets, settle, shownIn, sidebar, sidebarWidget, twoSidebarsData, widgetsData } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__adminPage;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the classic stylesheet, no help of its own', () => {
	expect( [ page.stylesheets, page.help ] ).toEqual( [ [ 'widgets' ], undefined ] );
} );

test( 'page from data: Live Preview, the accessibility link, the header end', async () => {
	const wrapper = await mountWidgets();
	const live = wrapper.find( 'a.page-title-action.hide-if-no-customize' );
	const access = wrapper.find( '.widget-access-link a#access-on' );
	expect( [ live.text(), live.attributes( 'href' ), access.text(), access.attributes( 'href' ), wrapper.find( '#access-off' ).exists(), wrapper.find( 'hr.wp-header-end' ).exists() ] ).toEqual( [
		'Manage with Live Preview',
		'/wp-admin/customize.php?autofocus%5Bpanel%5D=widgets&return=%2Fwp-admin%2Fwidgets.php',
		'Enable accessibility mode',
		'/wp-admin/widgets.php?widgets-access=on&_wpnonce=abc123',
		false,
		true,
	] );
} );

test( 'page from data: without customize no Live Preview', async () => {
	const wrapper = await mountWidgets( widgetsData( { liveLink: null } ) );
	expect( wrapper.find( '.page-title-action' ).exists() ).toBe( false );
} );

test( 'page from data: the title and the body class', async () => {
	const record = host();
	await mountWidgets( widgetsData(), record );
	expect( [ record.titles.at( -1 ), document.body.classList.contains( 'widgets-php' ) ] ).toEqual( [ 'Widgets', true ] );
} );

test( 'page from data: the columns; one theme sidebar is single-sidebar, open', async () => {
	const wrapper = await mountWidgets();
	const right = wrapper.find( '.widget-liquid-right > #widgets-right' );
	const wrap = wrapper.find( '#sidebar-1' ).element.closest( '.widgets-holder-wrap' );
	expect( [
		wrapper.find( '.widget-liquid-left > #widgets-left > #available-widgets.widgets-holder-wrap' ).exists(),
		right.classes(),
		right.findAll( '.sidebars-column-1' ).length,
		right.find( '.sidebars-column-2' ).exists(),
		[ ...wrap.classList ],
		wrapper.find( '#sidebar-1 > .sidebar-name' ).attributes( 'data-add-to' ),
		wrapper.find( '#sidebar-1 > .sidebar-name .handlediv' ).attributes( 'aria-expanded' ),
		wrapper.find( '#sidebar-1 > .sidebar-name h2' ).text(),
		wrapper.find( '#sidebar-1 .sidebar-description p.description strong' ).text(),
		shownIn( wrapper, 'sidebar-1' ),
	] ).toEqual( [ true, [ 'wp-clearfix', 'single-sidebar' ], 1, false, [ 'widgets-holder-wrap' ], 'Add to: Footer', 'true', 'Footer', 'footer', [ 'search-2', 'text-2' ] ] );
} );

test( 'page from data: several theme sidebars split in two columns, the first open, the others closed', async () => {
	const wrapper = await mountWidgets( twoSidebarsData() );
	const wraps = ( selector ) => wrapper.findAll( selector + ' > .widgets-holder-wrap' ).map( ( wrap ) => [ wrap.find( '.widgets-sortables' ).attributes( 'id' ), wrap.classes( 'closed' ) ] );
	expect( [ wrapper.find( '#widgets-right' ).classes( 'single-sidebar' ), wraps( '.sidebars-column-1' ), wraps( '.sidebars-column-2' ), wrapper.find( '#sidebar-2 .handlediv' ).attributes( 'aria-expanded' ) ] ).toEqual( [
		false,
		[ [ 'sidebar-1', false ], [ 'sidebar-2', true ] ],
		[ [ 'sidebar-3', true ] ],
		'false',
	] );
} );

test( 'page from data: a sidebar\'s name bar opens and closes it, not stored', async () => {
	const wrapper = await mountWidgets( twoSidebarsData() );
	await wrapper.find( '#sidebar-2 > .sidebar-name' ).trigger( 'click' );
	const opened = [ wrapper.find( '#sidebar-2' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'closed' ), wrapper.find( '#sidebar-2 .handlediv' ).attributes( 'aria-expanded' ) ];
	await wrapper.find( '#sidebar-1 > .sidebar-name' ).trigger( 'click' );
	await wrapper.find( '#available-widgets > .sidebar-name' ).trigger( 'click' );
	expect( [ opened, wrapper.find( '#sidebar-1' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'closed' ), wrapper.find( '#available-widgets' ).classes( 'closed' ), api.calls ] ).toEqual( [ [ false, 'true' ], true, true, [] ] );
} );

test( 'available: the list in order, multi-widget templates, a single widget in a sidebar hidden', async () => {
	const data = widgetsData( { available: [ ...widgetsData().available, { ...widgetsData().available[ 0 ], idBase: 'calendar-single', id: 'calendar-single', name: 'Calendar', multi: false, number: null, hidden: true } ] } );
	const wrapper = await mountWidgets( data );
	const items = wrapper.findAll( '#widget-list > .widget' );
	const text = availableOf( wrapper, 'text' );
	expect( [
		wrapper.find( '#available-widgets .sidebar-name h2' ).text(),
		wrapper.find( '#available-widgets .sidebar-description p.description' ).text(),
		items.map( ( item ) => [ item.attributes( 'id' ), item.find( '.widget-title h3' ).text(), item.element.style.display ] ),
		text.find( 'input.widget-id' ).element.value,
		text.find( 'input.multi_number' ).element.value,
		text.find( 'input.add_new' ).element.value,
		text.find( 'input.widget_number' ).element.value,
		text.find( '.widget-description' ).text(),
		text.find( '.widget-content input[name="widget-text[__i__][title]"]' ).exists(),
		items[ 2 ].find( 'input.add_new' ).element.value,
		items[ 2 ].find( 'input.multi_number' ).element.value,
	] ).toEqual( [
		'Available Widgets Deactivate',
		'To activate a widget drag it to a sidebar or click on it. To deactivate a widget and delete its settings, drag it back.',
		[ [ 'widget-1_search-__i__', 'Search', '' ], [ 'widget-2_text-__i__', 'Text', '' ], [ 'widget-3_calendar-single', 'Calendar', 'none' ] ],
		'text-__i__',
		'4',
		'multi',
		'',
		'The text widget.',
		true,
		'single',
		'',
	] );
} );

test( 'available: names and descriptions run nothing', async () => {
	const evil = '<img src=x onerror="window.__ran=1">{{ 1+1 }}';
	const wrapper = await mountWidgets( widgetsData( {
		available: [ { ...widgetsData().available[ 0 ], name: evil, description: evil + '<strong>ok</strong>' } ],
		sidebars: [ sidebar( 'sidebar-1', { name: evil, description: evil, open: true, widgets: [ sidebarWidget( 'search', 2, { name: evil, title: evil } ) ] } ) ],
	} ) );
	await settle();
	expect( [
		wrapper.find( '#widget-list .widget-title h3' ).text(),
		wrapper.find( '#widget-list .widget-description strong' ).text(),
		wrapper.find( '#sidebar-1 > .sidebar-name h2' ).text(),
		wrapper.find( '#sidebar-1 .widget-title h3' ).text(),
		wrapper.findAll( '.widget-title img, .sidebar-name img, .widget-description img, .sidebar-description img' ).length,
		window.__ran,
	] ).toEqual( [ evil, 'ok', evil, evil + ': ' + evil, 0, undefined ] );
} );

test( 'page from data: Inactive Widgets on the left with Clear Inactive Widgets and its description', async () => {
	const wrapper = await mountWidgets();
	const holder = wrapper.find( '#widgets-left > .widgets-holder-wrap.inactive-sidebar' );
	const button = holder.find( '.widget-holder.inactive .remove-inactive-widgets form p input#inactive-widgets-control-remove' );
	expect( [
		holder.find( '.widget-holder.inactive > #wp_inactive_widgets.widgets-sortables' ).exists(),
		holder.find( '#wp_inactive_widgets .sidebar-description' ).text(),
		shownIn( wrapper, 'wp_inactive_widgets' ),
		button.attributes( 'class' ),
		button.attributes( 'name' ),
		button.element.value,
		button.element.disabled,
		holder.find( ':scope > p.description' ).text(),
	] ).toEqual( [ true, 'Drag widgets here to remove them from the sidebar but keep their settings.', [ 'text-3' ], 'button delete', 'removeinactivewidgets', 'Clear Inactive Widgets', false, 'This will clear all items from the inactive widgets list. You will not be able to restore any customizations.' ] );
} );

test( 'page from data: Clear Inactive Widgets disabled when WordPress says so', async () => {
	const wrapper = await mountWidgets( widgetsData( { clearInactive: { ...widgetsData().clearInactive, enabled: false } } ) );
	expect( wrapper.find( '#inactive-widgets-control-remove' ).element.disabled ).toBe( true );
} );

test( 'clear inactive: posts the route, the inactive widgets go, the button disables; no question asked', async () => {
	const confirm = jest.spyOn( window, 'confirm' );
	api.respondWith( async () => ( { sidebars: { wp_inactive_widgets: [], 'sidebar-1': [ 'search-2', 'text-2' ] } } ) );
	const wrapper = await mountWidgets();
	await wrapper.find( '#inactive-widgets-control-remove' ).trigger( 'click' );
	await settle();
	expect( [ api.calls.map( ( call ) => [ call.method, call.route ] ), shownIn( wrapper, 'wp_inactive_widgets' ), shownIn( wrapper, 'sidebar-1' ), wrapper.find( '#inactive-widgets-control-remove' ).element.disabled, confirm.mock.calls.length ] ).toEqual( [
		[ [ 'POST', 'wp-admin/v1/widgets/clear-inactive' ] ],
		[],
		[ 'search-2', 'text-2' ],
		true,
		0,
	] );
} );

test( 'clear inactive: a failed answer is said, the widgets stay', async () => {
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to edit theme options on this site.', 403 );
	} );
	const wrapper = await mountWidgets();
	await wrapper.find( '#inactive-widgets-control-remove' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => notice.message ), shownIn( wrapper, 'wp_inactive_widgets' ), wrapper.find( '#inactive-widgets-control-remove' ).element.disabled ] ).toEqual( [
		[ 'Sorry, you are not allowed to edit theme options on this site.' ],
		[ 'text-3' ],
		false,
	] );
} );

test( 'page from data: an orphaned sidebar on the left, before Inactive Widgets, as classic orders them', async () => {
	const orphan = sidebar( 'orphaned_widgets_1', { name: 'Inactive Sidebar (not used)', description: 'This sidebar is no longer available and does not show anywhere on your site. Remove each of the widgets below to fully remove this inactive sidebar.', classes: [ 'widgets-holder-wrap', 'inactive-sidebar', 'orphan-sidebar' ], kind: 'orphan', column: null, open: true, widgets: [ sidebarWidget( 'search', 7 ) ] } );
	const wrapper = await mountWidgets( widgetsData( { sidebars: [ orphan, ...widgetsData().sidebars ] } ) );
	expect( wrapper.findAll( '#widgets-left > .widgets-holder-wrap .widgets-sortables' ).map( ( list ) => list.attributes( 'id' ) ) ).toEqual( [ 'orphaned_widgets_1', 'wp_inactive_widgets' ] );
	expect( wrapper.find( '#orphaned_widgets_1' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'orphan-sidebar' ) ).toBe( true );
	expect( wrapper.findAll( '#inactive-widgets-control-remove' ).length ).toBe( 1 );
} );

test( 'messages: ?message=0 and ?error=0 show their notices, dismissible', async () => {
	const wrapper = await mountWidgets( widgetsData( { messages: [
		{ type: 'success', markup: 'Changes saved.', dismissible: true },
		{ type: 'error', markup: 'Error while saving.', dismissible: true },
	] } ) );
	const notices = wrapper.findAll( '.notice' );
	expect( notices.map( ( notice ) => [ notice.attributes( 'id' ), notice.classes(), notice.find( 'p' ).text() ] ) ).toEqual( [
		[ 'message', [ 'notice', 'updated', 'is-dismissible' ], 'Changes saved.' ],
		[ 'message', [ 'notice', 'error', 'is-dismissible' ], 'Error while saving.' ],
	] );
	await notices[ 0 ].find( '.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.findAll( '.notice' ).length ).toBe( 1 );
} );

test( 'page from data: widgets_admin_page, sidebar_admin_page and the footer run as classic', async () => {
	const wrapper = await mountWidgets( widgetsData( {
		adminPageHtml: '<div class="fixture-admin-page">Admin page<script>window.__adminPage = ( window.__adminPage || 0 ) + 1;</script></div>',
		sidebarPageHtml: '<div class="fixture-sidebar-page">Sidebar page</div>',
		footerHtml: '<script type="text/html" id="tmpl-widget-text-control-fields"><p>fields</p></script>',
	} ) );
	await settle();
	expect( [
		wrapper.find( '.fixture-admin-page' ).exists(),
		window.__adminPage,
		wrapper.find( '.fixture-sidebar-page' ).exists(),
		document.getElementById( 'tmpl-widget-text-control-fields' ) !== null,
		// widgets_admin_page prints before the columns.
		wrapper.find( '.wp-admin-widgets-admin-page + .widget-liquid-left' ).exists(),
	] ).toEqual( [ true, 1, true, true, true ] );
} );

test( 'page from data: the capability refusal\'s heading and message', async () => {
	const wrapper = await mountWidgets( { title: 'Widgets', error: { kind: 'die', status: 403, heading: 'You need a higher level of permission.', message: 'Sorry, you are not allowed to edit theme options on this site.' } } );
	expect( [ wrapper.find( '.wp-admin-widgets-error h2' ).text(), wrapper.find( '.wp-admin-widgets-error p' ).text(), wrapper.find( '#widgets-left' ).exists() ] ).toEqual( [ 'You need a higher level of permission.', 'Sorry, you are not allowed to edit theme options on this site.', false ] );
} );

test( 'page from data: a theme that is not widget-aware, its text with the link', async () => {
	const wrapper = await mountWidgets( { title: 'Widgets', error: { kind: 'die', status: 500, heading: null, message: 'The theme you are currently using is not widget-aware, meaning that it has no sidebars that you are able to change. For information on making your theme widget-aware, please <a href="https://developer.wordpress.org/themes/functionality/widgets/">follow these instructions</a>.' } } );
	const link = wrapper.find( '.wp-admin-widgets-error p a' );
	expect( [ wrapper.find( '.wp-admin-widgets-error h2' ).exists(), link.text(), link.attributes( 'href' ) ] ).toEqual( [ false, 'follow these instructions', 'https://developer.wordpress.org/themes/functionality/widgets/' ] );
} );

test( 'page from data: data that could not be prepared', async () => {
	const wrapper = await mountWidgets( { failed: true } );
	expect( wrapper.find( '.wp-admin-widgets-failed' ).text() ).toBe( 'The widgets could not be loaded.' );
} );

test( 'page from data: the page runs with JavaScript (`js` above its markup), so the no-JS links hide as on the classic screen', async () => {
	const wrapper = await mountWidgets();
	const root = wrapper.find( '.wp-admin-widgets' );
	expect( [ root.classes( 'js' ), root.find( '.js a.widget-control-edit.hide-if-js, a.widget-control-edit.hide-if-js' ).element.closest( '.js' ) === root.element ] ).toEqual( [ true, true ] );
} );
