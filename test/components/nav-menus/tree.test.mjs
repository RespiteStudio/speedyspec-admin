/** @jest-environment jsdom */
// The functional core of the menu's order (nav-menus/tree.js), one case per rule of nav-menu.js
// (R-menus §6.3–6.4): the parent and the children, removing, the keyboard moves (moveMenuItem())
// and where their buttons show (refreshAdvancedAccessibilityOfItem()), the drop depth of a drag
// (initSortables()) and placing the dragged block, the Menu Parent and Menu Order selects
// (changeMenuParent(), changeMenuOrder(), updateParentDropdown(), updateOrderDropdown()), and the
// edit link's label (menuFocus, subMenuFocus, subMenuMoreDepthFocus).
import { describe, expect, test } from '@jest/globals';
import { canMove, childrenOf, dropDepth, focusLabel, move, moveTargets, orderOptions, parentOf, parentOptions, place, removeAt, setOrder, setParent } from '../../../site/components/core/nav-menus/tree.js';
import { LABELS } from './data.mjs';

/** Items from `[ id, depth ]` pairs, titled `T<id>`. */
const list = ( ...pairs ) => pairs.map( ( [ id, depth ] ) => ( { id, depth, title: 'T' + id, shown: 'T' + id, typeLabel: 'Custom Link' } ) );
/** The `[ id, depth ]` pairs of a list. */
const pairs = ( items ) => items.map( ( entry ) => [ entry.id, entry.depth ] );
const LIMITS = { depthStep: 30, maxDepth: 11 };

describe( 'parent and children', () => {
	test( 'parentOf: the nearest item before at one level less; 0 at the top level or with none, past the items between', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 0 ], [ 6, 2 ] );
		expect( items.map( ( entry, index ) => parentOf( items, index ) ) ).toEqual( [ 0, 1, 2, 1, 0, 4 ] );
	} );

	test( 'childrenOf: the deeper items after it, up to the next that is not deeper', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 0 ] );
		expect( [ childrenOf( items, 0 ), childrenOf( items, 1 ), childrenOf( items, 3 ), childrenOf( items, 4 ) ] ).toEqual( [ [ 1, 2, 3 ], [ 2 ], [], [] ] );
	} );

	test( 'removeAt: the item goes, its children one level up (removeMenuItem())', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ] );
		expect( pairs( removeAt( items, 1 ) ) ).toEqual( [ [ 1, 0 ], [ 3, 1 ], [ 4, 1 ] ] );
	} );
} );

