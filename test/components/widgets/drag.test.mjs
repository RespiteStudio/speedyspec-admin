/** @jest-environment jsdom */
// Dragging widgets (W4, W6, W7, W15): the pure drop rule, then the page with measured boxes: an
// available widget dropped into a sidebar is added at the drop position; a sidebar's widget moved
// within or between sidebars stores the layout (a failure puts it back); dragged back to Available
// Widgets it is deleted, "Deactivate %s" showing while it is over the list; nothing drops into an
// orphaned sidebar, and an emptied one goes; a closed sidebar opens while a widget is over it; the
// click that ends a drag does nothing, and a press that does not move is a click.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { dropAt, inside } from '../../../site/components/core/widgets/drag.js';
import { apiError, availableOf, loadContracts, mountWidgets, settle, shownIn, sidebar, sidebarWidget, twoSidebarsData, widgetOf, widgetsData } from './data.mjs';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.jQuery;
	jest.restoreAllMocks();
	resetContracts();
} );

const rect = ( left, top, right, bottom ) => ( { left, top, right, bottom } );

test( 'dropAt: a sidebar\'s position by the items\' middles, without the dragged widget', () => {
	const zones = {
		available: rect( 0, 0, 200, 400 ),
		sidebars: [
			{ id: 'sidebar-1', kind: 'theme', rect: rect( 300, 0, 600, 300 ), items: [ { id: 'a', rect: rect( 300, 50, 600, 100 ) }, { id: 'b', rect: rect( 300, 100, 600, 150 ) } ] },
			{ id: 'orphaned_widgets_1', kind: 'orphan', rect: rect( 0, 400, 200, 600 ), items: [ { id: 'o', rect: rect( 0, 450, 200, 500 ) } ] },
		],
	};
	const fromAvailable = { from: 'available', id: 'text-__i__' };
	const fromA = { from: 'sidebar', id: 'a', sidebar: 'sidebar-1' };
	expect( [
		inside( { x: 1, y: 1 }, rect( 0, 0, 2, 2 ) ),
		dropAt( { x: 400, y: 10 }, zones, fromAvailable ),
		dropAt( { x: 400, y: 110 }, zones, fromAvailable ),
		dropAt( { x: 400, y: 200 }, zones, fromAvailable ),
		dropAt( { x: 400, y: 200 }, zones, fromA ),
		dropAt( { x: 100, y: 100 }, zones, fromAvailable ),
		dropAt( { x: 100, y: 100 }, zones, fromA ),
		dropAt( { x: 100, y: 550 }, zones, fromA ),
		dropAt( { x: 100, y: 550 }, zones, { from: 'sidebar', id: 'o', sidebar: 'orphaned_widgets_1' } ),
		dropAt( { x: 900, y: 900 }, zones, fromA ),
	] ).toEqual( [
		true,
		{ kind: 'sidebar', sidebar: 'sidebar-1', position: 0 },
		{ kind: 'sidebar', sidebar: 'sidebar-1', position: 1 },
		{ kind: 'sidebar', sidebar: 'sidebar-1', position: 2 },
		{ kind: 'sidebar', sidebar: 'sidebar-1', position: 1 },
		null,
		{ kind: 'available' },
		null,
		{ kind: 'sidebar', sidebar: 'orphaned_widgets_1', position: 0 },
		null,
	] );
} );

/** Gives the page's elements boxes: Available Widgets, each sidebar's wrap and each widget. */
function boxes( map ) {
	jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function () {
		let key = null;
		if ( this.id === 'available-widgets' ) {
			key = 'available';
		} else if ( this.classList.contains( 'widgets-holder-wrap' ) ) {
			key = 'wrap:' + this.querySelector( '.widgets-sortables' )?.id;
		} else if ( this.hasAttribute( 'data-widget-id' ) ) {
			key = 'widget:' + this.getAttribute( 'data-widget-id' );
		}
		const [ left, top, right, bottom ] = map[ key ] ?? [ 0, 0, 0, 0 ];
		return { left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top };
	} );
}

const BOXES = {
	available: [ 0, 0, 200, 400 ],
	'widget:search-__i__': [ 0, 50, 200, 80 ],
	'widget:text-__i__': [ 0, 80, 200, 110 ],
	'wrap:wp_inactive_widgets': [ 0, 400, 200, 600 ],
	'widget:text-3': [ 0, 450, 200, 500 ],
	'wrap:sidebar-1': [ 300, 0, 600, 300 ],
	'widget:search-2': [ 300, 50, 600, 100 ],
	'widget:text-2': [ 300, 100, 600, 150 ],
	'wrap:sidebar-2': [ 300, 300, 600, 400 ],
	'wrap:sidebar-3': [ 600, 0, 900, 300 ],
	'widget:search-4': [ 600, 50, 900, 100 ],
	'wrap:orphaned_widgets_1': [ 0, 600, 200, 800 ],
	'widget:search-7': [ 0, 650, 200, 700 ],
};

