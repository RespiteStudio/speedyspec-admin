// queryRoute() (list-table-parts/page-chrome.js): a body in a route's query, for the DELETE
// requests that send none (api.del()), nested as PHP reads a query string. The All Sites and the
// network Users confirmations send their DELETE through it.
import { expect, test } from '@jest/globals';
import { queryRoute } from '../../../site/components/core/list-table-parts/page-chrome.js';

const fields = ( route ) => [ ...new URLSearchParams( route.split( '?' )[ 1 ] ?? '' ) ];

test( 'after the route\'s own query: a list as name[], an object as name[key], nested as deep as it goes', () => {
	const route = queryRoute( 'wp-admin/v1/network/users?context=network', { users: [ 7, 8 ], blogs: { 2: { 7: { mode: 'reassign', reassign: 22 } } } } );
	expect( route.split( '?' )[ 0 ] ).toBe( 'wp-admin/v1/network/users' );
	expect( fields( route ) ).toEqual( [
		[ 'context', 'network' ],
		[ 'users[]', '7' ],
		[ 'users[]', '8' ],
		[ 'blogs[2][7][mode]', 'reassign' ],
		[ 'blogs[2][7][reassign]', '22' ],
	] );
} );

test( 'a route without a query gets one; values are encoded', () => {
	const route = queryRoute( 'wp-admin/v1/network/sites', { action: 'delete_sites', ids: [ 2, 3 ], query: { s: 'a b&c' } } );
	expect( route ).toBe( 'wp-admin/v1/network/sites?action=delete_sites&ids%5B%5D=2&ids%5B%5D=3&query%5Bs%5D=a+b%26c' );
} );

test( 'null and undefined fields are left out; no fields leave the route as it is', () => {
	expect( queryRoute( 'wp-admin/v1/x?context=network', { a: null, b: undefined } ) ).toBe( 'wp-admin/v1/x?context=network' );
	expect( queryRoute( 'wp-admin/v1/x', null ) ).toBe( 'wp-admin/v1/x' );
	expect( queryRoute( 'wp-admin/v1/x', [ 1, 2 ] ) ).toBe( 'wp-admin/v1/x' );
} );

test( 'an empty list sends nothing for its name; booleans and numbers are their strings', () => {
	expect( fields( queryRoute( 'r', { ids: [], force: true, n: 0 } ) ) ).toEqual( [ [ 'force', 'true' ], [ 'n', '0' ] ] );
} );
