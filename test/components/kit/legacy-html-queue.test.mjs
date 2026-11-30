/** @jest-environment jsdom */
// kit/LegacyHtml (kit 1.12.0): the turn each instance takes to run its scripts never holds up
// another instance. A refill or an unmount releases it at once, also while its activation waits for
// a script file; an activation that fails releases it, and its error goes to the console; an
// earlier fill that is not ready holds the later ready ones for HOLD_MS at most. (jsdom never loads
// a `<script src>`, nor fires its load or error: an activation that reaches one waits for ever.)
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { h, nextTick, ref } from 'vue';
import * as legacy from '../../../site/kit/LegacyHtml.js';

const { default: LegacyHtml, SCREEN_ASSETS } = legacy;
// How long an earlier fill that is not ready holds the later ones (ms).
const HOLD_MS = legacy.HOLD_MS ?? 2000;
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';

beforeEach( () => {
	jest.spyOn( console, 'error' ).mockImplementation( () => {} );
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	delete globalThis.__queueOrder;
	jest.restoreAllMocks();
	jest.useRealTimers();
	legacy.resetActivations();
} );

const recorder = ( name ) => '<span>' + name + '</span><script>globalThis.__queueOrder = ( globalThis.__queueOrder || [] ).concat( "' + name + '" );</script>';
const STALLED = '<script src="/stalled-1.js"></script><script src="/stalled-2.js"></script>';

test( 'an unmount while its activation waits for a script file releases the turn: an instance mounted afterwards runs', async () => {
	const shown = ref( true );
	mountPart( { render: () => h( 'div', [ shown.value ? h( LegacyHtml, { html: STALLED } ) : null ] ) } );
	await settle();
	shown.value = false;
	await settle();
	mountPart( { render: () => h( LegacyHtml, { html: recorder( 'next-page' ) } ) } );
	await settle();
	expect( globalThis.__queueOrder ).toEqual( [ 'next-page' ] );
} );

test( 'a refill while its activation waits for a script file releases the turn: the refill and the instance after it run', async () => {
	const html = ref( STALLED );
	mountPart( { render: () => h( 'div', [ h( LegacyHtml, { html: html.value } ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) } );
	await settle();
	html.value = recorder( 'refilled' );
	await settle();
	expect( globalThis.__queueOrder ).toEqual( [ 'refilled', 'second' ] );
} );

test( 'an activation that fails releases the turn: the instance after it runs, and the error goes to the console', async () => {
	// The parser keeps an attribute name that setAttribute() refuses, so activate() throws.
	mountPart( { render: () => h( 'div', [ h( LegacyHtml, { html: '<script a"b="1">globalThis.__never = 1;</script>' } ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) } );
	await settle();
	expect( globalThis.__queueOrder ).toEqual( [ 'second' ] );
	expect( console.error ).toHaveBeenCalled();
} );

test( 'an earlier fill that never gets ready holds the later ready ones for HOLD_MS, then they run', async () => {
	jest.useFakeTimers();
	const never = { [ SCREEN_ASSETS ]: { ready: () => new Promise( () => {} ) } };
	const Stuck = { setup: () => () => h( LegacyHtml, { html: recorder( 'stuck' ) } ), provide: never };
	mountPart( { render: () => h( 'div', [ h( Stuck ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) } );
	await jest.advanceTimersByTimeAsync( HOLD_MS - 1 );
	expect( globalThis.__queueOrder ).toBeUndefined();
	await jest.advanceTimersByTimeAsync( 1 );
	expect( globalThis.__queueOrder ).toEqual( [ 'second' ] );
} );

test( 'a fill passed over after HOLD_MS still runs when it gets ready', async () => {
	jest.useFakeTimers();
	let release;
	const late = new Promise( ( done ) => {
		release = done;
	} );
	const Late = { setup: () => () => h( LegacyHtml, { html: recorder( 'late' ) } ), provide: { [ SCREEN_ASSETS ]: { ready: () => late } } };
	mountPart( { render: () => h( 'div', [ h( Late ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) } );
	await jest.advanceTimersByTimeAsync( HOLD_MS );
	release();
	await jest.advanceTimersByTimeAsync( 0 );
	expect( globalThis.__queueOrder ).toEqual( [ 'second', 'late' ] );
} );

test( 'instances in different trees run in the order their fills started', async () => {
	// A script in a tree outside the document never runs: the order is that of the fill events.
	const order = [];
	const record = ( event ) => order.push( event.detail.container.textContent );
	let ready;
	const screen = new Promise( ( done ) => {
		ready = done;
	} );
	const provide = { [ SCREEN_ASSETS ]: { ready: () => screen } };
	const outside = document.createElement( 'div' );
	outside.addEventListener( legacy.FILLED_EVENT, record );
	document.addEventListener( legacy.FILLED_EVENT, record );
	try {
		mountPart( { render: () => h( LegacyHtml, { html: 'detached' } ) }, { provide, attachTo: outside } );
		await nextTick();
		mountPart( { render: () => h( LegacyHtml, { html: 'attached' } ) }, { provide } );
		await nextTick();
		ready();
		await settle();
	} finally {
		document.removeEventListener( legacy.FILLED_EVENT, record );
	}
	expect( order ).toEqual( [ 'detached', 'attached' ] );
} );
