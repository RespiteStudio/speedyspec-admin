/*
 * The functional core of the Widgets page (widgets.js): the sidebars as ordered lists of widget
 * IDs (`{ [sidebarId]: string[] }`), and the two text steps the classic script takes on a widget's
 * markup. Pure: each function returns new values and changes none it is given.
 *
 * - add(), move(), remove(): what a drop, the chooser, a delete or Clear Inactive Widgets do to
 *   the lists, as the sortables leave them for `widgets-order` (saveOrder()).
 * - templateHtml(): an available widget's template form made a new widget's form, as addWidget()
 *   and the sortable's stop handler replace `__i__` and `%i%` inside every tag.
 * - serializeForm(): the widget form's fields as jQuery's serializeArray() gives them, which
 *   save() posts.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/** The lists of the sidebars given as data (`[ { id, widgets: [ { id } ] } ]`). */
export function layoutOf( sidebars ) {
	const layout = {};
	for ( const sidebar of list( sidebars ) ) {
		if ( typeof sidebar?.id === 'string' ) {
			layout[ sidebar.id ] = list( sidebar.widgets ).map( ( widget ) => widget?.id ).filter( ( id ) => typeof id === 'string' );
		}
	}
	return layout;
}

/** The sidebar whose list holds `id`, or null. */
export function sidebarOf( layout, id ) {
	for ( const [ sidebar, ids ] of Object.entries( layout ?? {} ) ) {
		if ( list( ids ).includes( id ) ) {
			return sidebar;
		}
	}
	return null;
}

/** `id` taken out of every list. */
export function remove( layout, id ) {
	const next = {};
	for ( const [ sidebar, ids ] of Object.entries( layout ?? {} ) ) {
		next[ sidebar ] = list( ids ).filter( ( entry ) => entry !== id );
	}
	return next;
}

/**
 * `id` put at `position` (from 0, kept within the list) in `sidebar`'s list, and nowhere else.
 *
 * @param {object} layout   The lists.
 * @param {string} sidebar  The sidebar.
 * @param {number} position Where it goes, from 0.
 * @param {string} id       The widget.
 * @return {object} The new lists.
 */
export function add( layout, sidebar, position, id ) {
	const next = remove( layout, id );
	const ids = [ ...list( next[ sidebar ] ) ];
	const at = Number.isInteger( position ) ? Math.min( Math.max( position, 0 ), ids.length ) : ids.length;
	ids.splice( at, 0, id );
	next[ sidebar ] = ids;
	return next;
}

/** `id` moved to `position` in `sidebar`'s list (its position counted without it). */
export function move( layout, id, sidebar, position ) {
	return add( layout, sidebar, position, id );
}

/** Whether two layouts hold the same lists. */
export function sameLayout( a, b ) {
	const keys = new Set( [ ...Object.keys( a ?? {} ), ...Object.keys( b ?? {} ) ] );
	for ( const key of keys ) {
		const left = list( a?.[ key ] );
		const right = list( b?.[ key ] );
		if ( left.length !== right.length || left.some( ( id, index ) => id !== right[ index ] ) ) {
			return false;
		}
	}
	return true;
}

/**
 * A template form made a new widget's: `__i__` and `%i%` replaced by `number` inside every tag
 * (names, IDs, `for`), not in the text between tags, as widgets.js does.
 *
 * @param {string}        html   The template's markup.
 * @param {number|string} number The new widget's number.
 * @return {string} The markup.
 */
export function templateHtml( html, number ) {
	if ( typeof html !== 'string' ) {
		return '';
	}
	return html.replace( /<[^<>]+>/g, ( tag ) => tag.replace( /__i__|%i%/g, String( number ) ) );
}

const SUBMITTABLE = /^(?:input|select|textarea|keygen)$/i;
const SUBMITTER = /^(?:submit|button|image|reset|file)$/i;
const CHECKABLE = /^(?:checkbox|radio)$/i;

const isDisabled = ( control ) => Boolean( control.disabled ) || Boolean( control.matches?.( ':disabled' ) );
const normalize = ( value ) => String( value ?? '' ).replace( /\r?\n/g, '\r\n' );

/**
 * The fields a widget's form sends, as jQuery's serializeArray() gives them: each named,
 * enabled input, select and textarea in document order, but not buttons or files; a checkbox or
 * radio only when checked; a select's selected, enabled options (each of a multiple select's);
 * line breaks as `\r\n`.
 *
 * @param {HTMLFormElement|null} form The form.
 * @return {Array<[string, string]>} The name and value pairs.
 */
export function serializeForm( form ) {
	const pairs = [];
	for ( const control of form?.elements ?? [] ) {
		const name = control.name;
		const type = String( control.type ?? '' );
		if ( ! name || isDisabled( control ) || ! SUBMITTABLE.test( control.nodeName ?? control.tagName ?? '' ) || SUBMITTER.test( type ) ) {
			continue;
		}
		if ( CHECKABLE.test( type ) ) {
			if ( control.checked ) {
				pairs.push( [ name, normalize( control.value ) ] );
			}
			continue;
		}
		if ( String( control.nodeName ).toUpperCase() === 'SELECT' ) {
			const options = [ ...( control.options ?? [] ) ];
			const chosen = type === 'select-one' ? options.filter( ( option, index ) => index === control.selectedIndex ) : options.filter( ( option ) => option.selected );
			for ( const option of chosen ) {
				if ( ! option.disabled && ! ( option.parentNode?.disabled && String( option.parentNode.nodeName ).toUpperCase() === 'OPTGROUP' ) ) {
					pairs.push( [ name, normalize( option.value ) ] );
				}
			}
			continue;
		}
		pairs.push( [ name, normalize( control.value ) ] );
	}
	return pairs;
}