describe( 'moves', () => {
	test( 'up: the first item stays; the list is a new one', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ] );
		const moved = move( items, 0, 'up' );
		expect( [ pairs( moved ), moved === items ] ).toEqual( [ [ [ 1, 0 ], [ 2, 0 ] ], false ] );
	} );

	test( 'up: before the previous item, with its children (the whole block)', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ], [ 3, 1 ], [ 4, 0 ] );
		expect( pairs( move( items, 1, 'up' ) ) ).toEqual( [ [ 2, 0 ], [ 3, 1 ], [ 1, 0 ], [ 4, 0 ] ] );
	} );

	test( 'up: next to a sub item it takes that item\'s depth, its children shifted alike', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 0 ], [ 4, 1 ] );
		expect( pairs( move( items, 2, 'up' ) ) ).toEqual( [ [ 1, 0 ], [ 3, 1 ], [ 4, 2 ], [ 2, 1 ] ] );
	} );

	test( 'up: next to a top-level item a sub item keeps its depth', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ], [ 3, 1 ] );
		expect( pairs( move( items, 2, 'up' ) ) ).toEqual( [ [ 1, 0 ], [ 3, 1 ], [ 2, 0 ] ] );
	} );

	test( 'up: into the first position a sub item goes to the top level', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ] );
		expect( pairs( move( items, 1, 'up' ) ) ).toEqual( [ [ 2, 0 ], [ 3, 1 ], [ 1, 0 ] ] );
	} );

	test( 'down: after the next item, with its children; the last block stays', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 0 ], [ 4, 0 ] );
		expect( [ pairs( move( items, 0, 'down' ) ), pairs( move( items, 3, 'down' ) ), pairs( move( list( [ 1, 0 ], [ 2, 1 ] ), 0, 'down' ) ) ] ).toEqual( [
			[ [ 3, 0 ], [ 1, 0 ], [ 2, 1 ], [ 4, 0 ] ],
			[ [ 1, 0 ], [ 2, 1 ], [ 3, 0 ], [ 4, 0 ] ],
			[ [ 1, 0 ], [ 2, 1 ] ],
		] );
	} );

	test( 'down: past a next item that has children it becomes that item\'s first child', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 0 ], [ 4, 1 ] );
		expect( pairs( move( items, 0, 'down' ) ) ).toEqual( [ [ 3, 0 ], [ 1, 1 ], [ 2, 2 ], [ 4, 1 ] ] );
	} );

	test( 'down: a last child moves under the next top-level item, keeping its depth', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 0 ] );
		expect( pairs( move( items, 1, 'down' ) ) ).toEqual( [ [ 1, 0 ], [ 3, 0 ], [ 2, 1 ] ] );
	} );

	test( 'top: the block goes first; the first item stays', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ], [ 3, 1 ] );
		expect( [ pairs( move( items, 1, 'top' ) ), pairs( move( items, 0, 'top' ) ) ] ).toEqual( [ [ [ 2, 0 ], [ 3, 1 ], [ 1, 0 ] ], [ [ 1, 0 ], [ 2, 0 ], [ 3, 1 ] ] ] );
	} );

	test( 'left: one level up with its children; a top-level item stays', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ] );
		expect( [ pairs( move( items, 1, 'left' ) ), pairs( move( items, 0, 'left' ) ) ] ).toEqual( [ [ [ 1, 0 ], [ 2, 0 ], [ 3, 1 ] ], [ [ 1, 0 ], [ 2, 1 ], [ 3, 2 ] ] ] );
	} );

	test( 'right: one level down with its children; not the first item, nor a child of the previous one', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ], [ 3, 1 ], [ 4, 1 ] );
		expect( [ pairs( move( items, 1, 'right' ) ), pairs( move( items, 0, 'right' ) ), pairs( move( items, 2, 'right' ) ), pairs( move( items, 3, 'right' ) ) ] ).toEqual( [
			[ [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 2 ] ],
			[ [ 1, 0 ], [ 2, 0 ], [ 3, 1 ], [ 4, 1 ] ],
			[ [ 1, 0 ], [ 2, 0 ], [ 3, 1 ], [ 4, 1 ] ],
			[ [ 1, 0 ], [ 2, 0 ], [ 3, 1 ], [ 4, 2 ] ],
		] );
	} );

	test( 'canMove: Up one when not first; To the top when not first and top-level; Down one when not first nor last, or first with a same-level item after; Out from under below the top; Under when not first and not already the previous one\'s child', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 1 ], [ 4, 0 ] );
		expect( items.map( ( entry, index ) => canMove( items, index ) ) ).toEqual( [
			{ up: false, down: true, left: false, right: false, top: false, shown: true },
			{ up: true, down: true, left: true, right: false, top: false, shown: true },
			{ up: true, down: true, left: true, right: true, top: false, shown: true },
			{ up: true, down: false, left: false, right: true, top: true, shown: true },
		] );
		const alone = list( [ 1, 0 ], [ 2, 1 ] );
		expect( [ canMove( alone, 0 ).down, canMove( list( [ 1, 0 ] ), 0 ).shown ] ).toEqual( [ false, false ] );
	} );

	test( 'moveTargets: Out from under names the parent, Under the previous item at the same level', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 0 ] );
		expect( items.map( ( entry, index ) => moveTargets( items, index ) ) ).toEqual( [
			{ outFrom: -1, under: -1 },
			{ outFrom: 0, under: -1 },
			{ outFrom: 1, under: -1 },
			{ outFrom: 0, under: 1 },
			{ outFrom: -1, under: 0 },
		] );
	} );
} );

