// What Edit Site's Settings form posts (site-settings/form-state.js), as
// wp-admin/network/site-settings.php's form does: every input and textarea row in the table's
// order, never the read-only SERIALIZED DATA rows nor the main site's code rows, then the Site
// Upload Space Quota, whose value replaces a row of the same name in place (Review Focus 4).
import { expect, test } from '@jest/globals';
import { classicFields, initialValues, isPosted } from '../../../site/components/core/site-settings/form-state.js';

const OPTIONS = [
	{ name: 'siteurl', kind: 'code', value: 'http://localhost:8891', ltr: true },
	{ name: 'blogname', kind: 'text', value: 'Tom & Jerry <b>"</b>', ltr: false },
	{ name: 'detached_lines', kind: 'textarea', value: 'x &amp;\ny', ltr: false },
	{ name: 'cron', kind: 'readonly', value: 'SERIALIZED DATA', ltr: false },
	{ name: 'blog_upload_space', kind: 'text', value: '7', ltr: false },
	{ name: 'detached_string', kind: 'text', value: 'a & b <c> &', ltr: false },
];

test( 'the classic form\'s fields: the posted rows in order with their values, the quota in place of its row', () => {
	expect( Object.entries( classicFields( OPTIONS, initialValues( OPTIONS ), { value: '7' } ) ) ).toEqual( [
		[ 'blogname', 'Tom & Jerry <b>"</b>' ],
		[ 'detached_lines', 'x &amp;\r\ny' ],
		[ 'blog_upload_space', '7' ],
		[ 'detached_string', 'a & b <c> &' ],
	] );
} );

test( 'the classic form\'s fields: typed values replace the stored ones; the quota\'s typed value wins over its row', () => {
	const values = { ...initialValues( OPTIONS ), blogname: 'Typed', blog_upload_space: '3' };
	const fields = classicFields( OPTIONS, values, { value: '12' } );
	expect( fields.blogname ).toBe( 'Typed' );
	expect( fields.blog_upload_space ).toBe( '12' );
} );

test( 'the classic form\'s fields: without the quota, no blog_upload_space beyond a row; read-only and code rows never', () => {
	const fields = classicFields( OPTIONS.filter( ( option ) => option.name !== 'blog_upload_space' ), {}, null );
	expect( Object.keys( fields ) ).toEqual( [ 'blogname', 'detached_lines', 'detached_string' ] );
	expect( [ isPosted( OPTIONS[ 0 ] ), isPosted( OPTIONS[ 3 ] ), isPosted( { name: 'x', kind: 'other' } ) ] ).toEqual( [ false, false, false ] );
} );

test( 'initialValues: each posted row\'s value, by name', () => {
	expect( initialValues( OPTIONS ) ).toEqual( { blogname: 'Tom & Jerry <b>"</b>', detached_lines: 'x &amp;\ny', blog_upload_space: '7', detached_string: 'a & b <c> &' } );
	expect( initialValues( null ) ).toEqual( {} );
} );

test( 'a textarea\'s line breaks are posted as CRLF, typed LF, CR or CRLF alike; an input\'s value as it is', () => {
	const fields = classicFields( OPTIONS, { ...initialValues( OPTIONS ), detached_lines: 'a\nb\rc\r\nd', blogname: 'x' } );
	expect( fields.detached_lines ).toBe( 'a\r\nb\r\nc\r\nd' );
	expect( fields.blogname ).toBe( 'x' );
} );
