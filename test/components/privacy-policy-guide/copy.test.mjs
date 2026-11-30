/** @jest-environment jsdom */
// The guide's copy (privacy-policy-guide/copy.js), the Adapter of the Clipboard API to the classic
// copy (privacy-tools.js): a panel's policy text without its tutorial and without the actions
// toolbar, as `text/html` and `text/plain`, and writeText() where ClipboardItem is missing.
import { afterEach, expect, test } from '@jest/globals';
import { copyPolicy, policyCopy } from '../../../site/components/core/privacy-policy-guide/copy.js';
import { FakeClipboardItem, fakeClipboard } from './data.mjs';

const PANEL = `
	<div class="privacy-settings-accordion-panel">
		<div class="privacy-text-copy-content"><div class="wp-admin-inert-html"><h2>Comments</h2><p><strong class="privacy-policy-tutorial">Suggested text: </strong>We collect the data shown.</p><p class="privacy-policy-tutorial">A tutorial.</p><p>Gravatar may be used.</p></div></div>
		<div class="privacy-settings-accordion-actions"><span class="success" aria-hidden="true">Copied!</span><button type="button" class="privacy-text-copy button"><span aria-hidden="true">Copy suggested policy text to clipboard</span></button></div>
	</div>`;

function panel( html = PANEL ) {
	const holder = document.createElement( 'div' );
	holder.innerHTML = html;
	document.body.append( holder );
	return holder.querySelector( '.privacy-settings-accordion-panel' );
}

afterEach( () => {
	document.body.replaceChildren();
} );

test( 'without the tutorial: the copy\'s markup and text leave out every .privacy-policy-tutorial and the toolbar', () => {
	const { html, text } = policyCopy( panel() );
	expect( [ html.includes( 'privacy-policy-tutorial' ), html.includes( 'Copied!' ), text ] ).toEqual( [ false, false, 'Comments\nWe collect the data shown.\nGravatar may be used.' ] );
} );

test( 'without the tutorial: the panel itself is left as it was', () => {
	const element = panel();
	policyCopy( element );
	expect( element.querySelectorAll( '.privacy-policy-tutorial' ) ).toHaveLength( 2 );
} );

test( 'copyPolicy writes text/html and text/plain through clipboard.write()', async () => {
	const clipboard = fakeClipboard();
	const copied = await copyPolicy( panel(), { clipboard, ClipboardItem: FakeClipboardItem } );
	expect( [ copied, clipboard.written.length, Object.keys( clipboard.written[ 0 ] ), clipboard.written[ 0 ][ 'text/plain' ], clipboard.written[ 0 ][ 'text/html' ].startsWith( '<div class="wp-admin-inert-html"><h2>Comments</h2>' ) ] ).toEqual( [ true, 1, [ 'text/html', 'text/plain' ], 'Comments\nWe collect the data shown.\nGravatar may be used.', true ] );
} );

test( 'copyPolicy falls back to writeText() without ClipboardItem', async () => {
	const clipboard = fakeClipboard();
	const copied = await copyPolicy( panel(), { clipboard, ClipboardItem: undefined } );
	expect( [ copied, clipboard.written ] ).toEqual( [ true, [ { text: 'Comments\nWe collect the data shown.\nGravatar may be used.' } ] ] );
} );

test( 'copyPolicy falls back to writeText() when write() refuses', async () => {
	const clipboard = fakeClipboard();
	clipboard.write = async () => {
		throw new Error( 'NotAllowedError' );
	};
	const copied = await copyPolicy( panel(), { clipboard, ClipboardItem: FakeClipboardItem } );
	expect( [ copied, clipboard.written.length ] ).toEqual( [ true, 1 ] );
} );

test( 'copyPolicy answers false, writing nothing, when no clipboard can be written and the document cannot copy', async () => {
	const copied = await copyPolicy( panel(), { clipboard: null, ClipboardItem: FakeClipboardItem, document: null } );
	expect( copied ).toBe( false );
} );

test( 'copyPolicy answers false for a panel without copy content', async () => {
	const clipboard = fakeClipboard();
	const copied = await copyPolicy( panel( '<div class="privacy-settings-accordion-panel"><p>No copy content.</p></div>' ), { clipboard, ClipboardItem: FakeClipboardItem } );
	expect( [ copied, clipboard.written ] ).toEqual( [ false, [] ] );
} );

test( 'copyPolicy answers false when every write fails', async () => {
	const clipboard = {
		write: async () => {
			throw new Error( 'denied' );
		},
		writeText: async () => {
			throw new Error( 'denied' );
		},
	};
	expect( await copyPolicy( panel(), { clipboard, ClipboardItem: FakeClipboardItem } ) ).toBe( false );
} );

/** A document whose execCommand( 'copy' ) records the selected text and markup at that moment. */
function recordingDocument( answer = true ) {
	const seen = [];
	document.execCommand = ( command ) => {
		const selection = document.getSelection();
		const holder = document.createElement( 'div' );
		holder.append( selection.getRangeAt( 0 ).cloneContents() );
		seen.push( { command, text: selection.toString(), html: holder.innerHTML } );
		return answer;
	};
	return seen;
}

test( 'no Clipboard API (outside a secure context): execCommand( \'copy\' ) of the copy content without the tutorial, as classic', async () => {
	const seen = recordingDocument();
	const element = panel();
	const copied = await copyPolicy( element, { clipboard: undefined, ClipboardItem: undefined } );
	expect( [ copied, seen.length, seen[ 0 ].command, seen[ 0 ].html.includes( 'privacy-policy-tutorial' ), seen[ 0 ].html.includes( 'Copied!' ), seen[ 0 ].text.includes( 'We collect the data shown.' ), seen[ 0 ].text.includes( 'A tutorial.' ) ] ).toEqual( [ true, 1, 'copy', false, false, true, false ] );
	delete document.execCommand;
} );

test( 'no Clipboard API: the page is left as it was, the copy\'s holder gone and the selection empty', async () => {
	recordingDocument();
	const element = panel();
	const before = document.body.innerHTML;
	await copyPolicy( element, { clipboard: undefined, ClipboardItem: undefined } );
	expect( [ document.body.innerHTML, document.getSelection().rangeCount === 0 || document.getSelection().toString() === '' ] ).toEqual( [ before, true ] );
	delete document.execCommand;
} );

test( 'no Clipboard API: an execCommand that copies nothing answers false', async () => {
	recordingDocument( false );
	expect( await copyPolicy( panel(), { clipboard: undefined, ClipboardItem: undefined } ) ).toBe( false );
	delete document.execCommand;
} );