describe( 'drop depth', () => {
	// Dragging item 4 (depth 0) of [ 1(0), 2(1), 3(0), 4(0) ]: the rest is [ 1, 2, 3 ].
	const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 0 ], [ 4, 0 ] );

	test( 'the horizontal offset in steps of 30 pixels, clamped to [ next depth, previous depth + 1 ]', () => {
		expect( [
			dropDepth( items, 3, 2, 0, LIMITS ),
			dropDepth( items, 3, 2, 29, LIMITS ),
			dropDepth( items, 3, 2, 30, LIMITS ),
			dropDepth( items, 3, 2, 95, LIMITS ),
			dropDepth( items, 3, 2, 70, LIMITS ),
			dropDepth( items, 3, 2, -40, LIMITS ),
			dropDepth( items, 3, 3, 70, LIMITS ),
			dropDepth( items, 3, 1, 0, LIMITS ),
		] ).toEqual( [ 0, 0, 1, 2, 2, 0, 1, 1 ] );
	} );

	test( 'after the last item the next depth is 0', () => {
		expect( [ dropDepth( items, 0, 2, 0, LIMITS ), dropDepth( items, 0, 2, 31, LIMITS ) ] ).toEqual( [ 0, 1 ] );
	} );

	test( 'RTL rounds as classic: -floor( ( edge - menuEdge ) / 30 ), so a part step is the next level', () => {
		const rtl = { ...LIMITS, rtl: true };
		expect( [ dropDepth( items, 3, 2, 0, rtl ), dropDepth( items, 3, 2, 29, rtl ), dropDepth( items, 3, 2, 30, rtl ), dropDepth( items, 3, 2, 45, rtl ), dropDepth( items, 3, 2, 45, LIMITS ), dropDepth( items, 3, 2, -40, rtl ) ] ).toEqual( [ 0, 1, 1, 2, 1, 0 ] );
	} );

	test( 'dragged up over the previous item it takes the deepest place', () => {
		expect( dropDepth( items, 3, 2, 0, { ...LIMITS, above: true } ) ).toBe( 2 );
	} );
} );

describe( 'limits', () => {
	test( 'at most 11 levels deep', () => {
		const deep = list( ...Array.from( { length: 12 }, ( _, depth ) => [ depth + 1, depth ] ), [ 20, 0 ] );
		expect( [ dropDepth( deep, 12, 12, 30 * 14, LIMITS ), dropDepth( deep, 12, 12, 0, { ...LIMITS, above: true } ) ] ).toEqual( [ 11, 11 ] );
	} );

	test( 'dropped at the top it is top-level, whatever the offset', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ], [ 3, 1 ] );
		expect( [ dropDepth( items, 2, 0, 90, LIMITS ), dropDepth( items, 2, 0, 90, { ...LIMITS, above: true } ) ] ).toEqual( [ 0, 0 ] );
	} );

	test( 'place: the block moves with its children, shifted by the item\'s change of depth', () => {
		const items = list( [ 1, 0 ], [ 2, 0 ], [ 3, 1 ], [ 4, 0 ] );
		expect( [ pairs( place( items, 1, 2, 1 ) ), pairs( place( items, 1, 0, 0 ) ), pairs( place( items, 3, 1, 1 ) ) ] ).toEqual( [
			[ [ 1, 0 ], [ 4, 0 ], [ 2, 1 ], [ 3, 2 ] ],
			[ [ 2, 0 ], [ 3, 1 ], [ 1, 0 ], [ 4, 0 ] ],
			[ [ 1, 0 ], [ 4, 1 ], [ 2, 0 ], [ 3, 1 ] ],
		] );
	} );
} );

