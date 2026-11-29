/** @jest-environment jsdom */
// A menu item as Walker_Nav_Menu_Edit prints it and nav-menu.js runs it (M6, M7, M12, M16): its
// classes and handle, the settings toggle with the snapshot Cancel restores, the live title with
// "(no label)", the fields with their `.field-<column>` hidden per Screen Options, Original, the
// hidden `menu-item-data-*` fields, Remove (no question, children up one level,
// `menu-removing-item`, "Menu item removed"), the plugin fields through LegacyHtml with the note,
// and the pending and invalid states.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { LABELS, clickSave, editor, item, itemOf, loadContracts, menusData, mountMenus, openItem, pageItem, settle, shownItems } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.jQuery;
	delete window.__ran;
	delete window.__fixtureField;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'the item: classic ids and classes, its handle, its type', async () => {
	const wrapper = await mountMenus();
	const li = itemOf( wrapper, 13 );
	const checkbox = li.find( 'label.item-title[for="menu-item-checkbox-13"] input#menu-item-checkbox-13.menu-item-checkbox' );
	expect( [
		li.classes(),
		checkbox.attributes( 'data-menu-item-id' ),
		checkbox.attributes( 'disabled' ),
		li.find( '.menu-item-bar .menu-item-handle .menu-item-title' ).text(),
		li.find( '.is-submenu' ).text(),
		li.find( '.is-submenu' ).isVisible(),
		itemOf( wrapper, 11 ).find( '.is-submenu' ).isVisible(),
		li.find( '.item-controls .item-type' ).text(),
		li.find( 'a.item-edit#edit-13' ).attributes( 'aria-label' ),
		li.find( 'a.item-edit .screen-reader-text' ).text(),
		li.find( 'div.menu-item-settings.wp-clearfix#menu-item-settings-13' ).exists(),
		li.find( 'ul.menu-item-transport' ).exists(),
		shownItems( wrapper ),
	] ).toEqual( [
		[ 'menu-item', 'menu-item-depth-1', 'menu-item-custom', 'menu-item-edit-inactive' ],
		'13',
		'',
		'Team',
		'sub item',
		true,
		false,
		'Custom Link',
		'Edit Team (Custom Link, sub-item 1 of 1 under About)',
		'Edit',
		true,
		true,
		[ [ 11, 0 ], [ 12, 0 ], [ 13, 1 ], [ 14, 0 ] ],
	] );
} );

test( 'settings: the edit link toggles the settings', async () => {
	const wrapper = await mountMenus();
	await openItem( wrapper, 12 );
	const open = itemOf( wrapper, 12 ).classes();
	await openItem( wrapper, 12 );
	expect( [ open, itemOf( wrapper, 12 ).classes() ] ).toEqual( [ expect.arrayContaining( [ 'menu-item-edit-active' ] ), expect.arrayContaining( [ 'menu-item-edit-inactive' ] ) ] );
} );

test( 'settings: the fields of a custom link, with their classic ids, names and values', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ item( 21, { title: 'Docs', label: 'Docs', url: 'https://example.org/docs', attrTitle: 'The docs', target: '_blank', classes: 'a b', xfn: 'me', description: 'About the docs' } ) ] } ) } ) );
	const settings = wrapper.find( '#menu-item-settings-21' );
	const value = ( selector ) => settings.find( selector ).element.value;
	expect( [
		settings.find( 'p.field-url label' ).text(),
		value( 'input#edit-menu-item-url-21[name="menu-item-url[21]"].widefat.code.edit-menu-item-url' ),
		value( 'input#edit-menu-item-title-21[name="menu-item-title[21]"].widefat.edit-menu-item-title' ),
		value( 'p.field-title-attribute.field-attr-title input#edit-menu-item-attr-title-21[name="menu-item-attr-title[21]"]' ),
		settings.find( 'p.field-link-target input#edit-menu-item-target-21[name="menu-item-target[21]"][value="_blank"]' ).element.checked,
		settings.find( 'p.field-link-target label' ).text(),
		value( 'p.field-css-classes input#edit-menu-item-classes-21[name="menu-item-classes[21]"]' ),
		value( 'p.field-xfn input#edit-menu-item-xfn-21[name="menu-item-xfn[21]"]' ),
		value( 'p.field-description textarea#edit-menu-item-description-21[name="menu-item-description[21]"]' ),
		settings.find( 'p.field-description span.description' ).text(),
		settings.find( '.link-to-original' ).exists(),
	] ).toEqual( [ 'URL', 'https://example.org/docs', 'Docs', 'The docs', true, 'Open link in a new tab', 'a b', 'me', 'About the docs', LABELS.descriptionHelp, false ] );
} );

