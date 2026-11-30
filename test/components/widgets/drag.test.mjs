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
	expect( [ refused, shownIn( wrapper, 'sidebar-1' ), api.calls[ 0 ].payload.sidebars, wrapper.find( '#orphaned_widgets_1' ).element.closest( '.widgets-holder-wrap' ).hidden ] ).toEqual( [
		[ [ 'search-7' ], 0 ],
		[ 'search-2', 'text-2', 'search-7' ],
		{ wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2', 'text-2', 'search-7' ] },
		true,
	] );
} );

/** What the server answers a layout: 400 for a sidebar it does not know (an orphan stored empty). */
const knownSidebars = ( known ) => async ( method, route, payload ) => {
	if ( route.endsWith( '/layout' ) && Object.keys( payload.sidebars ).some( ( id ) => ! known.includes( id ) ) ) {
		throw apiError( 'An error has occurred. Please reload the page and try again.', 400, 'widget_sidebar_unknown' );
	}
	return { sidebars: {} };
};

test( 'drag: after an orphaned sidebar empties, the next drags store too (the orphan is not named again)', async () => {
	boxes( BOXES );
	const orphan = sidebar( 'orphaned_widgets_1', { name: 'Inactive Sidebar (not used)', classes: [ 'widgets-holder-wrap', 'inactive-sidebar', 'orphan-sidebar' ], kind: 'orphan', column: null, open: true, widgets: [ sidebarWidget( 'search', 7 ) ] } );
	const wrapper = await mountWidgets( widgetsData( { sidebars: [ orphan, ...widgetsData().sidebars ] } ) );
	api.respondWith( async () => ( { sidebars: {} } ) );
	await dragTo( titleOf( widgetOf( wrapper, 'search-7' ) ), [ [ 400, 200 ] ] );
	api.respondWith( knownSidebars( [ 'wp_inactive_widgets', 'sidebar-1' ] ) );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 450 ] ] );
	expect( [ api.calls.map( ( call ) => Object.keys( call.payload.sidebars ) ), wrapper.record.notices, shownIn( wrapper, 'wp_inactive_widgets' ), shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [
		[ [ 'wp_inactive_widgets', 'sidebar-1' ], [ 'wp_inactive_widgets', 'sidebar-1' ], [ 'wp_inactive_widgets', 'sidebar-1' ] ],
		[],
		[ 'text-2', 'text-3' ],
		[ 'search-2', 'search-7' ],
	] );
} );

test( 'drag: after an orphan\'s last widget is deleted, the next drag stores', async () => {
	boxes( BOXES );
	const orphan = sidebar( 'orphaned_widgets_1', { name: 'Inactive Sidebar (not used)', classes: [ 'widgets-holder-wrap', 'inactive-sidebar', 'orphan-sidebar' ], kind: 'orphan', column: null, open: true, widgets: [ sidebarWidget( 'search', 7 ) ] } );
	const wrapper = await mountWidgets( widgetsData( { sidebars: [ orphan, ...widgetsData().sidebars ] } ) );
	api.respondWith( async () => ( { deleted: 'search-7', available: null } ) );
	await widgetOf( wrapper, 'search-7' ).find( '.widget-control-remove' ).trigger( 'click' );
	await settle();
	api.respondWith( knownSidebars( [ 'wp_inactive_widgets', 'sidebar-1' ] ) );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	expect( [ wrapper.find( '#orphaned_widgets_1' ).element.closest( '.widgets-holder-wrap' ).hidden, api.calls.at( -1 ).payload.sidebars, wrapper.record.notices ] ).toEqual( [
		true,
		{ wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'text-2', 'search-2' ] },
		[],
	] );
} );

/**
 * A server that keeps the stored lists: it knows the registered sidebars and the stored ones that
 * hold widgets, refuses a layout naming any other (400 `widget_sidebar_unknown`), merges the body
 * and takes placed widgets out of the sidebars the body does not name.
 */
