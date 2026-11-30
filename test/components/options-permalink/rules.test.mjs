/** @jest-environment jsdom */
// The rewrite rules block after the form (options-permalink.php:578-601): shown when the endpoint sends rules (Apache,
// a structure set, not using index permalinks, an .htaccess that is not writable and needs the update), with the rules
// verbatim in a read-only textarea; absent otherwise.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { fillContracts, resetContracts } from '../../helpers/contracts-table.mjs';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { CONTRACTS, permalinkData, permalinkPage } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await fillContracts( CONTRACTS );
} );

afterEach( () => resetContracts() );

const RULES = '<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteRule ^index\\.php$ - [L]\nRewriteCond %{REQUEST_FILENAME} !-f\nRewriteRule . /index.php [L]\n</IfModule>\n';

test( 'the block is shown with the rules verbatim', async () => {
	const wrapper = await permalinkPage( permalinkData( { rules: { kind: 'htaccess', rules: RULES } } ) );
	const description = wrapper.find( 'p#htaccess-description' );
	expect( description.text().replace( /\s+/g, ' ' ) ).toBe( 'Error: Your .htaccess file is not writable, so updating it automatically was not possible. These are the mod_rewrite rules you should have in your .htaccess file. Click in the field and press Ctrl + A (or ⌘ + A on Mac) to select all.' );
	expect( description.find( 'strong' ).text() ).toBe( 'Error:' );
	expect( description.findAll( 'code' ).map( ( code ) => code.text() ) ).toEqual( [ '.htaccess', '.htaccess' ] );
	expect( description.findAll( 'kbd' ).map( ( kbd ) => kbd.text() ) ).toEqual( [ 'Ctrl + A', '⌘ + A' ] );
	expect( description.find( 'a' ).attributes( 'href' ) ).toBe( 'https://developer.wordpress.org/advanced-administration/server/file-permissions/' );
	expect( description.find( 'a' ).text() ).toBe( 'writable' );

	expect( wrapper.find( 'label[for="rules"]' ).text() ).toBe( 'Rewrite rules:' );
	const textarea = wrapper.find( 'textarea#rules' );
	expect( textarea.attributes( 'rows' ) ).toBe( '8' );
	expect( textarea.attributes( 'readonly' ) ).toBeDefined();
	expect( textarea.attributes( 'name' ) ).toBe( 'rules' );
	expect( textarea.classes() ).toEqual( expect.arrayContaining( [ 'large-text', 'readonly' ] ) );
	expect( textarea.attributes( 'aria-describedby' ) ).toBe( 'htaccess-description' );
	expect( textarea.element.value ).toBe( RULES );
	// After the settings form, not in it: it posts nothing.
	expect( wrapper.find( 'form #submit' ).exists() ).toBe( true );
	expect( textarea.element.closest( 'form' )?.querySelector( '#submit' ) ?? null ).toBeNull();
} );

test( 'the block is absent when the endpoint sends no rules', async () => {
	const wrapper = await permalinkPage( permalinkData( { rules: null } ) );
	expect( wrapper.find( '#htaccess-description' ).exists() ).toBe( false );
	expect( wrapper.find( '#rules' ).exists() ).toBe( false );
} );
