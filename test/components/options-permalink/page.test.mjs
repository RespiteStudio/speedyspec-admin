/** @jest-environment jsdom */
// Permalink Settings from its page data: the classic screen's markup (options-permalink.php:230-503) with its ids and
// classes, the radio button the endpoint checked, the examples and prefixes the endpoint computed, and the Random base
// row only when the endpoint sends one. Choosing a common structure copies it into the field; editing the field checks
// Custom (common.js:703-830).
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { fillContracts, resetContracts } from '../../helpers/contracts-table.mjs';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { CONTRACTS, HOME, STRUCTURES, networkData, permalinkData, permalinkPage, settle } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await fillContracts( CONTRACTS );
} );

afterEach( () => resetContracts() );

const flat = ( found ) => found.text().replace( /\s+/g, ' ' ).trim();

test( 'the root carries the classic body class, and the intro links to the tags documentation', async () => {
	const wrapper = await permalinkPage( permalinkData() );
	expect( wrapper.find( '.options-permalink-php' ).exists() ).toBe( true );
	const intro = wrapper.find( 'form > p' );
	expect( flat( intro ) ).toContain( 'WordPress offers you the ability to create a custom URL structure for your permalinks and archives.' );
	expect( intro.find( 'a' ).attributes( 'href' ) ).toBe( 'https://wordpress.org/documentation/article/customize-permalinks/' );
	expect( intro.find( 'a' ).text() ).toBe( 'number of tags are available' );
	expect( wrapper.find( 'h2#wp-settings-section-common-settings.title' ).text() ).toBe( 'Common Settings' );
	expect( wrapper.find( 'h2#wp-settings-section-common-settings + p code' ).text() ).toBe( '%postname%' );
} );

test( 'one row per common structure, with its id, value, label and example, then Custom Structure', async () => {
	const wrapper = await permalinkPage( permalinkData() );
	const table = wrapper.find( 'table.form-table.permalink-structure' );
	expect( table.exists() ).toBe( true );
	expect( table.find( 'th' ).text() ).toBe( 'Permalink structure' );
	const fieldset = table.find( 'fieldset.structure-selection' );
	expect( fieldset.find( 'legend.screen-reader-text' ).text() ).toBe( 'Permalink structure' );
	const rows = fieldset.findAll( 'div.row' );
	expect( rows ).toHaveLength( STRUCTURES.length + 1 );
	STRUCTURES.forEach( ( structure, index ) => {
		const input = rows[ index ].find( `input#permalink-input-${ structure.id }` );
		expect( input.attributes( 'name' ) ).toBe( 'selection' );
		expect( input.attributes( 'type' ) ).toBe( 'radio' );
		expect( input.element.value ).toBe( structure.value );
		expect( input.attributes( 'aria-describedby' ) ).toBe( `permalink-${ structure.id }` );
		expect( rows[ index ].find( `label[for="permalink-input-${ structure.id }"]` ).text() ).toBe( structure.label );
		expect( rows[ index ].find( `code#permalink-${ structure.id }` ).text() ).toBe( structure.example );
	} );
	const custom = rows[ STRUCTURES.length ];
	expect( custom.find( 'input#custom_selection' ).element.value ).toBe( 'custom' );
	expect( custom.find( 'label[for="custom_selection"]' ).text() ).toBe( 'Custom Structure' );
	expect( custom.find( 'label[for="permalink_structure"].screen-reader-text' ).text() ).toBe( 'Customize permalink structure by selecting available tags' );
	expect( custom.find( 'span.code code#permalink-custom' ).text() ).toBe( HOME );
	const field = custom.find( 'input#permalink_structure' );
	expect( field.attributes( 'name' ) ).toBe( 'permalink_structure' );
	expect( field.classes() ).toEqual( expect.arrayContaining( [ 'regular-text', 'code' ] ) );
	expect( field.attributes( 'aria-describedby' ) ).toBe( 'permalink-custom' );
	expect( field.element.value ).toBe( '/%postname%/' );
} );

test( 'the radio button the endpoint checked is checked', async () => {
	const named = await permalinkPage( permalinkData() );
	expect( named.find( '#permalink-input-post-name' ).element.checked ).toBe( true );
	expect( named.findAll( 'input[name="selection"]' ).filter( ( input ) => input.element.checked ) ).toHaveLength( 1 );

	const plain = await permalinkPage( permalinkData( { selection: '', permalink_structure: '', checked: 'plain', custom: { value: '', urlBase: HOME } } ) );
	expect( plain.find( '#permalink-input-plain' ).element.checked ).toBe( true );

	const custom = await permalinkPage( networkData() );
	expect( custom.find( '#custom_selection' ).element.checked ).toBe( true );
	expect( custom.find( '#permalink_structure' ).element.value ).toBe( '/%year%/%postname%/' );
} );