test( 'settings: a page has no URL field and links to its original', async () => {
	const wrapper = await mountMenus();
	const settings = wrapper.find( '#menu-item-settings-12' );
	const original = settings.find( '.menu-item-actions.description-wide.submitbox p.link-to-original' );
	expect( [ settings.find( '.field-url' ).exists(), original.text(), original.find( 'a' ).attributes( 'href' ), original.find( 'a' ).text() ] ).toEqual( [ false, 'Original: About', 'http://localhost:8931/about/', 'About' ] );
} );

test( 'settings: the hidden menu-item-data fields hold the item, its live parent and position', async () => {
	const wrapper = await mountMenus();
	const settings = wrapper.find( '#menu-item-settings-13' );
	const hidden = ( name ) => settings.find( `input.menu-item-data-${ name }[type="hidden"]` );
	expect( [
		[ 'db-id', 'object-id', 'object', 'parent-id', 'position', 'type' ].map( ( name ) => hidden( name ).element.value ),
		hidden( 'db-id' ).attributes( 'name' ),
		hidden( 'parent-id' ).attributes( 'name' ),
	] ).toEqual( [ [ '13', '13', 'custom', '12', '3', 'custom' ], 'menu-item-db-id[13]', 'menu-item-parent-id[13]' ] );
} );

test( 'settings: the advanced fields hidden by Screen Options carry hidden-field', async () => {
	const wrapper = await mountMenus();
	const settings = wrapper.find( '#menu-item-settings-11' );
	const hidden = [ 'field-link-target', 'field-title-attribute', 'field-css-classes', 'field-xfn', 'field-description' ].map( ( name ) => settings.find( '.' + name ).classes( 'hidden-field' ) );
	expect( [ hidden, settings.find( '.field-url' ).classes( 'hidden-field' ) ] ).toEqual( [ [ true, true, true, true, true ], false ] );
} );

test( 'settings: the live title follows the label, "(no label)" with no-title when empty', async () => {
	const wrapper = await mountMenus();
	const title = () => itemOf( wrapper, 11 ).find( '.menu-item-title' );
	await wrapper.find( '#edit-menu-item-title-11' ).setValue( 'Start' );
	const typed = [ title().text(), title().classes( 'no-title' ) ];
	await wrapper.find( '#edit-menu-item-title-11' ).setValue( '' );
	expect( [ typed, [ title().text(), title().classes( 'no-title' ) ] ] ).toEqual( [ [ 'Start', false ], [ '(no label)', true ] ] );
} );

test( 'settings: Cancel restores what the settings held when first opened, and closes them', async () => {
	const wrapper = await mountMenus();
	await openItem( wrapper, 14 );
	await wrapper.find( '#edit-menu-item-title-14' ).setValue( 'News' );
	await wrapper.find( '#edit-menu-item-url-14' ).setValue( 'https://example.org/news' );
	await wrapper.find( '#edit-menu-item-xfn-14' ).setValue( 'friend' );
	await wrapper.find( '#cancel-14' ).trigger( 'click' );
	expect( [
		wrapper.find( '#edit-menu-item-title-14' ).element.value,
		wrapper.find( '#edit-menu-item-url-14' ).element.value,
		wrapper.find( '#edit-menu-item-xfn-14' ).element.value,
		itemOf( wrapper, 14 ).find( '.menu-item-title' ).text(),
		itemOf( wrapper, 14 ).classes( 'menu-item-edit-inactive' ),
		wrapper.find( '#cancel-14' ).classes(),
	] ).toEqual( [ 'Blog', 'https://example.org/14', '', 'Blog', true, [ 'item-cancel', 'submitcancel', 'hide-if-no-js' ] ] );
} );

test( 'settings: every field is saved', async () => {
	api.respondWith( async () => ( { notices: [], page: menusData() } ) );
	const wrapper = await mountMenus();
	await openItem( wrapper, 14 );
	await wrapper.find( '#edit-menu-item-title-14' ).setValue( 'News' );
	await wrapper.find( '#edit-menu-item-url-14' ).setValue( 'https://example.org/news' );
	await wrapper.find( '#edit-menu-item-attr-title-14' ).setValue( 'Latest' );
	await wrapper.find( '#edit-menu-item-target-14' ).setValue( true );
	await wrapper.find( '#edit-menu-item-classes-14' ).setValue( 'news big' );
	await wrapper.find( '#edit-menu-item-xfn-14' ).setValue( 'friend' );
	await wrapper.find( '#edit-menu-item-description-14' ).setValue( 'What is new' );
	await clickSave( wrapper );
	await settle();
	expect( api.calls[ 0 ].payload.items[ 3 ] ).toEqual( { id: 14, objectId: 14, object: 'custom', type: 'custom', parentId: 0, position: 4, title: 'News', url: 'https://example.org/news', attrTitle: 'Latest', target: '_blank', classes: 'news big', xfn: 'friend', description: 'What is new' } );
} );

