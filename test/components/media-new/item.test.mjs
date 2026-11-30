/** @jest-environment jsdom */
// An uploaded file's item (media-new/item.js), as `async-upload.php?fetch=3` prints it: the
// pinkynail, the title and file name as text, Edit (an admin link the router opens) or
// "Success", and Copy URL to clipboard with "Copied!" (handlers.js:376-404); and an error item's
// Dismiss (async-upload.php's error-div script).
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { COPIED_FOR } from '../../../site/components/core/media-new/item.js';
import { copyText } from '../../../site/components/core/media-new/clipboard.js';
import { choose, file, host, loadContracts, mediaItem, mountMediaNew, settle, uploadFailed } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	jest.useRealTimers();
	jest.restoreAllMocks();
	resetContracts();
} );

async function uploaded( item = mediaItem(), record = host() ) {
	api.respondWith( async () => ( { item } ) );
	const wrapper = await mountMediaNew( undefined, record );
	await choose( wrapper, [ file( item.filename || 'a.jpg' ) ] );
	return wrapper;
}

const item = ( wrapper ) => wrapper.find( '#media-items .media-item' );

test( 'the item: the pinkynail, the title, the file name and Edit, as fetch=3 prints them', async () => {
	const wrapper = await uploaded();
	const shown = item( wrapper );
	expect( shown.find( '.progress' ).exists() ).toBe( false );
	expect( shown.find( 'img.pinkynail' ).attributes( 'src' ) ).toBe( mediaItem().thumbnail.src );
	expect( shown.find( '.filename.new .media-list-title strong' ).text() ).toBe( 'test-image' );
	expect( shown.find( '.filename.new .media-list-subtitle' ).text() ).toBe( 'test-image.jpg' );
	const edit = shown.find( '.attachment-tools a.edit-attachment' );
	expect( [ edit.text(), edit.attributes( 'href' ) ] ).toEqual( [ 'Edit', '/wp-admin/post.php?post=41&action=edit' ] );
	expect( shown.find( 'button.copy-attachment-url' ).text() ).toBe( 'Copy URL to clipboard' );
	expect( shown.find( '.copy-to-clipboard-container .success' ).classes() ).toContain( 'hidden' );
} );

test( 'the item: a user who may not edit it sees "Success" instead of Edit', async () => {
	const wrapper = await uploaded( mediaItem( { edit: null, success: 'Success' } ) );
	expect( item( wrapper ).find( 'a.edit-attachment' ).exists() ).toBe( false );
	expect( item( wrapper ).find( 'span.edit-attachment' ).text() ).toBe( 'Success' );
} );

test( 'the item: an Edit path a filter sent out of the admin is kept as its absolute URL', async () => {
	const wrapper = await uploaded( mediaItem( { edit: { path: 'https://elsewhere.example/edit/41', label: 'Edit' } } ) );
	expect( item( wrapper ).find( 'a.edit-attachment' ).attributes( 'href' ) ).toBe( 'https://elsewhere.example/edit/41' );
} );

test( 'text: an attachment title with markup shows as text, and nothing in it runs', async () => {
	globalThis.__mediaNewTitle = 0;
	const wrapper = await uploaded( mediaItem( { title: '<img src=x onerror="window.__mediaNewTitle = 1">Bold', filename: '<b>x</b>.jpg' } ) );
	await settle();
	expect( item( wrapper ).find( '.media-list-title strong' ).text() ).toBe( '<img src=x onerror="window.__mediaNewTitle = 1">Bold' );
	expect( item( wrapper ).find( '.media-list-title img' ).exists() ).toBe( false );
	expect( item( wrapper ).find( '.media-list-subtitle' ).text() ).toBe( '<b>x</b>.jpg' );
	expect( globalThis.__mediaNewTitle ).toBe( 0 );
} );

test( 'text: Dismiss removes an error item, says "Error dismissed." and focuses Select Files', async () => {
	api.respondWith( async () => {
		throw uploadFailed( 'x.svg', 'Sorry, you are not allowed to upload this file type.' );
	} );
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'x.svg', { type: 'image/svg+xml' } ) ] );
	const error = wrapper.find( '#media-items .media-item .error-div' );
	expect( error.classes() ).toEqual( expect.arrayContaining( [ 'notice', 'notice-error', 'error-div', 'error' ] ) );
	expect( error.find( 'strong' ).text() ).toBe( '“x.svg” has failed to upload.' );
	expect( wrapper.record.spoken ).toContain( 'x.svg has failed to upload.' );
	await error.find( 'button.dismiss' ).trigger( 'click' );
	await settle();
	expect( wrapper.find( '#media-items .media-item' ).exists() ).toBe( false );
	expect( wrapper.record.spoken.at( -1 ) ).toBe( 'Error dismissed.' );
	expect( document.activeElement?.id ).toBe( 'plupload-browse-button' );
} );

test( 'copy: Copy URL to clipboard writes the file URL, shows "Copied!" and says it', async () => {
	const wrapper = await uploaded();
	await item( wrapper ).find( 'button.copy-attachment-url' ).trigger( 'click' );
	await settle();
	expect( wrapper.record.clipboard.written ).toEqual( [ mediaItem().url ] );
	expect( item( wrapper ).find( '.copy-to-clipboard-container .success' ).classes() ).not.toContain( 'hidden' );
	expect( wrapper.record.spoken.at( -1 ) ).toBe( 'The file URL has been copied to your clipboard' );
} );

test( 'copy: "Copied!" hides again after COPIED_FOR, counted from the last copy (handlers.js: 3 seconds)', async () => {
	jest.useFakeTimers( { doNotFake: [ 'nextTick', 'queueMicrotask' ] } );
	const wrapper = await uploaded();
	const button = item( wrapper ).find( 'button.copy-attachment-url' );
	const success = () => item( wrapper ).find( '.copy-to-clipboard-container .success' ).classes().includes( 'hidden' );
	await button.trigger( 'click' );
	await settle();
	expect( COPIED_FOR ).toBe( 3000 );
	jest.advanceTimersByTime( COPIED_FOR - 1000 );
	await button.trigger( 'click' );
	await settle();
	jest.advanceTimersByTime( COPIED_FOR - 1 );
	await settle();
	expect( success() ).toBe( false );
	jest.advanceTimersByTime( 1 );
	await settle();
	expect( success() ).toBe( true );
} );

test( 'copy: a failed clipboard write shows nothing', async () => {
	const record = host();
	record.provide.clipboard = { writeText: async () => {
		throw new Error( 'denied' );
	} };
	const wrapper = await uploaded( mediaItem(), record );
	await item( wrapper ).find( 'button.copy-attachment-url' ).trigger( 'click' );
	await settle();
	expect( item( wrapper ).find( '.copy-to-clipboard-container .success' ).classes() ).toContain( 'hidden' );
} );

test( 'copy: clipboard.js writes through the Clipboard API, and rejects without one', async () => {
	const written = [];
	await copyText( 'u', { writeText: async ( text ) => written.push( text ) } );
	expect( written ).toEqual( [ 'u' ] );
	await expect( copyText( 'u', null ) ).rejects.toThrow();
} );