test( 'the custom structure prefix is the endpoint\'s URL base, /blog included', async () => {
	const wrapper = await permalinkPage( networkData() );
	expect( wrapper.find( 'code#permalink-custom' ).text() ).toBe( HOME + '/blog' );
} );

test( 'choosing a common structure copies its value into the field', async () => {
	const wrapper = await permalinkPage( permalinkData() );
	await wrapper.find( '#permalink-input-day-name' ).setValue( true );
	expect( wrapper.find( '#permalink_structure' ).element.value ).toBe( '/%year%/%monthnum%/%day%/%postname%/' );
	await wrapper.find( '#permalink-input-plain' ).setValue( true );
	expect( wrapper.find( '#permalink_structure' ).element.value ).toBe( '' );
	// Custom keeps what the field has.
	await wrapper.find( '#custom_selection' ).setValue( true );
	expect( wrapper.find( '#permalink_structure' ).element.value ).toBe( '' );
} );

test( 'typing in or clicking the field checks Custom Structure', async () => {
	const wrapper = await permalinkPage( permalinkData() );
	await wrapper.find( '#permalink_structure' ).setValue( '/%year%/' );
	expect( wrapper.find( '#custom_selection' ).element.checked ).toBe( true );

	await wrapper.find( '#permalink-input-post-name' ).setValue( true );
	expect( wrapper.find( '#custom_selection' ).element.checked ).toBe( false );
	await wrapper.find( '#permalink_structure' ).trigger( 'click' );
	expect( wrapper.find( '#custom_selection' ).element.checked ).toBe( true );
} );

test( 'the Optional section: its heading, the description with the URL base, and the two bases', async () => {
	const wrapper = await permalinkPage( permalinkData( { category_base: '/topics', tag_base: '/labels' } ) );
	expect( wrapper.find( 'h2#wp-settings-section-optional.title' ).text() ).toBe( 'Optional' );
	const description = wrapper.find( 'p.permalink-structure-optional-description' );
	expect( description.findAll( 'code' ).map( ( code ) => code.text() ) ).toEqual( [ 'topics', HOME + '/topics/uncategorized/' ] );
	expect( flat( description ) ).toContain( 'If you leave these blank the defaults will be used.' );
	expect( wrapper.find( 'label[for="category_base"]' ).text() ).toBe( 'Category base' );
	expect( wrapper.find( 'label[for="tag_base"]' ).text() ).toBe( 'Tag base' );
	for ( const [ id, value ] of [ [ 'category_base', '/topics' ], [ 'tag_base', '/labels' ] ] ) {
		const input = wrapper.find( `input#${ id }` );
		expect( input.attributes( 'name' ) ).toBe( id );
		expect( input.attributes( 'type' ) ).toBe( 'text' );
		expect( input.classes() ).toEqual( expect.arrayContaining( [ 'regular-text', 'code' ] ) );
		expect( input.element.value ).toBe( value );
	}
	expect( wrapper.find( '.permalink-structure-has-blog-prefix' ).exists() ).toBe( false );
	expect( wrapper.find( 'code.no-break' ).exists() ).toBe( false );
} );

test( 'no Random base row when the endpoint sends none', async () => {
	const wrapper = await permalinkPage( permalinkData() );
	expect( wrapper.find( '#wp_random_base' ).exists() ).toBe( false );
	expect( wrapper.find( 'label[for="wp_random_base"]' ).exists() ).toBe( false );
} );

test( 'with the /blog prefix every base shows it before its input, and the Random base row is there', async () => {
	const wrapper = await permalinkPage( networkData() );
	expect( wrapper.find( 'label[for="wp_random_base"]' ).text() ).toBe( 'Random base' );
	expect( wrapper.find( '#wp_random_base' ).element.value ).toBe( '/surprise' );
	for ( const id of [ 'category_base', 'tag_base', 'wp_random_base' ] ) {
		const span = wrapper.find( `#${ id }` ).element.parentElement;
		expect( span.matches( 'span.code.permalink-structure-has-blog-prefix' ) ).toBe( true );
		expect( span.querySelector( 'code.no-break' ).textContent ).toBe( '/blog' );
	}
	expect( wrapper.find( 'p.permalink-structure-optional-description' ).findAll( 'code' )[ 1 ].text() ).toBe( HOME + '/blog/topics/uncategorized/' );
} );

test( 'Save Changes ends the form; nothing is posted until it is pressed', async () => {
	const wrapper = await permalinkPage( permalinkData() );
	const submit = wrapper.find( 'form p.submit #submit' );
	expect( submit.text() ).toBe( 'Save Changes' );
	await settle();
	expect( api.calls.filter( ( call ) => call.method === 'POST' ) ).toHaveLength( 0 );
} );
