/** @jest-environment jsdom */
// The Admin Email suggestions of Add Site (core/site-new/admin-email.js), as user-suggest.js gives
// them on network/site-new.php (`data-autocomplete-type="search"`, `data-autocomplete-field=
// "user_email"`, no site id: the main site's users): two characters ask users/suggest, the labels
// show as text, a click or Down and Enter fill the field with the email, only the newest answer
// shows, Escape closes; no suggestions when WordPress turns them off.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { SUGGESTIONS, loadContracts, mountSiteNew, settle, siteNewData } from './data.mjs';

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = '';
	document.body.innerHTML = '';
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

const SUGGEST = 'wp-admin/v1/users/suggest';

test( 'two characters ask users/suggest for the email of the main site\'s users; the labels are text; a click fills the field', async () => {
	api.respondWith( async ( method, route ) => ( route === SUGGEST ? [ ...SUGGESTIONS, { label: '<img src=x onerror="window.__ran=1">', value: 'evil@example.org' } ] : {} ) );
	const wrapper = await mountSiteNew();
	const field = wrapper.find( '#admin-email' );
	expect( field.attributes( 'role' ) ).toBe( 'combobox' );
	expect( field.attributes( 'aria-expanded' ) ).toBe( 'false' );
	await field.setValue( 'd' );
	await settle();
	expect( api.calls ).toEqual( [] );
	await field.setValue( 'de' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'GET', route: SUGGEST, payload: { term: 'de', autocomplete_type: 'search', autocomplete_field: 'user_email' } } ] );
	const items = wrapper.findAll( 'ul.ui-autocomplete li[role="option"]' );
	expect( items.map( ( item ) => item.text() ) ).toEqual( [ SUGGESTIONS[ 0 ].label, SUGGESTIONS[ 1 ].label, '<img src=x onerror="window.__ran=1">' ] );
	expect( wrapper.find( 'ul.ui-autocomplete img' ).exists() ).toBe( false );
	expect( field.classes() ).toContain( 'open' );
	expect( field.attributes( 'aria-expanded' ) ).toBe( 'true' );
	await items[ 1 ].trigger( 'mousedown' );
	await items[ 1 ].trigger( 'click' );
	await settle();
	expect( field.element.value ).toBe( 'detachedu2@example.org' );
	expect( wrapper.find( 'ul.ui-autocomplete' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'only the newest answer shows; Down and Enter choose; Escape and leaving the field close the list', async () => {
	const pending = [];
	api.respondWith( ( method, route, payload ) => new Promise( ( resolve ) => pending.push( { term: payload.term, resolve } ) ) );
	const wrapper = await mountSiteNew();
	const field = wrapper.find( '#admin-email' );
	await field.setValue( 'de' );
	await settle();
	await field.setValue( 'det' );
	await settle();
	expect( pending.map( ( request ) => request.term ) ).toEqual( [ 'de', 'det' ] );
	pending[ 1 ].resolve( [ SUGGESTIONS[ 0 ] ] );
	await settle();
	pending[ 0 ].resolve( SUGGESTIONS );
	await settle();
	expect( wrapper.findAll( 'ul.ui-autocomplete li' ).map( ( item ) => item.text() ) ).toEqual( [ SUGGESTIONS[ 0 ].label ] );
	await field.trigger( 'keydown', { key: 'Escape' } );
	expect( wrapper.find( 'ul.ui-autocomplete' ).exists() ).toBe( false );

	await field.setValue( 'deta' );
	await settle();
	pending[ 2 ].resolve( SUGGESTIONS );
	await settle();
	await field.trigger( 'keydown', { key: 'ArrowDown' } );
	await field.trigger( 'keydown', { key: 'ArrowDown' } );
	expect( field.attributes( 'aria-activedescendant' ) ).toBe( wrapper.findAll( 'ul.ui-autocomplete li' )[ 1 ].attributes( 'id' ) );
	await field.trigger( 'keydown', { key: 'Enter' } );
	await settle();
	expect( field.element.value ).toBe( 'detachedu2@example.org' );
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toEqual( [] );

	await field.setValue( 'detac' );
	await settle();
	pending[ 3 ].resolve( SUGGESTIONS );
	await settle();
	expect( wrapper.find( 'ul.ui-autocomplete' ).exists() ).toBe( true );
	await field.trigger( 'blur' );
	expect( wrapper.find( 'ul.ui-autocomplete' ).exists() ).toBe( false );
} );

test( 'the chosen email is what Add Site posts', async () => {
	api.respondWith( async ( method, route ) => ( route === SUGGEST ? SUGGESTIONS : { redirect: 'network/site-new.php?update=added&id=9', location: null } ) );
	const wrapper = await mountSiteNew();
	await wrapper.find( '#site-address' ).setValue( 'detached-s-0e7e5e57-chosen' );
	await wrapper.find( '#site-title' ).setValue( 'Chosen' );
	await wrapper.find( '#admin-email' ).setValue( 'de' );
	await settle();
	await wrapper.findAll( 'ul.ui-autocomplete li' )[ 0 ].trigger( 'click' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls.filter( ( call ) => call.method === 'POST' )[ 0 ].payload.blog.email ).toBe( 'detachedu1@example.org' );
} );

test( 'no suggestions when WordPress turns them off (a large network, or no promote_users)', async () => {
	const wrapper = await mountSiteNew( siteNewData( { suggest: { enabled: false, type: 'search', field: 'user_email' } } ) );
	const field = wrapper.find( '#admin-email' );
	await field.setValue( 'detached' );
	await settle();
	expect( api.calls ).toEqual( [] );
	expect( field.attributes( 'role' ) ).toBeUndefined();
	expect( field.element.value ).toBe( 'detached' );
} );
