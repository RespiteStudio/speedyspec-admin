/*
 * The functional core of the menu's order (nav-menu.js §6.3–6.4), over a flat list of items in
 * order, each with its `id` and `depth`: an item's parent is the nearest item before it one level
 * up, and its children are the items after it that are deeper, up to the next item at its level or
 * above. Pure: each function returns a new list.
 *
 * The move and drag rules (moves, drop depth, the Menu Parent and Menu Order selects) join this
 * module with the left column's work.
 */

const depthOf = ( entry ) => ( Number.isInteger( entry?.depth ) && entry.depth > 0 ? entry.depth : 0 );

/**
 * The parent of the item at `index`, as updateParentMenuItemDBId() finds it: the ID of the nearest
 * item before it at one level less, 0 at the top level (or when there is none).
 *
 * @param {Array<{id: number, depth: number}>} items The items, in order.
 * @param {number}                             index The item.
 * @return {number} The parent's ID, or 0.
 */
export function parentOf( items, index ) {
	const depth = depthOf( items[ index ] );
	if ( depth === 0 ) {
		return 0;
	}
	for ( let at = index - 1; at >= 0; at-- ) {
		if ( depthOf( items[ at ] ) === depth - 1 ) {
			return Number( items[ at ].id ) || 0;
		}
	}
	return 0;
}

/**
 * The indexes of the children of the item at `index`, as childMenuItems() finds them: the items
 * after it that are deeper, up to the next one that is not.
 *
 * @param {Array<{depth: number}>} items The items, in order.
 * @param {number}                 index The item.
 * @return {number[]} The indexes.
 */
export function childrenOf( items, index ) {
	const depth = depthOf( items[ index ] );
	const children = [];
	for ( let at = index + 1; at < items.length && depthOf( items[ at ] ) > depth; at++ ) {
		children.push( at );
	}
	return children;
}

/**
 * The list without the item at `index`, its children one level up, as removeMenuItem() leaves it.
 *
 * @param {Array<{depth: number}>} items The items, in order.
 * @param {number}                 index The item removed.
 * @return {Array} The new list (the children are new objects with their new depth).
 */
export function removeAt( items, index ) {
	const children = new Set( childrenOf( items, index ) );
	return items.flatMap( ( entry, at ) => {
		if ( at === index ) {
			return [];
		}
		return children.has( at ) ? [ { ...entry, depth: Math.max( 0, depthOf( entry ) - 1 ) } ] : [ entry ];
	} );
}
