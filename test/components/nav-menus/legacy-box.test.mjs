/** @jest-environment jsdom */
// A plugin's Add menu items box (A7): its captured markup through kit/LegacyHtml, and the Adapter
// nav-menus/legacy-box.js: legacyBoxItems() reads the checked `.menu-item-checkbox` entries'
// `menu-item[n][…]` inputs as the add route's items (as addSelectedToMenu() and getItemData() do),
// and a click on the box's `.submit-add-to-menu` posts them, with the box's spinner, then unchecks.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { legacyBoxItems } from '../../../site/components/core/nav-menus/legacy-box.js';
import { BOXES, item, loadContracts, menusData, mountMenus, settle, shownItems } from './data.mjs';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.__fixtureBoxRan;
	jest.restoreAllMocks();
	resetContracts();
} );

const entry = ( key, url, top = false ) => `
	<li>
		<label class="menu-item-title"><input type="checkbox" class="menu-item-checkbox${ top ? ' add-to-top' : '' }" name="menu-item[${ key }][menu-item-object-id]" value="${ key }"> Link ${ key }</label>
		<input type="hidden" class="menu-item-type" name="menu-item[${ key }][menu-item-type]" value="custom">
		<input type="hidden" class="menu-item-title" name="menu-item[${ key }][menu-item-title]" value="Link ${ key }">
		<input type="hidden" class="menu-item-url" name="menu-item[${ key }][menu-item-url]" value="${ url }">
		<input type="hidden" name="menu-item[${ key }][menu-item-parent-id]" value="0">
	</li>`;

const FIXTURE = `<div id="detached-fixture-links" class="posttypediv"><div class="tabs-panel tabs-panel-active"><ul class="categorychecklist form-no-clear">${ entry( -99, 'https://example.org/fixture' ) }${ entry( -98, 'https://example.org/other' ) }</ul></div>
	<p class="button-controls wp-clearfix"><span class="add-to-menu"><input type="submit" class="button submit-add-to-menu right" value="Add to Menu" id="submit-detached-fixture-links"><span class="spinner"></span></span></p></div>
	<script>window.__fixtureBoxRan = ( window.__fixtureBoxRan || 0 ) + 1;</script>`;

const withLegacy = ( html = FIXTURE ) => menusData( { metaBoxes: [ ...BOXES(), { id: 'detached-fixture-box', title: 'Fixture Links', kind: 'legacy', open: false, hidden: false, html } ] } );

test( 'legacyBoxItems: the checked entries\' fields as the add route takes them, within the box\'s active tab', () => {
	const box = document.createElement( 'div' );
	box.innerHTML = FIXTURE;
	box.querySelector( 'input[value="-98"]' ).checked = true;
	const tabbed = document.createElement( 'div' );
	tabbed.innerHTML = `<div class="tabs-panel tabs-panel-inactive"><ul class="categorychecklist">${ entry( -1, 'https://a.example' ) }</ul></div><div class="tabs-panel tabs-panel-active"><ul class="categorychecklist">${ entry( -2, 'https://b.example', true ) }</ul></div>`;
	tabbed.querySelectorAll( 'input.menu-item-checkbox' ).forEach( ( input ) => {
		input.checked = true;
	} );
	expect( [ legacyBoxItems( box ), legacyBoxItems( tabbed ).map( ( found ) => found.url ), legacyBoxItems( document.createElement( 'div' ) ) ] ).toEqual( [
		[ { id: 0, objectId: -98, object: '', parentId: 0, position: 0, type: 'custom', title: 'Link -98', url: 'https://example.org/other', description: '', attrTitle: '', target: '', classes: '', xfn: '', top: false } ],
		[ 'https://b.example' ],
		[],
	] );
} );

test( 'the plugin box shows its markup in the accordion, its script runs', async () => {
	const wrapper = await mountMenus( withLegacy() );
	await settle();
	const section = wrapper.find( 'li.accordion-section#detached-fixture-box' );
	expect( [ section.find( '.accordion-title' ).text(), section.find( '.inside #detached-fixture-links' ).exists(), window.__fixtureBoxRan ] ).toEqual( [ 'Fixture Links', true, 1 ] );
} );

