/** @jest-environment jsdom */
// Dragging the menu's items (D1, D4), as nav-menu.js initSortables() runs jQuery UI's sortable:
// the drop place by the other items' middles; the depth by the horizontal offset (30 pixels a
// level, RTL from the right edge) within tree.js dropDepth()'s limits; the children travel with
// their parent (hidden from the list, shown in the helper); a `.sortable-placeholder` with the
// drop depth's class; the drop changes the order, the depths and the parents Save sends.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { dropIndex } from '../../../site/components/core/nav-menus/drag.js';
import { clickSave, editor, item, loadContracts, menusData, mountMenus, settle, shownItems } from './data.mjs';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.classList.remove( 'rtl' );
	jest.restoreAllMocks();
	resetContracts();
} );

// The list from x 100 to 700; each item 40 pixels high, indented 30 pixels a level.
const LIST = { left: 100, right: 700 };
function boxes() {
	jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function () {
		if ( this.id === 'menu-to-edit' ) {
			return { left: LIST.left, right: LIST.right, top: 0, bottom: 400, width: 600, height: 400 };
		}
		const list = this.closest?.( '#menu-to-edit' );
		if ( list && this.matches( 'li.menu-item, li.sortable-placeholder' ) && this.style.display !== 'none' ) {
			const shown = [ ...list.children ].filter( ( child ) => child.style.display !== 'none' );
			const at = shown.indexOf( this );
			const depth = Number( /menu-item-depth-(\d+)/.exec( this.className )?.[ 1 ] ?? 0 );
			const left = LIST.left + 30 * depth;
			return { left, right: left + 400, top: at * 40, bottom: at * 40 + 40, width: 400, height: 40 };
		}
		return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
	} );
}

const fire = ( target, type, x, y ) => target.dispatchEvent( new MouseEvent( type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 } ) );
const handleOf = ( wrapper, id ) => wrapper.find( '#menu-item-' + id + ' .menu-item-handle' ).element;

/** Presses the handle of item `id` at its left edge + 5, moves to each point, drops on the last. */
async function drag( wrapper, id, points ) {
	const box = wrapper.find( '#menu-item-' + id ).element.getBoundingClientRect();
	fire( handleOf( wrapper, id ), 'pointerdown', box.left + 5, box.top + 5 );
	for ( const [ x, y ] of points ) {
		fire( document, 'pointermove', x, y );
		await settle( 2 );
	}
	const [ x, y ] = points.at( -1 );
	fire( document, 'pointerup', x, y );
	await settle();
}

// The items of the default menu: Home(0), About(0) with Team(1), Blog(0) — at y 0, 40, 80, 120.

test( 'dropIndex: the items whose middle is above the pointer', () => {
	expect( [ dropIndex( [ 20, 60, 100 ], 10 ), dropIndex( [ 20, 60, 100 ], 61 ), dropIndex( [ 20, 60, 100 ], 500 ) ] ).toEqual( [ 0, 2, 3 ] );
} );

test( 'while dragging: the block hidden, its children in the helper, the placeholder at the drop with its depth', async () => {
	boxes();
	const wrapper = await mountMenus();
	const box = wrapper.find( '#menu-item-12' ).element.getBoundingClientRect();
	fire( handleOf( wrapper, 12 ), 'pointerdown', box.left + 5, box.top + 5 );
	fire( document, 'pointermove', box.left + 5, 150 );
	await settle();
	fire( document, 'pointermove', box.left + 40, 150 );
	await settle();
	const during = [
		wrapper.findAll( '#menu-to-edit > li' ).filter( ( li ) => li.element.style.display !== 'none' ).map( ( li ) => ( li.classes( 'sortable-placeholder' ) ? 'placeholder ' + li.classes().find( ( name ) => name.startsWith( 'menu-item-depth-' ) ) : li.attributes( 'id' ) ) ),
		wrapper.findAll( '.wp-admin-nav-menus-drag-helper .menu-item-title' ).map( ( title ) => title.text() ),
	];
	fire( document, 'pointerup', box.left + 40, 150 );
	await settle();
	expect( [ during, wrapper.find( '.sortable-placeholder' ).exists(), wrapper.find( '.wp-admin-nav-menus-drag-helper' ).exists(), shownItems( wrapper ) ] ).toEqual( [
		[ [ 'menu-item-11', 'menu-item-14', 'placeholder menu-item-depth-1' ], [ 'About', 'Team' ] ],
		false,
		false,
		[ [ 11, 0 ], [ 14, 0 ], [ 12, 1 ], [ 13, 2 ] ],
	] );
} );