test( 'settings: unchecking Open link in a new tab sends no target', async () => {
	api.respondWith( async () => ( { notices: [], page: menusData() } ) );
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ item( 21, { target: '_blank' } ) ] } ) } ) );
	await wrapper.find( '#edit-menu-item-target-21' ).setValue( false );
	await clickSave( wrapper );
	await settle();
	expect( api.calls[ 0 ].payload.items[ 0 ].target ).toBe( '' );
} );

test( 'remove: no question; the item goes, its children move up one level, it is spoken', async () => {
	const confirm = jest.spyOn( window, 'confirm' );
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ item( 1 ), item( 2, { depth: 1 } ), item( 3, { depth: 2 } ), item( 4, { depth: 1 } ), item( 5 ) ] } ) } ) );
	const remove = wrapper.find( '#menu-item-settings-2 a.item-delete.submitdelete.deletion#delete-2' );
	const text = remove.text();
	await remove.trigger( 'click' );
	await settle();
	expect( [ text, confirm.mock.calls.length, shownItems( wrapper ), wrapper.record.spoken, wrapper.find( '#menu-item-settings-3 .menu-item-data-parent-id' ).element.value ] ).toEqual( [
		'Remove', 0, [ [ 1, 0 ], [ 3, 1 ], [ 4, 1 ], [ 5, 0 ] ], [ LABELS.itemRemoved ], '1',
	] );
} );

test( 'remove: menu-removing-item is triggered through jQuery with the item before it goes', async () => {
	const seen = [];
	const fakeQuery = ( target ) => ( {
		target,
		trigger: ( type, args ) => seen.push( [ type, args.map( ( arg ) => [ arg.target.id, arg.target.isConnected ] ) ] ),
	} );
	window.jQuery = fakeQuery;
	const wrapper = await mountMenus();
	await wrapper.find( '#delete-14' ).trigger( 'click' );
	await settle();
	expect( seen ).toEqual( [ [ 'menu-removing-item', [ [ 'menu-item-14', true ] ] ] ] );
} );

test( 'remove: applied on Save, the list sent without the item', async () => {
	api.respondWith( async () => ( { notices: [], page: menusData() } ) );
	const wrapper = await mountMenus();
	await wrapper.find( '#delete-12' ).trigger( 'click' );
	await settle();
	const before = api.calls.length;
	await clickSave( wrapper );
	await settle();
	expect( [ before, api.calls[ 0 ].payload.items.map( ( entry ) => [ entry.id, entry.parentId ] ) ] ).toEqual( [ 0, [ [ 11, 0 ], [ 13, 0 ], [ 14, 0 ] ] ] );
} );

test( 'remove: the last item gone, the drag text and bulk bars hide, the instructions show', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ item( 1 ) ] } ) } ) );
	await wrapper.find( '#delete-1' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.find( '.drag-instructions' ).isVisible(), wrapper.find( '#nav-menu-bulk-actions-bottom' ).isVisible(), wrapper.find( '#menu-instructions' ).classes( 'menu-instructions-inactive' ) ] ).toEqual( [ false, false, false ] );
} );

test( 'custom fields: the plugin\'s fields with their script and the note, the names text', async () => {
	const fields = '<p class="detached-fixture-item-field field-detached-fixture">Fixture field <input name="detached_fixture[21]"><script>window.__fixtureField = (window.__fixtureField||0)+1;</script></p>';
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ item( 21, { label: '<img src=x onerror="window.__ran=1">', title: '<img src=x onerror="window.__ran=1">', typeLabel: '<b>Type</b>', customFieldsHtml: fields } ) ] } ) } ) );
	await settle();
	const settings = wrapper.find( '#menu-item-settings-21' );
	expect( [
		settings.find( '.detached-fixture-item-field input' ).exists(),
		window.__fixtureField,
		settings.find( '.wp-admin-plugin-note' ).text(),
		itemOf( wrapper, 21 ).find( '.menu-item-title' ).text(),
		itemOf( wrapper, 21 ).find( '.item-type' ).text(),
		itemOf( wrapper, 21 ).find( '.menu-item-handle img' ).exists(),
		window.__ran,
	] ).toEqual( [ true, 1, 'This screen does not save the fields plugins add to this form.', '<img src=x onerror="window.__ran=1">', '<b>Type</b>', false, undefined ] );
} );

