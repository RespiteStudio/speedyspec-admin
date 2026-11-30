/** @jest-environment jsdom */
// The fields plugins add to Permalink Settings: those of the `optional` section in the Optional table after the core
// rows (do_settings_fields( 'permalink', 'optional' )), the sections after that table (do_settings_sections()), each
// with the note that this screen does not save it unless the endpoint says it saves natively (`saves: true`; before
// that key exists, every plugin row and section has the note). Their controls are posted with the save.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { fillContracts, resetContracts } from '../../helpers/contracts-table.mjs';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { CONTRACTS, permalinkData, permalinkPage, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await fillContracts( CONTRACTS );
} );

afterEach( () => resetContracts() );

const NOTE = 'This screen does not save the fields plugins add to this form.';

const field = ( id, extra = {} ) => ( { id, title: `${ id } title`, html: `<input name="${ id }" id="${ id }" value="v-${ id }">`, labelFor: id, class: '', error: false, ...extra } );

const legacySections = ( { optionalFields, sections = [] } ) => ( {
	sections: [
		{ id: 'optional', position: 'form-table', title: '', before: '', html: '', after: '', error: false, fields: optionalFields },
		...sections,
	],
	scripts: [],
	styles: [],
} );

const section = ( id, extra = {} ) => ( { id, position: 'section', title: `${ id } heading`, before: '', html: `<p>${ id } intro</p>`, after: '', error: false, fields: [], ...extra } );

test( 'optional rows are inside the Optional table, after the core rows', async () => {
	const wrapper = await permalinkPage( permalinkData( { legacySections: legacySections( { optionalFields: [ field( 'acme_base' ), field( 'other_base' ) ] } ) } ) );
	const table = wrapper.find( '#tag_base' ).element.closest( 'table' );
	const rows = [ ...table.querySelectorAll( 'tr[data-legacy-field]' ) ];
	expect( rows.map( ( row ) => row.getAttribute( 'data-legacy-field' ) ) ).toEqual( [ 'acme_base', 'other_base' ] );
	expect( table.querySelector( '#acme_base' ).value ).toBe( 'v-acme_base' );
	const order = [ ...table.querySelectorAll( 'input' ) ].map( ( input ) => input.id );
	expect( order ).toEqual( [ 'category_base', 'tag_base', 'acme_base', 'other_base' ] );
	expect( table.closest( '.permalink-structure' ) ).toBeNull();
} );

test( 'sections come after the Optional table and before Save Changes', async () => {
	const wrapper = await permalinkPage( permalinkData( { legacySections: legacySections( { optionalFields: [], sections: [ section( 'acme_section' ) ] } ) } ) );
	const element = wrapper.find( '[data-legacy-section="acme_section"]' ).element;
	const optional = wrapper.find( '#tag_base' ).element.closest( 'table' );
	const submit = wrapper.find( '#submit' ).element;
	expect( optional.compareDocumentPosition( element ) & Node.DOCUMENT_POSITION_FOLLOWING ).toBeTruthy();
	expect( element.compareDocumentPosition( submit ) & Node.DOCUMENT_POSITION_FOLLOWING ).toBeTruthy();
	expect( element.querySelector( 'h2' ).textContent ).toBe( 'acme_section heading' );
} );

test( 'without `saves` every plugin row and section has the note', async () => {
	const wrapper = await permalinkPage( permalinkData( { legacySections: legacySections( { optionalFields: [ field( 'acme_base' ) ], sections: [ section( 'acme_section' ) ] } ) } ) );
	const notes = wrapper.findAll( '.wp-admin-plugin-note' );
	expect( notes ).toHaveLength( 2 );
	expect( notes.every( ( note ) => note.text() === NOTE ) ).toBe( true );
} );

test( 'the note only on `saves !== true`', async () => {
	const wrapper = await permalinkPage( permalinkData( { legacySections: legacySections( {
		optionalFields: [ field( 'saved_base', { saves: true } ), field( 'loose_base', { saves: false } ) ],
		sections: [ section( 'saved_section', { saves: true } ), section( 'loose_section', { saves: false } ) ],
	} ) } ) );
	const optional = wrapper.find( '#tag_base' ).element.closest( 'table' );
	const rowNote = ( id ) => optional.querySelector( `tr[data-legacy-field="${ id }"]` ).nextElementSibling?.querySelector( '.wp-admin-plugin-note' ) ?? null;
	expect( rowNote( 'saved_base' ) ).toBeNull();
	expect( rowNote( 'loose_base' ).textContent ).toBe( NOTE );
	const sectionNote = ( id ) => wrapper.find( `[data-legacy-section="${ id }"]` ).element.nextElementSibling;
	expect( sectionNote( 'saved_section' )?.classList.contains( 'wp-admin-plugin-note' ) ?? false ).toBe( false );
	expect( sectionNote( 'loose_section' ).classList.contains( 'wp-admin-plugin-note' ) ).toBe( true );
	expect( wrapper.findAll( '.wp-admin-plugin-note' ) ).toHaveLength( 2 );
} );

test( 'a section that saves, with a field that does not, has the note', async () => {
	const wrapper = await permalinkPage( permalinkData( { legacySections: legacySections( {
		optionalFields: [],
		sections: [ section( 'mixed', { saves: true, fields: [ field( 'mixed_field', { saves: false } ) ] } ) ],
	} ) } ) );
	expect( wrapper.findAll( '.wp-admin-plugin-note' ) ).toHaveLength( 1 );
} );

test( 'the plugin controls are posted with the save', async () => {
	api.respondWith( async () => ( { ...permalinkData(), notices: [] } ) );
	const wrapper = await permalinkPage( permalinkData( { legacySections: legacySections( { optionalFields: [ field( 'acme_base' ) ], sections: [ section( 'acme_section', { html: '<input name="acme_nonce" value="n">' } ) ] } ) } ) );
	wrapper.find( '#acme_base' ).element.value = 'typed';
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	const payload = api.calls.find( ( call ) => call.method === 'POST' ).payload;
	expect( payload.legacy ).toEqual( [ { name: 'acme_base', value: 'typed' }, { name: 'acme_nonce', value: 'n' } ] );
	expect( payload.legacyNames ).toEqual( [ 'acme_base', 'acme_nonce' ] );
	expect( payload.selection ).toBe( '/%postname%/' );
} );
