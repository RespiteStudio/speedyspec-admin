/** @jest-environment jsdom */
// The keyboard and select moves of an item (D2, D3), as nav-menu.js runs them: the arrow keys on
// a focused edit link (RTL swapping left and right, nothing with one item), the `.field-move`
// buttons with their texts and labels where they apply, the Menu Parent and Menu Order selects;
// each move speaks its classic text, keeps the focus, marks the menu changed, and Save sends the
// new order and parents. The edit link's label names the item's place.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { clickSave, editor, host, item, loadContracts, menusData, mountMenus, openItem, settle, shownItems } from './data.mjs';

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

// Home(0), About(0) with Team(1), Blog(0).
const key = async ( wrapper, id, name ) => {
	wrapper.find( '#edit-' + id ).element.focus();
	await wrapper.find( '#edit-' + id ).trigger( 'keydown', { key: name } );
	await settle();
};
const buttons = ( wrapper, id ) => wrapper.findAll( '#menu-item-settings-' + id + ' fieldset.field-move button.menus-move' ).map( ( button ) => [ button.attributes( 'data-dir' ), button.element.style.display, button.text(), button.attributes( 'aria-label' ) ?? null ] );

test( 'the edit link\'s label: its place among the top-level items, or under its parent', async () => {
	const wrapper = await mountMenus();
	expect( [ wrapper.find( '#edit-12' ).attributes( 'aria-label' ), wrapper.find( '#edit-13' ).attributes( 'aria-label' ) ] ).toEqual( [ 'Edit About (Page, 2 of 3)', 'Edit Team (Custom Link, sub-item 1 of 1 under About)' ] );
} );

test( 'the move buttons: where they apply, with their texts and labels', async () => {
	const wrapper = await mountMenus();
	expect( [ buttons( wrapper, 11 ), buttons( wrapper, 13 ), wrapper.find( '#menu-item-settings-13 .field-move-visual-label' ).text() ] ).toEqual( [
		[ [ 'up', 'none', 'Up one', 'Move up one' ], [ 'down', 'inline', 'Down one', 'Move down one' ], [ 'left', 'none', '', null ], [ 'right', 'none', '', null ], [ 'top', 'none', 'To the top', 'Move to the top' ] ],
		[ [ 'up', 'inline', 'Up one', 'Move up one' ], [ 'down', 'inline', 'Down one', 'Move down one' ], [ 'left', 'inline', 'Out from under About', 'Move out from under About' ], [ 'right', 'none', '', null ], [ 'top', 'none', 'To the top', 'Move to the top' ] ],
		'Move',
	] );
} );

test( 'one item: no move buttons, the arrows do nothing', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ item( 11 ) ] } ) } ) );
	await key( wrapper, 11, 'ArrowDown' );
	expect( [ wrapper.find( '#menu-item-settings-11 fieldset.field-move' ).element.style.display, wrapper.record.spoken ] ).toEqual( [ 'none', [] ] );
} );

test( 'keyboard: Down (into the next item that has children), Up, Right, Left, each with its spoken text, the focus kept and the menu changed', async () => {
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await key( wrapper, 11, 'ArrowDown' );
	const down = shownItems( wrapper );
	await key( wrapper, 11, 'ArrowUp' );
	const up = shownItems( wrapper );
	await key( wrapper, 14, 'ArrowRight' );
	const right = shownItems( wrapper );
	await key( wrapper, 14, 'ArrowLeft' );
	expect( [ down, up, right, shownItems( wrapper ), record.spoken, document.activeElement?.id, record.dirty.at( -1 ) ] ).toEqual( [
		[ [ 12, 0 ], [ 11, 1 ], [ 13, 1 ], [ 14, 0 ] ],
		[ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 0 ] ],
		[ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 1 ] ],
		[ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 0 ] ],
		[ 'Menu item moved down', 'Menu item moved up', 'Menu item is now a sub-item', 'Menu item moved out of submenu' ],
		'edit-14',
		true,
	] );
} );

test( 'keyboard in RTL: the left arrow nests', async () => {
	document.body.classList.add( 'rtl' );
	const wrapper = await mountMenus();
	await key( wrapper, 14, 'ArrowLeft' );
	expect( shownItems( wrapper ).at( -1 ) ).toEqual( [ 14, 1 ] );
} );

test( 'buttons: Under the previous item, Out from under, To the top; Save stores the order and parents', async () => {
	api.respondWith( async () => ( { notices: [] } ) );
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await openItem( wrapper, 14 );
	const under = wrapper.find( '#menu-item-settings-14 .menus-move-right' );
	const texts = [ under.text(), under.attributes( 'aria-label' ) ];
	await under.trigger( 'click' );
	await settle();
	const nested = shownItems( wrapper );
	await wrapper.find( '#menu-item-settings-14 .menus-move-left' ).trigger( 'click' );
	await settle();
	await wrapper.find( '#menu-item-settings-14 .menus-move-top' ).trigger( 'click' );
	await settle();
	await clickSave( wrapper );
	await settle();
	expect( [ texts, nested, shownItems( wrapper ), record.spoken, api.calls[ 0 ].payload.items.map( ( entry ) => [ entry.id, entry.parentId, entry.position ] ) ] ).toEqual( [
		[ 'Under About', 'Move under About' ],
		[ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 1 ] ],
		[ [ 14, 0 ], [ 11, 0 ], [ 12, 0 ], [ 13, 1 ] ],
		[ 'Menu item is now a sub-item', 'Menu item moved out of submenu', 'Menu item moved to the top' ],
		[ [ 14, 0, 1 ], [ 11, 0, 2 ], [ 12, 0, 3 ], [ 13, 12, 4 ] ],
	] );
} );

test( 'selects: Menu Parent and Menu Order, their options, the move, the spoken text and the focus kept', async () => {
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	const parent = () => wrapper.find( '#edit-menu-item-parent-14' );
	const order = () => wrapper.find( '#edit-menu-item-order-14' );
	const options = [
		wrapper.find( '#menu-item-settings-14 .field-move-combo.description-group label[for="edit-menu-item-parent-14"]' ).text(),
		parent().attributes( 'name' ),
		parent().findAll( 'option' ).map( ( option ) => [ option.element.value, option.text(), option.element.selected ] ),
		order().findAll( 'option' ).map( ( option ) => [ option.element.value, option.text(), option.element.selected ] ),
	];
	await parent().setValue( '12' );
	await settle();
	const parented = [ shownItems( wrapper ), document.activeElement?.id ];
	await wrapper.find( '#edit-menu-item-order-14' ).setValue( '1' );
	await settle();
	expect( [ options, parented, shownItems( wrapper ), record.spoken, wrapper.find( '#edit-menu-item-order-14' ).element.value ] ).toEqual( [
		[
			'Menu Parent',
			'menu-item-parent[14]',
			[ [ '0', 'No Parent', true ], [ '11', 'Home', false ], [ '12', 'About', false ], [ '13', 'Team', false ] ],
			[ [ '1', '1 of 3', false ], [ '2', '2 of 3', false ], [ '3', '3 of 3', true ] ],
		],
		[ [ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 1 ] ], 'edit-menu-item-parent-14' ],
		[ [ 11, 0 ], [ 12, 0 ], [ 14, 1 ], [ 13, 1 ] ],
		[ [ 'Menu parent updated', 'polite' ], [ 'Menu order updated', 'polite' ] ],
		'1',
	] );
} );
