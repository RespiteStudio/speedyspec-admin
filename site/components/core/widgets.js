import { computed, inject, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';
import { __ } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml, { FILLED_EVENT } from '../../kit/LegacyHtml.js';
import { adminHref } from './dashboard-parts/links.js';
import { usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { add, layoutOf, move, remove, sameLayout, sidebarOf, templateHtml, serializeForm } from './widgets/layout.js';
import { useWidgetDrag } from './widgets/drag.js';
import { useDirtyWidgets } from './widgets/dirty.js';
import WidgetsAvailable from './widgets/available.js';
import WidgetsSidebar from './widgets/sidebar.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'widgets' ];

const ROUTE = 'wp-admin/v1/widgets';
const INACTIVE = 'wp_inactive_widgets';
// widgets.js opens a widget the chooser added, and says so, once the page has scrolled to it.
export const ADDED_DELAY_MS = 250;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );

// Each entry's own key for its part: data read again in place makes new entries under the same
// widget IDs, and their parts are made anew for them (widgets/widget.js keeps nodes per entry).
let entryKeys = 0;

/** A widget of the page, from the data's widget (or an available widget's). */
export function widgetEntry( raw, extra = {} ) {
	return reactive( {
		...raw,
		partKey: String( raw?.id ?? '' ) + '#' + String( ++entryKeys ),
		open: false,
		initialized: false,
		dirty: false,
		busy: false,
		announce: null,
		fills: 0,
		openRequest: 0,
		addNew: '',
		multiNumber: '',
		...extra,
	} );
}

/**
 * Default implementation of core/widgets: the classic Widgets screen (wp-admin/widgets.php with
 * classic widgets, widgets-form.php) in its classic markup: Manage with Live Preview, the
 * accessibility mode link, the messages, what plugins print on `widgets_admin_page`, the left
 * column with Available Widgets (widgets/available.js) and the inactive sidebars, the right column
 * with the theme's sidebars in one or two columns (widgets/sidebar.js, their widgets
 * widgets/widget.js), what plugins print on `sidebar_admin_page` and the screen's footer for the
 * core widgets (`footerHtml`). The body has the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data. The page reproduces widgets.js, an imperative shell
 * over the pure widgets/layout.js, and sends the routes of the contract:
 *
 * - Add (the chooser, widgets/chooser.js, or a drag from Available Widgets, widgets/drag.js): the
 *   widget is shown at once with its template form (`__i__` replaced by its number), opened,
 *   `widget-added` triggered once its scripts ran, then `POST widgets`; the chooser also says
 *   "Widget has been added to the selected sidebar". A failed add takes the widget away again.
 * - Save: `POST widgets/<id>` with the form's fields; the answer's form replaces the content, the
 *   title badge follows, Save reads "Saved" and `widget-updated` is triggered.
 * - Delete, or a drag back to Available Widgets: `DELETE widgets/<id>`; a single widget shows
 *   again among the available ones.
 * - A drag within or between sidebars: `POST widgets/layout` with the sidebars shown; a failure
 *   puts the widgets back.
 * - Clear Inactive Widgets: `POST widgets/clear-inactive`, no question asked, as classic.
 * - While a widget has unsaved changes (widgets/dirty.js), leaving asks classic's question.
 *
 * Every write (add, Save, delete, the layout, Clear Inactive Widgets) goes through one queue, one
 * at a time. A Save sends the fields of its click; the others read what they send when it is sent:
 * a layout names the widgets added before it and leaves out the adds still waiting, an add takes
 * its place from the layout stored, or put back, before it, and a delete names the sidebar
 * WordPress holds the widget in.
 *
 * The sidebars open and close in the page only. Failures are said in a page notice.
 * The page's root carries `js`, as admin-header.php turns the body's `no-js` into `js`: the
 * classic no-JS links (`hide-if-js`) hide and the toggles (`hide-if-no-js`) show.
 */
export default {
	name: 'Widgets',
	components: { InlineMarkup, LegacyHtml, WidgetsAvailable, WidgetsSidebar },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed, dieError } = usePageChrome( props );
		const { speak, failed, where } = usePageActions( { pathname: '/wp-admin/widgets.php' } );
		const pageState = inject( 'pageState', null );

		const data = computed( () => ( isObject( props.data ) ? props.data : {} ) );
		const labels = computed( () => ( isObject( data.value.labels ) ? data.value.labels : {} ) );
		const href = ( path ) => adminHref( typeof path === 'string' ? path : '', where() );

		const root = ref( null );
		const available = ref( [] );
		const sidebars = ref( [] );
		const widgets = reactive( {} );
		const layout = ref( {} );
		// The layout WordPress has stored, as far as the page knows: the data's, then each write's
		// that succeeded. A failed layout write puts the page back to it.
		let confirmed = {};
		// Every write, one at a time; the adds not yet answered.
		let writeQueue = Promise.resolve();
		const pendingAdds = new Set();
		// A layout without the adds still waiting, but `keep`: what WordPress will have stored.
		function withoutPending( value, keep = null ) {
			let next = value;
			for ( const id of pendingAdds ) {
				if ( id !== keep ) {
					next = remove( next, id );
				}
			}
			return next;
		}
		function enqueue( task ) {
			writeQueue = writeQueue.then( task ).catch( ( error ) => {
				// The queue goes on after a failure of a write's own handling.
				console.warn( 'A widget write could not be handled:', error );
			} );
			return writeQueue;
		}
		const messages = ref( [] );
		const clear = reactive( { enabled: false, label: '', description: '', busy: false } );
		const availableClosed = ref( false );
		const chooser = reactive( { forId: null } );
		const busySidebar = ref( null );

		/*
		 * The screen's footer (`footerHtml`: the editor settings and the core widgets' templates,
		 * as admin-footer.php prints them before the scripts start the widgets) has run once its
		 * fill is announced. The widgets start the core widget scripts' controls after it
		 * (widgets/widget.js, `wpAdminWidgetsFooter`).
		 */
		let footerDone = () => {};
		const footerReady = new Promise( ( resolve ) => {
			footerDone = resolve;
		} );
		provide( 'wpAdminWidgetsFooter', { ready: () => footerReady } );
		const onFooterFilled = ( event ) => {
			if ( event?.target?.classList?.contains?.( 'wp-admin-widgets-footer' ) ) {
				footerDone();
			}
		};

		const leaveText = () => __( 'The changes you made will be lost if you navigate away from this page.', 'default' );
		const dirty = useDirtyWidgets( { pageState, message: leaveText, reveal } );

		function load( next ) {
			const value = isObject( next ) ? next : {};
			let counter = 0;
			const domId = ( id ) => 'widget-' + ++counter + '_' + id;
			available.value = list( value.available ).filter( ( raw ) => isObject( raw ) && typeof raw.id === 'string' ).map( ( raw ) => widgetEntry( raw, { domId: domId( raw.id ) } ) );
			for ( const id of Object.keys( widgets ) ) {
				delete widgets[ id ];
			}
			const shown = list( value.sidebars ).filter( ( raw ) => isObject( raw ) && typeof raw.id === 'string' );
			sidebars.value = shown.map( ( raw ) => {
				for ( const widget of list( raw.widgets ) ) {
					if ( isObject( widget ) && typeof widget.id === 'string' ) {
						widgets[ widget.id ] = widgetEntry( widget, { domId: domId( widget.id ) } );
					}
				}
				return reactive( {
					id: raw.id,
					name: String( raw.name ?? '' ),
					description: typeof raw.description === 'string' ? raw.description : '',
					classes: list( raw.classes ).filter( ( name ) => typeof name === 'string' ),
					column: raw.column,
					kind: raw.kind === 'theme' || raw.kind === 'inactive' ? raw.kind : 'orphan',
					closed: raw.open !== true,
					gone: false,
				} );
			} );
			layout.value = layoutOf( shown );
			confirmed = layout.value;
			messages.value = list( value.messages ).filter( ( notice ) => isObject( notice ) && typeof notice.markup === 'string' );
			const given = isObject( value.clearInactive ) ? value.clearInactive : {};
			Object.assign( clear, { enabled: given.enabled === true, label: String( given.label ?? '' ), description: String( given.description ?? '' ), busy: false } );
			chooser.forId = null;
			dirty.clearAll();
		}
		watch( () => props.data, load );
		load( props.data );

		const sidebarById = ( id ) => sidebars.value.find( ( sidebar ) => sidebar.id === id ) ?? null;
		const widgetsOf = ( id ) => list( layout.value[ id ] ).map( ( widgetId ) => widgets[ widgetId ] ).filter( Boolean );
		const leftSidebars = computed( () => sidebars.value.filter( ( sidebar ) => sidebar.kind !== 'theme' ) );
		const themeSidebars = computed( () => sidebars.value.filter( ( sidebar ) => sidebar.kind === 'theme' ) );
		const column = ( number ) => themeSidebars.value.filter( ( sidebar ) => ( sidebar.column === 2 ? 2 : 1 ) === number );
		const chooserSidebars = computed( () => themeSidebars.value.filter( ( sidebar ) => ! sidebar.gone ).map( ( sidebar ) => ( { id: sidebar.id, name: sidebar.name } ) ) );
		const elementOf = ( entry ) => ( entry ? globalThis.document?.getElementById?.( entry.domId ) ?? null : null );

		function recountInactive() {
			clear.enabled = list( layout.value[ INACTIVE ] ).length > 0;
		}

		/*
		 * An orphaned sidebar emptied by a move or a delete goes, as widgets.js removes an
		 * `orphaned_widgets*` one. A sidebar the screen registers under its old ID goes too (classic
		 * keeps it until a reload: "covered, differs"): stored empty, WordPress no longer registers
		 * it, and a drop into it would be refused.
		 */
		function dropEmptiedOrphan( id ) {
			const sidebar = sidebarById( id );
			if ( sidebar?.kind === 'orphan' && list( layout.value[ id ] ).length === 0 ) {
				sidebar.gone = true;
			}
		}

		/*
		 * What a layout write sends: every sidebar shown, but not an orphaned one that is empty or
		 * gone. Stored empty, WordPress no longer registers it for the screen, so naming it again
		 * would refuse every later write; the server takes placed widgets out of the sidebars the
		 * body does not name.
		 */
		function layoutBody( value ) {
			const body = {};
			for ( const [ id, ids ] of Object.entries( value ) ) {
				const sidebar = sidebarById( id );
				if ( sidebar?.kind === 'orphan' && ( sidebar.gone || list( ids ).length === 0 ) ) {
					continue;
				}
				body[ id ] = [ ...list( ids ) ];
			}
			return body;
		}

		function toggleSidebar( sidebar ) {
			sidebar.closed = ! sidebar.closed;
			const jQuery = globalThis.jQuery;
			if ( typeof jQuery === 'function' && globalThis.document ) {
				jQuery( globalThis.document ).triggerHandler?.( 'wp-pin-menu' );
			}
		}

		// The unsaved widgets of the theme's sidebars open, the first one's first field focused.
		function reveal( ids ) {
			// In the document's order: the first column's sidebars, then the second's.
			const wanted = new Set( ids );
			const shown = [ ...column( 1 ), ...column( 2 ) ].flatMap( ( sidebar ) => widgetsOf( sidebar.id ) ).filter( ( entry ) => wanted.has( entry.id ) );
			for ( const entry of shown ) {
				if ( ! entry.open ) {
					entry.openRequest++;
				}
			}
			const first = elementOf( shown[ 0 ] );
			if ( first ) {
				( first.scrollIntoViewIfNeeded ?? first.scrollIntoView )?.call( first );
				nextTick( () => first.querySelector( '.widget-inside input, .widget-inside select, .widget-inside textarea, .widget-inside button' )?.focus?.() );
			}
		}

		// Writes -----------------------------------------------------------------------------------

		/**
		 * Adds an available widget to a sidebar at `position`: shown and opened at once, then
		 * stored. `chooser` says it and opens it after a moment, as the chooser does.
		 */
		async function addWidget( template, sidebarId, position, { chooser: fromChooser = false } = {} ) {
			const multi = template.multi === true;
			const number = multi ? Number( template.number ) : null;
			if ( ( multi && ! ( number > 0 ) ) || ! sidebarById( sidebarId ) ) {
				return;
			}
			const id = multi ? template.idBase + '-' + number : template.id;
			if ( widgets[ id ] ) {
				return;
			}
			const entry = widgetEntry( {
				id,
				idBase: template.idBase,
				number: multi ? number : null,
				name: template.name,
				title: '',
				description: template.description,
				formHtml: typeof template.formHtml === 'string' ? ( multi ? templateHtml( template.formHtml, number ) : template.formHtml ) : null,
				noForm: template.noForm === true,
				width: template.width,
				height: template.height,
				error: false,
				savable: template.savable !== false,
			}, {
				domId: multi ? String( template.domId ).replace( '__i__', String( number ) ) : 'new-' + template.domId,
				addNew: multi ? 'multi' : 'single',
				multiNumber: multi ? String( number ) : '',
				announce: 'widget-added',
			} );
			if ( multi ) {
				template.number = number + 1;
			} else {
				template.hidden = true;
			}
			widgets[ id ] = entry;
			layout.value = add( layout.value, sidebarId, position, id );
			const sidebar = sidebarById( sidebarId );
			sidebar.closed = false;
			await nextTick();

			const fields = serializeForm( elementOf( entry )?.querySelector( 'form' ) ?? null );
			entry.addNew = '';
			if ( fromChooser ) {
				globalThis.setTimeout( () => {
					entry.openRequest++;
					speak( __( 'Widget has been added to the selected sidebar', 'default' ), 'assertive' );
				}, ADDED_DELAY_MS );
			} else {
				entry.openRequest++;
			}

			entry.busy = true;
			pendingAdds.add( id );
			return enqueue( async () => {
				// Its sidebar and place as the layout is when the add is sent (a layout write queued
				// before it has been stored, or put back), counted without the other adds still
				// waiting, as WordPress has not stored them: each places itself in turn.
				const placedIn = sidebarOf( layout.value, id ) ?? sidebarId;
				const at = Math.max( list( withoutPending( layout.value, id )[ placedIn ] ).indexOf( id ), 0 );
				try {
					const answer = await api.post( ROUTE, { idBase: template.idBase, number: multi ? number : 0, sidebar: placedIn, position: at, fields } );
					confirmed = add( confirmed, placedIn, at, id );
					const stored = isObject( answer?.widget ) ? answer.widget : {};
					for ( const key of [ 'number', 'noForm', 'width', 'height', 'savable' ] ) {
						if ( key in stored ) {
							entry[ key ] = stored[ key ];
						}
					}
					if ( placedIn === INACTIVE ) {
						recountInactive();
					}
				} catch ( error ) {
					const shownIn = sidebarOf( layout.value, id );
					layout.value = remove( layout.value, id );
					delete widgets[ id ];
					dirty.clear( id );
					if ( ! multi ) {
						template.hidden = false;
					}
					if ( shownIn !== null ) {
						dropEmptiedOrphan( shownIn );
					}
					recountInactive();
					await failed( error, 'The widget could not be added:' );
				} finally {
					pendingAdds.delete( id );
					entry.busy = false;
				}
			} );
		}

		async function saveWidget( entry, form ) {
			// An old-style widget is not saved here (it has no Save; Enter in its form does nothing).
			if ( entry.savable === false || entry.busy || ( typeof form?.checkValidity === 'function' && ! form.checkValidity() ) ) {
				return;
			}
			// The fields of the click, as classic serializes them; the request waits its turn
			// (a save rewrites every instance of its ID base).
			const fields = serializeForm( form );
			entry.busy = true;
			return enqueue( async () => {
				// Gone while it waited (deleted, or cleared from Inactive Widgets): nothing to save.
				if ( widgets[ entry.id ] !== entry ) {
					entry.busy = false;
					return;
				}
				try {
					const answer = await api.post( ROUTE + '/' + encodeURIComponent( entry.id ), { fields } );
					const fresh = isObject( answer?.widget ) ? answer.widget : null;
					if ( fresh && typeof fresh.formHtml === 'string' && fresh.formHtml.length > 2 ) {
						entry.formHtml = fresh.formHtml;
						entry.title = typeof fresh.title === 'string' ? fresh.title : '';
						entry.initialized = true;
						entry.dirty = false;
						entry.announce = 'widget-updated';
						entry.fills++;
						dirty.clear( entry.id );
						if ( sidebarOf( layout.value, entry.id ) === INACTIVE ) {
							recountInactive();
						}
					}
				} catch ( error ) {
					await failed( error, 'The widget could not be saved:' );
				} finally {
					entry.busy = false;
				}
			} );
		}

		async function deleteWidget( entry ) {
			if ( entry.busy || sidebarOf( layout.value, entry.id ) === null ) {
				return;
			}
			entry.busy = true;
			return enqueue( async () => {
				// The sidebar WordPress holds it in when the delete is sent (a move queued after the
				// delete is shown already, but not stored).
				const sidebarId = sidebarOf( confirmed, entry.id ) ?? sidebarOf( layout.value, entry.id );
				try {
					if ( sidebarId === null ) {
						return;
					}
					const answer = await api.del( ROUTE + '/' + encodeURIComponent( entry.id ) + '?sidebar=' + encodeURIComponent( sidebarId ) );
					layout.value = remove( layout.value, entry.id );
					confirmed = remove( confirmed, entry.id );
					delete widgets[ entry.id ];
					dirty.clear( entry.id );
					// A single widget shows again among the available ones.
					const shown = isObject( answer?.available ) && typeof answer.available.id === 'string' ? answer.available.id : ( Number.isInteger( entry.number ) ? null : entry.id );
					const template = available.value.find( ( candidate ) => candidate.id === shown );
					if ( template ) {
						template.hidden = false;
					}
					dropEmptiedOrphan( sidebarId );
					if ( sidebarId === INACTIVE ) {
						recountInactive();
					}
				} catch ( error ) {
					await failed( error, 'The widget could not be deleted:' );
				} finally {
					entry.busy = false;
				}
			} );
		}

		/*
		 * The layout WordPress stored, with each add still waiting to be sent kept where the page
		 * shows it: a failed layout write puts the page back to it.
		 */
		function restoreConfirmed() {
			const shown = layout.value;
			let next = confirmed;
			for ( const id of pendingAdds ) {
				const sidebarId = sidebarOf( shown, id );
				if ( sidebarId !== null ) {
					next = add( next, sidebarId, list( shown[ sidebarId ] ).indexOf( id ), id );
				}
			}
			layout.value = next;
			for ( const sidebar of sidebars.value ) {
				if ( sidebar.kind === 'orphan' && list( next[ sidebar.id ] ).length > 0 ) {
					sidebar.gone = false;
				}
			}
		}

		/*
		 * A layout write: what it sends is the layout when it is sent. A failure puts the widgets
		 * back to the last layout WordPress stored, only when no newer layout is waiting.
		 */
		let layoutWrites = 0;
		function saveLayout( sidebarId ) {
			const mine = ++layoutWrites;
			return enqueue( async () => {
				// Not the adds still waiting: WordPress has not stored them, and each places
				// itself when it is sent.
				const sent = withoutPending( layout.value );
				const body = layoutBody( sent );
				busySidebar.value = sidebarId;
				try {
					await api.post( ROUTE + '/layout', { sidebars: body } );
					confirmed = sent;
					recountInactive();
				} catch ( error ) {
					if ( mine === layoutWrites ) {
						restoreConfirmed();
						recountInactive();
					}
					await failed( error, 'The widgets could not be arranged:' );
				} finally {
					if ( mine === layoutWrites ) {
						busySidebar.value = null;
					}
				}
			} );
		}

		async function clearInactive() {
			if ( clear.busy || ! clear.enabled ) {
				return;
			}
			clear.busy = true;
			return enqueue( async () => {
				try {
					await api.post( ROUTE + '/clear-inactive', {} );
					// What WordPress cleared: the inactive widgets it had stored.
					for ( const id of list( confirmed[ INACTIVE ] ) ) {
						delete widgets[ id ];
						dirty.clear( id );
						layout.value = remove( layout.value, id );
					}
					confirmed = { ...confirmed, [ INACTIVE ]: [] };
					recountInactive();
				} catch ( error ) {
					await failed( error, 'The inactive widgets could not be cleared:' );
				} finally {
					clear.busy = false;
				}
			} );
		}

		// The chooser --------------------------------------------------------------------------------

		function closeChooser() {
			const template = available.value.find( ( candidate ) => candidate.id === chooser.forId );
			chooser.forId = null;
			nextTick( () => elementOf( template )?.querySelector( '.widget-action' )?.focus?.() );
		}

		function choose( template ) {
			if ( chooser.forId !== null ) {
				closeChooser();
				return;
			}
			chooser.forId = template.id;
		}

		function chooserAdd( template, sidebarId ) {
			addWidget( template, sidebarId, list( layout.value[ sidebarId ] ).length, { chooser: true } );
			closeChooser();
		}

		// Dragging ---------------------------------------------------------------------------------

		let hovered = null;
		function onHover( sidebarId, dropped = null ) {
			if ( hovered && hovered.id !== sidebarId && ! ( sidebarId === null && dropped?.kind === 'sidebar' && dropped.sidebar === hovered.id ) ) {
				hovered.closed = true;
			}
			if ( sidebarId === null ) {
				hovered = null;
				return;
			}
			const sidebar = sidebarById( sidebarId );
			if ( sidebar?.closed ) {
				sidebar.closed = false;
				hovered = sidebar;
			} else if ( hovered?.id !== sidebarId ) {
				hovered = null;
			}
		}

		function onDrop( source, target ) {
			if ( source.from === 'available' ) {
				const template = available.value.find( ( candidate ) => candidate.id === source.id );
				if ( template && target.kind === 'sidebar' ) {
					addWidget( template, target.sidebar, target.position );
				}
				return;
			}
			const entry = widgets[ source.id ];
			if ( ! entry ) {
				return;
			}
			if ( target.kind === 'available' ) {
				deleteWidget( entry );
				return;
			}
			const previous = layout.value;
			const next = move( previous, entry.id, target.sidebar, target.position );
			if ( sameLayout( previous, next ) ) {
				return;
			}
			layout.value = next;
			dropEmptiedOrphan( source.sidebar );
			saveLayout( target.sidebar );
		}

		const drag = useWidgetDrag( { root: () => root.value, onDrop, onHover } );
		watch( () => drag.state.active, ( active ) => {
			if ( active && drag.state.source?.from === 'available' && chooser.forId !== null ) {
				chooser.forId = null;
			}
			// A widget dragged from a sidebar closes, as the sortable's start does.
			if ( active && drag.state.source?.from === 'sidebar' && widgets[ drag.state.source.id ] ) {
				widgets[ drag.state.source.id ].open = false;
			}
		} );

		const dragged = computed( () => {
			const source = drag.state.active ? drag.state.source : null;
			if ( ! source ) {
				return null;
			}
			const entry = source.from === 'available' ? available.value.find( ( candidate ) => candidate.id === source.id ) : widgets[ source.id ];
			return entry ? { entry, from: source.from, width: source.width } : null;
		} );
		const lifted = computed( () => ( dragged.value?.from === 'sidebar' ? dragged.value.entry.id : null ) );
		const overAvailable = computed( () => dragged.value !== null && drag.state.target?.kind === 'available' );
		const removing = computed( () => {
			if ( ! overAvailable.value ) {
				return null;
			}
			const entry = dragged.value.entry;
			return String( entry.name ?? '' ) + ( entry.title ? ': ' + entry.title : '' );
		} );
		const placeholderIn = ( id ) => ( dragged.value && drag.state.target?.kind === 'sidebar' && drag.state.target.sidebar === id ? drag.state.target.position : null );
		const helperStyle = computed( () => ( {
			position: 'fixed',
			left: drag.state.x - drag.state.offsetX + 'px',
			top: drag.state.y - drag.state.offsetY + 'px',
			width: dragged.value?.width ? dragged.value.width + 'px' : null,
			zIndex: 101,
			pointerEvents: 'none',
		} ) );

		// The page ---------------------------------------------------------------------------------

		onMounted( () => {
			globalThis.window?.addEventListener?.( 'beforeunload', dirty.onBeforeUnload );
			globalThis.document?.addEventListener?.( FILLED_EVENT, onFooterFilled );
			if ( typeof data.value.footerHtml !== 'string' ) {
				footerDone();
			}
		} );
		onBeforeUnmount( () => {
			globalThis.window?.removeEventListener?.( 'beforeunload', dirty.onBeforeUnload );
			globalThis.document?.removeEventListener?.( FILLED_EVENT, onFooterFilled );
			footerDone();
			pageState?.setDirty?.( false );
			pageState?.setLeaveWarning?.( null );
		} );

		const dismiss = ( index ) => {
			messages.value = messages.value.filter( ( _, at ) => at !== index );
		};

		return {
			pageFailed, dieError, data, labels, href, root, available, sidebars, layout, messages, clear, availableClosed, chooser, busySidebar,
			leftSidebars, column, chooserSidebars, widgetsOf, toggleSidebar, dismiss, dirty, drag, dragged, lifted, overAvailable, removing,
			placeholderIn, helperStyle, choose, chooserAdd, closeChooser, saveWidget, deleteWidget, clearInactive, addWidget,
			markDirty: ( entry ) => dirty.mark( entry.id ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-widgets-failed">{{ $__( 'The widgets could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else-if="dieError" class="wp-admin-widgets-error">
			<h2 v-if="dieError.heading">{{ dieError.heading }}</h2>
			<p><InlineMarkup :html="String( dieError.message ?? '' )" /></p>
		</div>
		<div v-else ref="root" class="wp-admin-widgets js">
			<template v-if="data.liveLink">{{ ' ' }}<a class="page-title-action hide-if-no-customize" :href="href( data.liveLink.href )">{{ data.liveLink.label }}</a></template>
			<div v-if="data.accessLink?.on" class="widget-access-link">
				<a id="access-on" :href="href( data.accessLink.on.href )">{{ data.accessLink.on.label }}</a>
			</div>
			<hr class="wp-header-end">

			<div v-for="( message, index ) in messages" :key="index" id="message" :class="[ 'notice', message.type === 'success' ? 'updated' : 'error', { 'is-dismissible': message.dismissible !== false } ]">
				<p><InlineMarkup :html="message.markup" /></p>
				<button v-if="message.dismissible !== false" type="button" class="notice-dismiss" @click="dismiss( index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
			</div>

			<LegacyHtml v-if="typeof data.adminPageHtml === 'string'" class="wp-admin-widgets-admin-page" :html="data.adminPageHtml" />

			<div class="widget-liquid-left">
				<div id="widgets-left" :class="{ chooser: chooser.forId !== null }">
					<WidgetsAvailable
						:available="available"
						:labels="labels"
						:closed="availableClosed"
						:chooser-for="chooser.forId"
						:sidebars="chooserSidebars"
						:removing="removing"
						@toggle="availableClosed = ! availableClosed"
						@choose="choose"
						@add="chooserAdd"
						@cancel="closeChooser"
					/>
					<WidgetsSidebar
						v-for="sidebar in leftSidebars"
						:key="sidebar.id"
						:sidebar="sidebar"
						:widgets="widgetsOf( sidebar.id )"
						:labels="labels"
						:placeholder="placeholderIn( sidebar.id )"
						:lifted="lifted"
						:hover="dragged !== null"
						:busy="busySidebar === sidebar.id"
						:clear-inactive="sidebar.kind === 'inactive' ? clear : null"
						@toggle="toggleSidebar( sidebar )"
						@save="saveWidget"
						@remove="deleteWidget"
						@dirty="markDirty"
						@clear="clearInactive"
					/>
				</div>
			</div>

			<div class="widget-liquid-right">
				<div id="widgets-right" :class="[ 'wp-clearfix', { 'single-sidebar': data.singleSidebar === true } ]">
					<div v-for="number in ( column( 2 ).length > 0 ? [ 1, 2 ] : [ 1 ] )" :key="number" :class="'sidebars-column-' + number">
						<WidgetsSidebar
							v-for="sidebar in column( number )"
							:key="sidebar.id"
							:sidebar="sidebar"
							:widgets="widgetsOf( sidebar.id )"
							:labels="labels"
							:placeholder="placeholderIn( sidebar.id )"
							:lifted="lifted"
							:hover="dragged !== null"
							:busy="busySidebar === sidebar.id"
							@toggle="toggleSidebar( sidebar )"
							@save="saveWidget"
							@remove="deleteWidget"
							@dirty="markDirty"
						/>
					</div>
				</div>
			</div>
			<br class="clear" />

			<div v-if="dragged" :class="[ 'widget', 'wp-admin-widgets-drag-helper', { deleting: overAvailable } ]" :style="helperStyle" aria-hidden="true">
				<div class="widget-top"><div class="widget-title"><h3>{{ dragged.entry.name }}<span class="in-widget-title">{{ dragged.entry.title ? ': ' + dragged.entry.title : '' }}</span></h3></div></div>
			</div>

			<LegacyHtml v-if="typeof data.sidebarPageHtml === 'string'" class="wp-admin-widgets-sidebar-page" :html="data.sidebarPageHtml" />
			<LegacyHtml v-if="typeof data.footerHtml === 'string'" class="wp-admin-widgets-footer" :html="data.footerHtml" />
		</div>
	`,
};