function storingServer( registered, stored ) {
	return async ( method, route, payload ) => {
		if ( ! route.endsWith( '/layout' ) ) {
			return { sidebars: stored };
		}
		const known = ( id ) => registered.includes( id ) || ( stored[ id ] ?? [] ).length > 0;
		if ( Object.keys( payload.sidebars ).some( ( id ) => ! known( id ) ) ) {
			throw apiError( 'An error has occurred. Please reload the page and try again.', 400, 'widget_sidebar_unknown' );
		}
		const placed = Object.values( payload.sidebars ).flat();
		for ( const id of Object.keys( stored ) ) {
			stored[ id ] = id in payload.sidebars ? [ ...payload.sidebars[ id ] ] : stored[ id ].filter( ( widget ) => ! placed.includes( widget ) );
		}
		Object.assign( stored, payload.sidebars );
		return { sidebars: stored };
	};
}

test( 'drag: a sidebar the screen registers as an orphan under its old ID takes drops while it holds widgets, and goes once emptied', async () => {
	boxes( { ...BOXES, 'wrap:old-sidebar': [ 0, 600, 200, 800 ], 'widget:search-7': [ 0, 650, 200, 700 ] } );
	const stored = { wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2', 'text-2' ], 'old-sidebar': [ 'search-7' ] };
	api.respondWith( storingServer( [ 'wp_inactive_widgets', 'sidebar-1' ], stored ) );
	const orphan = sidebar( 'old-sidebar', { name: 'Old sidebar', classes: [ 'widgets-holder-wrap', 'inactive-sidebar', 'orphan-sidebar' ], kind: 'orphan', column: null, open: true, widgets: [ sidebarWidget( 'search', 7 ) ] } );
	const wrapper = await mountWidgets( widgetsData( { sidebars: [ orphan, ...widgetsData().sidebars ] } ) );
	const gone = () => wrapper.find( '#old-sidebar' ).element.closest( '.widgets-holder-wrap' ).hidden;
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 100, 750 ] ] );
	const took = [ ...shownIn( wrapper, 'old-sidebar' ) ].sort();
	await dragTo( titleOf( widgetOf( wrapper, 'search-7' ) ), [ [ 400, 200 ] ] );
	const stillThere = gone();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 200 ] ] );
	const emptied = gone();
	// Where it was, nothing drops now; the next drags store.
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 750 ] ] );
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 450 ] ] );
	expect( [ took, stillThere, emptied, wrapper.record.notices, api.calls.length, Object.keys( api.calls.at( -1 ).payload.sidebars ), [ ...stored.wp_inactive_widgets ].sort(), stored[ 'old-sidebar' ] ] ).toEqual( [
		[ 'search-2', 'search-7' ],
		false,
		true,
		[],
		4,
		[ 'wp_inactive_widgets', 'sidebar-1' ],
		[ 'text-2', 'text-3' ],
		[],
	] );
} );

test( 'drag: two layout writes that both fail put the screen back to the stored layout', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 450 ] ] );
	answers[ 0 ].reject( apiError( 'Refused.', 400 ) );
	await settle();
	const afterFirst = [ shownIn( wrapper, 'sidebar-1' ), shownIn( wrapper, 'wp_inactive_widgets' ) ];
	answers[ 1 ].reject( apiError( 'Refused.', 400 ) );
	await settle();
	expect( [ afterFirst, shownIn( wrapper, 'sidebar-1' ), shownIn( wrapper, 'wp_inactive_widgets' ), wrapper.record.notices.length ] ).toEqual( [
		[ [ 'search-2' ], [ 'text-2', 'text-3' ] ],
		[ 'search-2', 'text-2' ],
		[ 'text-3' ],
		2,
	] );
} );

test( 'drag: a failure in handling a layout write does not stop the next', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets( widgetsData(), undefined, { notices: { add: () => {
		throw new Error( 'notices broke' );
	} } } );
	api.respondWith( async () => {
		throw apiError( 'Refused.', 400 );
	} );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await settle();
	api.respondWith( async () => ( { sidebars: {} } ) );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await settle();
	expect( [ api.calls.length, shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [ 2, [ 'text-2', 'search-2' ] ] );
} );

