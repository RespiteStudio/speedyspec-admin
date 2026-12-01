/*
 * The functional core of the multisite themes lists (the network Themes list and Edit Site's
 * Themes tab, which share ms-themes-parts/table.js; a shared part, so that both pages' users load it): the rows shown, from the data and the rows
 * the answers gave; what each action, the update row and the toggle send; what a bulk action runs;
 * and the parts of the classic texts the table needs. Pure functions (filteredThemeAction() reads
 * the clicked link).
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** Whether a row is one the table can show: it names its stylesheet. Pure. */
export const isRow = ( value ) => Boolean( object( value ) && typeof value.id === 'string' && value.id !== '' );

/**
 * The rows shown: the data's rows, in order, each replaced by the row an answer gave for the same
 * stylesheet. Pure.
 *
 * @param {object[]} items     The data's rows.
 * @param {object}   overrides The rows the answers gave, by stylesheet.
 * @return {object[]} The rows.
 */
export function rowsWith( items, overrides ) {
	const fresh = object( overrides ) ?? {};
	return list( items ).filter( isRow ).map( ( item ) => ( isRow( fresh[ item.id ] ) ? fresh[ item.id ] : item ) );
}

/** Whether a request (`{ method, route, body }`) names a route the page can send. Pure. */
export const hasRequest = ( request ) => Boolean( object( request ) && typeof request.route === 'string' && request.route !== '' );

/** The body of a request, or an empty one. Pure. */
export const bodyOf = ( request ) => object( request?.body ) ?? {};

/** The row's core action `key` (enable, disable, delete) with a request, or null. Pure. */
export const requestAction = ( item, key ) => list( item?.actions ).find( ( action ) => action?.action === key && hasRequest( action.request ) ) ?? null;

/** The update row's request, when WordPress lets the update run here, or null. Pure. */
export const updateRequest = ( item ) => ( hasRequest( item?.update?.request ) ? item.update.request : null );

/** The toggle's request, when the theme's auto-updates can be changed, or null. Pure. */
export const toggleRequest = ( item ) => ( hasRequest( item?.autoUpdate?.toggle?.request ) ? item.autoUpdate.toggle.request : null );

/**
 * What a bulk action does with the checked rows, as updates.js splits them on `themes-network`:
 *
 * - `update-selected`: an update job for each checked row whose update WordPress lets run
 *   (updates.js skips rows without the `update` class);
 * - `delete-selected`: a delete job for each checked row WordPress gives Delete (an enabled
 *   theme, or the main site's, has none);
 * - anything else: one bulk write with every checked stylesheet.
 *
 * @param {string}   action The bulk action.
 * @param {object[]} items  The rows.
 * @param {string[]} ids    The checked stylesheets.
 * @return {{kind: 'update'|'delete'|'bulk', ids: string[]}} The plan.
 */
export function planBulk( action, items, ids ) {
	const checked = list( ids );
	const rows = list( items ).filter( ( item ) => checked.includes( item?.id ) );
	if ( action === 'update-selected' ) {
		return { kind: 'update', ids: rows.filter( ( item ) => updateRequest( item ) ).map( ( item ) => item.id ) };
	}
	if ( action === 'delete-selected' ) {
		return { kind: 'delete', ids: rows.filter( ( item ) => requestAction( item, 'delete' ) ).map( ( item ) => item.id ) };
	}
	return { kind: 'bulk', ids: checked };
}

/**
 * The argument of a translated format with one `%s` in a text made from it (`By Ann` of `By %s`),
 * or null when the text was not made from it. Pure.
 *
 * @param {string} format The translated format.
 * @param {string} text   The text.
 * @return {string|null} The argument.
 */
export function formatArg( format, text ) {
	const parts = String( format ?? '' ).split( /%(?:1\$)?s/ );
	const value = String( text ?? '' );
	if ( parts.length !== 2 || value.length < parts[ 0 ].length + parts[ 1 ].length || ! value.startsWith( parts[ 0 ] ) || ! value.endsWith( parts[ 1 ] ) ) {
		return null;
	}
	return value.slice( parts[ 0 ].length, value.length - parts[ 1 ].length );
}

/**
 * The core action a click in row actions plugins filtered (`actionsHtml`) runs, or null: as
 * updates.js on `themes-network`, a `a.delete` link deletes the row's theme; the classic Network
 * Enable and Network Disable links (`action=enable|disable` and the row's `theme`) run the row's
 * request. None for a click its own handler prevented, or on a plugin's link. Pure over the DOM.
 *
 * @param {Event}  event The click.
 * @param {object} item  The row (`id`, `actions`).
 * @return {object|null} The action.
 */
export function filteredThemeAction( event, item ) {
	if ( ! event || event.defaultPrevented ) {
		return null;
	}
	const link = event.target?.closest?.( 'a' );
	if ( ! link ) {
		return null;
	}
	if ( link.classList?.contains?.( 'delete' ) ) {
		return requestAction( item, 'delete' );
	}
	let params;
	try {
		params = new URL( link.getAttribute( 'href' ) ?? '', 'http://admin.invalid/wp-admin/network/' ).searchParams;
	} catch {
		return null;
	}
	const action = params.get( 'action' );
	if ( ( action !== 'enable' && action !== 'disable' ) || params.get( 'theme' ) !== item?.id ) {
		return null;
	}
	return requestAction( item, action );
}