describe( 'selects', () => {
	const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 0 ], [ 6, 0 ] );

	test( 'Menu Parent: No Parent, then every other item but its own children, by navigation label; the parent selected', () => {
		expect( [ parentOptions( items, 1, LABELS ), parentOptions( items, 4, LABELS ).map( ( option ) => option.value ) ] ).toEqual( [
			[
				{ value: 0, label: 'No Parent', selected: false },
				{ value: 1, label: 'T1', selected: true },
				{ value: 4, label: 'T4', selected: false },
				{ value: 5, label: 'T5', selected: false },
				{ value: 6, label: 'T6', selected: false },
			],
			[ 0, 1, 2, 3, 4, 6 ],
		] );
	} );

	test( 'Menu Order: "i of n" among the items of the same parent; the top level among the top-level items', () => {
		expect( [ orderOptions( items, 3, LABELS ), orderOptions( items, 5, LABELS ).map( ( option ) => [ option.label, option.selected ] ) ] ).toEqual( [
			[ { value: 1, label: '1 of 2', selected: false }, { value: 2, label: '2 of 2', selected: true } ],
			[ [ '1 of 3', false ], [ '2 of 3', false ], [ '3 of 3', true ] ],
		] );
	} );

	test( 'setParent: the block goes after the new parent\'s last child, one level below it', () => {
		expect( [ pairs( setParent( items, 4, 1 ) ), pairs( setParent( items, 3, 6 ) ), pairs( setParent( items, 1, 5 ) ) ] ).toEqual( [
			[ [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 1 ], [ 6, 0 ] ],
			[ [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 5, 0 ], [ 6, 0 ], [ 4, 1 ] ],
			[ [ 1, 0 ], [ 4, 1 ], [ 5, 0 ], [ 2, 1 ], [ 3, 2 ], [ 6, 0 ] ],
		] );
	} );

	test( 'setParent: No Parent moves the block to the end of the list, top-level', () => {
		expect( pairs( setParent( items, 1, 0 ) ) ).toEqual( [ [ 1, 0 ], [ 4, 1 ], [ 5, 0 ], [ 6, 0 ], [ 2, 0 ], [ 3, 1 ] ] );
	} );

	test( 'setOrder: earlier goes before the sibling at that order, later after that sibling\'s block; the same order changes nothing', () => {
		expect( [ pairs( setOrder( items, 5, 1 ) ), pairs( setOrder( items, 0, 2 ) ), pairs( setOrder( items, 3, 1 ) ), pairs( setOrder( items, 3, 2 ) ) ] ).toEqual( [
			[ [ 6, 0 ], [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 0 ] ],
			[ [ 5, 0 ], [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 6, 0 ] ],
			[ [ 1, 0 ], [ 4, 1 ], [ 2, 1 ], [ 3, 2 ], [ 5, 0 ], [ 6, 0 ] ],
			[ [ 1, 0 ], [ 2, 1 ], [ 3, 2 ], [ 4, 1 ], [ 5, 0 ], [ 6, 0 ] ],
		] );
	} );
} );

describe( 'focus label', () => {
	test( 'top level: menuFocus with its place among the top-level items', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 0 ] );
		expect( focusLabel( items, 2, LABELS ) ).toBe( 'Edit T3 (Custom Link, 2 of 2)' );
	} );

	test( 'a sub item: subMenuFocus under its parent, its place among the parent\'s items', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 1 ] );
		expect( focusLabel( items, 2, LABELS ) ).toBe( 'Edit T3 (Custom Link, sub-item 2 of 2 under T1)' );
	} );

	test( 'two levels down and more: subMenuMoreDepthFocus with the level', () => {
		const items = list( [ 1, 0 ], [ 2, 1 ], [ 3, 2 ] );
		expect( focusLabel( items, 2, LABELS ) ).toBe( 'Edit T3 (Custom Link, sub-item 1 of 1 under T2, level 2)' );
	} );
} );
