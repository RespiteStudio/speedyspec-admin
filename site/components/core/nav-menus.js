import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import { __ } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { adminHref } from './dashboard-parts/links.js';
import { preferencesRoute } from './meta-box-holder.js';
import { DieError, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import NavMenusSelection, { selectPath } from './nav-menus/selection.js';
import NavMenusSettingsColumn from './nav-menus/settings-column.js';
import NavMenusEditor, { useMenuEditor } from './nav-menus/editor.js';
import NavMenusLocations from './nav-menus/locations.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'nav-menus' ];

const ROUTE = 'wp-admin/v1/nav-menus';
const SCREEN = 'nav-menus';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );

/** The text of inline markup, as a screen reader hears it. */
function plainText( markup ) {
	const value = typeof markup === 'string' ? markup : '';
	if ( typeof globalThis.DOMParser === 'function' ) {
		return new globalThis.DOMParser().parseFromString( value, 'text/html' ).body.textContent ?? '';
	}
	return value.replace( /<[^>]*>/g, '' );
}

/*
 * The notices of a write that leads to another address (a new menu, the menu shown after a
 * deletion): shown by the page that address opens, as classic shows them after its redirect.
 */
let carried = null;

/**
 * Default implementation of core/nav-menus: the Menus screen (wp-admin/nav-menus.php) in its
 * classic markup: Manage with Live Preview, the tabs, the notices, the manage bar
 * (nav-menus/selection.js), and `#nav-menus-frame` with the left column
 * (nav-menus/settings-column.js) and the menu editor (nav-menus/editor.js, its items
 * nav-menus/item.js). The body has the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data. The page reproduces nav-menu.js and sends the
 * routes of the contract:
 *
 * - Select opens the chosen menu through the router.
 * - Create Menu and Save Menu post the form (nav-menus/save.js); the answer's notices show after
 *   the tabs (spoken), with the answer's page, or its redirect is followed with them. A refused
 *   new name shows WordPress's notices; any other failure is said and keeps the form as it is.
 * - Delete Menu asks classic's question (`window.confirm()`), then deletes the menu and opens the
 *   menu WordPress shows next in place of the deleted one's address, or follows the redirect.
 * - While the menu has unsaved changes, leaving the page asks classic's question (the router's
 *   leave warning, and `beforeunload` for the document); not on the add-new screen, as classic.
 * - Screen Options: the boxes ("Screen elements") and the advanced menu properties, saved for the
 *   user; a hidden property hides its fields in every item at once.
 * - The left column's boxes add items: `POST nav-menus/items`, the answer's items appended (or
 *   first) by the editor (`addItems( items, { top } )`); a failure is said.
 * - Manage Locations: Save Changes posts `nav-menus/locations` and shows the answer's page and
 *   "Menu locations updated."; a changed location warns on leaving until then.
 */
