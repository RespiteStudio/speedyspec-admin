/** @jest-environment jsdom */
// The functional core of the Widgets page (W6): the sidebars' lists and what add, move and remove
// do to them; the template form made a new widget's (`__i__` and `%i%` inside tags only); the
// form's fields as jQuery's serializeArray() gives them.
import { expect, test } from '@jest/globals';
import { add, layoutOf, move, remove, sameLayout, serializeForm, sidebarOf, templateHtml } from '../../../site/components/core/widgets/layout.js';
import { widgetsData } from './data.mjs';

const LAYOUT = Object.freeze( { wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2', 'text-2' ], 'sidebar-2': [] } );

test( 'layoutOf: the lists of the data\'s sidebars, in order', () => {
	expect( layoutOf( widgetsData().sidebars ) ).toEqual( { wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2', 'text-2' ] } );
	expect( layoutOf( null ) ).toEqual( {} );
} );

test( 'add: at the position, kept within the list, nowhere else; the given lists unchanged', () => {
	expect( [
		add( LAYOUT, 'sidebar-1', 1, 'text-4' )[ 'sidebar-1' ],
		add( LAYOUT, 'sidebar-1', 99, 'text-4' )[ 'sidebar-1' ],
		add( LAYOUT, 'sidebar-1', -1, 'text-4' )[ 'sidebar-1' ],
		add( LAYOUT, 'sidebar-2', 0, 'text-2' ),
		LAYOUT[ 'sidebar-1' ],
	] ).toEqual( [
		[ 'search-2', 'text-4', 'text-2' ],
		[ 'search-2', 'text-2', 'text-4' ],
		[ 'text-4', 'search-2', 'text-2' ],
		{ wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'search-2' ], 'sidebar-2': [ 'text-2' ] },
		[ 'search-2', 'text-2' ],
	] );
} );

test( 'move: within a sidebar (the position counted without the widget) and between sidebars', () => {
	expect( [
		move( LAYOUT, 'search-2', 'sidebar-1', 1 )[ 'sidebar-1' ],
		move( LAYOUT, 'text-2', 'wp_inactive_widgets', 0 ),
	] ).toEqual( [
		[ 'text-2', 'search-2' ],
		{ wp_inactive_widgets: [ 'text-2', 'text-3' ], 'sidebar-1': [ 'search-2' ], 'sidebar-2': [] },
	] );
} );

test( 'remove, sidebarOf, sameLayout', () => {
	expect( [
		remove( LAYOUT, 'search-2' ),
		sidebarOf( LAYOUT, 'text-3' ),
		sidebarOf( LAYOUT, 'nope' ),
		sameLayout( LAYOUT, { ...LAYOUT } ),
		sameLayout( LAYOUT, move( LAYOUT, 'search-2', 'sidebar-1', 1 ) ),
	] ).toEqual( [
		{ wp_inactive_widgets: [ 'text-3' ], 'sidebar-1': [ 'text-2' ], 'sidebar-2': [] },
		'wp_inactive_widgets',
		null,
		true,
		false,
	] );
} );

test( 'templateHtml: __i__ and %i% replaced inside tags, not in the text between them', () => {
	const html = '<label for="widget-text-__i__-title">Title __i__:</label><input id="widget-text-__i__-title" name="widget-text[__i__][title]" data-n="%i%">';
	expect( [ templateHtml( html, 5 ), templateHtml( null, 5 ) ] ).toEqual( [
		'<label for="widget-text-5-title">Title __i__:</label><input id="widget-text-5-title" name="widget-text[5][title]" data-n="5">',
		'',
	] );
} );

test( 'serializeForm: document order, checked boxes, selects and multiples, no buttons, files or disabled fields, \\r\\n', () => {
	document.body.innerHTML = `<form id="f">
		<input name="widget-x[2][title]" value="T">
		<input type="checkbox" name="widget-x[2][on]" value="1" checked>
		<input type="checkbox" name="widget-x[2][off]" value="1">
		<input type="radio" name="widget-x[2][r]" value="a">
		<input type="radio" name="widget-x[2][r]" value="b" checked>
		<select name="widget-x[2][one]"><option value="a">A</option><option value="b" selected>B</option></select>
		<select name="widget-x[2][many][]" multiple><option value="1" selected>1</option><option value="2">2</option><option value="3" selected>3</option><option value="4" selected disabled>4</option></select>
		<textarea name="widget-x[2][text]">a
b</textarea>
		<input name="widget-x[2][gone]" value="x" disabled>
		<fieldset disabled><input name="widget-x[2][inside]" value="y"></fieldset>
		<input type="submit" name="savewidget" value="Save">
		<input type="file" name="upload">
		<button name="b" value="c">B</button>
		<input value="no name">
		<input type="hidden" name="widget-id" value="x-2">
	</form>`;
	expect( serializeForm( document.getElementById( 'f' ) ) ).toEqual( [
		[ 'widget-x[2][title]', 'T' ],
		[ 'widget-x[2][on]', '1' ],
		[ 'widget-x[2][r]', 'b' ],
		[ 'widget-x[2][one]', 'b' ],
		[ 'widget-x[2][many][]', '1' ],
		[ 'widget-x[2][many][]', '3' ],
		[ 'widget-x[2][text]', 'a\r\nb' ],
		[ 'widget-id', 'x-2' ],
	] );
	expect( serializeForm( null ) ).toEqual( [] );
} );