const fire = ( target, type, x, y ) => target.dispatchEvent( new MouseEvent( type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 } ) );

/** Drags the widget whose title is `handle` to each point, then drops it on the last. */
async function dragTo( handle, points ) {
	const box = handle.closest( '.widget' ).getBoundingClientRect();
	fire( handle, 'pointerdown', box.left + 5, box.top + 5 );
	for ( const [ x, y ] of points ) {
		fire( document, 'pointermove', x, y );
	}
	const [ x, y ] = points.at( -1 );
	fire( document, 'pointerup', x, y );
	handle.dispatchEvent( new MouseEvent( 'click', { bubbles: true, cancelable: true } ) );
	await settle();
}

const titleOf = ( found ) => found.find( '.widget-title h3' ).element;

test( 'drag: Text from Available Widgets into sidebar-1 between its widgets is added there and opened', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { widget: sidebarWidget( 'text', 4 ), sidebars: {} } ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 100 ], [ 400, 110 ] ] );
	await settle();
	expect( [ shownIn( wrapper, 'sidebar-1' ), api.calls.map( ( call ) => [ call.route, call.payload.idBase, call.payload.number, call.payload.sidebar, call.payload.position ] ), widgetOf( wrapper, 'text-4' ).classes( 'open' ), wrapper.record.spoken, wrapper.find( '.widgets-chooser' ).exists() ] ).toEqual( [
		[ 'search-2', 'text-4', 'text-2' ],
		[ [ 'wp-admin/v1/widgets', 'text', 4, 'sidebar-1', 1 ] ],
		true,
		[],
		false,
	] );
} );

test( 'drag: while it moves, a placeholder shows where it would drop, the widget follows the pointer', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets();
	const handle = titleOf( widgetOf( wrapper, 'search-2' ) );
	fire( handle, 'pointerdown', 305, 55 );
	fire( document, 'pointermove', 400, 140 );
	await settle();
	const during = [
		wrapper.findAll( '#sidebar-1 > *' ).filter( ( child ) => child.element.style.display !== 'none' ).map( ( child ) => child.classes( 'widget-placeholder' ) ? 'placeholder' : child.attributes( 'data-widget-id' ) ?? null ).filter( Boolean ),
		widgetOf( wrapper, 'search-2' ).element.style.display,
		wrapper.find( '.wp-admin-widgets-drag-helper' ).element.style.top,
		wrapper.find( '#sidebar-1' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'widget-hover' ),
	];
	fire( document, 'pointerup', 900, 900 );
	await settle();
	expect( [ during, wrapper.find( '.widget-placeholder' ).exists(), wrapper.find( '.wp-admin-widgets-drag-helper' ).exists(), widgetOf( wrapper, 'search-2' ).element.style.display, api.calls ] ).toEqual( [
		[ [ 'text-2', 'placeholder' ], 'none', '135px', true ],
		false,
		false,
		'',
		[],
	] );
} );

test( 'drag: reordering within sidebar-1 stores the layout; the click that ends it opens nothing', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { sidebars: {} } ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 130 ], [ 400, 140 ] ] );
	expect( [ shownIn( wrapper, 'sidebar-1' ), api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ), widgetOf( wrapper, 'search-2' ).classes( 'open' ) ] ).toEqual( [
		[ 'text-2', 'search-2' ],
		[ [ 'POST', 'wp-admin/v1/widgets/layout', { sidebars: { wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'text-2', 'search-2' ] } } ] ],
		false,
	] );
} );

test( 'drag: moving to Inactive Widgets stores it and enables Clear Inactive Widgets', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { sidebars: {} } ) );
	const wrapper = await mountWidgets( widgetsData( { clearInactive: { ...widgetsData().clearInactive, enabled: false }, sidebars: [ sidebar( 'wp_inactive_widgets' ), widgetsData().sidebars[ 1 ] ] } ) );
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 450 ], [ 100, 460 ] ] );
	expect( [ shownIn( wrapper, 'wp_inactive_widgets' ), shownIn( wrapper, 'sidebar-1' ), api.calls[ 0 ].payload.sidebars, wrapper.find( '#inactive-widgets-control-remove' ).element.disabled ] ).toEqual( [
		[ 'text-2' ],
		[ 'search-2' ],
		{ wp_inactive_widgets: [ 'text-2' ], 'sidebar-1': [ 'search-2' ] },
		false,
	] );
} );

test( 'drag: a failed layout answer is said and puts the widgets back', async () => {
	boxes( BOXES );
	api.respondWith( async () => {
		throw apiError( 'An error has occurred. Please reload the page and try again.', 400, 'widget_unknown' );
	} );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	expect( [ shownIn( wrapper, 'sidebar-1' ), wrapper.record.notices.map( ( notice ) => notice.message ) ] ).toEqual( [ [ 'search-2', 'text-2' ], [ 'An error has occurred. Please reload the page and try again.' ] ] );
} );

