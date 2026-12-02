import { parentOf } from './tree.js';

/*
 * What Save Menu and Create Menu send (the functional core of the menu's writes). Pure.
 *
 * As nav-menu.js eventOnClickMenuSave() leaves the classic form: the positions renumbered 1..n in
 * list order, each parent the one the depths give (updateParentMenuItemDBId(), tree.js
 * parentOf()), the URL only for a custom link (the only item with a URL field), and the locations
 * as `{ key: checked }` for every location shown, so that WordPress unassigns only those this menu
 * held and the user unchecked.
 */

const text = ( value ) => ( typeof value === 'string' ? value : value === null || value === undefined ? '' : String( value ) );
const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/**
 * Whether a menu name may be saved: not empty once trimmed, as nav-menu.js checks it.
 *
 * @param {string} name The name typed.
 * @return {boolean} Whether it is valid.
 */
export const validName = ( name ) => typeof name === 'string' && name.trim() !== '';

/** The locations shown, as the route takes them: `{ key: checked }`. */
export const locationsBody = ( locations ) => Object.fromEntries( list( locations ).filter( ( entry ) => typeof entry?.key === 'string' ).map( ( entry ) => [ entry.key, entry.checked === true ] ) );

/** The items in order, as the route takes them. */
export function itemsBody( items ) {
	const shown = list( items );
	return shown.map( ( entry, index ) => ( {
		id: Number( entry.id ) || 0,
		objectId: Number( entry.objectId ) || 0,
		object: text( entry.object ),
		type: text( entry.type ),
		parentId: parentOf( shown, index ),
		position: index + 1,
		title: text( entry.title ),
		url: entry.type === 'custom' ? text( entry.url ) : '',
		attrTitle: text( entry.attrTitle ),
		target: entry.target === '_blank' ? '_blank' : '',
		classes: text( entry.classes ),
		xfn: text( entry.xfn ),
		description: text( entry.description ),
	} ) );
}

/**
 * What Save Menu posts (`POST nav-menus/<id>`).
 *
 * @param {{name: string, autoAdd: boolean, locations: Array|null}} menu  The form's menu fields.
 * @param {Array}                                                   items The items, in order.
 * @return {{name: string, autoAdd: boolean, locations: object, items: object[]}} The body.
 */
export function saveBody( menu, items ) {
	return {
		name: text( menu?.name ),
		autoAdd: menu?.autoAdd === true,
		locations: locationsBody( menu?.locations ),
		items: itemsBody( items ),
	};
}

/**
 * What Create Menu posts (`POST nav-menus`): Save's body with the add-new screen's location (Use
 * new menu) and the one-location case.
 *
 * @param {object} menu     The form's menu fields.
 * @param {Array}  items    The items (in the one-location case, those added).
 * @param {object} options
 * @param {string|null} options.useLocation   The location Use new menu gave.
 * @param {boolean}     options.zeroMenuState Whether the site has no menu and one location.
 * @return {object} The body.
 */
export function createBody( menu, items, { useLocation = null, zeroMenuState = false } = {} ) {
	const body = saveBody( menu, items );
	return {
		name: body.name,
		autoAdd: body.autoAdd,
		locations: body.locations,
		useLocation: text( useLocation ),
		zeroMenuState: zeroMenuState === true,
		items: body.items,
	};
}
