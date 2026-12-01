/** @jest-environment jsdom */
// The structure tag buttons (common.js:703-830): tags.js is the functional core (insert at the caret with the slashes
// it needs, at the end when the field never had focus; remove with its slash; empty after the last), and the page applies
// it: checks Custom, sets the caret, marks the buttons of the tags in use and says what changed in the live region. The
// tag texts are the endpoint's plain text: shown as text and attributes, never as markup.
import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';
import { fillContracts, resetContracts } from '../../helpers/contracts-table.mjs';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { tagUsed, toggleTag } from '../../../site/components/core/options-permalink/tags.js';
import { CONTRACTS, TAGS, permalinkData, permalinkPage, tag } from './data.mjs';

describe( 'tags.js', () => {
	test( 'insert at the caret, with a slash after it when the next character is not one', () => {
		expect( toggleTag( '/%year%/%postname%/', '%monthnum%', { selectionStart: 8, selectionEnd: 8, focused: true } ) )
			.toEqual( { value: '/%year%/%monthnum%/%postname%/', caret: 19, speak: 'added' } );
		// A slash before it when the previous character is not one, and over the selected text.
		expect( toggleTag( '/archives', '%post_id%', { selectionStart: 9, selectionEnd: 9, focused: true } ) )
			.toEqual( { value: '/archives/%post_id%/', caret: 20, speak: 'added' } );
		expect( toggleTag( '/a/xx/b/', '%day%', { selectionStart: 3, selectionEnd: 5, focused: true } ) )
			.toEqual( { value: '/a/%day%/b/', caret: 8, speak: 'added' } );
	} );

	test( 'insert at the end when the field never had focus', () => {
		expect( toggleTag( '/%year%/', '%postname%', { selectionStart: 0, selectionEnd: 0, focused: false } ) )
			.toEqual( { value: '/%year%/%postname%/', caret: 19, speak: 'added' } );
		expect( toggleTag( '', '%year%', { selectionStart: 0, selectionEnd: 0, focused: false } ) )
			.toEqual( { value: '/%year%/', caret: 8, speak: 'added' } );
		// Once focused, position 0 is where the caret is.
		expect( toggleTag( '/%postname%/', '%year%', { selectionStart: 0, selectionEnd: 0, focused: true } ).value ).toBe( '/%year%/%postname%/' );
	} );

	test( 'remove with its slash', () => {
		expect( toggleTag( '/%year%/%postname%/', '%year%', { selectionStart: 3, selectionEnd: 3, focused: true } ) )
			.toEqual( { value: '/%postname%/', caret: null, speak: 'removed' } );
		// As classic: only the tag followed by its slash is taken out.
		expect( toggleTag( '/archives/%post_id%', '%post_id%', {} ) ).toEqual( { value: '/archives/%post_id%', caret: null, speak: 'removed' } );
	} );

	test( 'empty after removing the last tag', () => {
		expect( toggleTag( '/%postname%/', '%postname%', {} ) ).toEqual( { value: '', caret: null, speak: 'removed' } );
	} );

	test( 'a tag is used when the structure has it; the bare name is the same tag', () => {
		expect( tagUsed( '/%year%/%postname%/', '%year%' ) ).toBe( true );
		expect( tagUsed( '/%year%/%postname%/', 'year' ) ).toBe( true );
		expect( tagUsed( '/%year%/%postname%/', '%day%' ) ).toBe( false );
		expect( tagUsed( '', '%day%' ) ).toBe( false );
		expect( toggleTag( '/%year%/', 'postname', { focused: false } ).value ).toBe( '/%year%/%postname%/' );
	} );
} );