test( 'drag: back to Available Widgets shows "Deactivate %s", then deletes the widget', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { deleted: 'text-2', available: null } ) );
	const wrapper = await mountWidgets();
	const handle = titleOf( widgetOf( wrapper, 'text-2' ) );
	fire( handle, 'pointerdown', 305, 105 );
	fire( document, 'pointermove', 100, 200 );
	await settle();
	const over = [ wrapper.find( '#removing-widget' ).element.style.display, wrapper.find( '#removing-widget' ).text(), wrapper.find( '.wp-admin-widgets-drag-helper' ).classes( 'deleting' ) ];
	fire( document, 'pointerup', 100, 200 );
	await settle();
	expect( [ over, api.calls.map( ( call ) => [ call.method, call.route ] ), shownIn( wrapper, 'sidebar-1' ), wrapper.find( '#removing-widget' ).element.style.display ] ).toEqual( [
		[ 'inline', 'Deactivate Text: Hello', true ],
		[ [ 'DELETE', 'wp-admin/v1/widgets/text-2?sidebar=sidebar-1' ] ],
		[ 'search-2' ],
		'none',
	] );
} );

test( 'drag: nothing drops into an orphaned sidebar; its last widget moved out takes it away', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { sidebars: {} } ) );
	const orphan = sidebar( 'orphaned_widgets_1', { name: 'Inactive Sidebar (not used)', classes: [ 'widgets-holder-wrap', 'inactive-sidebar', 'orphan-sidebar' ], kind: 'orphan', column: null, open: true, widgets: [ sidebarWidget( 'search', 7 ) ] } );
	const wrapper = await mountWidgets( widgetsData( { sidebars: [ orphan, ...widgetsData().sidebars ] } ) );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 100, 700 ] ] );
	const refused = [ shownIn( wrapper, 'orphaned_widgets_1' ), api.calls.length ];
	await dragTo( titleOf( widgetOf( wrapper, 'search-7' ) ), [ [ 400, 200 ] ] );
	expect( [ refused, shownIn( wrapper, 'sidebar-1' ), api.calls[ 0 ].payload.sidebars.orphaned_widgets_1, wrapper.find( '#orphaned_widgets_1' ).element.closest( '.widgets-holder-wrap' ).hidden ] ).toEqual( [
		[ [ 'search-7' ], 0 ],
		[ 'search-2', 'text-2', 'search-7' ],
		[],
		true,
	] );
} );

test( 'drag: a closed sidebar opens while a widget is over it and closes again when it leaves', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets( twoSidebarsData() );
	const closed = () => wrapper.find( '#sidebar-3' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'closed' );
	const handle = titleOf( widgetOf( wrapper, 'search-2' ) );
	fire( handle, 'pointerdown', 305, 55 );
	fire( document, 'pointermove', 700, 200 );
	await settle();
	const over = closed();
	fire( document, 'pointermove', 400, 200 );
	await settle();
	const left = closed();
	fire( document, 'pointerup', 400, 200 );
	await settle();
	expect( [ over, left ] ).toEqual( [ false, true ] );
} );

test( 'drag: dropped into a sidebar it opened, the sidebar stays open', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { sidebars: {} } ) );
	const wrapper = await mountWidgets( twoSidebarsData() );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 700, 200 ], [ 700, 210 ] ] );
	expect( [ wrapper.find( '#sidebar-3' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'closed' ), shownIn( wrapper, 'sidebar-3' ) ] ).toEqual( [ false, [ 'search-4', 'search-2' ] ] );
} );

test( 'drag: a press that moves less than 2 pixels is a click', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets();
	const handle = titleOf( widgetOf( wrapper, 'search-2' ) );
	fire( handle, 'pointerdown', 305, 55 );
	fire( document, 'pointermove', 306, 56 );
	fire( document, 'pointerup', 306, 56 );
	handle.dispatchEvent( new MouseEvent( 'click', { bubbles: true, cancelable: true } ) );
	await settle();
	expect( [ widgetOf( wrapper, 'search-2' ).classes( 'open' ), api.calls ] ).toEqual( [ true, [] ] );
} );

test( 'drag: an available widget dragged closes the chooser', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets();
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	const handle = titleOf( availableOf( wrapper, 'text' ) );
	fire( handle, 'pointerdown', 5, 85 );
	fire( document, 'pointermove', 50, 150 );
	await settle();
	const during = wrapper.find( '.widgets-chooser' ).exists();
	fire( document, 'pointerup', 900, 900 );
	await settle();
	expect( during ).toBe( false );
} );
