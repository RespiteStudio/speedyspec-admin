/*
 * What the delete confirmation of the network Users list posts (Functional Core, under the page's
 * shell in network-users-delete.js): the choices of its form and the body of the confirmed delete,
 * as classic's confirm_delete_users() form posts them to `dodelete`.
 *
 * The choices are `{ [site]: { [user]: { mode, reassign } } }`: `mode` the radio checked
 * (`delete`, `reassign`, or null for none) and `reassign` the select's value (`-1` for "Select a
 * user"). Every function is pure and returns new choices.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** Whether a select's value names no user, as common.js reads the multisite select ('' or '-1'). Pure. */
export const noUser = ( value ) => value === undefined || value === null || String( value ) === '' || String( value ) === '-1';

/** The choice of `user` on `site`, or the empty choice. Pure. */
export const choiceOf = ( choices, site, user ) => object( object( choices )?.[ site ] )?.[ user ] ?? { mode: null, reassign: '-1' };

/** The choices with `user`'s choice on `site` replaced by `next`. Pure. */
function withChoice( choices, site, user, next ) {
	const current = object( choices ) ?? {};
	return { ...current, [ site ]: { ...( object( current[ site ] ) ?? {} ), [ user ]: next } };
}

/** A radio checked: `delete` or `reassign` for `user` on `site`. Pure. */
export function chooseMode( choices, site, user, mode ) {
	return withChoice( choices, site, user, { ...choiceOf( choices, site, user ), mode: mode === 'reassign' ? 'reassign' : 'delete' } );
}

/**
 * A user chosen in the select of `user` on `site`: the Attribute radio is checked when the value
 * names a user and unchecked when it does not, as common.js keeps them in step. Pure.
 */
export function chooseUser( choices, site, user, value ) {
	const current = choiceOf( choices, site, user );
	const reassign = String( value ?? '-1' );
	let mode = noUser( reassign ) ? null : 'reassign';
	if ( mode === null && current.mode === 'delete' ) {
		mode = 'delete';
	}
	return withChoice( choices, site, user, { mode, reassign } );
}

/**
 * The body of the confirmed delete (`DELETE network/users`), as classic's form posts it: `users`,
 * every user listed (classic's `user[]`); `blogs[ site ][ user ]` for each site with content
 * listed for the user (classic's `blog[ user ][ site ]` select with its `delete[ site ][ user ]`
 * radio): `{ mode: 'reassign', reassign }` when Attribute is checked (the select's user, or -1
 * without one, which WordPress answers with `missing_reassign`, as classic), else
 * `{ mode: 'delete' }`. A site without content is sent nothing: classic posts no select for it,
 * and its hidden `delete` field does not reach `dodelete`'s choices. Pure.
 *
 * @param {object} data    The page's data (`users`, each with `sites`).
 * @param {object} choices The form's choices.
 * @return {{users: number[], blogs: object}} The body.
 */
export function deletionBody( data, choices ) {
	const body = { users: [], blogs: {} };
	for ( const user of list( data?.users ) ) {
		if ( ! Number.isInteger( user?.id ) ) {
			continue;
		}
		body.users.push( user.id );
		for ( const site of list( user.sites ) ) {
			if ( ! Number.isInteger( site?.id ) || site.hasContent !== true ) {
				continue;
			}
			const choice = choiceOf( choices, site.id, user.id );
			const entry = choice.mode === 'reassign'
				? { mode: 'reassign', reassign: /^[1-9][0-9]*$/.test( String( choice.reassign ) ) ? Number( choice.reassign ) : -1 }
				: { mode: 'delete' };
			body.blogs[ site.id ] = { ...( body.blogs[ site.id ] ?? {} ), [ user.id ]: entry };
		}
	}
	return body;
}

/** Appends `value` to `params` under `name`, a list as `name[]` and an object as `name[key]`. */
function appendParam( params, name, value ) {
	if ( value === null || value === undefined ) {
		return;
	}
	if ( Array.isArray( value ) ) {
		for ( const entry of value ) {
			appendParam( params, name + '[]', entry );
		}
		return;
	}
	if ( typeof value === 'object' ) {
		for ( const [ key, entry ] of Object.entries( value ) ) {
			appendParam( params, name + '[' + key + ']', entry );
		}
		return;
	}
	params.append( name, String( value ) );
}

/**
 * The route of the DELETE with its body in the query: `api.del()` sends no body, so each field
 * rides in the route, a list as `name[]` and an object as `name[key]`, as PHP reads a query string
 * into the request's parameters. Pure.
 *
 * @param {string} route The route WordPress gave (with `context=network`).
 * @param {object} body  The body.
 * @return {string} The route.
 */
export function deleteRoute( route, body ) {
	const params = new URLSearchParams();
	for ( const [ name, value ] of Object.entries( object( body ) ?? {} ) ) {
		appendParam( params, name, value );
	}
	const qs = params.toString();
	const base = String( route ?? '' );
	return qs ? base + ( base.includes( '?' ) ? '&' : '?' ) + qs : base;
}