test( 'drag: layout writes go one after the other; a failed one keeps the newer layout', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 450 ] ] );
	const sentBeforeFirst = api.calls.length;
	answers[ 0 ].reject( apiError( 'Refused.', 400 ) );
	await settle();
	const sentAfterFirst = api.calls.length;
	answers[ 1 ].resolve( { sidebars: {} } );
	await settle();
	expect( [ sentBeforeFirst, sentAfterFirst, api.calls[ 1 ].payload.sidebars, shownIn( wrapper, 'sidebar-1' ), shownIn( wrapper, 'wp_inactive_widgets' ) ] ).toEqual( [
		1,
		2,
		{ wp_inactive_widgets: [ 'text-2', 'text-3' ], 'sidebar-1': [ 'search-2' ] },
		[ 'search-2' ],
		[ 'text-2', 'text-3' ],
	] );
} );

test( 'drag: a drag during a pending add waits for it, keeps the new widget on screen and names it in the layout body', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 100 ], [ 400, 110 ] ] );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	const sentWhileAdding = api.calls.map( ( call ) => call.route );
	answers[ 0 ].resolve( { widget: sidebarWidget( 'text', 4 ), sidebars: {} } );
	await settle();
	const body = api.calls[ 1 ]?.payload.sidebars;
	answers[ 1 ].reject( apiError( 'Refused.', 400, 'widget_unknown' ) );
	await settle();
	expect( [ sentWhileAdding, body, shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [
		[ 'wp-admin/v1/widgets' ],
		{ wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'text-4', 'text-2', 'search-2' ] },
		[ 'search-2', 'text-4', 'text-2' ],
	] );
} );

test( 'drag: an add queued after a layout write is sent once the layout is answered, at its place in the layout\'s result', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 250 ], [ 400, 250 ] ] );
	const sentWhileArranging = api.calls.map( ( call ) => call.route );
	answers[ 0 ].reject( apiError( 'Refused.', 400 ) );
	await settle();
	const afterRollback = shownIn( wrapper, 'sidebar-1' );
	const added = api.calls[ 1 ] ? [ api.calls[ 1 ].route, api.calls[ 1 ].payload.sidebar, api.calls[ 1 ].payload.position ] : null;
	answers[ 1 ].resolve( { widget: sidebarWidget( 'text', 4 ), sidebars: {} } );
	await settle();
	expect( [ sentWhileArranging, afterRollback, added, shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [
		[ 'wp-admin/v1/widgets/layout' ],
		[ 'search-2', 'text-2', 'text-4' ],
		[ 'wp-admin/v1/widgets', 'sidebar-1', 2 ],
		[ 'search-2', 'text-2', 'text-4' ],
	] );
} );

test( 'drag: a delete and Clear Inactive Widgets wait for a pending layout write', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await widgetOf( wrapper, 'text-2' ).find( '.widget-control-remove' ).trigger( 'click' );
	await wrapper.find( '#inactive-widgets-control-remove' ).trigger( 'click' );
	await settle();
	const sentWhileArranging = api.calls.map( ( call ) => call.method + ' ' + call.route );
	answers[ 0 ].resolve( { sidebars: {} } );
	await settle();
	const afterLayout = api.calls.map( ( call ) => call.method + ' ' + call.route );
	answers[ 1 ].resolve( { deleted: 'text-2', available: null } );
	await settle();
	answers[ 2 ].resolve( {} );
	await settle();
	expect( [ sentWhileArranging, afterLayout, api.calls.map( ( call ) => call.method + ' ' + call.route ), shownIn( wrapper, 'sidebar-1' ), shownIn( wrapper, 'wp_inactive_widgets' ) ] ).toEqual( [
		[ 'POST wp-admin/v1/widgets/layout' ],
		[ 'POST wp-admin/v1/widgets/layout', 'DELETE wp-admin/v1/widgets/text-2?sidebar=sidebar-1' ],
		[ 'POST wp-admin/v1/widgets/layout', 'DELETE wp-admin/v1/widgets/text-2?sidebar=sidebar-1', 'POST wp-admin/v1/widgets/clear-inactive' ],
		[ 'search-2' ],
		[],
	] );
} );

