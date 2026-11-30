/** @jest-environment jsdom */
// Bulk Select (M7), as nav-menu.js 5.8: either switcher turns both on with `bulk-selection` and
// enables the item checkboxes; each checked item is listed for deletion as "name (type)" with ", "
// between and "." after the last; Remove Selected Items, enabled while one is checked, removes
// them with no question and speaks "Deleted menu item: item A, item B."; then bulk mode is off.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { deletionSpeech } from '../../../site/components/core/nav-menus/bulk.js';
import { LABELS, clickSave, loadContracts, menusData, mountMenus, settle, shownItems } from './data.mjs';

const bodyClass = document.body.className;

describe( 'bulk.js', () => {
	test( 'deletionSpeech: the classic sentence', () => {
		expect( [ deletionSpeech( [ 'Home', 'Blog' ], LABELS ), deletionSpeech( [ 'Home' ], LABELS ) ] ).toEqual( [ 'Deleted menu item: item Home, item Blog.', 'Deleted menu item: item Home.' ] );
	} );
} );

describe( 'the page', () => {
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

	const switchers = ( wrapper ) => [ wrapper.find( '#bulk-select-switcher-top' ).element.checked, wrapper.find( '#bulk-select-switcher-bottom' ).element.checked ];
	const removeButton = ( wrapper ) => wrapper.find( '#nav-menu-bulk-actions-bottom input.deletion.menu-items-delete[type="button"]' );
	const pending = ( wrapper ) => wrapper.find( '#pending-menu-items-to-delete' );

	test( 'the bars: Bulk Select twice, Remove Selected Items disabled, the list\'s heading', async () => {
		const wrapper = await mountMenus();
		expect( [
			wrapper.find( '#nav-menu-bulk-actions-top label.bulk-select-button[for="bulk-select-switcher-top"] .bulk-select-button-label' ).text(),
			wrapper.find( '#bulk-select-switcher-bottom' ).attributes( 'name' ),
			removeButton( wrapper ).element.value,
			removeButton( wrapper ).classes( 'disabled' ),
			pending( wrapper ).find( 'p' ).text(),
			switchers( wrapper ),
		] ).toEqual( [ 'Bulk Select', 'bulk-select-switcher-top', 'Remove Selected Items', true, 'List of menu items selected for deletion:', [ false, false ] ] );
	} );

	test( 'either switcher turns bulk mode on for both, the checkboxes enabled; off again', async () => {
		const wrapper = await mountMenus();
		await wrapper.find( '#bulk-select-switcher-bottom' ).setValue( true );
		const on = [ switchers( wrapper ), wrapper.find( '#menu-to-edit' ).classes( 'bulk-selection' ), wrapper.find( '#nav-menu-bulk-actions-top' ).classes( 'bulk-selection' ), wrapper.find( '#menu-item-checkbox-11' ).attributes( 'disabled' ) ];
		await wrapper.find( '#bulk-select-switcher-top' ).setValue( false );
		expect( [ on, [ switchers( wrapper ), wrapper.find( '#menu-to-edit' ).classes( 'bulk-selection' ), wrapper.find( '#menu-item-checkbox-11' ).attributes( 'disabled' ) ] ] ).toEqual( [
			[ [ true, true ], true, true, undefined ],
			[ [ false, false ], false, '' ],
		] );
	} );

	test( 'checked items are listed for deletion in the order checked, Remove Selected Items enabled', async () => {
		const wrapper = await mountMenus();
		await wrapper.find( '#bulk-select-switcher-top' ).setValue( true );
		await wrapper.find( '#menu-item-checkbox-14' ).setValue( true );
		await wrapper.find( '#menu-item-checkbox-12' ).setValue( true );
		const items = pending( wrapper ).findAll( 'ul li' );
		expect( [
			items.map( ( li ) => li.attributes( 'data-menu-item-id' ) ),
			pending( wrapper ).find( 'ul' ).text(),
			items[ 0 ].find( '.pending-menu-item-name' ).text(),
			items[ 0 ].find( '.pending-menu-item-type' ).text(),
			removeButton( wrapper ).classes( 'disabled' ),
			removeButton( wrapper ).attributes( 'aria-describedby' ),
		] ).toEqual( [ [ '14', '12' ], 'Blog (Custom Link), About (Page).', 'Blog', '(Custom Link)', false, 'pending-menu-items-to-delete' ] );
	} );

	test( 'unchecking takes the item off the list', async () => {
		const wrapper = await mountMenus();
		await wrapper.find( '#bulk-select-switcher-top' ).setValue( true );
		await wrapper.find( '#menu-item-checkbox-14' ).setValue( true );
		await wrapper.find( '#menu-item-checkbox-14' ).setValue( false );
		expect( [ pending( wrapper ).findAll( 'ul li' ).length, removeButton( wrapper ).classes( 'disabled' ) ] ).toEqual( [ 0, true ] );
	} );

	test( 'Remove Selected Items removes them, speaks the list, leaves bulk mode; Save sends the rest', async () => {
		api.respondWith( async () => ( { notices: [], page: menusData() } ) );
		const confirm = jest.spyOn( window, 'confirm' );
		const wrapper = await mountMenus();
		await wrapper.find( '#bulk-select-switcher-top' ).setValue( true );
		await wrapper.find( '#menu-item-checkbox-11' ).setValue( true );
		await wrapper.find( '#menu-item-checkbox-14' ).setValue( true );
		await removeButton( wrapper ).trigger( 'click' );
		await settle();
		const after = [ shownItems( wrapper ), wrapper.record.spoken, switchers( wrapper ), wrapper.find( '#menu-to-edit' ).classes( 'bulk-selection' ), pending( wrapper ).findAll( 'ul li' ).length, removeButton( wrapper ).classes( 'disabled' ), confirm.mock.calls.length ];
		await clickSave( wrapper );
		await settle();
		expect( [ after, api.calls[ 0 ].payload.items.map( ( entry ) => entry.id ) ] ).toEqual( [
			[ [ [ 12, 0 ], [ 13, 1 ] ], [ [ 'Deleted menu item: item Home, item Blog.', 'polite' ] ], [ false, false ], false, 0, true, 0 ],
			[ 12, 13 ],
		] );
	} );

	test( 'Remove Selected Items does nothing while disabled', async () => {
		const wrapper = await mountMenus();
		await wrapper.find( '#bulk-select-switcher-top' ).setValue( true );
		await removeButton( wrapper ).trigger( 'click' );
		expect( [ shownItems( wrapper ).length, wrapper.record.spoken ] ).toEqual( [ 4, [] ] );
	} );
} );
