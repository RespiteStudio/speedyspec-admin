/** @jest-environment jsdom */
// The chooser (W3, W15): clicking an available widget shows the sidebar buttons after its
// description (the first pressed), a button presses alone, Add Widget adds the widget at the end
// of the pressed sidebar (its template form numbered, posted, opened, widget-added triggered
// after its scripts, the a11y text spoken), Cancel and Escape close it; a single widget is hidden
// once added; a failed add takes the widget away again.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { ADDED_DELAY_MS } from '../../../site/components/core/widgets.js';
import { apiError, availableOf, loadContracts, mountWidgets, recordJQuery, settle, shownIn, sidebarWidget, twoSidebarsData, widgetOf, widgetsData } from './data.mjs';

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.jQuery;
	delete window.__templateRan;
	jest.restoreAllMocks();
	resetContracts();
} );

const wait = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );

test( 'chooser: opens after the widget\'s description with the theme\'s sidebars, the first pressed', async () => {
	const wrapper = await mountWidgets( twoSidebarsData() );
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	const widget = availableOf( wrapper, 'search' );
	const buttons = widget.findAll( '.widget-description + .widgets-chooser .widgets-chooser-sidebars li' );
	expect( [
		wrapper.find( '#widgets-left' ).classes( 'chooser' ),
		widget.classes( 'widget-in-question' ),
		widget.find( '.widget-action' ).attributes( 'aria-expanded' ),
		buttons.map( ( li ) => [ li.classes( 'widgets-chooser-selected' ), li.find( 'button' ).text(), li.find( 'button' ).attributes( 'aria-pressed' ), li.find( 'button' ).attributes( 'aria-label' ) ] ),
		widget.find( '.widgets-chooser-actions .widgets-chooser-cancel' ).text(),
		widget.find( '.widgets-chooser-actions .button-primary.widgets-chooser-add' ).text(),
	] ).toEqual( [
		true,
		true,
		'true',
		[ [ true, 'Footer', 'true', 'Add to: Footer' ], [ false, 'Second', 'false', 'Add to: Second' ], [ false, 'Third', 'false', 'Add to: Third' ] ],
		'Cancel',
		'Add Widget',
	] );
} );

test( 'chooser: a button presses alone; Cancel and Escape close it, the focus back on the toggle', async () => {
	const wrapper = await mountWidgets( twoSidebarsData() );
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	await wrapper.findAll( '.widgets-chooser-button' )[ 2 ].trigger( 'click' );
	const pressed = wrapper.findAll( '.widgets-chooser-button' ).map( ( button ) => button.attributes( 'aria-pressed' ) );
	await wrapper.find( '.widgets-chooser-cancel' ).trigger( 'click' );
	await settle();
	const cancelled = [ wrapper.find( '.widgets-chooser' ).exists(), wrapper.find( '#widgets-left' ).classes( 'chooser' ), document.activeElement === availableOf( wrapper, 'search' ).find( '.widget-action' ).element ];
	await availableOf( wrapper, 'text' ).find( '.widget-top' ).trigger( 'click' );
	await wrapper.find( '.widgets-chooser' ).trigger( 'keyup', { key: 'Escape' } );
	await settle();
	expect( [ pressed, cancelled, wrapper.find( '.widgets-chooser' ).exists(), api.calls ] ).toEqual( [ [ 'false', 'false', 'true' ], [ false, false, true ], false, [] ] );
} );

test( 'chooser: clicking the widget again closes it', async () => {
	const wrapper = await mountWidgets();
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	expect( [ wrapper.find( '.widgets-chooser' ).exists(), availableOf( wrapper, 'search' ).find( '.widget-action' ).attributes( 'aria-expanded' ) ] ).toEqual( [ false, 'false' ] );
} );