/**
 * A server that answers in the order the page sends, one release at a time: a layout naming a
 * widget it has not stored is refused, as `widget_unknown`.
 */
function queuedServer( known ) {
	const waiting = [];
	api.respondWith( ( method, route, payload ) => new Promise( ( resolve, reject ) => waiting.push( () => {
		if ( route === 'wp-admin/v1/widgets/layout' ) {
			const named = Object.values( payload.sidebars ).flat();
			if ( named.some( ( id ) => ! known.has( id ) ) ) {
				reject( apiError( 'An error has occurred. Please reload the page and try again.', 400, 'widget_unknown' ) );
				return;
			}
			resolve( { sidebars: {} } );
			return;
		}
		if ( route === 'wp-admin/v1/widgets' && method === 'POST' ) {
			known.add( payload.idBase + '-' + payload.number );
			resolve( { widget: sidebarWidget( payload.idBase, payload.number ), sidebars: {} } );
			return;
		}
		if ( method === 'DELETE' ) {
			resolve( { deleted: route.split( '/' ).pop().split( '?' )[ 0 ], available: null } );
			return;
		}
		resolve( { widget: sidebarWidget( route.split( '/' ).pop().split( '-' )[ 0 ], Number( route.split( '-' ).pop() ) ) } );
	} ) ) );
	return async () => {
		waiting.shift()?.();
		await settle();
	};
}

test( 'drag: a layout queued before an add does not name the new widget; the move is kept and the widget added', async () => {
	boxes( BOXES );
	const release = queuedServer( new Set( [ 'search-2', 'text-2', 'text-3' ] ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( widgetOf( wrapper, 'text-3' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 10 ], [ 400, 10 ] ] );
	await release();
	await release();
	await release();
	expect( [
		api.calls.map( ( call ) => call.method + ' ' + call.route ),
		api.calls[ 1 ].payload.sidebars,
		[ api.calls[ 2 ].payload.sidebar, api.calls[ 2 ].payload.position ],
		wrapper.record.notices.map( ( notice ) => notice.message ),
		shownIn( wrapper, 'sidebar-1' ),
		shownIn( wrapper, 'wp_inactive_widgets' ),
	] ).toEqual( [
		[ 'POST wp-admin/v1/widgets/layout', 'POST wp-admin/v1/widgets/layout', 'POST wp-admin/v1/widgets' ],
		{ wp_inactive_widgets: [], 'sidebar-1': [ 'text-2', 'search-2', 'text-3' ] },
		[ 'sidebar-1', 0 ],
		[],
		[ 'text-4', 'text-2', 'search-2', 'text-3' ],
		[],
	] );
} );

test( 'drag: a delete queued behind a layout names the sidebar WordPress holds it in, not a move queued after it', async () => {
	boxes( BOXES );
	const release = queuedServer( new Set( [ 'search-2', 'text-2', 'text-3' ] ) );
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await widgetOf( wrapper, 'text-2' ).find( '.widget-control-remove' ).trigger( 'click' );
	await dragTo( titleOf( widgetOf( wrapper, 'text-2' ) ), [ [ 100, 450 ] ] );
	await release();
	await release();
	await release();
	expect( [ api.calls.map( ( call ) => call.method + ' ' + call.route ), api.calls[ 2 ]?.payload.sidebars, shownIn( wrapper, 'sidebar-1' ), shownIn( wrapper, 'wp_inactive_widgets' ) ] ).toEqual( [
		[ 'POST wp-admin/v1/widgets/layout', 'DELETE wp-admin/v1/widgets/text-2?sidebar=sidebar-1', 'POST wp-admin/v1/widgets/layout' ],
		{ wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2' ] },
		[ 'search-2' ],
		[ 'text-3' ],
	] );
} );

test( 'drag: a refused add into Inactive Widgets recounts Clear Inactive Widgets', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets( widgetsData( { clearInactive: { ...widgetsData().clearInactive, enabled: false }, sidebars: [ sidebar( 'wp_inactive_widgets' ), widgetsData().sidebars[ 1 ] ] } ) );
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 100, 450 ], [ 100, 460 ] ] );
	answers[ 0 ].resolve( { sidebars: {} } );
	await settle();
	const afterLayout = wrapper.find( '#inactive-widgets-control-remove' ).element.disabled;
	answers[ 1 ].reject( apiError( 'Refused.', 400 ) );
	await settle();
	expect( [ afterLayout, shownIn( wrapper, 'wp_inactive_widgets' ), wrapper.find( '#inactive-widgets-control-remove' ).element.disabled ] ).toEqual( [ false, [], true ] );
} );

