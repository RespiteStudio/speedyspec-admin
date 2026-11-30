/** @jest-environment jsdom */
// The Export download (export/download.js): the form submits into the hidden frame, which a
// download never commits a document to. When the frame loads a document, that is classic's
// wp_die() page: its `#error-page` text is said in the page's error notice (usePageActions()
// say(): spoken, and the notice takes the focus), and the frame is replaced by a fresh one on its
// initial about:blank, so that no download, the first or a later one, adds a history entry. An
// expired session (the frame sent to wp-login.php) says that the session expired, never the login
// form's text.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { noticeElementId } from '../../../site/runtime/notices.js';
import { loadContracts, mountExport, settle } from './data.mjs';

const DIE_PAGE = '<!DOCTYPE html><html><head><title>WordPress &rsaquo; Error</title><style>body{}</style></head><body id="error-page"><div class="wp-die-message">Sorry, you are not allowed to export the content of this site. <img src=x onerror="window.__ran=1"></div></body></html>';
const DIE_TEXT = 'Sorry, you are not allowed to export the content of this site.';
const LOGIN_PAGE = '<html><body class="login"><div id="login"><h1><a href="https://wordpress.org/">Powered by WordPress</a></h1><form name="loginform"><label for="user_login">Username or Email Address</label><input id="user_login"><label for="user_pass">Password</label></form><p id="nav"><a href="#">Lost your password?</a></p></div></body></html>';

const frameOf = ( wrapper ) => wrapper.find( 'iframe[name="detached-export-download"]' ).element;

/**
 * Makes the download frame show `html` (null: a document the page cannot read) at `pathname` and
 * fires its `load`. Returns the URLs given to the frame's location, as `[ method, url ]`.
 */
async function loadFrame( wrapper, html, pathname = '/wp-admin/export.php' ) {
	const frame = frameOf( wrapper );
	const doc = html === null ? null : new DOMParser().parseFromString( html, 'text/html' );
	const calls = [];
	const location = {
		pathname,
		replace: ( url ) => calls.push( [ 'replace', url ] ),
		assign: ( url ) => calls.push( [ 'assign', url ] ),
	};
	Object.defineProperty( frame, 'contentDocument', { configurable: true, get: () => doc } );
	Object.defineProperty( frame, 'contentWindow', { configurable: true, get: () => ( { location } ) } );
	frame.dispatchEvent( new Event( 'load' ) );
	await settle();
	return calls;
}

const said = ( wrapper ) => wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] );
const submit = async ( wrapper ) => {
	wrapper.find( 'form#export-filters' ).element.dispatchEvent( new Event( 'submit', { cancelable: true } ) );
	await settle();
};

beforeEach( async () => {
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	delete window.__ran;
	document.body.innerHTML = '';
	resetContracts();
} );

test( 'no history entry: an error page replaces the frame with a fresh one, never navigating it', async () => {
	const wrapper = await mountExport();
	const before = frameOf( wrapper );
	const calls = await loadFrame( wrapper, DIE_PAGE );
	expect( [ calls, frameOf( wrapper ) === before, frameOf( wrapper ).getAttribute( 'name' ) ] ).toEqual( [ [], false, 'detached-export-download' ] );
} );

test( 'no history entry: a second failure replaces the fresh frame again, and is said again', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	await submit( wrapper );
	const second = frameOf( wrapper );
	const calls = await loadFrame( wrapper, DIE_PAGE );
	expect( [ calls, frameOf( wrapper ) === second, said( wrapper ) ] ).toEqual( [ [], false, [ [ 'error', DIE_TEXT, 'page' ], [ 'error', DIE_TEXT, 'page' ] ] ] );
} );

test( 'no history entry: the frame\'s empty document (its about:blank) is left alone and says nothing', async () => {
	const wrapper = await mountExport();
	const before = frameOf( wrapper );
	const calls = await loadFrame( wrapper, '<html><head></head><body></body></html>' );
	expect( [ calls, frameOf( wrapper ) === before, said( wrapper ) ] ).toEqual( [ [], true, [] ] );
} );

test( 'no history entry: the form submits into the frame, not the page', async () => {
	const wrapper = await mountExport();
	expect( wrapper.find( 'form#export-filters' ).attributes( 'target' ) ).toBe( wrapper.find( 'iframe' ).attributes( 'name' ) );
} );

test( 'error page as text: the die page\'s #error-page text is said in the page\'s error notice', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	expect( [ said( wrapper ), wrapper.find( '.wp-admin-export .notice' ).exists() ] ).toEqual( [ [ [ 'error', DIE_TEXT, 'page' ] ], false ] );
} );

test( 'error page as text: the notice takes the focus', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	await settle();
	expect( document.activeElement?.id ).toBe( noticeElementId( 'notice-1' ) );
} );

test( 'error page as text: its markup is not inserted and runs nothing', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	expect( [ wrapper.find( 'img' ).exists(), window.__ran ] ).toEqual( [ false, undefined ] );
} );

test( 'error page as text: the text is spoken', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	expect( wrapper.record.spoken ).toEqual( [ DIE_TEXT ] );
} );

test( 'error page as text: a page without #error-page says its body text', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, '<html><body><p>There has been a critical error on this website.</p></body></html>' );
	expect( said( wrapper ) ).toEqual( [ [ 'error', 'There has been a critical error on this website.', 'page' ] ] );
} );

test( 'error page as text: a document the page cannot read says the generic failure', async () => {
	const wrapper = await mountExport();
	const calls = await loadFrame( wrapper, null );
	expect( [ said( wrapper ), calls ] ).toEqual( [ [ [ 'error', 'An error occurred while processing your request. Please try again later.', 'page' ] ], [] ] );
} );

test( 'an expired session: the login screen in the frame says the session expired, never the login form\'s text', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, LOGIN_PAGE, '/wp-login.php' );
	expect( said( wrapper ) ).toEqual( [ [ 'error', 'Your session has expired. Please log in to continue where you left off.', 'page' ] ] );
} );

test( 'an expired session: a site\'s own login screen (a subdirectory site) is one too', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, LOGIN_PAGE, '/blog/wp-login.php' );
	expect( said( wrapper ).map( ( [ , message ] ) => message ) ).toEqual( [ 'Your session has expired. Please log in to continue where you left off.' ] );
} );

test( 'error page as text: a new download withdraws the notice', async () => {
	const wrapper = await mountExport();
	await loadFrame( wrapper, DIE_PAGE );
	await submit( wrapper );
	expect( wrapper.record.dismissed ).toEqual( [ 'notice-1' ] );
} );

test( 'error page as text: the submit is the browser\'s, not cancelled', async () => {
	const wrapper = await mountExport();
	const event = new Event( 'submit', { cancelable: true } );
	wrapper.find( 'form#export-filters' ).element.dispatchEvent( event );
	expect( event.defaultPrevented ).toBe( false );
} );
