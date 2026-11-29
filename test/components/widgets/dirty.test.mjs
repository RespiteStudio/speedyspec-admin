/** @jest-environment jsdom */
// The unsaved widgets (W10): an edit in an opened widget marks it, which sets the router's leave
// warning with classic's text; leaving the document asks it too, after opening the unsaved widgets
// of the theme's sidebars; a save or a delete clears it. An edit before the widget was ever opened
// does not count, as classic binds the listener on the first opening.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { loadContracts, mountWidgets, settle, sidebarWidget, twoSidebarsData, widgetOf } from './data.mjs';

const LEAVE = 'The changes you made will be lost if you navigate away from this page.';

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

async function edit( wrapper, id, value ) {
	const widget = widgetOf( wrapper, id );
	const input = widget.find( '.widget-content input[id$="-title"]' );
	input.element.value = value;
	await input.trigger( 'input' );
	await settle();
}

const unload = () => {
	const event = new Event( 'beforeunload', { cancelable: true } );
	window.dispatchEvent( event );
	return event.defaultPrevented;
};

test( 'dirty: an edit in an opened widget sets the leave warning; the document asks too', async () => {
	const wrapper = await mountWidgets();
	await widgetOf( wrapper, 'search-2' ).find( '.widget-top' ).trigger( 'click' );
	await edit( wrapper, 'search-2', 'Changed' );
	expect( [ wrapper.record.leave.at( -1 ), wrapper.record.dirty.at( -1 ), unload() ] ).toEqual( [ LEAVE, true, true ] );
} );

test( 'dirty: an edit before the first opening does not count; nothing asks', async () => {
	const wrapper = await mountWidgets();
	await edit( wrapper, 'search-2', 'Changed' );
	expect( [ wrapper.record.leave.filter( Boolean ), widgetOf( wrapper, 'search-2' ).classes( 'widget-dirty' ), unload() ] ).toEqual( [ [], false, false ] );
} );

test( 'dirty: saving clears the warning', async () => {
	api.respondWith( async () => ( { widget: sidebarWidget( 'search', 2, { title: 'Changed' } ) } ) );
	const wrapper = await mountWidgets();
	await widgetOf( wrapper, 'search-2' ).find( '.widget-top' ).trigger( 'click' );
	await edit( wrapper, 'search-2', 'Changed' );
	await widgetOf( wrapper, 'search-2' ).find( '.widget-control-save' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.leave.at( -1 ), wrapper.record.dirty.at( -1 ), unload() ] ).toEqual( [ null, false, false ] );
} );

test( 'dirty: deleting the unsaved widget clears the warning', async () => {
	api.respondWith( async () => ( { deleted: 'search-2', available: null } ) );
	const wrapper = await mountWidgets();
	await widgetOf( wrapper, 'search-2' ).find( '.widget-top' ).trigger( 'click' );
	await edit( wrapper, 'search-2', 'Changed' );
	await widgetOf( wrapper, 'search-2' ).find( '.widget-control-remove' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.leave.at( -1 ), unload() ] ).toEqual( [ null, false ] );
} );

test( 'dirty: leaving the document opens the closed unsaved widget of a theme sidebar', async () => {
	const wrapper = await mountWidgets();
	const widget = widgetOf( wrapper, 'search-2' );
	await widget.find( '.widget-top' ).trigger( 'click' );
	await edit( wrapper, 'search-2', 'Changed' );
	await widget.find( '.widget-control-close' ).trigger( 'click' );
	const closed = widget.classes( 'open' );
	unload();
	await settle();
	expect( [ closed, widget.classes( 'open' ) ] ).toEqual( [ false, true ] );
} );

test( 'dirty: leaving the page clears what it told the host', async () => {
	const wrapper = await mountWidgets();
	await widgetOf( wrapper, 'search-2' ).find( '.widget-top' ).trigger( 'click' );
	await edit( wrapper, 'search-2', 'Changed' );
	wrapper.unmount();
	expect( [ wrapper.record.leave.at( -1 ), wrapper.record.dirty.at( -1 ) ] ).toEqual( [ null, false ] );
} );

test( 'dirty: leaving the document focuses the first unsaved widget in the document\'s order', async () => {
	const wrapper = await mountWidgets( twoSidebarsData() );
	await wrapper.find( '#sidebar-3 > .sidebar-name' ).trigger( 'click' );
	for ( const id of [ 'search-4', 'search-2' ] ) {
		await widgetOf( wrapper, id ).find( '.widget-top' ).trigger( 'click' );
		await edit( wrapper, id, 'Changed' );
	}
	unload();
	await settle();
	expect( document.activeElement === widgetOf( wrapper, 'search-2' ).find( '.widget-content input' ).element ).toBe( true );
} );