test( 'drag: a widget\'s Save and an add of the same ID base go one at a time; the Save posts the fields of the click', async () => {
	boxes( BOXES );
	const release = queuedServer( new Set( [ 'search-2', 'text-2', 'text-3' ] ) );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const save = widget.find( '.widget-control-save' );
	save.element.disabled = false;
	await save.trigger( 'click' );
	await settle();
	const busyWhileSaving = widget.find( '.widget-control-actions .spinner' ).classes( 'is-active' );
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 250 ], [ 400, 250 ] ] );
	const sentBeforeSaveAnswer = api.calls.map( ( call ) => call.method + ' ' + call.route );
	await release();
	const sentAfterSaveAnswer = api.calls.map( ( call ) => call.method + ' ' + call.route );
	await release();
	expect( [ busyWhileSaving, sentBeforeSaveAnswer, sentAfterSaveAnswer, api.calls[ 0 ].payload.fields.length > 0, shownIn( wrapper, 'sidebar-1' ) ] ).toEqual( [
		true,
		[ 'POST wp-admin/v1/widgets/text-2' ],
		[ 'POST wp-admin/v1/widgets/text-2', 'POST wp-admin/v1/widgets' ],
		true,
		[ 'search-2', 'text-2', 'text-4' ],
	] );
} );

test( 'drag: two adds dropped at the top while the queue is busy are stored in the order the page shows', async () => {
	// The first new widget has a box at the top, so that the second drop lands above it.
	boxes( { ...BOXES, 'widget:text-4': [ 300, 20, 600, 40 ] } );
	// The server's own lists: a layout replaces those it names, an add inserts at its position.
	const stored = { wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2', 'text-2' ] };
	const waiting = [];
	api.respondWith( ( method, route, payload ) => new Promise( ( resolve ) => waiting.push( () => {
		if ( route === 'wp-admin/v1/widgets/layout' ) {
			Object.assign( stored, JSON.parse( JSON.stringify( payload.sidebars ) ) );
			resolve( { sidebars: {} } );
			return;
		}
		const id = payload.idBase + '-' + payload.number;
		stored[ payload.sidebar ].splice( payload.position, 0, id );
		resolve( { widget: sidebarWidget( payload.idBase, payload.number ), sidebars: {} } );
	} ) ) );
	const release = async () => {
		waiting.shift()?.();
		await settle();
	};
	const wrapper = await mountWidgets();
	await dragTo( titleOf( widgetOf( wrapper, 'search-2' ) ), [ [ 400, 140 ] ] );
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 10 ], [ 400, 10 ] ] );
	await dragTo( titleOf( availableOf( wrapper, 'text' ) ), [ [ 350, 10 ], [ 400, 10 ] ] );
	await release();
	await release();
	await release();
	expect( [ shownIn( wrapper, 'sidebar-1' ), stored[ 'sidebar-1' ], api.calls.length ] ).toEqual( [
		[ 'text-5', 'text-4', 'text-2', 'search-2' ],
		[ 'text-5', 'text-4', 'text-2', 'search-2' ],
		3,
	] );
} );

