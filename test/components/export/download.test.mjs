/** @jest-environment jsdom */
// The Export download (export/download.js): the form submits into the hidden frame, which a
// download never commits a document to. When the frame loads a document, that is classic's
// wp_die() page: its `#error-page` text shows as text in an error notice, and the frame goes back
// to about:blank with location.replace(), so that no history entry is added.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { loadContracts, mountExport, settle } from './data.mjs';

const DIE_PAGE = '<!DOCTYPE html><html><head><title>WordPress &rsaquo; Error</title><style>body{}</style></head><body id="error-page"><div class="wp-die-message">Sorry, you are not allowed to export the content of this site. <img src=x onerror="window.__ran=1"></div></body></html>';

/**
 * Makes the download frame show `html` (null: a document the page cannot read) and fires its
 * `load`. Returns the URLs given to the frame's location, as `[ method, url ]`.
 */
async function loadFrame( wrapper, html ) {
	const frame = wrapper.find( 'iframe[name="detached-export-download"]' ).element;
	const doc = html === null ? null : new DOMParser().parseFromString( html, 'text/html' );
	const calls = [];
	const location = {
		replace: ( url ) => calls.push( [ 'replace', url ] ),
		assign: ( url ) => calls.push( [ 'assign', url ] ),
	};
	Object.defineProperty( frame, 'contentDocument', { configurable: true, get: () => doc } );
	Object.defineProperty( frame, 'contentWindow', { configurable: true, get: () => ( { location } ) } );
	frame.dispatchEvent( new Event( 'load' ) );
	await settle();
	return calls;
}

const notice = ( wrapper ) => wrapper.find( '.wp-admin-export .notice.notice-error' );

beforeEach( async () => {
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.__ran;
	resetContracts();
} );

test( 'no history entry: an error page is reset to about:blank with location.replace()', async () => {
	const wrapper = await mountExport();
	expect( await loadFrame( wrapper, DIE_PAGE ) ).toEqual( [ [ 'replace', 'about:blank' ] ] );
} );

test( 'no history entry: the frame\'s empty document (its about:blank) is left alone and shows nothing', async () => {
	const wrapper = await mountExport();
	const calls = await loadFrame( wrapper, '<html><head></head><body></body></html>' );
	expect( [ calls, notice( wrapper ).exists() ] ).toEqual( [ [], false ] );
} );

test( 'no history entry: the form submits into the frame, not the page', async () => {
	const wrapper = await mountExport();
	expect( wrapper.find( 'form#export-filters' ).attributes( 'target' ) ).toBe( wrapper.find( 'iframe' ).attributes( 'name' ) );
} );

test( 'error page as text: the die page\'s #error-page text in an error notice', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	expect( notice( wrapper ).find( 'p' ).text() ).toBe( 'Sorry, you are not allowed to export the content of this site.' );
} );

test( 'error page as text: its markup is not inserted and runs nothing', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	expect( [ notice( wrapper ).find( 'img' ).exists(), window.__ran ] ).toEqual( [ false, undefined ] );
} );

test( 'error page as text: the text is spoken', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	expect( wrapper.record.spoken ).toEqual( [ 'Sorry, you are not allowed to export the content of this site.' ] );
} );

test( 'error page as text: a page without #error-page shows its body text', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, '<html><body><p>There has been a critical error on this website.</p></body></html>' );
	expect( notice( wrapper ).find( 'p' ).text() ).toBe( 'There has been a critical error on this website.' );
} );

test( 'error page as text: a document the page cannot read shows the generic failure', async () => {
	const wrapper = await mountExport();
	const calls = await loadFrame( wrapper, null );
	expect( [ notice( wrapper ).find( 'p' ).text(), calls ] ).toEqual( [ 'An error occurred while processing your request. Please try again later.', [ [ 'replace', 'about:blank' ] ] ] );
} );

test( 'error page as text: the notice is dismissible', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	await notice( wrapper ).find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( notice( wrapper ).exists() ).toBe( false );
} );

test( 'error page as text: a new download clears the notice', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	wrapper.find( 'form#export-filters' ).element.dispatchEvent( new Event( 'submit', { cancelable: true } ) );
	await settle();
	expect( notice( wrapper ).exists() ).toBe( false );
} );

test( 'error page as text: the submit is the browser\'s, not cancelled', async () => {
	const wrapper = await mountExport();
	const event = new Event( 'submit', { cancelable: true } );
	wrapper.find( 'form#export-filters' ).element.dispatchEvent( event );
	expect( event.defaultPrevented ).toBe( false );
} );