test( 'its Add to Menu posts the checked entries through the native route, with the spinner, then unchecks', async () => {
	let answer;
	api.respondWith( () => new Promise( ( resolve ) => {
		answer = resolve;
	} ) );
	const wrapper = await mountMenus( withLegacy() );
	await settle();
	const box = wrapper.find( '#detached-fixture-links' ).element;
	box.querySelector( 'input[value="-99"]' ).checked = true;
	box.querySelector( '#submit-detached-fixture-links' ).dispatchEvent( new MouseEvent( 'click', { bubbles: true, cancelable: true } ) );
	await settle();
	const during = box.querySelector( '.spinner' ).classList.contains( 'is-active' );
	answer( { items: [ item( 91, { title: 'Link -99', label: 'Link -99', url: 'https://example.org/fixture', pending: true } ) ] } );
	await settle();
	expect( [
		during,
		api.calls.map( ( call ) => [ call.route, call.payload.menu, call.payload.items.map( ( found ) => [ found.objectId, found.type, found.url ] ) ] ),
		shownItems( wrapper ).at( -1 )[ 0 ],
		box.querySelector( 'input[value="-99"]' ).checked,
		box.querySelector( '.spinner' ).classList.contains( 'is-active' ),
	] ).toEqual( [ true, [ [ 'wp-admin/v1/nav-menus/items', 5, [ [ -99, 'custom', 'https://example.org/fixture' ] ] ] ], 91, false, false ] );
} );

test( 'nothing checked posts nothing', async () => {
	const wrapper = await mountMenus( withLegacy() );
	await settle();
	wrapper.find( '#submit-detached-fixture-links' ).element.dispatchEvent( new MouseEvent( 'click', { bubbles: true, cancelable: true } ) );
	await settle();
	expect( api.calls ).toEqual( [] );
} );

test( 'legacyBoxItems: as addSelectedToMenu() finds them: nothing without an active tab; only `.categorychecklist li` entries; one item per `n`', () => {
	const untabbed = document.createElement( 'div' );
	untabbed.innerHTML = `<ul class="categorychecklist">${ entry( -1, 'https://a.example' ) }</ul>`;
	const outside = document.createElement( 'div' );
	outside.innerHTML = `<div class="tabs-panel tabs-panel-active"><ul class="other">${ entry( -2, 'https://b.example' ) }</ul></div>`;
	const twice = document.createElement( 'div' );
	twice.innerHTML = `<div class="tabs-panel tabs-panel-active"><ul class="categorychecklist">${ entry( -3, 'https://c.example' ) }${ entry( -4, 'https://d.example' ) }${ entry( -3, 'https://e.example' ) }</ul></div>`;
	for ( const box of [ untabbed, outside, twice ] ) {
		box.querySelectorAll( 'input.menu-item-checkbox' ).forEach( ( input ) => {
			input.checked = true;
		} );
	}
	// menuItems[ n ] = …: the later entry's data, in the first one's place.
	expect( [ legacyBoxItems( untabbed ), legacyBoxItems( outside ), legacyBoxItems( twice ).map( ( found ) => found.url ) ] ).toEqual( [ [], [], [ 'https://e.example', 'https://d.example' ] ] );
} );

test( 'a box without an active tab adds nothing, as classic', async () => {
	const wrapper = await mountMenus( withLegacy( FIXTURE.replace( '<div class="tabs-panel tabs-panel-active">', '<div>' ) ) );
	await settle();
	const box = wrapper.find( '#detached-fixture-links' ).element;
	box.querySelector( 'input[value="-99"]' ).checked = true;
	box.querySelector( '#submit-detached-fixture-links' ).dispatchEvent( new MouseEvent( 'click', { bubbles: true, cancelable: true } ) );
	await settle();
	expect( api.calls ).toEqual( [] );
} );
