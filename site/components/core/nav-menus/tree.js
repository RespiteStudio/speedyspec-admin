/*
 * The functional core of the menu's order (nav-menu.js, R-menus §6.3–6.4), over a flat list of
 * items in order, each with its `id` and `depth` (and, for the labels, `title`, `shown` and
 * `typeLabel`): an item's parent is the nearest item before it one level up, and its children are
 * the items after it that are deeper, up to the next item at its level or above. An item moves
 * with its children (a block), which shift by its own change of depth.
 *
 * - move(): the keyboard and `.field-move` moves of moveMenuItem(); canMove() and moveTargets()
 *   where refreshAdvancedAccessibilityOfItem() shows their buttons and whom they name.
 * - dropDepth() and place(): the depth and the place of a dragged block (initSortables()).
 * - parentOptions(), orderOptions(), setParent(), setOrder(): the Menu Parent and Menu Order
 *   selects (updateParentDropdown(), updateOrderDropdown(), changeMenuParent(),
 *   changeMenuOrder()).
 * - focusLabel(): the edit link's label (menuFocus, subMenuFocus, subMenuMoreDepthFocus).
 *
 * Pure: each function returns a new list, with new objects for the items whose depth changed.
 */

const depthOf = ( entry ) => ( Number.isInteger( entry?.depth ) && entry.depth > 0 ? entry.depth : 0 );
const idOf = ( entry ) => Number( entry?.id ) || 0;
const nameOf = ( entry ) => String( entry?.shown ?? entry?.title ?? '' );

/** The index of the nearest item before `index` at `depth`, or -1. */
function previousAt( items, index, depth ) {
	for ( let at = index - 1; at >= 0; at-- ) {
		if ( depthOf( items[ at ] ) === depth ) {
			return at;
		}
	}
	return -1;
}

/** The index of the parent of the item at `index`, or -1. */
function parentIndex( items, index ) {
	const depth = depthOf( items[ index ] );
	return depth === 0 ? -1 : previousAt( items, index, depth - 1 );
}

/**
 * The parent of the item at `index`, as updateParentMenuItemDBId() finds it: the ID of the nearest
 * item before it at one level less, 0 at the top level (or when there is none).
 *
 * @param {Array<{id: number, depth: number}>} items The items, in order.
 * @param {number}                             index The item.
 * @return {number} The parent's ID, or 0.
 */
