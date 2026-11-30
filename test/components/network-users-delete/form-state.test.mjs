// What the network delete confirmation posts (network-users-delete/form-state.js), against what
// classic's confirm_delete_users() form posts to `dodelete` (wp-admin/network/users.php:186-261)
// for the same choices: `user[]`, and for each site with content the radio `delete[site][user]`
// and the select `blog[user][site]`; a site without content has only a hidden
// `delete[site][user]=delete` and no `blog` field, so classic's `dodelete` acts on it through
// wpmu_delete_user() alone (Review Focus 5).
import { expect, test } from '@jest/globals';
import { chooseMode, chooseUser, deleteRoute, deletionBody } from '../../../site/components/core/network-users-delete/form-state.js';
import { deleteData, site, user } from './data.mjs';

/**
 * Classic's posted fields read as wp_admin_network_delete_users() takes them
 * (_wp_admin_network_users_posted_blogs()): each `blog[user][site]` with the mode of its
 * `delete[site][user]`, `reassign` only when the radio says so.
 */
function classicChoices( blog, del ) {
	const choices = {};
	for ( const [ userId, sites ] of Object.entries( blog ) ) {
		for ( const [ siteId, reassign ] of Object.entries( sites ) ) {
			choices[ userId ] = choices[ userId ] ?? {};
			choices[ userId ][ siteId ] = { mode: del[ siteId ]?.[ userId ] === 'reassign' ? 'reassign' : 'delete', reassign: Number( reassign ) };
		}
	}
	return choices;
}

/** The body's `blogs[site][user]` read as the route does (_wp_admin_network_users_body_blogs()). */
function nativeChoices( body ) {
	const choices = {};
	for ( const userId of body.users ) {
		for ( const [ siteId, perUser ] of Object.entries( body.blogs ) ) {
			const choice = perUser[ userId ];
			if ( ! choice ) {
				continue;
			}
			const reassign = choice.mode === 'reassign';
			choices[ userId ] = choices[ userId ] ?? {};
			choices[ userId ][ siteId ] = { mode: reassign ? 'reassign' : 'delete', reassign: reassign ? Number( choice.reassign ) : 0 };
		}
	}
	return choices;
}

// Two users: one with content on sites 2 and 3 and none on site 4, one with no sites at all.
const data = deleteData( {
	users: [
		user( 7, { sites: [ site( 2 ), site( 3 ), site( 4, { hasContent: false } ) ] } ),
		user( 8, { sites: [], noSites: true } ),
	],
} );

test( 'the classic form\'s fields: reassign on one site and delete on the other give classic\'s choices; the site without content and the user without sites are sent nothing', () => {
	let choices = {};
	choices = chooseMode( choices, 2, 7, 'reassign' );
	choices = chooseUser( choices, 2, 7, '22' );
	choices = chooseMode( choices, 3, 7, 'delete' );
	const body = deletionBody( data, choices );
	expect( body.users ).toEqual( [ 7, 8 ] );
	expect( body.blogs ).toEqual( { 2: { 7: { mode: 'reassign', reassign: 22 } }, 3: { 7: { mode: 'delete' } } } );
	// Classic posts the select of each site with content, the radios, and the hidden delete of site 4.
	const classic = classicChoices( { 7: { 2: '22', 3: '-1' } }, { 2: { 7: 'reassign' }, 3: { 7: 'delete' }, 4: { 7: 'delete' } } );
	const native = nativeChoices( body );
	expect( Object.keys( native ) ).toEqual( Object.keys( classic ) );
	for ( const [ siteId, choice ] of Object.entries( classic[ 7 ] ) ) {
		expect( native[ 7 ][ siteId ].mode ).toBe( choice.mode );
		if ( choice.mode === 'reassign' ) {
			expect( native[ 7 ][ siteId ].reassign ).toBe( choice.reassign );
		}
	}
	expect( Object.keys( native[ 7 ] ) ).toEqual( Object.keys( classic[ 7 ] ) );
} );

test( 'the classic form\'s fields: a reassign without a user is sent as classic\'s select posts it (-1), which WordPress answers with missing_reassign', () => {
	const body = deletionBody( data, chooseMode( chooseMode( {}, 2, 7, 'reassign' ), 3, 7, 'delete' ) );
	expect( body.blogs[ 2 ][ 7 ] ).toEqual( { mode: 'reassign', reassign: -1 } );
	expect( classicChoices( { 7: { 2: '-1' } }, { 2: { 7: 'reassign' } } )[ 7 ][ 2 ] ).toEqual( { mode: 'reassign', reassign: -1 } );
} );

test( 'the classic form\'s fields: choosing a user checks Attribute, and going back to "Select a user" unchecks it, as common.js keeps them in step', () => {
	let choices = chooseUser( {}, 2, 7, '22' );
	expect( choices[ 2 ][ 7 ] ).toEqual( { mode: 'reassign', reassign: '22' } );
	choices = chooseUser( choices, 2, 7, '-1' );
	expect( choices[ 2 ][ 7 ] ).toEqual( { mode: null, reassign: '-1' } );
} );

test( 'the classic form\'s fields: a choice for a site or user the data does not list is never sent', () => {
	const choices = chooseMode( chooseMode( chooseMode( {}, 2, 7, 'delete' ), 3, 7, 'delete' ), 9, 7, 'delete' );
	const body = deletionBody( data, chooseMode( choices, 2, 99, 'delete' ) );
	expect( Object.keys( body.blogs ).sort() ).toEqual( [ '2', '3' ] );
	expect( Object.keys( body.blogs[ 2 ] ) ).toEqual( [ '7' ] );
} );

test( 'deleteRoute: the body rides in the DELETE route\'s query, nested as PHP reads it', () => {
	const route = deleteRoute( 'wp-admin/v1/network/users?context=network', { users: [ 7, 8 ], blogs: { 2: { 7: { mode: 'reassign', reassign: 22 } } } } );
	const [ path, qs ] = route.split( '?' );
	expect( path ).toBe( 'wp-admin/v1/network/users' );
	expect( [ ...new URLSearchParams( qs ) ] ).toEqual( [
		[ 'context', 'network' ],
		[ 'users[]', '7' ],
		[ 'users[]', '8' ],
		[ 'blogs[2][7][mode]', 'reassign' ],
		[ 'blogs[2][7][reassign]', '22' ],
	] );
} );