export default {
	name: 'NavMenus',
	components: { DieError, InlineMarkup, NavMenusSelection, NavMenusSettingsColumn, NavMenusEditor, NavMenusLocations },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		// The data shown: the router's, or the page a write answered.
		const shown = shallowRef( props.data );
		const { pageFailed, dieError, blocked } = usePageChrome( { get data() {
			return shown.value;
		} } );
		const { router, speak, where, failed, follow } = usePageActions( { pathname: '/wp-admin/nav-menus.php' } );
		const pageState = inject( 'pageState', null );
		const screenOptions = inject( 'screenOptions', null );

		const data = computed( () => ( isObject( shown.value ) ? shown.value : {} ) );
		const labels = computed( () => ( isObject( data.value.labels ) ? data.value.labels : {} ) );
		const menu = computed( () => ( isObject( data.value.menu ) ? data.value.menu : null ) );
		const selection = computed( () => ( isObject( data.value.selection ) ? data.value.selection : {} ) );
		const addNew = computed( () => selection.value.addNew === true );
		const hasList = computed( () => menu.value !== null && ! addNew.value );
		const href = ( path ) => adminHref( typeof path === 'string' ? path : '', where() );

		const editor = useMenuEditor( { labels: () => labels.value, speak, limits: () => ( isObject( data.value.limits ) ? data.value.limits : {} ) } );
		const messages = ref( [] );
		const busy = ref( false );
		const hiddenBoxes = ref( [] );
		const hiddenColumns = ref( [] );
		const locationsChanged = ref( false );

		// How many times the editor was shown afresh (a read, or a write's answer).
		let resets = 0;
		function display( next, notices = null ) {
			shown.value = next;
			locationsChanged.value = false;
			resets++;
			editor.reset( isObject( next?.menu ) ? next.menu : null );
			const options = isObject( next?.screenOptions ) ? next.screenOptions : {};
			hiddenBoxes.value = list( options.boxes ).filter( ( box ) => box?.hidden === true ).map( ( box ) => box.id );
			hiddenColumns.value = list( options.columns ).filter( ( column ) => column?.hidden === true ).map( ( column ) => column.key );
			const given = notices ?? carried ?? list( next?.messages );
			carried = null;
			messages.value = list( given ).filter( ( notice ) => isObject( notice ) && typeof notice.markup === 'string' );
			offerScreenOptions();
		}
		watch( () => props.data, ( next ) => display( next ) );

		function sayNotices( notices ) {
			for ( const notice of notices ) {
				speak( plainText( notice.markup ) );
			}
		}

		// Unsaved changes --------------------------------------------------------------------------

		const warns = computed( () => ( editor.dirty.value && hasList.value ) || locationsChanged.value );
		let released = false;
		let unmounted = false;
		function applyWarning() {
			pageState?.setDirty?.( editor.dirty.value && ! released );
			pageState?.setLeaveWarning?.( warns.value && ! released ? labels.value.unsavedChanges ?? null : null );
		}
		watch( warns, applyWarning );
		/** Before a write leaves the page: classic clears `onbeforeunload` (true), or puts it back (false). */
		function release( value ) {
			released = value;
			applyWarning();
		}
		function onBeforeUnload( event ) {
			if ( ! warns.value || released ) {
				return undefined;
			}
			const message = labels.value.unsavedChanges ?? '';
			event.preventDefault();
			event.returnValue = message;
			return message;
		}

		// Writes -----------------------------------------------------------------------------------

		/**
		 * Opens another address with the write's notices carried to the page it shows. When the
		 * navigation throws, or this page is still the one shown afterwards (refused, or the same
		 * instance took the new data and has shown them), nothing stays carried.
		 */
		async function leaveWith( notices, navigation ) {
			carried = notices;
			try {
				await navigation();
			} finally {
				await nextTick();
				if ( ! unmounted ) {
					carried = null;
				}
			}
		}

		/** Shows a write's answer: its page with its notices, or the address it leads to. */
		async function showAnswer( answer, options = undefined ) {
			const notices = list( answer?.notices ).filter( ( notice ) => isObject( notice ) && typeof notice.markup === 'string' );
			if ( typeof answer?.redirect === 'string' || typeof answer?.location === 'string' ) {
				release( true );
				await leaveWith( notices, () => follow( answer, options ) );
				return;
			}
			if ( isObject( answer?.page ) ) {
				released = false;
				display( answer.page, notices );
				applyWarning();
			} else {
				messages.value = notices;
			}
			sayNotices( notices );
		}

		async function save() {
			const current = menu.value;
			if ( busy.value || ! current || ! editor.mayPost() ) {
				return;
			}
			const id = Number( current.id ) || 0;
			busy.value = true;
			try {
				const answer = id > 0 ? await api.post( ROUTE + '/' + id, editor.body() ) : await api.post( ROUTE, editor.newBody( current ) );
				await showAnswer( answer );
				if ( id > 0 ) {
					emit( 'saved', answer );
				}
			} catch ( error ) {
				const refused = list( error?.data?.notices ).filter( ( notice ) => isObject( notice ) && typeof notice.markup === 'string' );
				if ( id === 0 && refused.length > 0 ) {
					messages.value = refused;
					sayNotices( refused );
				} else {
					await failed( error, 'The menu could not be saved:' );
				}
			} finally {
				busy.value = false;
			}
		}

		async function deleteMenu() {
			const id = Number( menu.value?.id ) || 0;
			if ( busy.value || id === 0 || ! globalThis.window?.confirm?.( labels.value.deleteMenuConfirm ?? '' ) ) {
				return;
			}
			busy.value = true;
			release( true );
			try {
				const answer = await api.del( ROUTE + '/' + id );
				const next = Number( answer?.page?.selection?.menuId ) || 0;
				if ( typeof answer?.redirect !== 'string' && next > 0 && router?.navigate ) {
					// The address names the deleted menu: the next one opens in its place.
					const notices = list( answer?.notices ).filter( ( notice ) => isObject( notice ) && typeof notice.markup === 'string' );
					await leaveWith( notices, () => router.navigate( href( 'nav-menus.php?menu=' + next ), { replace: true } ) );
				} else {
					await showAnswer( answer, { replace: true } );
				}
			} catch ( error ) {
				release( false );
				await failed( error, 'The menu could not be deleted:' );
			} finally {
				busy.value = false;
			}
		}

		/** The left column's add: `POST nav-menus/items`, the answer's items added to the editor. */
		async function addFromBoxes( items, { top = false } = {} ) {
			if ( ! menu.value || addNew.value ) {
				return false;
			}
			const before = resets;
			const menuId = Number( menu.value.id ) || 0;
			try {
				const answer = await api.post( ROUTE + '/items', { menu: menuId, items: list( items ) } );
				// Another menu opened (or the add-new screen) while the add was on its way: the
				// items are the other menu's draft orphans, not this one's.
				if ( ! menu.value || addNew.value || ( Number( menu.value.id ) || 0 ) !== menuId ) {
					return false;
				}
				await editor.addItems( list( answer?.items ), { top } );
				// A Save answered while the add was on its way showed the menu afresh, unchanged:
				// the new pending items are a change it did not store.
				if ( resets !== before && list( answer?.items ).length > 0 ) {
					editor.touch();
				}
				return true;
			} catch ( error ) {
				await failed( error, 'The menu items could not be added:' );
				return false;
			}
		}

		/** Manage Locations' Save Changes: `POST nav-menus/locations`, then the answer's page. */
		async function saveLocations( locations ) {
			if ( busy.value ) {
				return;
			}
			busy.value = true;
			try {
				release( true );
				const answer = await api.post( ROUTE + '/locations', { locations } );
				release( false );
				await showAnswer( answer );
			} catch ( error ) {
				release( false );
				await failed( error, 'The menu locations could not be saved:' );
			} finally {
				busy.value = false;
			}
		}

		function select( id ) {
			router?.navigate?.( href( selectPath( id ) ) );
		}

		// Screen Options ---------------------------------------------------------------------------

		let withdrawOptions = () => {};
		function offerScreenOptions() {
			withdrawOptions();
			withdrawOptions = () => {};
			const options = isObject( data.value.screenOptions ) ? data.value.screenOptions : null;
			if ( ! screenOptions?.set || ! options || options.show !== true || blocked.value || data.value.tab === 'locations' ) {
				return;
			}
			withdrawOptions = screenOptions.set( {
				sections: [ {
					id: 'nav-menus-boxes',
					legend: __( 'Screen elements', 'default' ),
					description: __( 'Some screen elements can be shown or hidden by using the checkboxes.', 'default' ) + ' ' + __( 'Expand or collapse the elements by clicking on their headings, and arrange them by dragging their headings or by clicking on the up and down arrows.', 'default' ),
					items: list( options.boxes ).map( ( box ) => ( { id: box.id, label: box.label, checked: ! hiddenBoxes.value.includes( box.id ) } ) ),
				} ],
				tableColumns: list( options.columns ).map( ( column ) => ( { key: column.key, label: column.label, hidden: hiddenColumns.value.includes( column.key ) } ) ),
				tableColumnsLegend: typeof options.columnsLegend === 'string' ? options.columnsLegend : null,
				onChange: onScreenOption,
			} ) ?? ( () => {} );
		}

		async function onScreenOption( id, value ) {
			const options = isObject( data.value.screenOptions ) ? data.value.screenOptions : {};
			let body;
			if ( id === 'hide-column' ) {
				if ( typeof value?.key !== 'string' ) {
					return;
				}
				const hidden = new Set( hiddenColumns.value );
				if ( value.hidden === true ) {
					hidden.add( value.key );
				} else {
					hidden.delete( value.key );
				}
				hiddenColumns.value = list( options.columns ).map( ( column ) => column.key ).filter( ( key ) => hidden.has( key ) );
				body = { columnsHidden: [ ...hiddenColumns.value ] };
			} else if ( list( options.boxes ).some( ( box ) => box.id === id ) ) {
				const hidden = new Set( hiddenBoxes.value );
				if ( value === false ) {
					hidden.add( id );
				} else {
					hidden.delete( id );
				}
				hiddenBoxes.value = list( options.boxes ).map( ( box ) => box.id ).filter( ( key ) => hidden.has( key ) );
				body = { hidden: [ ...hiddenBoxes.value ] };
			} else {
				return;
			}
			offerScreenOptions();
			try {
				await api.post( preferencesRoute( SCREEN ), body );
			} catch ( error ) {
				await failed( error, 'Could not save the screen options of Menus:' );
			}
		}

		const columns = computed( () => list( data.value.screenOptions?.columns ).map( ( column ) => ( { key: column.key, hidden: hiddenColumns.value.includes( column.key ) } ) ) );

		// Showing ----------------------------------------------------------------------------------

		display( props.data );
		onMounted( () => {
			globalThis.window?.addEventListener?.( 'beforeunload', onBeforeUnload );
			offerScreenOptions();
		} );
		onBeforeUnmount( () => {
			unmounted = true;
			globalThis.window?.removeEventListener?.( 'beforeunload', onBeforeUnload );
			withdrawOptions();
		} );

		const dismiss = ( index ) => {
			messages.value = messages.value.filter( ( _, at ) => at !== index );
		};
		const supportShown = ref( true );

		return {
			pageFailed, dieError, data, labels, menu, selection, addNew, href, editor, messages, busy, columns, hiddenBoxes,
			dismiss, supportShown, save, deleteMenu, select, addFromBoxes, saveLocations, locationsChanged, where,
			addItems: ( items, options ) => editor.addItems( items, options ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-nav-menus-failed">{{ $__( 'The menus could not be loaded.', 'wp-admin-site' ) }}</p>
		<DieError v-else-if="dieError" :error="dieError" classes="wp-admin-nav-menus-error" />
		<template v-else>
			<template v-if="data.liveLink">{{ ' ' }}<a class="page-title-action hide-if-no-customize" :href="href( data.liveLink.href )">{{ data.liveLink.label }}</a></template>
			<hr class="wp-header-end">

			<nav class="nav-tab-wrapper wp-clearfix" :aria-label="labels.secondaryMenu">
				<a v-for="tab in data.tabs ?? []" :key="tab.key" :href="href( tab.path )" :class="[ 'nav-tab', { 'nav-tab-active': tab.current } ]" :aria-current="tab.current ? 'page' : null">{{ tab.label }}</a>
			</nav>

			<div v-for="( message, index ) in messages" :key="index" :id="index === 0 ? 'message' : null" :class="[ 'notice', message.type === 'success' ? 'updated' : message.type === 'error' ? 'error' : message.type === 'warning' ? 'notice-warning' : 'notice-info', 'is-dismissible' ]">
				<p><InlineMarkup :html="message.markup" /></p>
				<button type="button" class="notice-dismiss" @click="dismiss( index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
			</div>
			<div v-if="data.supportNotice && supportShown" :id="messages.length === 0 ? 'message' : null" class="notice updated is-dismissible">
				<p><InlineMarkup :html="data.supportNotice.markup ?? ''" /></p>
				<button type="button" class="notice-dismiss" @click="supportShown = false"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
			</div>

			<template v-if="data.tab === 'locations'">
				<template v-if="data.locationsTable">
					<p>{{ data.locationsTable.intro }}</p>
					<NavMenusLocations :table="data.locationsTable" :labels="labels" :busy="busy" :where="where()" @save="saveLocations" @change="locationsChanged = true" />
				</template>
			</template>
			<template v-else-if="menu">
				<NavMenusSelection v-if="data.manage" :manage="data.manage" :menus="data.menus ?? []" :selected="addNew ? 0 : Number( selection.menuId ) || 0" @select="select" />
				<div id="nav-menus-frame" class="wp-clearfix">
					<NavMenusSettingsColumn :labels="labels" :add-new="addNew" :data="data" :hidden-boxes="hiddenBoxes" :add="addFromBoxes" @register-change="editor.touch" />
					<div id="menu-management-liquid">
						<div id="menu-management">
							<NavMenusEditor :editor="editor" :menu="menu" :labels="labels" :add-new="addNew" :columns="columns" :busy="busy" @save="save" @delete="deleteMenu" />
						</div>
					</div>
				</div>
			</template>
		</template>
	`,
};