export function parentOf( items, index ) {
	const at = parentIndex( items, index );
	return at < 0 ? 0 : idOf( items[ at ] );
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

/** The list with the block at `index` set to `depth`, its children shifted alike (moveHorizontally()). */
function shiftBlock( items, index, depth ) {
	const diff = depth - depthOf( items[ index ] );
	if ( diff === 0 ) {
		return [ ...items ];
	}
	const children = new Set( childrenOf( items, index ) );
	return items.map( ( entry, at ) => {
		if ( at === index ) {
			return { ...entry, depth };
		}
		return children.has( at ) ? { ...entry, depth: Math.max( 0, depthOf( entry ) + diff ) } : entry;
	} );
}

/** The block at `index` (the item and its children) and the rest of the list. */
function split( items, index ) {
	const size = 1 + childrenOf( items, index ).length;
	return { block: items.slice( index, index + size ), rest: [ ...items.slice( 0, index ), ...items.slice( index + size ) ] };
}

/** The block (an item, then its children) with the item at `depth`, the children shifted alike. */
function shifted( block, depth ) {
	const diff = depth - depthOf( block[ 0 ] );
	return diff === 0 ? block : block.map( ( entry, at ) => ( { ...entry, depth: at === 0 ? depth : Math.max( 0, depthOf( entry ) + diff ) } ) );
}

/** The rest with the block inserted at `at`. */
const insert = ( rest, at, block ) => [ ...rest.slice( 0, at ), ...block, ...rest.slice( at ) ];

/**
 * The list after a move of the item at `index`, as moveMenuItem() makes it. The item always moves
 * with its children:
 *
 * - `up`: before the previous item; into the first place it goes to the top level, and next to
 *   a sub item it takes that item's depth.
 * - `down`: after the next item (not past its children); when that item has children it becomes
 *   its first child. The last block stays.
 * - `top`: first. `left`: one level up. `right`: one level down, not for the first item nor for a
 *   child of the previous item.
 *
 * @param {Array}  items The items, in order.
 * @param {number} index The item moved.
 * @param {'up'|'down'|'left'|'right'|'top'} dir The move.
 * @return {Array} The new list (a copy when nothing moves).
 */
export function move( items, index, dir ) {
	let list = [ ...items ];
	const entry = list[ index ];
	if ( ! entry ) {
		return list;
	}
	const depth = depthOf( entry );
	switch ( dir ) {
		case 'up': {
			if ( index === 0 ) {
				return list;
			}
			const { block, rest } = split( list, index );
			let moved = index - 1 === 0 && depth !== 0 ? shifted( block, 0 ) : block;
			const previous = depthOf( list[ index - 1 ] );
			if ( previous !== 0 ) {
				moved = shifted( moved, previous );
			}
			return insert( rest, index - 1, moved );
		}
		case 'down': {
			const next = index + 1 + childrenOf( list, index ).length;
			if ( next >= list.length ) {
				return list;
			}
			const nests = childrenOf( list, next ).length > 0;
			const anchor = list[ next ];
			const { block, rest } = split( list, index );
			return insert( rest, rest.indexOf( anchor ) + 1, nests ? shifted( block, depthOf( anchor ) + 1 ) : block );
		}
		case 'top': {
			if ( index === 0 ) {
				return list;
			}
			const { block, rest } = split( list, index );
			return insert( rest, 0, block );
		}
		case 'left':
			return depth === 0 ? list : shiftBlock( list, index, depth - 1 );
		case 'right':
			if ( index === 0 || parentOf( list, index ) === idOf( list[ index - 1 ] ) ) {
				return list;
			}
			return shiftBlock( list, index, depth + 1 );
		default:
			return list;
	}
}

/**
 * Which of the `.field-move` buttons show for the item at `index`, as
 * refreshAdvancedAccessibilityOfItem() decides: Up one when it is not first; To the top when it is
 * not first and is top-level; Down one when it is neither first nor last, or first with an item at
 * its level after it; Out from under below the top level; Under when it is not first and not
 * already the previous item's child. `shown`: the buttons show at all (more than one item).
 *
 * @param {Array}  items The items, in order.
 * @param {number} index The item.
 * @return {{up: boolean, down: boolean, left: boolean, right: boolean, top: boolean, shown: boolean}} The buttons.
 */
export function canMove( items, index ) {
	const depth = depthOf( items[ index ] );
	const total = items.length;
	const sameLevelAfter = items.slice( index + 1 ).some( ( entry ) => depthOf( entry ) === depth );
	return {
		up: index !== 0,
		down: ( index + 1 !== total && index !== 0 ) || ( index === 0 && sameLevelAfter ),
		left: depth !== 0,
		right: index !== 0 && parentOf( items, index ) !== idOf( items[ index - 1 ] ),
		top: index !== 0 && depth === 0,
		shown: total > 1,
	};
}

/**
 * The items the Out from under and Under buttons name: the parent (`outFrom`, -1 at the top level)
 * and the nearest item before at the same level (`under`, -1 when none).
 *
 * @param {Array}  items The items, in order.
 * @param {number} index The item.
 * @return {{outFrom: number, under: number}} Their indexes.
 */
export function moveTargets( items, index ) {
	return { outFrom: parentIndex( items, index ), under: previousAt( items, index, depthOf( items[ index ] ) ) };
}

/**
 * The depth a dragged block takes, as the sortable's `sort` sets it: the horizontal offset of the
 * dragged item from the menu's edge in steps of `depthStep` pixels, kept between the depth of the
 * item after the drop and one level below the item before it (at most `maxDepth` levels, and 0
 * with no item before). Dragged up over the previous item (`above`) it takes the deepest place.
 *
 * @param {Array}  items    The items, in order.
 * @param {number} from     The index of the dragged item.
 * @param {number} to       Where it drops, an index of the list without the dragged block.
 * @param {number} offsetPx The offset from the menu's edge (RTL: from its right edge, inwards).
 * @param {object} options
 * @param {number}  options.depthStep Pixels per level (30).
 * @param {number}  options.maxDepth  The deepest level (11).
 * @param {boolean} [options.above]   Whether the item is dragged up over the previous item.
 * @param {boolean} [options.rtl]     Whether the page is right to left: nav-menu.js negates the
 *                                    floor of the (negative) offset, so a part step is a level.
 * @return {number} The depth.
 */
export function dropDepth( items, from, to, offsetPx, { depthStep = 30, maxDepth = 11, above = false, rtl = false } = {} ) {
	const { rest } = split( items, from );
	const previous = rest[ to - 1 ];
	const next = rest[ to ];
	const lowest = next ? depthOf( next ) : 0;
	const deepest = previous ? Math.min( depthOf( previous ) + 1, maxDepth ) : 0;
	const steps = ( Number( offsetPx ) || 0 ) / ( depthStep > 0 ? depthStep : 30 );
	// RTL: `-1 * pxToDepth( edge - menuEdge )` on the negative offset, so a part step counts.
	let depth = rtl ? 0 - Math.floor( -steps ) : Math.floor( steps );
	if ( depth > deepest || above ) {
		depth = deepest;
	} else if ( depth < lowest ) {
		depth = lowest;
	}
	return depth;
}

/**
 * The list with the block at `from` dropped at `to` (an index of the list without it) at `depth`,
 * its children shifted alike (the sortable's `stop`).
 *
 * @param {Array}  items The items, in order.
 * @param {number} from  The dragged item.
 * @param {number} to    Where it drops.
 * @param {number} depth Its new depth.
 * @return {Array} The new list.
 */
export function place( items, from, to, depth ) {
	if ( ! items[ from ] ) {
		return [ ...items ];
	}
	const { block, rest } = split( items, from );
	return insert( rest, Math.max( 0, Math.min( to, rest.length ) ), shifted( block, Math.max( 0, depth ) ) );
}

/**
 * The options of the item's Menu Parent select (updateParentDropdown()): "No Parent", then every
 * item but the item and its children, by their Navigation Label; the parent selected.
 *
 * @param {Array}  items  The items, in order.
 * @param {number} index  The item.
 * @param {object} labels The page's labels (`noParent`).
 * @return {Array<{value: number, label: string, selected: boolean}>} The options.
 */
export function parentOptions( items, index, labels ) {
	const parent = parentOf( items, index );
	const excluded = new Set( [ index, ...childrenOf( items, index ) ] );
	return [
		{ value: 0, label: String( labels?.noParent ?? '' ), selected: parent === 0 },
		...items.flatMap( ( entry, at ) => ( excluded.has( at ) ? [] : [ { value: idOf( entry ), label: String( entry?.title ?? '' ), selected: parent === idOf( entry ) } ] ) ),
	];
}

/** The indexes of the items whose parent is the item at `index`'s parent: its siblings and itself. */
function siblingsOf( items, index ) {
	const parent = parentOf( items, index );
	return items.flatMap( ( entry, at ) => ( parentOf( items, at ) === parent ? [ at ] : [] ) );
}

/** "%1$s of %2$s" (`ofTotal`) for a place among a total. */
const ofTotal = ( labels, at, total ) => String( labels?.ofTotal ?? '' ).replace( '%1$s', () => String( at ) ).replace( '%2$s', () => String( total ) );

/**
 * The options of the item's Menu Order select (updateOrderDropdown()): "i of n" for each place
 * among the items of its parent (the top-level items at the top level); its own selected.
 *
 * @param {Array}  items  The items, in order.
 * @param {number} index  The item.
 * @param {object} labels The page's labels (`ofTotal`).
 * @return {Array<{value: number, label: string, selected: boolean}>} The options.
 */
export function orderOptions( items, index, labels ) {
	const siblings = siblingsOf( items, index );
	const own = siblings.indexOf( index ) + 1;
	return siblings.map( ( at, position ) => ( { value: position + 1, label: ofTotal( labels, position + 1, siblings.length ), selected: position + 1 === own } ) );
}

/**
 * The list after the item's Menu Parent is set (changeMenuParent()): the block goes after the new
 * parent's last child, one level below it; with No Parent (0) to the end of the list, top-level.
 *
 * @param {Array}  items    The items, in order.
 * @param {number} index    The item.
 * @param {number} parentId The new parent's ID, or 0.
 * @return {Array} The new list (a copy when the parent may not be one).
 */
export function setParent( items, index, parentId ) {
	const id = Number( parentId ) || 0;
	const parentAt = id === 0 ? -1 : items.findIndex( ( entry ) => idOf( entry ) === id );
	if ( ! items[ index ] || ( id !== 0 && ( parentAt < 0 || parentAt === index || childrenOf( items, index ).includes( parentAt ) ) ) ) {
		return [ ...items ];
	}
	const depth = id === 0 ? 0 : depthOf( items[ parentAt ] ) + 1;
	const parent = items[ parentAt ];
	const { block, rest } = split( items, index );
	const moved = shifted( block, depth );
	if ( id === 0 ) {
		return [ ...rest, ...moved ];
	}
	const at = rest.indexOf( parent );
	return insert( rest, at + childrenOf( rest, at ).length + 1, moved );
}

/**
 * The list after the item's Menu Order is set (changeMenuOrder()): to an earlier place, before the
 * sibling that has it; to a later one, after that sibling's block. Its own place changes nothing.
 *
 * @param {Array}  items The items, in order.
 * @param {number} index The item.
 * @param {number} order The new place among its siblings, from 1.
 * @return {Array} The new list.
 */
export function setOrder( items, index, order ) {
	const siblings = siblingsOf( items, index );
	const target = siblings[ ( Number( order ) || 0 ) - 1 ];
	if ( target === undefined || target === index ) {
		return [ ...items ];
	}
	const earlier = index > target;
	const anchor = earlier ? items[ target ] : items[ target + childrenOf( items, target ).length ];
	const { block, rest } = split( items, index );
	const at = rest.indexOf( anchor );
	return insert( rest, earlier ? at : at + 1, block );
}

/**
 * The label of the item's edit link (refreshAdvancedAccessibilityOfItem()): `menuFocus` with its
 * place among the top-level items; below, `subMenuFocus` with its place among its parent's items
 * and the parent's name; from two levels down, `subMenuMoreDepthFocus` with the level too.
 *
 * @param {Array}  items  The items, in order (`shown` the title shown, `typeLabel`).
 * @param {number} index  The item.
 * @param {object} labels The page's labels.
 * @return {string} The label.
 */
export function focusLabel( items, index, labels ) {
	const entry = items[ index ];
	const depth = depthOf( entry );
	const fill = ( text, values ) => Object.entries( values ).reduce( ( result, [ key, value ] ) => result.replace( key, () => String( value ) ), String( text ?? '' ) );
	if ( depth === 0 ) {
		const top = items.flatMap( ( candidate, at ) => ( depthOf( candidate ) === 0 ? [ at ] : [] ) );
		return fill( labels?.menuFocus, { '%1$s': nameOf( entry ), '%2$s': entry?.typeLabel ?? '', '%3$d': top.indexOf( index ) + 1, '%4$d': top.length } );
	}
	const siblings = siblingsOf( items, index );
	const values = { '%1$s': nameOf( entry ), '%2$s': entry?.typeLabel ?? '', '%3$d': siblings.indexOf( index ) + 1, '%4$d': siblings.length, '%5$s': nameOf( items[ parentIndex( items, index ) ] ) };
	return depth < 2 ? fill( labels?.subMenuFocus, values ) : fill( labels?.subMenuMoreDepthFocus, { ...values, '%6$d': depth } );
}
