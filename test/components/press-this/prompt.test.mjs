/** @jest-environment jsdom */
// The prompts of Press This, as press-this.php's wp_die() page shows them: the message, then
// (after a line break) Install Now, Activate Press This, the main site's sentence, or nothing; the
// body class and the frame's title while it is shown; markup in the sentence runs nothing.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { REQUIRED, UNAVAILABLE, activateAction, actionLink, loadContracts, mountPressThis, pressThisData, prompt, textAction } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	resetContracts();
} );

test( 'install prompt: the message, a line break, then Install Now marked as classic marks it', async () => {
	const wrapper = await mountPressThis();
	const link = actionLink( wrapper );
	expect( [ prompt( wrapper ).text(), prompt( wrapper ).find( 'br' ).exists(), link.text(), link.classes(), link.attributes( 'aria-label' ), link.attributes( 'data-slug' ) ] ).toEqual( [
		REQUIRED + 'Install Now', true, 'Install Now', [ 'install-now' ], 'Install Now', 'press-this',
	] );
	expect( wrapper.find( 'h1' ).exists() ).toBe( false );
} );

test( 'install prompt: the body class and the frame\'s title while it is shown', async () => {
	const wrapper = await mountPressThis();
	expect( [ document.body.classList.contains( 'press-this-php' ), wrapper.record.titles.at( -1 ) ] ).toEqual( [ true, 'Installation Required' ] );
	wrapper.unmount();
	expect( document.body.classList.contains( 'press-this-php' ) ).toBe( false );
} );

test( 'activate prompt: the message, then Activate Press This', async () => {
	const wrapper = await mountPressThis( pressThisData( { action: activateAction() } ) );
	const link = actionLink( wrapper );
	expect( [ prompt( wrapper ).text(), link.text(), link.attributes( 'aria-label' ), link.classes() ] ).toEqual( [ REQUIRED + 'Activate Press This', 'Activate Press This', 'Activate Press This', [] ] );
} );

test( 'subsite prompt: the main site\'s sentence as inline markup, its link kept', async () => {
	const wrapper = await mountPressThis( pressThisData( { action: textAction() } ) );
	expect( [ prompt( wrapper ).text(), actionLink( wrapper ).attributes( 'href' ) ] ).toEqual( [
		REQUIRED + 'Press This is not installed. Please install Press This from the main site.', 'http://localhost/wp-admin/press-this.php',
	] );
} );

test( 'subsite prompt: markup in the sentence runs nothing', async () => {
	const wrapper = await mountPressThis( pressThisData( { action: textAction( 'Install from <a href="https://example.org/" onclick="alert(1)">the main site</a><img src=x onerror="alert(2)"><script>alert(3)</script>.' ) } ) );
	const html = prompt( wrapper ).html();
	expect( [ html.includes( 'onclick' ), html.includes( '<img' ), html.includes( '<script' ), actionLink( wrapper ).text() ] ).toEqual( [ false, false, false, 'the main site' ] );
} );

test( 'unavailable prompt: the message alone, no action', async () => {
	const wrapper = await mountPressThis( pressThisData( { message: UNAVAILABLE, action: null } ) );
	expect( [ prompt( wrapper ).text(), prompt( wrapper ).find( 'a' ).exists(), prompt( wrapper ).find( 'br' ).exists() ] ).toEqual( [ UNAVAILABLE, false, false ] );
} );

test( 'a page that could not be prepared says so', async () => {
	const wrapper = await mountPressThis( { failed: true } );
	expect( wrapper.find( '.wp-admin-press-this-failed' ).text() ).toBe( 'The Press This page could not be loaded.' );
} );
