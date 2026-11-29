/** @jest-environment jsdom */
// The menu editor's form (M2, M3, M5, M10): the header with the name and Create Menu or Save
// Menu, the instructions and notices of wp_get_nav_menu_to_edit(), the add-new screen, the name
// check of nav-menu.js (debounced 500 ms, `form-invalid`, Save blocked), the unsaved-changes
// warning, and Delete Menu's question and request.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { LABELS, addNewData, apiError, clickSave, editor, host, loadContracts, menusData, mountMenus, settle } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	jest.useRealTimers();
	document.body.className = bodyClass;
	jest.restoreAllMocks();
	resetContracts();
} );

const nameRow = ( wrapper ) => wrapper.find( '#nav-menu-header .major-publishing-actions' );

test( 'the header: Menu Name with the menu\'s name, Save Menu in the header and the footer', async () => {
	const wrapper = await mountMenus();
	const name = wrapper.find( 'input#menu-name' );
	expect( [
		wrapper.find( 'form#update-nav-menu h2' ).text(),
		wrapper.find( 'label.menu-name-label[for="menu-name"]' ).text(),
		name.element.value,
		name.attributes( 'name' ),
		name.classes(),
		name.attributes( 'required' ),
		name.attributes( 'aria-describedby' ),
		wrapper.find( '#save_menu_header' ).element.value,
		wrapper.find( '#save_menu_header' ).classes(),
		wrapper.find( '#save_menu_footer' ).element.value,
	] ).toEqual( [ 'Menu structure', 'Menu Name', 'Main', 'menu-name', [ 'menu-name', 'regular-text', 'menu-item-textbox', 'form-required' ], '', undefined, 'Save Menu', [ 'button', 'button-primary', 'button-large', 'menu-save' ], 'Save Menu' ] );
} );

test( 'the instructions, the drag text and the bulk bars, shown while the menu has items', async () => {
	const wrapper = await mountMenus();
	expect( [
		wrapper.find( '#menu-instructions' ).classes(),
		wrapper.find( '#menu-instructions p' ).text(),
		wrapper.find( '.drag-instructions p' ).text(),
		wrapper.find( '.drag-instructions' ).isVisible(),
		wrapper.find( '#nav-menu-bulk-actions-top' ).isVisible(),
		wrapper.find( '#nav-menu-bulk-actions-bottom' ).isVisible(),
	] ).toEqual( [ [ 'post-body-plain', 'menu-instructions-inactive' ], 'Add menu items from the column on the left.', editor().dragInstructions, true, true, true ] );
} );

test( 'an empty menu: the instructions active, the drag text and bulk bars hidden', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [] } ) } ) );
	expect( [ wrapper.find( '#menu-instructions' ).classes( 'menu-instructions-inactive' ), wrapper.find( '.drag-instructions' ).isVisible(), wrapper.find( '#nav-menu-bulk-actions-top' ).isVisible(), wrapper.find( 'ul#menu-to-edit.menu' ).exists() ] ).toEqual( [ false, false, false, true ] );
} );

test( 'the pending and invalid notices', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { pendingNotice: 'Click Save Menu to make pending menu items public.', invalidNotice: 'There are some invalid menu items. Please check or delete them.' } ) } ) );
	expect( [ wrapper.find( '.notice.notice-info.notice-alt.inline p' ).text(), wrapper.find( '.notice.notice-error.notice-alt.inline p' ).text() ] ).toEqual( [ 'Click Save Menu to make pending menu items public.', 'There are some invalid menu items. Please check or delete them.' ] );
} );

test( 'create: the add-new screen, Create Menu, its description, no list, Cancel', async () => {
	const wrapper = await mountMenus( addNewData() );
	expect( [
		wrapper.find( '#menu-name' ).element.value,
		wrapper.find( '#menu-name' ).attributes( 'aria-describedby' ),
		wrapper.find( 'p#menu-name-desc' ).text(),
		wrapper.find( '#save_menu_header' ).element.value,
		wrapper.find( '#menu-to-edit' ).exists(),
		wrapper.find( '.drag-instructions' ).exists(),
		wrapper.find( '#nav-menu-bulk-actions-top' ).exists(),
		wrapper.find( '.cancel-action a.submitcancel.cancellation.menu-cancel' ).text(),
		wrapper.find( '.cancel-action a' ).attributes( 'href' ),
		wrapper.find( '.menu-delete' ).exists(),
		wrapper.find( '#menu-settings-column' ).classes( 'metabox-holder-disabled' ),
	] ).toEqual( [ '', 'menu-name-desc', 'Give your menu a name, then click Create Menu.', 'Create Menu', false, false, false, 'Cancel', '/wp-admin/nav-menus.php', false, true ] );
} );

test( 'create: the first menu has no Cancel and no Delete Menu', async () => {
	const wrapper = await mountMenus( addNewData( { menus: [], menu: { ...addNewData().menu, footer: null } } ) );
	expect( [ wrapper.find( '.cancel-action' ).exists(), wrapper.find( '.delete-action' ).exists(), wrapper.find( '#save_menu_footer' ).exists() ] ).toEqual( [ false, false, true ] );
} );

