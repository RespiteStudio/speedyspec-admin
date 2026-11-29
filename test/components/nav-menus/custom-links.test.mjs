/** @jest-environment jsdom */
// The Custom Links box (A6), as wp_nav_menu_item_link_meta_box() prints it and nav-menu.js runs
// it: the validation pattern of addCustomLink(), "Please provide a valid link." shown and spoken
// assertively with the URL marked, a key in the fields clearing the error, Enter submitting, and
// after an add the fields reset.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { validLink } from '../../../site/components/core/nav-menus/custom-links.js';
import { BOXES, item, loadContracts, menusData, mountMenus, settle, shownItems } from './data.mjs';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
} );

const mount = () => mountMenus( menusData( { metaBoxes: BOXES() } ) );
const error = ( wrapper ) => wrapper.find( '#custom-url-error' );

test( 'validLink: nav-menu.js\'s pattern on the trimmed URL', () => {
	expect( [ 'https://example.org', '//example.org', '/docs/', '?p=1', '#top', 'mailto:me@example.org', '  https://example.org  ', 'example.org', 'https://', '' ].map( validLink ) ).toEqual( [ true, true, true, true, true, true, true, false, false, false ] );
} );

test( 'the classic markup: URL with its placeholder and hidden error, Link Text, Add to Menu', async () => {
	const wrapper = await mount();
	const box = wrapper.find( '#add-custom-links-content .inside #customlinkdiv.customlinkdiv' );
	expect( [
		box.find( 'input[type="hidden"][value="custom"]' ).attributes( 'name' ),
		box.find( '#menu-item-url-wrap label[for="custom-menu-item-url"]' ).text(),
		box.find( '#custom-menu-item-url.code.menu-item-textbox.form-required' ).attributes( 'placeholder' ),
		error( wrapper ).text(),
		error( wrapper ).element.style.display,
		box.find( '#menu-item-name-wrap label[for="custom-menu-item-name"]' ).text(),
		box.find( 'p.button-controls.button-controls-customlinkdiv input#submit-customlinkdiv.submit-add-to-menu' ).attributes( 'name' ),
	] ).toEqual( [ 'menu-item[-1][menu-item-type]', 'URL', 'https://', 'Please provide a valid link.', 'none', 'Link Text', 'add-custom-menu-item' ] );
} );

test( 'an invalid URL shows and speaks the error, marks the URL, and adds nothing; a key clears it', async () => {
	const wrapper = await mount();
	await wrapper.find( '#custom-menu-item-url' ).setValue( 'example.org' );
	await wrapper.find( '#submit-customlinkdiv' ).trigger( 'click' );
	await settle();
	const url = wrapper.find( '#custom-menu-item-url' );
	const shown = [ error( wrapper ).element.style.display, url.classes( 'form-invalid' ), url.attributes( 'aria-invalid' ), url.attributes( 'aria-describedby' ), wrapper.find( '#customlinkdiv' ).classes( 'form-invalid' ), wrapper.find( '#menu-item-url-wrap' ).classes( 'has-error' ), wrapper.record.spoken, api.calls.length ];
	await url.trigger( 'keypress', { key: 'a', keyCode: 65 } );
	expect( [ shown, error( wrapper ).element.style.display, url.attributes( 'aria-invalid' ) ?? null, wrapper.find( '#customlinkdiv' ).classes( 'form-invalid' ) ] ).toEqual( [
		[ '', true, 'true', 'custom-url-error', true, true, [ [ 'Please provide a valid link.', 'assertive' ] ], 0 ],
		'none',
		null,
		false,
	] );
} );

test( 'a valid link is added as Custom Link through Enter; the fields reset', async () => {
	api.respondWith( async () => ( { items: [ item( 81, { title: 'Docs', label: 'Docs', url: 'https://example.org/docs', pending: true } ) ] } ) );
	const wrapper = await mount();
	await wrapper.find( '#custom-menu-item-url' ).setValue( ' https://example.org/docs ' );
	await wrapper.find( '#custom-menu-item-name' ).setValue( 'Docs' );
	await wrapper.find( '#custom-menu-item-name' ).trigger( 'keypress', { key: 'Enter', keyCode: 13 } );
	await settle();
	expect( [
		api.calls.map( ( call ) => [ call.route, call.payload ] ),
		shownItems( wrapper ).at( -1 )[ 0 ],
		wrapper.find( '#menu-item-81 .item-type' ).text(),
		wrapper.find( '#custom-menu-item-url' ).element.value,
		wrapper.find( '#custom-menu-item-name' ).element.value,
		wrapper.find( '.customlinkdiv .spinner' ).classes( 'is-active' ),
	] ).toEqual( [
		[ [ 'wp-admin/v1/nav-menus/items', { menu: 5, items: [ { type: 'custom', url: 'https://example.org/docs', title: 'Docs' } ] } ] ],
		81,
		'Custom Link',
		'',
		'',
		false,
	] );
} );

test( 'a key leaves the URL row\'s has-error; the next click drops it (attachMenuEditListeners())', async () => {
	const wrapper = await mount();
	const row = () => wrapper.find( '#menu-item-url-wrap' ).classes( 'has-error' );
	await wrapper.find( '#custom-menu-item-url' ).setValue( 'example.org' );
	await wrapper.find( '#submit-customlinkdiv' ).trigger( 'click' );
	await settle();
	const invalid = row();
	await wrapper.find( '#custom-menu-item-url' ).trigger( 'keypress', { key: 'a', keyCode: 65 } );
	const typed = row();
	api.respondWith( async () => ( { items: [] } ) );
	await wrapper.find( '#custom-menu-item-url' ).setValue( 'https://example.org/next' );
	await wrapper.find( '#submit-customlinkdiv' ).trigger( 'click' );
	await settle();
	expect( [ invalid, typed, row() ] ).toEqual( [ true, true, false ] );
} );

test( 'each Add to Menu click marks the menu changed, an invalid link too; a failed add keeps the fields', async () => {
	const record = ( await import( './data.mjs' ) ).host();
	const wrapper = await mountMenus( menusData( { metaBoxes: BOXES() } ), record );
	await wrapper.find( '#custom-menu-item-url' ).setValue( 'example.org' );
	await wrapper.find( '#submit-customlinkdiv' ).trigger( 'click' );
	await settle();
	const invalid = record.dirty.at( -1 ) ?? false;
	api.respondWith( async () => {
		throw Object.assign( new Error( 'Fixture failure.' ), { status: 500, code: 'fixture_failure' } );
	} );
	await wrapper.find( '#custom-menu-item-url' ).setValue( 'https://example.org/kept' );
	await wrapper.find( '#custom-menu-item-name' ).setValue( 'Kept' );
	await wrapper.find( '#submit-customlinkdiv' ).trigger( 'click' );
	await settle();
	expect( [ invalid, record.notices.map( ( notice ) => notice.message ), wrapper.find( '#custom-menu-item-url' ).element.value, wrapper.find( '#custom-menu-item-name' ).element.value, wrapper.find( '.customlinkdiv .spinner' ).classes( 'is-active' ), shownItems( wrapper ).length ] ).toEqual( [ true, [ 'Fixture failure.' ], 'https://example.org/kept', 'Kept', false, 4 ] );
} );