test( 'a drop below another and to the right nests it; Save stores the parents; the click that ends it opens nothing', async () => {
	boxes();
	api.respondWith( async () => ( { notices: [] } ) );
	const wrapper = await mountMenus();
	await drag( wrapper, 14, [ [ 105, 130 ], [ 140, 130 ] ] );
	handleOf( wrapper, 14 ).dispatchEvent( new MouseEvent( 'click', { bubbles: true, cancelable: true } ) );
	await clickSave( wrapper );
	await settle();
	expect( [ shownItems( wrapper ), api.calls[ 0 ].payload.items.map( ( entry ) => [ entry.id, entry.parentId, entry.position ] ), wrapper.find( '#menu-item-14' ).classes( 'menu-item-edit-active' ), wrapper.find( '#menu-item-14 .is-submenu' ).element.style.display ] ).toEqual( [
		[ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 1 ] ],
		[ [ 11, 0, 1 ], [ 12, 0, 2 ], [ 13, 12, 3 ], [ 14, 12, 4 ] ],
		false,
		'',
	] );
} );

test( 'dragging a parent to the top moves its children with it; the menu is changed', async () => {
	boxes();
	const record = ( await import( './data.mjs' ) ).host();
	const wrapper = await mountMenus( menusData(), record );
	await drag( wrapper, 12, [ [ 105, 30 ], [ 105, 2 ] ] );
	expect( [ shownItems( wrapper ), record.dirty.at( -1 ) ] ).toEqual( [ [ [ 12, 0 ], [ 13, 1 ], [ 11, 0 ], [ 14, 0 ] ], true ] );
} );

test( 'dropping at the top forces depth 0, whatever the offset', async () => {
	boxes();
	const wrapper = await mountMenus();
	await drag( wrapper, 14, [ [ 105, 20 ], [ 400, 2 ] ] );
	expect( shownItems( wrapper )[ 0 ] ).toEqual( [ 14, 0 ] );
} );

test( 'the depth is capped at 11 levels', async () => {
	boxes();
	const deep = Array.from( { length: 12 }, ( _, depth ) => item( 21 + depth, { depth } ) );
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ ...deep, item( 40 ) ] } ) } ) );
	await drag( wrapper, 40, [ [ 105, 490 ], [ 105 + 30 * 15, 495 ] ] );
	expect( shownItems( wrapper ).at( -1 ) ).toEqual( [ 40, 11 ] );
} );

test( 'RTL: the depth from the right edge', async () => {
	boxes();
	document.body.classList.add( 'rtl' );
	const wrapper = await mountMenus();
	// Blog's right edge at 500, 200 pixels in from the list's right edge (700): depth 6, kept at
	// one below Team (2). Measured from the left edge it would stay at the top level.
	await drag( wrapper, 14, [ [ 105, 130 ], [ 105, 135 ] ] );
	expect( shownItems( wrapper ).at( -1 ) ).toEqual( [ 14, 2 ] );
} );

test( 'RTL: the depth rounds as classic, -floor( ( edge - menuEdge ) / 30 ): 45 pixels in is depth 2', async () => {
	boxes();
	document.body.classList.add( 'rtl' );
	const wrapper = await mountMenus();
	// Pressed 5 pixels into Blog (400 wide): at x 260 its right edge is at 655, 45 in from 700.
	// Measured as floor( 45 / 30 ) it would be 1; one below Team (1) allows 2.
	await drag( wrapper, 14, [ [ 200, 130 ], [ 260, 135 ] ] );
	expect( shownItems( wrapper ).at( -1 ) ).toEqual( [ 14, 2 ] );
} );

test( 'the handles pan nothing on touch: frame.css gives `#menu-to-edit .menu-item-handle` touch-action none', () => {
	// jsdom's CSSStyleDeclaration knows no `touch-action`, so the rule is read from the stylesheet the frame loads.
	const css = readFileSync( new URL( '../../../site/styles/frame.css', import.meta.url ), 'utf8' );
	expect( /#menu-to-edit \.menu-item-handle\s*\{[^}]*touch-action:\s*none;/.test( css ) ).toBe( true );
} );

test( 'from a press on a handle until the release no text is selected', async () => {
	boxes();
	const wrapper = await mountMenus();
	const select = ( target ) => {
		const event = new Event( 'selectstart', { bubbles: true, cancelable: true } );
		target.dispatchEvent( event );
		return event.defaultPrevented;
	};
	const idle = select( handleOf( wrapper, 14 ) );
	fire( handleOf( wrapper, 14 ), 'pointerdown', 105, 125 );
	const pressed = select( handleOf( wrapper, 14 ) );
	fire( document, 'pointermove', 105, 20 );
	await settle();
	const dragging = select( document.body );
	fire( document, 'pointerup', 105, 20 );
	await settle();
	expect( [ idle, pressed, dragging, select( handleOf( wrapper, 14 ) ) ] ).toEqual( [ false, true, true, false ] );
} );

test( 'a press without a move is a click: the settings open', async () => {
	boxes();
	const wrapper = await mountMenus();
	fire( handleOf( wrapper, 14 ), 'pointerdown', 105, 125 );
	fire( document, 'pointerup', 105, 125 );
	await wrapper.find( '#edit-14' ).trigger( 'click' );
	expect( [ shownItems( wrapper ), wrapper.find( '#menu-item-14' ).classes( 'menu-item-edit-active' ) ] ).toEqual( [ [ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 0 ] ], true ] );
} );