test( 'drag: a Save of an inactive widget queued behind Clear Inactive Widgets is not sent once the widget is cleared', async () => {
	boxes( BOXES );
	const answers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => answers.push( { resolve, reject } ) ) );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'text-3' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	await wrapper.find( '#inactive-widgets-control-remove' ).trigger( 'click' );
	const save = widget.find( '.widget-control-save' );
	save.element.disabled = false;
	await save.trigger( 'click' );
	await settle();
	answers[ 0 ].resolve( {} );
	await settle();
	await settle();
	expect( [ api.calls.map( ( call ) => call.method + ' ' + call.route ), wrapper.record.notices, shownIn( wrapper, 'wp_inactive_widgets' ) ] ).toEqual( [
		[ 'POST wp-admin/v1/widgets/clear-inactive' ],
		[],
		[],
	] );
} );

test( 'drag: the document selects no text and pans nothing while a drag is under way', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets();
	const style = document.documentElement.style;
	// jsdom does not keep `touch-action`: what the page sets is recorded.
	const set = jest.spyOn( style, 'setProperty' );
	const removed = jest.spyOn( style, 'removeProperty' );
	fire( titleOf( widgetOf( wrapper, 'search-2' ) ), 'pointerdown', 305, 55 );
	fire( document, 'pointermove', 400, 140 );
	const during = [ style.getPropertyValue( 'user-select' ), set.mock.calls.map( ( call ) => call.slice( 0, 2 ) ) ];
	fire( document, 'pointerup', 900, 900 );
	await settle();
	expect( [ during, style.getPropertyValue( 'user-select' ), removed.mock.calls.map( ( call ) => call[ 0 ] ) ] ).toEqual( [
		[ 'none', [ [ 'user-select', 'none' ], [ 'touch-action', 'none' ] ] ],
		'',
		[ 'user-select', 'touch-action' ],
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

test( 'drag: a widget moved to another sidebar keeps its content node, what scripts put beside it and its unsaved edits; Save then posts the edit', async () => {
	boxes( BOXES );
	api.respondWith( async () => ( { sidebars: {} } ) );
	const wrapper = await mountWidgets();
	let widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const content = widget.find( '.widget-content' ).element;
	// What a core widget script adds beside the content (the Text widget's fields).
	const fields = document.createElement( 'div' );
	fields.className = 'text-widget-fields';
	content.before( fields );
	const input = content.querySelector( 'input[name="widget-text[2][title]"]' );
	input.value = 'Edited, not saved';
	input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	await settle();
	await dragTo( titleOf( widget ), [ [ 100, 490 ], [ 100, 495 ] ] );
	widget = widgetOf( wrapper, 'text-2' );
	const moved = [
		shownIn( wrapper, 'wp_inactive_widgets' ),
		widget.find( '.widget-content' ).element === content,
		widget.find( '.widget-inside > form > .text-widget-fields' ).element === fields,
		widget.find( 'input[name="widget-text[2][title]"]' ).element.value,
		widget.classes( 'widget-dirty' ),
	];
	api.respondWith( async () => ( { widget: { ...sidebarWidget( 'text', 2 ), title: 'Edited, not saved' } } ) );
	await widget.find( '.widget-top' ).trigger( 'click' );
	await widget.find( '.widget-control-save' ).trigger( 'click' );
	await settle();
	const saved = api.calls.at( -1 );
	expect( [ moved, saved.route, saved.payload.fields.find( ( [ name ] ) => name === 'widget-text[2][title]' ) ] ).toEqual( [
		[ [ 'text-3', 'text-2' ], true, true, 'Edited, not saved', true ],
		'wp-admin/v1/widgets/text-2',
		[ 'widget-text[2][title]', 'Edited, not saved' ],
	] );
} );

test( 'drag: an open widget closes when its drag starts, as the sortable\'s start does', async () => {
	boxes( BOXES );
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const open = widget.classes( 'open' );
	const handle = titleOf( widget );
	fire( handle, 'pointerdown', 305, 55 );
	fire( document, 'pointermove', 400, 140 );
	await settle();
	const during = [ widget.classes( 'open' ), widget.find( '.widget-top button.widget-action' ).attributes( 'aria-expanded' ) ];
	fire( document, 'pointerup', 900, 900 );
	await settle();
	expect( [ open, during, widget.classes( 'open' ) ] ).toEqual( [ true, [ false, 'false' ], false ] );
} );

test( 'drag: after a move, Save first writes the visual editors of the form into their fields, as text.js\'s Save listener does, and the Custom HTML Save keeps its class', async () => {
	boxes( BOXES );
	const triggered = [];
	const jQuery = ( target ) => ( {
		target,
		on: () => {},
		off: () => {},
		trigger: ( type ) => triggered.push( [ target?.id ?? target?.tagName, type ] ),
		triggerHandler: () => {},
		addClass( name ) {
			target?.classList?.add( name );
			return this;
		},
	} );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	api.respondWith( async () => ( { sidebars: {} } ) );
	const wrapper = await mountWidgets();
	let widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	// What the Text widget's control puts beside the content: its visual editor's textarea.
	const fields = document.createElement( 'div' );
	fields.className = 'text-widget-fields custom-html-widget-fields';
	fields.innerHTML = '<textarea id="el1_text" class="text" name=""></textarea>';
	widget.find( '.widget-content' ).element.before( fields );
	const textarea = fields.querySelector( 'textarea' );
	const editor = { id: 'el1_text', getElement: () => textarea, isDirty: () => true, isHidden: () => false, save: () => {
		textarea.value = 'Typed in the editor';
	} };
	window.tinymce = { editors: [ editor, { id: 'elsewhere', getElement: () => document.body, isDirty: () => true, isHidden: () => false, save: () => triggered.push( [ 'elsewhere', 'save' ] ) } ] };
	try {
		await dragTo( titleOf( widget ), [ [ 100, 490 ], [ 100, 495 ] ] );
		widget = widgetOf( wrapper, 'text-2' );
		await widget.find( '.widget-top' ).trigger( 'click' );
		const save = widget.find( '.widget-control-save' );
		const saveClass = save.classes( 'custom-html-widget-save-button' );
		api.respondWith( async () => ( { widget: { ...sidebarWidget( 'text', 2 ) } } ) );
		save.element.disabled = false;
		await save.trigger( 'click' );
		await settle();
		expect( [ saveClass, triggered.filter( ( [ , type ] ) => type !== 'widget-updated' ), textarea.value, api.calls.at( -1 ).route ] ).toEqual( [ true, [ [ 'el1_text', 'change' ] ], 'Typed in the editor', 'wp-admin/v1/widgets/text-2' ] );
	} finally {
		delete window.tinymce;
	}
} );

test( 'drag: a moved Custom HTML widget with lint errors keeps its Save blocked, as custom-html.js marks the button it holds', async () => {
	boxes( BOXES );
	const jQuery = ( target ) => ( {
		target,
		on: () => {},
		off: () => {},
		trigger: () => {},
		triggerHandler: () => {},
	} );
	jQuery.Event = function Event( type ) {
		this.type = type;
	};
	window.jQuery = jQuery;
	api.respondWith( async () => ( { sidebars: {} } ) );
	const wrapper = await mountWidgets();
	let widget = widgetOf( wrapper, 'text-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	const fields = document.createElement( 'div' );
	fields.className = 'custom-html-widget-fields';
	widget.find( '.widget-content' ).element.before( fields );
	const control = { currentErrorAnnotations: [ { message: 'Unclosed div' } ], saveButton: null };
	window.wp = { customHtmlWidgets: { widgetControls: { 'text-2': control } } };
	try {
		await dragTo( titleOf( widget ), [ [ 100, 490 ], [ 100, 495 ] ] );
		widget = widgetOf( wrapper, 'text-2' );
		await widget.find( '.widget-top' ).trigger( 'click' );
		const save = widget.find( '.widget-control-save' );
		expect( [ save.classes( 'custom-html-widget-save-button' ), save.classes( 'validation-blocked' ), save.classes( 'disabled' ), control.saveButton?.target === save.element ] ).toEqual( [ true, true, true, true ] );
	} finally {
		delete window.wp;
	}
} );