describe( 'the tag buttons', () => {
	beforeEach( async () => {
		api.reset();
		contracts.configure( { replacements: {}, slots: {} } );
		await fillContracts( CONTRACTS );
	} );

	afterEach( () => resetContracts() );

	const button = ( wrapper, name ) => wrapper.findAll( '.available-structure-tags button' ).find( ( found ) => found.text() === `%${ name }%` );
	const field = ( wrapper ) => wrapper.find( '#permalink_structure' );
	const live = ( wrapper ) => wrapper.find( '#custom_selection_updated' );

	test( 'one secondary button per tag, labelled by its explanation, under "Available tags:"', async () => {
		const wrapper = await permalinkPage( permalinkData() );
		const box = wrapper.find( '.form-table.permalink-structure .available-structure-tags' );
		expect( box.classes() ).toContain( 'hide-if-no-js' );
		expect( live( wrapper ).attributes( 'aria-live' ) ).toBe( 'assertive' );
		expect( live( wrapper ).classes() ).toContain( 'screen-reader-text' );
		expect( box.find( 'fieldset legend' ).text() ).toBe( 'Available tags:' );
		expect( box.find( 'ul' ).attributes( 'role' ) ).toBe( 'list' );
		const buttons = box.findAll( 'li > button' );
		expect( buttons.map( ( found ) => found.text() ) ).toEqual( TAGS.map( ( item ) => `%${ item.tag }%` ) );
		for ( const found of buttons ) {
			expect( found.attributes( 'type' ) ).toBe( 'button' );
			expect( found.classes() ).toEqual( expect.arrayContaining( [ 'button', 'button-secondary' ] ) );
		}
		expect( button( wrapper, 'year' ).attributes( 'aria-label' ) ).toBe( TAGS[ 0 ].label );
	} );

	test( 'without tags there is no fieldset, only the live region', async () => {
		const wrapper = await permalinkPage( permalinkData( { tags: [] } ) );
		expect( wrapper.find( '.available-structure-tags fieldset' ).exists() ).toBe( false );
		expect( live( wrapper ).exists() ).toBe( true );
	} );

	test( 'disabled when used: the button of a tag in the structure is pressed and says so', async () => {
		const wrapper = await permalinkPage( permalinkData() );
		const used = button( wrapper, 'postname' );
		expect( used.classes() ).toContain( 'active' );
		expect( used.attributes( 'aria-pressed' ) ).toBe( 'true' );
		expect( used.attributes( 'aria-label' ) ).toBe( 'postname (already used in permalink structure)' );
		const free = button( wrapper, 'year' );
		expect( free.classes() ).not.toContain( 'active' );
		expect( free.attributes( 'aria-pressed' ) ).toBe( 'false' );

		// Choosing a common structure refreshes them.
		await wrapper.find( '#permalink-input-day-name' ).setValue( true );
		expect( button( wrapper, 'year' ).classes() ).toContain( 'active' );
		expect( button( wrapper, 'year' ).attributes( 'aria-label' ) ).toBe( 'year (already used in permalink structure)' );
		await wrapper.find( '#permalink-input-plain' ).setValue( true );
		expect( button( wrapper, 'postname' ).classes() ).not.toContain( 'active' );
		expect( button( wrapper, 'postname' ).attributes( 'aria-label' ) ).toBe( TAGS[ 4 ].label );
	} );

	test( 'typing refreshes the buttons when the field changes, as classic', async () => {
		const wrapper = await permalinkPage( permalinkData() );
		await field( wrapper ).setValue( '/%year%/' );
		await field( wrapper ).trigger( 'change' );
		expect( button( wrapper, 'year' ).classes() ).toContain( 'active' );
		expect( button( wrapper, 'postname' ).classes() ).not.toContain( 'active' );
	} );

	test( 'insert at the end when never focused: Custom is checked and the live region says it was added', async () => {
		const wrapper = await permalinkPage( permalinkData() );
		await button( wrapper, 'year' ).trigger( 'click' );
		expect( field( wrapper ).element.value ).toBe( '/%postname%/%year%/' );
		expect( wrapper.find( '#custom_selection' ).element.checked ).toBe( true );
		expect( live( wrapper ).text() ).toBe( 'year added to permalink structure' );
		expect( button( wrapper, 'year' ).classes() ).toContain( 'active' );
	} );

	test( 'insert at the caret once the field had focus, and the caret goes after the tag', async () => {
		const wrapper = await permalinkPage( permalinkData( { selection: 'custom', checked: 'custom', permalink_structure: '/%year%/%postname%/' } ) );
		const input = field( wrapper ).element;
		input.focus();
		await field( wrapper ).trigger( 'focus' );
		input.setSelectionRange( 8, 8 );
		await button( wrapper, 'monthnum' ).trigger( 'click' );
		expect( input.value ).toBe( '/%year%/%monthnum%/%postname%/' );
		expect( input.selectionStart ).toBe( 19 );
		expect( input.selectionEnd ).toBe( 19 );
		expect( document.activeElement ).toBe( input );
	} );

	test( 'remove: pressing a used tag takes it out with its slash and says so', async () => {
		const wrapper = await permalinkPage( permalinkData( { selection: 'custom', checked: 'custom', permalink_structure: '/%year%/%postname%/' } ) );
		await button( wrapper, 'year' ).trigger( 'click' );
		expect( field( wrapper ).element.value ).toBe( '/%postname%/' );
		expect( live( wrapper ).text() ).toBe( 'year removed from permalink structure' );
		expect( button( wrapper, 'year' ).classes() ).not.toContain( 'active' );
		await button( wrapper, 'postname' ).trigger( 'click' );
		expect( field( wrapper ).element.value ).toBe( '' );
	} );

	test( 'texts are text: markup in a plugin tag\'s explanation is shown, never run', async () => {
		const hostile = { ...tag( 'acme', '<img src=x onerror="globalThis.__ran = true">' ), added: 'acme <img src=x onerror="globalThis.__ran = true"> added' };
		const wrapper = await permalinkPage( permalinkData( { tags: [ ...TAGS, hostile ] } ) );
		const found = button( wrapper, 'acme' );
		expect( found.attributes( 'aria-label' ) ).toBe( hostile.label );
		await found.trigger( 'click' );
		expect( live( wrapper ).text() ).toBe( hostile.added );
		expect( wrapper.find( '.available-structure-tags img' ).exists() ).toBe( false );
		expect( wrapper.find( 'img' ).exists() ).toBe( false );
		expect( globalThis.__ran ).toBeUndefined();
	} );
} );
