/** @jest-environment jsdom */
// The uploader switch (handlers.js switchUploader()): "browser uploader" and "Switch to the
// multi-file uploader" store the `uploader` user setting through `screen-preferences/media`, then
// swap the part and focus its field; a failed store swaps nothing.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { PREFERENCES, apiError, choose, deferred, file, loadContracts, mediaItem, mediaNewData, mountMediaNew, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
} );

const form = ( wrapper ) => wrapper.find( 'form#file-form' );
const toBrowser = ( wrapper ) => wrapper.find( 'p.upload-flash-bypass button' );
const toMulti = ( wrapper ) => wrapper.find( 'p.upload-html-bypass button' );

test( 'the browser uploader: posts uploader html, then shows the browser part and focuses #async-upload', async () => {
	const pending = deferred();
	api.respondWith( async () => pending.promise );
	const wrapper = await mountMediaNew();
	expect( [ toBrowser( wrapper ).text(), toBrowser( wrapper ).attributes( 'type' ), toBrowser( wrapper ).classes() ] ).toEqual( [ 'browser uploader', 'button', [ 'button-link' ] ] );
	await toBrowser( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: PREFERENCES, payload: { uploader: 'html' } } ] );
	// Not before the answer.
	expect( form( wrapper ).classes() ).not.toContain( 'html-uploader' );
	pending.resolve( { uploader: 'html' } );
	await settle();
	expect( form( wrapper ).classes() ).toContain( 'html-uploader' );
	expect( wrapper.find( '#html-upload-ui' ).isVisible() ).toBe( true );
	expect( wrapper.find( '#plupload-upload-ui' ).isVisible() ).toBe( false );
	expect( document.activeElement?.id ).toBe( 'async-upload' );
} );

test( 'the browser uploader hides the items, as handlers.js; the multi-file uploader shows them again', async () => {
	api.respondWith( async ( method, route ) => ( route === PREFERENCES ? {} : { item: mediaItem() } ) );
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'a.jpg' ) ] );
	await toBrowser( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '#media-items' ).isVisible() ).toBe( false );
	await toMulti( wrapper ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '#media-items' ).isVisible() ).toBe( true );
} );

test( 'the multi-file uploader: posts uploader multi, then shows the multi-file part and focuses Select Files', async () => {
	api.respondWith( async () => ( {} ) );
	const wrapper = await mountMediaNew( mediaNewData( { uploader: 'html' } ) );
	expect( toMulti( wrapper ).text() ).toBe( 'Switch to the multi-file uploader' );
	await toMulti( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: PREFERENCES, payload: { uploader: 'multi' } } ] );
	expect( form( wrapper ).classes() ).not.toContain( 'html-uploader' );
	expect( document.activeElement?.id ).toBe( 'plupload-browse-button' );
} );

test( 'a failed store keeps the part shown and says why in a page notice', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.' );
	} );
	const wrapper = await mountMediaNew();
	await toBrowser( wrapper ).trigger( 'click' );
	await settle();
	expect( form( wrapper ).classes() ).not.toContain( 'html-uploader' );
	expect( wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure.' ] ] );
} );

test( 'a second press while the store runs posts nothing more', async () => {
	const pending = deferred();
	api.respondWith( async () => pending.promise );
	const wrapper = await mountMediaNew();
	await toBrowser( wrapper ).trigger( 'click' );
	await toBrowser( wrapper ).trigger( 'click' );
	await settle();
	expect( api.calls ).toHaveLength( 1 );
	pending.resolve( {} );
	await settle();
} );
