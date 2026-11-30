/** @jest-environment jsdom */
// kit/LegacyHtml (kit 1.11.0): the scripts of the instances on a page run one instance at a time,
// in document order, as a classic screen runs the scripts it prints, whichever instance was
// mounted (or filled) first.
import { afterEach, expect, test } from '@jest/globals';
import { h, nextTick, ref } from 'vue';
import LegacyHtml, { SCREEN_ASSETS, resetActivations } from '../../../site/kit/LegacyHtml.js';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';

afterEach( () => {
	delete globalThis.__legacyOrder;
	resetActivations();
} );

const recorder = ( name ) => '<span>' + name + '</span><script>globalThis.__legacyOrder = ( globalThis.__legacyOrder || [] ).concat( "' + name + '" );</script>';

/** A deferred screen-assets `ready()`, as PageHost provides it while the screen's assets load. */
function screen() {
	let resolve;
	const ready = new Promise( ( done ) => {
		resolve = done;
	} );
	return { provide: { [ SCREEN_ASSETS ]: { ready: () => ready } }, resolve };
}

test( 'an instance mounted after one that follows it in the document still runs its scripts first', async () => {
	const assets = screen();
	const firstShown = ref( false );
	mountPart( { render: () => h( 'div', [ firstShown.value ? h( LegacyHtml, { html: recorder( 'first' ) } ) : null, h( 'p', 'between' ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) }, { provide: assets.provide } );
	await nextTick();
	firstShown.value = true;
	await nextTick();
	assets.resolve();
	await settle();
	expect( globalThis.__legacyOrder ).toEqual( [ 'first', 'second' ] );
} );

test( 'a later instance whose assets are ready first waits for the earlier one in the document', async () => {
	let loaded;
	const slow = new Promise( ( done ) => {
		loaded = done;
	} );
	// The earlier instance's screen assets take longer: its own `ready()`.
	const late = { [ SCREEN_ASSETS ]: { ready: () => slow } };
	const Late = { setup: () => () => h( LegacyHtml, { html: recorder( 'first' ) } ), provide: late };
	mountPart( { render: () => h( 'div', [ h( Late ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) } );
	await settle();
	expect( globalThis.__legacyOrder ).toBeUndefined();
	loaded();
	await settle();
	expect( globalThis.__legacyOrder ).toEqual( [ 'first', 'second' ] );
} );

test( 'an instance that goes before its fill runs does not hold up the ones after it', async () => {
	const assets = screen();
	const firstShown = ref( true );
	mountPart( { render: () => h( 'div', [ firstShown.value ? h( LegacyHtml, { html: recorder( 'first' ) } ) : null, h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) }, { provide: assets.provide } );
	await nextTick();
	firstShown.value = false;
	await nextTick();
	assets.resolve();
	await settle();
	expect( globalThis.__legacyOrder ).toEqual( [ 'second' ] );
} );

test( 'a refill runs its scripts again, once, in its place in the order', async () => {
	const html = ref( recorder( 'first' ) );
	mountPart( { render: () => h( 'div', [ h( LegacyHtml, { html: html.value } ), h( LegacyHtml, { html: recorder( 'second' ) } ) ] ) } );
	await settle();
	expect( globalThis.__legacyOrder ).toEqual( [ 'first', 'second' ] );
	html.value = recorder( 'again' );
	await settle();
	expect( globalThis.__legacyOrder ).toEqual( [ 'first', 'second', 'again' ] );
} );