test( 'chooser: Add Widget adds it at the end of the pressed sidebar, numbered, posted; it opens and the a11y text is spoken; widget-added after its scripts', async () => {
	const seen = recordJQuery();
	api.respondWith( async () => ( { widget: sidebarWidget( 'search', 3 ), sidebars: { 'sidebar-1': [ 'search-2', 'text-2', 'search-3' ] } } ) );
	const data = widgetsData();
	data.available[ 0 ].formHtml += '<script>window.__templateRan = ( window.__templateRan || 0 ) + 1;</script>';
	const wrapper = await mountWidgets( data );
	const ranForTemplate = window.__templateRan;
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	await wrapper.find( '.widgets-chooser-add' ).trigger( 'click' );
	await settle();
	const added = widgetOf( wrapper, 'search-3' );
	const beforeDelay = added.classes( 'open' );
	await wait( ADDED_DELAY_MS + 50 );
	await settle();
	expect( [
		shownIn( wrapper, 'sidebar-1' ),
		added.attributes( 'id' ),
		added.find( 'input[name="widget-search[3][title]"]' ).exists(),
		added.find( 'label[for="widget-search-3-title"]' ).exists(),
		added.find( 'input.add_new' ).element.value,
		added.find( 'input.multi_number' ).element.value,
		added.find( 'input.widget-id' ).element.value,
		api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ),
		availableOf( wrapper, 'search' ).find( 'input.multi_number' ).element.value,
		wrapper.find( '.widgets-chooser' ).exists(),
		beforeDelay,
		added.classes( 'open' ),
		added.find( '.widget-control-save' ).element.value,
		wrapper.record.spoken,
		seen,
		window.__templateRan - ranForTemplate,
	] ).toEqual( [
		[ 'search-2', 'text-2', 'search-3' ],
		'widget-1_search-3',
		true,
		true,
		'',
		'3',
		'search-3',
		[ [ 'POST', 'wp-admin/v1/widgets', { idBase: 'search', number: 3, sidebar: 'sidebar-1', position: 2, fields: [
			[ 'widget-search[3][title]', '' ],
			[ 'widget-id', 'search-3' ],
			[ 'id_base', 'search' ],
			[ 'widget-width', '250' ],
			[ 'widget-height', '200' ],
			[ 'widget_number', '3' ],
			[ 'multi_number', '3' ],
			[ 'add_new', 'multi' ],
		] } ] ],
		'4',
		false,
		false,
		true,
		'Saved',
		[ [ 'Widget has been added to the selected sidebar', 'assertive' ] ],
		[ [ 'widget-added', [ 'widget-1_search-3' ] ] ],
		1,
	] );
} );

test( 'chooser: a closed sidebar opens for the widget added to it', async () => {
	api.respondWith( async () => ( { widget: sidebarWidget( 'search', 3 ), sidebars: {} } ) );
	const wrapper = await mountWidgets( twoSidebarsData() );
	await availableOf( wrapper, 'search' ).find( '.widget-top' ).trigger( 'click' );
	await wrapper.findAll( '.widgets-chooser-button' )[ 1 ].trigger( 'click' );
	await wrapper.find( '.widgets-chooser-add' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.find( '#sidebar-2' ).element.closest( '.widgets-holder-wrap' ).classList.contains( 'closed' ), shownIn( wrapper, 'sidebar-2' ), api.calls[ 0 ].payload.position ] ).toEqual( [ false, [ 'search-3' ], 0 ] );
} );

test( 'chooser: a single widget is placed without its number and hidden among the available ones; widget-added without a form', async () => {
	const seen = recordJQuery();
	api.respondWith( async () => ( { widget: { id: 'fixture_old', idBase: 'fixture_old', number: null, name: 'Old', title: '', description: 'Old.', formHtml: null, noForm: true, width: null, height: null, error: false, savable: false }, sidebars: {} } ) );
	const single = { idBase: 'fixture_old', id: 'fixture_old', name: 'Old', description: 'Old.', multi: false, number: null, hidden: false, formHtml: null, noForm: true, width: null, height: null, error: false, savable: false };
	const wrapper = await mountWidgets( widgetsData( { available: [ single ] } ) );
	await availableOf( wrapper, 'fixture_old' ).find( '.widget-top' ).trigger( 'click' );
	await wrapper.find( '.widgets-chooser-add' ).trigger( 'click' );
	await settle();
	expect( [ widgetOf( wrapper, 'fixture_old' ).attributes( 'id' ), availableOf( wrapper, 'fixture_old' ).element.style.display, api.calls[ 0 ].payload.number, api.calls[ 0 ].payload.idBase, seen ] ).toEqual( [ 'new-widget-1_fixture_old', 'none', 0, 'fixture_old', [ [ 'widget-added', [ 'new-widget-1_fixture_old' ] ] ] ] );
} );

test( 'chooser: a failed add is said and takes the widget away again', async () => {
	api.respondWith( async () => {
		throw apiError( 'This screen does not save this widget.', 400, 'widget_not_saved_natively' );
	} );
	const wrapper = await mountWidgets();
	await availableOf( wrapper, 'text' ).find( '.widget-top' ).trigger( 'click' );
	await wrapper.find( '.widgets-chooser-add' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => notice.message ), shownIn( wrapper, 'sidebar-1' ), wrapper.record.leave.filter( Boolean ) ] ).toEqual( [ [ 'This screen does not save this widget.' ], [ 'search-2', 'text-2' ], [] ] );
} );
