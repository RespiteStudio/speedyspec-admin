/** @jest-environment jsdom */
// Copy site info to clipboard (site-health/copy.js and the Info tab's button), as site-health.js's
// ClipboardJS handler does it, through the Clipboard API: the copy text with its sizes, "Copied!"
// for 3 seconds after the last copy, and the spoken message.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { copyText } from '../../../site/components/core/site-health/copy.js';
import { COPY_TEXT, DIRECTORY_SIZES, WP_CORE, infoData, loadContracts, mountSiteHealth, settle } from './data.mjs';

const SIZES_ROUTE = 'wp-site-health/v1/directory-sizes';
const COPIED_TEXT = 'Site information has been copied to your clipboard.';
const bodyClass = document.body.className;
const clipboard = Object.getOwnPropertyDescriptor( globalThis.navigator, 'clipboard' );
let written;
let refuse;

beforeEach( async () => {
	api.reset();
	api.respondWith( async ( method, route ) => ( route === SIZES_ROUTE ? DIRECTORY_SIZES : {} ) );
	written = [];
	refuse = false;
	Object.defineProperty( globalThis.navigator, 'clipboard', {
		configurable: true,
		value: {
			writeText: async ( text ) => {
				if ( refuse ) {
					throw new Error( 'NotAllowedError' );
				}
				written.push( text );
			},
		},
	} );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	jest.useRealTimers();
	if ( clipboard ) {
		Object.defineProperty( globalThis.navigator, 'clipboard', clipboard );
	} else {
		delete globalThis.navigator.clipboard;
	}
	resetContracts();
} );

const fakeTimers = () => jest.useFakeTimers( { doNotFake: [ 'nextTick', 'setImmediate', 'queueMicrotask' ] } );
const button = ( wrapper ) => wrapper.find( '.site-health-copy-buttons .copy-button-wrapper button.button.copy-button' );
const copied = ( wrapper ) => wrapper.find( '.site-health-copy-buttons .copy-button-wrapper span.success' );

test( 'copyText: writes the text through navigator.clipboard.writeText()', async () => {
	expect( await copyText( 'abc' ) ).toBe( true );
	expect( written ).toEqual( [ 'abc' ] );
} );

test( 'copyText: a refused write, or no Clipboard API, is false', async () => {
	refuse = true;
	expect( await copyText( 'abc' ) ).toBe( false );
	delete globalThis.navigator.clipboard;
	expect( await copyText( 'abc' ) ).toBe( false );
	expect( written ).toEqual( [] );
} );

test( 'copy: the button copies the copy text with the sizes in it, shows Copied! and speaks', async () => {
	const wrapper = await mountSiteHealth( infoData() );
	expect( [ copied( wrapper ).classes( 'hidden' ), copied( wrapper ).attributes( 'aria-hidden' ), copied( wrapper ).text() ] ).toEqual( [ true, 'true', 'Copied!' ] );
	await button( wrapper ).trigger( 'click' );
	await settle();
	expect( written ).toEqual( [ COPY_TEXT.replace( 'wordpress_size: loading...', 'wordpress_size: 52.31 MB (54850124 bytes)' ).replace( 'uploads_size: loading...', 'uploads_size: 1.00 MB (1048576 bytes)' ).replace( 'database_size: loading...', 'database_size: 2.69 MB (2818048 bytes)' ).replace( 'total_size: loading...', 'total_size: 56.00 MB (58716748 bytes)' ) ] );
	// The stored score is spoken on load, then the copy.
	expect( [ copied( wrapper ).classes( 'hidden' ), wrapper.record.spoken ] ).toEqual( [ false, [ 'All site health tests have finished running. Your site is looking good.', COPIED_TEXT ] ] );
} );

test( 'copy: without sizes the copy text is as WordPress gave it', async () => {
	const wrapper = await mountSiteHealth( infoData( {}, { sections: [ WP_CORE ], sizes: false } ) );
	await button( wrapper ).trigger( 'click' );
	await settle();
	expect( written ).toEqual( [ COPY_TEXT ] );
} );

test( 'copy: Copied! hides 3 seconds after the last copy', async () => {
	fakeTimers();
	const wrapper = await mountSiteHealth( infoData( {}, { sections: [ WP_CORE ], sizes: false } ) );
	await button( wrapper ).trigger( 'click' );
	await settle();
	await jest.advanceTimersByTimeAsync( 2000 );
	await button( wrapper ).trigger( 'click' );
	await settle();
	await jest.advanceTimersByTimeAsync( 2999 );
	expect( copied( wrapper ).classes( 'hidden' ) ).toBe( false );
	await jest.advanceTimersByTimeAsync( 1 );
	expect( copied( wrapper ).classes( 'hidden' ) ).toBe( true );
	expect( written.length ).toBe( 2 );
} );

test( 'copy: a refused write shows nothing and speaks nothing', async () => {
	refuse = true;
	const wrapper = await mountSiteHealth( infoData( {}, { sections: [ WP_CORE ], sizes: false } ) );
	const spoken = wrapper.record.spoken.length;
	await button( wrapper ).trigger( 'click' );
	await settle();
	expect( [ copied( wrapper ).classes( 'hidden' ), wrapper.record.spoken.length ] ).toEqual( [ true, spoken ] );
} );