test( 'custom fields: a plugin column hidden by Screen Options hides its field-<key> in the plugin fields', async () => {
	const fields = '<p class="field-detached-fixture">Fixture field</p>';
	const options = { ...menusData().screenOptions, columns: [ ...menusData().screenOptions.columns, { key: 'detached-fixture', label: 'Fixture property', hidden: true } ] };
	const wrapper = await mountMenus( menusData( { screenOptions: options, menu: editor( { items: [ item( 21, { customFieldsHtml: fields } ) ] } ) } ) );
	await settle();
	const hidden = wrapper.find( '#menu-item-settings-21 .field-detached-fixture' ).classes( 'hidden-field' );
	const change = wrapper.record.options.at( -1 ).onChange;
	await change( 'hide-column', { key: 'detached-fixture', hidden: false } );
	await settle();
	expect( [ hidden, wrapper.find( '#menu-item-settings-21 .field-detached-fixture' ).classes( 'hidden-field' ) ] ).toEqual( [ true, false ] );
} );

test( 'custom fields: none without the hook, no note', async () => {
	const wrapper = await mountMenus();
	expect( wrapper.find( '.wp-admin-plugin-note' ).exists() ).toBe( false );
} );

test( 'pending: the "(Pending)" title and class, the pending notice', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { pendingNotice: 'Click Save Menu to make pending menu items public.', items: [ pageItem( 31, 2, { pending: true, label: 'About (Pending)' } ) ] } ) } ) );
	expect( [ itemOf( wrapper, 31 ).classes( 'pending' ), itemOf( wrapper, 31 ).find( '.menu-item-title' ).text(), wrapper.find( '.notice-info.inline p' ).text() ] ).toEqual( [ true, 'About (Pending)', 'Click Save Menu to make pending menu items public.' ] );
} );

test( 'pending: Save sends the item, which WordPress publishes', async () => {
	api.respondWith( async () => ( { notices: [], page: menusData() } ) );
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ pageItem( 31, 2, { pending: true, label: 'About (Pending)' } ) ] } ) } ) );
	await clickSave( wrapper );
	await settle();
	expect( api.calls[ 0 ].payload.items.map( ( entry ) => [ entry.id, entry.title ] ) ).toEqual( [ [ 31, 'About' ] ] );
} );

test( 'invalid: the "(Invalid)" title and class', async () => {
	const wrapper = await mountMenus( menusData( { menu: editor( { items: [ pageItem( 32, 999, { invalid: true, label: 'Gone (Invalid)', originalTitle: null, originalUrl: null } ) ] } ) } ) );
	expect( [ itemOf( wrapper, 32 ).classes( 'menu-item-invalid' ), itemOf( wrapper, 32 ).classes( 'pending' ), itemOf( wrapper, 32 ).find( '.menu-item-title' ).text() ] ).toEqual( [ true, false, 'Gone (Invalid)' ] );
} );

test( 'added items (Task 6\'s boxes): appended, menu-item-added triggered with the li', async () => {
	const seen = [];
	window.jQuery = ( target ) => ( { target, trigger: ( type, args ) => seen.push( [ type, args.map( ( arg ) => arg.target?.id ) ] ) } );
	const wrapper = await mountMenus();
	const page = wrapper.findComponent( { name: 'NavMenus' } );
	await page.vm.addItems( [ item( 41, { pending: true } ) ] );
	await settle();
	expect( [ shownItems( wrapper ).map( ( [ id ] ) => id ), seen, wrapper.record.spoken ] ).toEqual( [ [ 11, 12, 13, 14, 41 ], [ [ 'menu-item-added', [ 'menu-item-41' ] ] ], [ LABELS.itemAdded ] ] );
} );

test( 'after a save shows the answer\'s page, the edit link, the live title and Cancel act on the item shown', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', markup: '<strong>Main</strong> has been updated.' } ], page: menusData() } ) );
	const wrapper = await mountMenus();
	await clickSave( wrapper );
	await settle();
	await openItem( wrapper, 14 );
	const opened = itemOf( wrapper, 14 ).classes( 'menu-item-edit-active' );
	await wrapper.find( '#edit-menu-item-title-14' ).setValue( 'News' );
	const title = itemOf( wrapper, 14 ).find( '.menu-item-title' ).text();
	await wrapper.find( '#cancel-14' ).trigger( 'click' );
	expect( [ opened, title, itemOf( wrapper, 14 ).classes( 'menu-item-edit-active' ), itemOf( wrapper, 14 ).find( '.menu-item-title' ).text() ] ).toEqual( [ true, 'News', false, 'Blog' ] );
} );