test( 'name check: an empty name marks the row form-invalid after 500 ms, a name clears it', async () => {
	jest.useFakeTimers( { doNotFake: [ 'nextTick', 'queueMicrotask', 'setImmediate' ] } );
	const wrapper = await mountMenus();
	await wrapper.find( '#menu-name' ).setValue( '   ' );
	jest.advanceTimersByTime( 499 );
	await settle();
	const before = nameRow( wrapper ).classes( 'form-invalid' );
	jest.advanceTimersByTime( 1 );
	await settle();
	const after = nameRow( wrapper ).classes( 'form-invalid' );
	await wrapper.find( '#menu-name' ).setValue( 'Main' );
	jest.advanceTimersByTime( 500 );
	await settle();
	expect( [ before, after, nameRow( wrapper ).classes( 'form-invalid' ) ] ).toEqual( [ false, true, false ] );
} );

test( 'name check: Save with an empty name is blocked and marks the row, nothing is posted', async () => {
	const wrapper = await mountMenus( addNewData() );
	await clickSave( wrapper );
	await settle();
	expect( [ api.calls, nameRow( wrapper ).classes( 'form-invalid' ) ] ).toEqual( [ [], true ] );
} );

test( 'leave warning: a change sets the classic warning, the add-new screen sets none', async () => {
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	const before = record.leave.filter( ( message ) => message !== null ).length;
	await wrapper.find( '#edit-menu-item-title-11' ).setValue( 'Start' );
	const other = host();
	const added = await mountMenus( addNewData(), other );
	await added.find( '#menu-name' ).setValue( 'New' );
	expect( [ before, record.leave.at( -1 ), record.dirty.at( -1 ), other.leave.filter( ( message ) => message !== null ) ] ).toEqual( [ 0, LABELS.unsavedChanges, true, [] ] );
} );

test( 'leave warning: leaving the document asks too (beforeunload)', async () => {
	const wrapper = await mountMenus();
	await wrapper.find( '#auto-add-pages' ).setValue( true );
	const event = new Event( 'beforeunload', { cancelable: true } );
	window.dispatchEvent( event );
	expect( event.defaultPrevented ).toBe( true );
} );

test( 'delete confirm: classic\'s question; dismissed, nothing is sent', async () => {
	const confirm = jest.spyOn( window, 'confirm' ).mockReturnValue( false );
	const wrapper = await mountMenus();
	const link = wrapper.find( '.delete-action a.submitdelete.deletion.menu-delete' );
	await link.trigger( 'click' );
	await settle();
	expect( [ link.text(), confirm.mock.calls, api.calls ] ).toEqual( [ 'Delete Menu', [ [ LABELS.deleteMenuConfirm ] ], [] ] );
} );

test( 'delete confirm: accepted, DELETE the menu, then the menu WordPress shows next opens in its place', async () => {
	jest.spyOn( window, 'confirm' ).mockReturnValue( true );
	const next = menusData( { menus: [ { id: 6, name: 'Footer links', truncated: 'Footer links', locations: [], moreLocations: false } ], selection: { menuId: 6, addNew: false, oneLocationNoMenus: false, locationsTab: false, recentlyEdited: 6 }, menu: editor( { id: 6, name: 'Footer links', items: [] } ) } );
	api.respondWith( async () => ( { notices: [ { type: 'success', markup: 'The menu has been successfully deleted.' } ], page: next } ) );
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await wrapper.find( '#auto-add-pages' ).setValue( true );
	await wrapper.find( '.menu-delete' ).trigger( 'click' );
	await settle();
	expect( [ api.calls.map( ( call ) => [ call.method, call.route ] ), record.leave.at( -1 ), record.navigated ] ).toEqual( [
		[ [ 'DELETE', 'wp-admin/v1/nav-menus/5' ] ],
		null,
		[ [ '/wp-admin/nav-menus.php?menu=6', { replace: true } ] ],
	] );
} );

test( 'delete confirm: the last menu deleted, the answer\'s redirect is followed', async () => {
	jest.spyOn( window, 'confirm' ).mockReturnValue( true );
	api.respondWith( async () => ( { notices: [ { type: 'success', markup: 'The menu has been successfully deleted.' } ], redirect: 'nav-menus.php?action=edit&menu=0' } ) );
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await wrapper.find( '.menu-delete' ).trigger( 'click' );
	await settle();
	expect( record.followed ).toEqual( [ [ { notices: [ { type: 'success', markup: 'The menu has been successfully deleted.' } ], redirect: 'nav-menus.php?action=edit&menu=0' }, { replace: true } ] ] );
} );

test( 'delete confirm: a failed answer is said and the menu stays, with its warning', async () => {
	jest.spyOn( window, 'confirm' ).mockReturnValue( true );
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.' );
	} );
	const record = host();
	const wrapper = await mountMenus( menusData(), record );
	await wrapper.find( '#edit-menu-item-title-11' ).setValue( 'Changed' );
	await wrapper.find( '.menu-delete' ).trigger( 'click' );
	await settle();
	expect( [ record.notices.map( ( notice ) => notice.message ), wrapper.findAll( '#menu-to-edit > li' ).length, record.leave.at( -1 ), record.navigated ] ).toEqual( [ [ 'Fixture failure.' ], 4, LABELS.unsavedChanges, [] ] );
} );
