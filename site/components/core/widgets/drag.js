import { onBeforeUnmount, onMounted, reactive } from 'vue';

/*
 * Dragging widgets, as widgets.js sets up jQuery UI's draggable (the available widgets), sortables
 * (the sidebars) and droppable (Available Widgets), natively with pointer events:
 *
 * - The handle is a widget's title (`.widget-top > .widget-title`); a drag starts after the
 *   pointer moves 2 pixels (`distance: 2`), and the click that ends it does nothing.
 * - An available widget dropped on a sidebar is added there; a widget of a sidebar dropped on a
 *   sidebar moves there, or back on Available Widgets is deleted ("Deactivate %s" shows while it
 *   is over it). Nothing is dropped into an `orphaned_widgets*` sidebar from elsewhere (the
 *   sortable's `receive`); the orphans the screen registers under their old IDs take drops.
 * - While a drag is under way the document selects no text and pans nothing (`user-select` and
 *   `touch-action` none).
 * - A closed sidebar opens while a widget is over it, and closes again when the widget leaves
 *   without being dropped (`hoveredSidebar`, closeSidebar()).
 *
 * dropAt() is the pure rule over measured boxes; useWidgetDrag() the imperative shell that measures
 * the page's elements and tells the page what was dropped where.
 */

export const DISTANCE = 2;

/** Whether `point` (`{ x, y }`) is inside `rect` (`{ left, top, right, bottom }`). Pure. */
export const inside = ( point, rect ) => Boolean( rect ) && point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;

/**
 * Where a dragged widget would drop. Pure.
 *
 * @param {{x: number, y: number}} point The pointer.
 * @param {object} zones `{ available: rect|null, sidebars: [ { id, kind, rect, items: [ { id, rect } ] } ] }`.
 * @param {object} source `{ from: 'available'|'sidebar', id, sidebar? }`.
 * @return {object|null} `{ kind: 'available' }` (a sidebar's widget over Available Widgets), `{ kind:
 *         'sidebar', sidebar, position }` (the position from 0, counted without the dragged widget),
 *         or null.
 */
export function dropAt( point, zones, source ) {
	if ( source?.from === 'sidebar' && inside( point, zones?.available ) ) {
		return { kind: 'available' };
	}
	for ( const zone of Array.isArray( zones?.sidebars ) ? zones.sidebars : [] ) {
		if ( ! inside( point, zone.rect ) ) {
			continue;
		}
		// As the sortable's `receive`: only the `orphaned_widgets*` sidebars refuse widgets from elsewhere.
		if ( String( zone.id ).startsWith( 'orphaned_widgets' ) && ! ( source?.from === 'sidebar' && source.sidebar === zone.id ) ) {
			return null;
		}
		const items = ( Array.isArray( zone.items ) ? zone.items : [] ).filter( ( item ) => item.id !== source?.id );
		const position = items.filter( ( item ) => ( item.rect.top + item.rect.bottom ) / 2 < point.y ).length;
		return { kind: 'sidebar', sidebar: zone.id, position };
	}
	return null;
}

const rectOf = ( element ) => {
	const rect = element?.getBoundingClientRect?.();
	return rect ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height } : null;
};

/** The boxes of the page's drop zones, measured now. */
export function measure( root ) {
	const available = root?.querySelector?.( '#available-widgets' ) ?? null;
	const sidebars = [];
	for ( const list of root?.querySelectorAll?.( '.widgets-sortables[data-sidebar-kind]' ) ?? [] ) {
		const wrap = list.closest( '.widgets-holder-wrap' ) ?? list;
		if ( wrap.hidden ) {
			continue;
		}
		sidebars.push( {
			id: list.id,
			kind: list.getAttribute( 'data-sidebar-kind' ),
			closed: wrap.classList.contains( 'closed' ),
			rect: rectOf( wrap ),
			items: [ ...list.querySelectorAll( ':scope > .widget[data-widget-id]' ) ].filter( ( item ) => item.style.display !== 'none' ).map( ( item ) => ( { id: item.getAttribute( 'data-widget-id' ), rect: rectOf( item ) } ) ),
		} );
	}
	return { available: rectOf( available ), sidebars };
}

/**
 * The drag of the page's widgets.
 *
 * @param {object}   options
 * @param {Function} options.root   The page's root element (a getter).
 * @param {Function} options.onDrop Called with `( source, target )` when a widget is dropped on a
 *        target (dropAt()).
 * @param {Function} [options.onHover] Called with the sidebar ID a widget is over, or with null and
 *        the target it was dropped on (null when none) when the drag ends.
 * @return {{state: object}} `state`: `active`, `source` (`{ from, id, sidebar, name, title, width }`),
 *         `target`, `x`, `y`, `offsetX`, `offsetY`.
 */
