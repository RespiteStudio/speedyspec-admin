import { onBeforeUnmount, onMounted, reactive } from 'vue';
import { childrenOf, dropDepth } from './tree.js';

/*
 * Dragging the menu's items, as nav-menu.js initSortables() sets up jQuery UI's sortable on
 * `#menu-to-edit`, natively with pointer events:
 *
 * - The handle is an item's `.menu-item-handle` (not its controls); a drag starts after the
 *   pointer moves 2 pixels, and the click that ends it does nothing. The handle pans nothing on
 *   touch (`touch-action: none`, styles/frame.css), and from the press until the release no text is
 *   selected.
 * - The item's children travel with it: the block is hidden from the list and shown in a helper
 *   that follows the pointer, and a `.sortable-placeholder` with the block's height and the drop
 *   depth's `menu-item-depth-<n>` class shows where it drops.
 * - The drop place is counted by the middles of the other items; the depth comes from the
 *   helper's horizontal offset from the menu's edge (its right edge in RTL, rounded as classic) in steps of
 *   `depthStep` pixels (tree.js dropDepth(): between the next item's depth and one below the
 *   previous item, at most `maxDepth`, 0 first; dragged up over the previous item, the deepest).
 *
 * useItemDrag() is the imperative shell; the rules are tree.js's.
 */

export const DISTANCE = 2;

/** Where a pointer at `y` drops among items whose middles are `middles` (in order). Pure. */
export const dropIndex = ( middles, y ) => middles.filter( ( middle ) => middle < y ).length;

const rectOf = ( element ) => element?.getBoundingClientRect?.() ?? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };

/**
 * The drag of the editor's items.
 *
 * @param {object}   listRef The `ul#menu-to-edit` (a ref).
 * @param {Function} items   The items, in order (a getter).
 * @param {object}   options
 * @param {Function} options.onDrop Called with `{ from, to, depth }` (tree.js place()'s arguments).
 * @param {Function} [options.limits] `{ depthStep, maxDepth }` (a getter).
 * @param {Function} [options.rtl]    Whether the page is right to left (a getter).
 * @return {{state: object}} `state`: `active`, `ids` (the dragged block), `to`, `depth`,
 *         `before` (the ID of the item the placeholder shows before, or null for the end),
 *         `height`, `left`, `top`, `width`.
 */
export function useItemDrag( listRef, items, { onDrop, limits = () => ( {} ), rtl = () => globalThis.document?.body?.classList?.contains?.( 'rtl' ) === true } ) {
	const state = reactive( { active: false, ids: [], from: -1, to: -1, depth: 0, before: null, height: 0, left: 0, top: 0, width: 0 } );
	let start = null;
	let suppress = false;

	function onPointerDown( event ) {
		if ( event.button !== undefined && event.button !== 0 ) {
			return;
		}
		const list = listRef.value;
		const handle = event.target?.closest?.( '.menu-item-handle' );
		if ( ! list || ! handle || ! list.contains( handle ) || event.target.closest( 'input, textarea, button, select, option, a' ) ) {
			return;
		}
		const li = handle.closest( 'li.menu-item' );
		const id = Number( li?.id?.replace( 'menu-item-', '' ) ) || 0;
		const from = items().findIndex( ( entry ) => Number( entry.id ) === id );
		if ( from < 0 ) {
			return;
		}
		const box = rectOf( li );
		start = { x: event.clientX, y: event.clientY, from, offsetX: event.clientX - box.left, offsetY: event.clientY - box.top, width: box.width };
		globalThis.document?.addEventListener( 'selectstart', noSelect );
		globalThis.document?.addEventListener( 'pointermove', onPointerMove );
		globalThis.document?.addEventListener( 'pointerup', onPointerUp );
		globalThis.document?.addEventListener( 'pointercancel', onPointerCancel );
	}

	/** The block's elements and height, measured before it hides. */
	function begin() {
		const list = items();
		const block = [ start.from, ...childrenOf( list, start.from ) ].map( ( at ) => list[ at ] );
		const elements = block.map( ( entry ) => globalThis.document?.getElementById?.( 'menu-item-' + entry.id ) ).filter( Boolean );
		const first = rectOf( elements[ 0 ] );
		const last = rectOf( elements.at( -1 ) );
		state.ids = block.map( ( entry ) => entry.id );
		state.from = start.from;
		state.height = Math.max( 0, last.bottom - first.top - 2 );
		state.width = start.width;
		state.active = true;
		globalThis.getSelection?.()?.removeAllRanges?.();
	}

	/** The place and depth for the pointer: the other items' boxes, measured now. */
	function update( event ) {
		const list = items();
		const dragged = new Set( state.ids );
		const rest = list.filter( ( entry ) => ! dragged.has( entry.id ) );
		const boxes = rest.map( ( entry ) => rectOf( globalThis.document?.getElementById?.( 'menu-item-' + entry.id ) ) );
		state.left = event.clientX - start.offsetX;
		state.top = event.clientY - start.offsetY;
		const to = dropIndex( boxes.map( ( box ) => ( box.top + box.bottom ) / 2 ), event.clientY );
		const menu = rectOf( listRef.value );
		const offset = rtl() ? menu.right - ( state.left + state.width ) : state.left - menu.left;
		const previous = boxes[ to - 1 ];
		state.to = to;
		state.depth = dropDepth( list, state.from, to, offset, { ...limits(), above: Boolean( previous ) && state.top < previous.bottom, rtl: rtl() } );
		state.before = rest[ to ]?.id ?? null;
	}

	function onPointerMove( event ) {
		if ( ! start ) {
			return;
		}
		if ( ! state.active ) {
			if ( Math.abs( event.clientX - start.x ) < DISTANCE && Math.abs( event.clientY - start.y ) < DISTANCE ) {
				return;
			}
			begin();
		}
		event.preventDefault?.();
		update( event );
	}

	/** No text is selected from the press until the release (jQuery UI's mouse cancels the press). */
	function noSelect( event ) {
		event.preventDefault();
	}

	function stopListening() {
		globalThis.document?.removeEventListener( 'selectstart', noSelect );
		globalThis.document?.removeEventListener( 'pointermove', onPointerMove );
		globalThis.document?.removeEventListener( 'pointerup', onPointerUp );
		globalThis.document?.removeEventListener( 'pointercancel', onPointerCancel );
	}

	function reset() {
		start = null;
		Object.assign( state, { active: false, ids: [], from: -1, to: -1, depth: 0, before: null } );
	}

	function onPointerUp( event ) {
		stopListening();
		if ( ! state.active ) {
			start = null;
			return;
		}
		update( event );
		const drop = { from: state.from, to: state.to, depth: state.depth };
		suppress = true;
		globalThis.setTimeout( () => {
			suppress = false;
		}, 0 );
		reset();
		onDrop( drop );
	}

	function onPointerCancel() {
		stopListening();
		reset();
	}

	function onClickCapture( event ) {
		if ( suppress ) {
			suppress = false;
			event.preventDefault();
			event.stopPropagation();
		}
	}

	onMounted( () => {
		globalThis.document?.addEventListener( 'pointerdown', onPointerDown );
		globalThis.document?.addEventListener( 'click', onClickCapture, true );
	} );
	onBeforeUnmount( () => {
		globalThis.document?.removeEventListener( 'pointerdown', onPointerDown );
		globalThis.document?.removeEventListener( 'click', onClickCapture, true );
		stopListening();
	} );

	return { state };
}