export function useWidgetDrag( { root, onDrop, onHover = () => {} } ) {
	const state = reactive( { active: false, source: null, target: null, x: 0, y: 0, offsetX: 0, offsetY: 0 } );
	let start = null;
	let suppress = false;

	const FROZEN = [ 'user-select', 'touch-action' ];
	let saved = null;
	function freeze( on ) {
		const style = globalThis.document?.documentElement?.style;
		if ( ! style?.setProperty ) {
			return;
		}
		if ( on && saved === null ) {
			saved = FROZEN.map( ( name ) => [ name, style.getPropertyValue( name ) ] );
			for ( const name of FROZEN ) {
				style.setProperty( name, 'none' );
			}
		} else if ( ! on && saved !== null ) {
			for ( const [ name, value ] of saved ) {
				if ( value === '' ) {
					style.removeProperty( name );
				} else {
					style.setProperty( name, value );
				}
			}
			saved = null;
		}
	}

	function reset( dropped = null ) {
		freeze( false );
		start = null;
		state.active = false;
		state.source = null;
		state.target = null;
		onHover( null, dropped );
	}

	function onPointerDown( event ) {
		if ( event.button !== undefined && event.button !== 0 ) {
			return;
		}
		const handle = event.target?.closest?.( '.widget-top > .widget-title' );
		const widget = handle?.closest( '.widget[data-widget-id]' );
		if ( ! widget || ! root()?.contains?.( widget ) ) {
			return;
		}
		const list = widget.parentElement?.closest?.( '.widgets-sortables[data-sidebar-kind]' ) ?? null;
		const box = rectOf( widget ) ?? { left: 0, top: 0, width: 0 };
		start = {
			x: event.clientX,
			y: event.clientY,
			source: {
				from: list ? 'sidebar' : 'available',
				id: widget.getAttribute( 'data-widget-id' ),
				sidebar: list ? list.id : null,
				width: box.width,
			},
			offsetX: event.clientX - box.left,
			offsetY: event.clientY - box.top,
		};
		globalThis.document?.addEventListener( 'pointermove', onPointerMove );
		globalThis.document?.addEventListener( 'pointerup', onPointerUp );
		globalThis.document?.addEventListener( 'pointercancel', onPointerCancel );
	}

	function onPointerMove( event ) {
		if ( ! start ) {
			return;
		}
		if ( ! state.active ) {
			if ( Math.abs( event.clientX - start.x ) < DISTANCE && Math.abs( event.clientY - start.y ) < DISTANCE ) {
				return;
			}
			state.active = true;
			freeze( true );
			state.source = start.source;
			state.offsetX = start.offsetX;
			state.offsetY = start.offsetY;
		}
		event.preventDefault?.();
		state.x = event.clientX;
		state.y = event.clientY;
		state.target = dropAt( { x: event.clientX, y: event.clientY }, measure( root() ), state.source );
		onHover( state.target?.kind === 'sidebar' ? state.target.sidebar : null );
	}

	function stopListening() {
		globalThis.document?.removeEventListener( 'pointermove', onPointerMove );
		globalThis.document?.removeEventListener( 'pointerup', onPointerUp );
		globalThis.document?.removeEventListener( 'pointercancel', onPointerCancel );
	}

	function onPointerUp( event ) {
		stopListening();
		if ( ! state.active ) {
			start = null;
			return;
		}
		const target = dropAt( { x: event.clientX, y: event.clientY }, measure( root() ), state.source );
		const source = state.source;
		// The click that ends a drag does not open or close anything.
		suppress = true;
		globalThis.setTimeout( () => {
			suppress = false;
		}, 0 );
		reset( target );
		if ( target ) {
			onDrop( source, target );
		}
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

	// On the document, so that the page's root may come and go with its data.
	onMounted( () => {
		globalThis.document?.addEventListener( 'pointerdown', onPointerDown );
		globalThis.document?.addEventListener( 'click', onClickCapture, true );
	} );
	onBeforeUnmount( () => {
		globalThis.document?.removeEventListener( 'pointerdown', onPointerDown );
		globalThis.document?.removeEventListener( 'click', onClickCapture, true );
		stopListening();
		freeze( false );
	} );

	return { state };
}
