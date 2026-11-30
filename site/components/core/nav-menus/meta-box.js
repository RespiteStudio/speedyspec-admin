import { computed, inject, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';
import { adminHref } from '../dashboard-parts/links.js';
import { usePageActions } from '../list-table-parts/page-chrome.js';

/*
 * A post type or taxonomy box of Add menu items (`#posttype-<name>` or `#taxonomy-<name>`), as
 * wp_nav_menu_item_post_type_meta_box() and wp_nav_menu_item_taxonomy_meta_box() print it and
 * nav-menu.js runs it:
 *
 * - The tabs (Most Recent or Most Used, View All, Search) from the panel WordPress sends, the
 *   current one from the data. A tab not read yet is read from `GET nav-menus/meta-box` (Search
 *   needs none); changing tabs unchecks the box, focuses the search field and sets
 *   `has-no-menu-item` when the tab lists nothing (attachTabsPanelListeners(); emitted as `empty`).
 * - View All's pages (paginate_links()'s links, above and below): each reads that page.
 * - Search: 500 ms after the last input (attachQuickSearchListeners()); more than one character
 *   reads the results ("%d Search Results Found", or "No results found." with
 *   `has-no-menu-item`, both spoken assertively), less clears them ("Search results cleared"); the
 *   same search again reads nothing.
 * - Select All checks or unchecks the tab's items; checking every item checks it.
 * - Add to Menu adds the checked items of the tab through the column's `add()`, with the spinner,
 *   first when one is Home or the front page (`add-to-top`); in the one-location case with nothing
 *   checked, every page of View All (addSelectedToMenu()). Then the checks are cleared.
 * - In the one-location case the Pages box does that once when it is shown, as nav-menu.js init()
 *   does: View All's first page (read from the route) is added.
 *
 * Hierarchical items nest in `ul.children` as the checklist walker prints them. Every text is
 * text. Every input is disabled when WordPress says so (`disabled`).
 */

const ROUTE = 'wp-admin/v1/nav-menus/meta-box';
const SEARCH_MS = 500;
const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/**
 * The links of paginate_links() for a page of View All: one page at each end and two around the
 * current one, dots between, Previous and Next. Pure.
 *
 * @param {number} current The page shown.
 * @param {number} total   The pages.
 * @return {Array<{kind: string, page?: number}>} `prev`, `page`, `current`, `dots`, `next`.
 */
export function pageLinks( current, total ) {
	if ( ! ( total > 1 ) ) {
		return [];
	}
	const links = [];
	if ( current > 1 ) {
		links.push( { kind: 'prev', page: current - 1 } );
	}
	let dots = false;
	for ( let page = 1; page <= total; page++ ) {
		if ( page === current ) {
			links.push( { kind: 'current', page } );
			dots = true;
		} else if ( page <= 1 || ( page >= current - 2 && page <= current + 2 ) || page > total - 1 ) {
			links.push( { kind: 'page', page } );
			dots = true;
		} else if ( dots ) {
			links.push( { kind: 'dots' } );
			dots = false;
		}
	}
	if ( current < total ) {
		links.push( { kind: 'next', page: current + 1 } );
	}
	return links;
}

/** The items of a panel as the checklist walker nests them: `[ { item, index, children } ]`. Pure. */
export function nestItems( items ) {
	const roots = [];
	const stack = [];
	list( items ).forEach( ( item, index ) => {
		const depth = Number.isInteger( item?.depth ) && item.depth > 0 ? item.depth : 0;
		while ( stack.length > depth ) {
			stack.pop();
		}
		const node = { item, index, children: [] };
		( stack.length > 0 ? stack.at( -1 ).children : roots ).push( node );
		stack.push( node );
	} );
	return roots;
}

/** One checklist entry (Walker_Nav_Menu_Checklist::start_el()) and its children. */
const Checklist = {
	name: 'NavMenusChecklist',
	props: {
		nodes: { type: Array, required: true },
		checked: { type: Object, required: true },
		tab: { type: String, required: true },
		disabled: { type: Boolean, default: false },
	},
	emits: [ 'check' ],
	template: `
		<li v-for="node in nodes" :key="node.index">
			<label class="menu-item-title"><input type="checkbox" :disabled="disabled" :class="[ 'menu-item-checkbox', { 'add-to-top': node.item.addToTop } ]" :name="'menu-item[' + node.item.key + '][menu-item-object-id]'" :value="String( node.item.objectId )" :checked="checked.has( tab + ':' + node.index )" @change="$emit( 'check', node.index, $event.target.checked )" /> {{ node.item.label }}<template v-if="node.item.postStates?.length"> — <span v-for="( state, at ) in node.item.postStates" :key="at" class="post-state">{{ state }}{{ at + 1 < node.item.postStates.length ? ', ' : '' }}</span></template></label>
			<input type="hidden" class="menu-item-db-id" :name="'menu-item[' + node.item.key + '][menu-item-db-id]'" value="0" />
			<input type="hidden" class="menu-item-object" :name="'menu-item[' + node.item.key + '][menu-item-object]'" :value="node.item.object" />
			<input type="hidden" class="menu-item-parent-id" :name="'menu-item[' + node.item.key + '][menu-item-parent-id]'" :value="String( node.item.parentId )" />
			<input type="hidden" class="menu-item-type" :name="'menu-item[' + node.item.key + '][menu-item-type]'" :value="node.item.type" />
			<input type="hidden" class="menu-item-title" :name="'menu-item[' + node.item.key + '][menu-item-title]'" :value="node.item.title" />
			<input type="hidden" class="menu-item-url" :name="'menu-item[' + node.item.key + '][menu-item-url]'" :value="node.item.url" />
			<input type="hidden" class="menu-item-target" :name="'menu-item[' + node.item.key + '][menu-item-target]'" :value="node.item.target" />
			<input type="hidden" class="menu-item-attr-title" :name="'menu-item[' + node.item.key + '][menu-item-attr-title]'" :value="node.item.attrTitle" />
			<input type="hidden" class="menu-item-classes" :name="'menu-item[' + node.item.key + '][menu-item-classes]'" :value="node.item.classes" />
			<input type="hidden" class="menu-item-xfn" :name="'menu-item[' + node.item.key + '][menu-item-xfn]'" :value="node.item.xfn" />
			<ul v-if="node.children.length" class="children">
				<NavMenusChecklist :nodes="node.children" :checked="checked" :tab="tab" :disabled="disabled" @check="( index, value ) => $emit( 'check', index, value )" />
			</ul>
		</li>
	`,
};

/** The route's item for a checklist entry, as getItemData( 'add-menu-item' ) reads its fields. */
const itemOf = ( entry ) => ( {
	id: 0,
	objectId: Number( entry.objectId ) || 0,
	object: String( entry.object ?? '' ),
	parentId: Number( entry.parentId ) || 0,
	position: 0,
	type: String( entry.type ?? '' ),
	title: String( entry.title ?? '' ),
	url: String( entry.url ?? '' ),
	description: '',
	attrTitle: String( entry.attrTitle ?? '' ),
	target: String( entry.target ?? '' ),
	classes: String( entry.classes ?? '' ),
	xfn: String( entry.xfn ?? '' ),
} );

export default {
	name: 'NavMenusMetaBox',
	components: { Checklist },
	props: {
		box: { type: Object, required: true },
		labels: { type: Object, required: true },
		disabled: { type: Boolean, default: false },
		oneLocation: { type: Boolean, default: false },
		// `( items, { top } ) => Promise<boolean>`: the column's add.
		add: { type: Function, required: true },
	},
	emits: [ 'empty' ],
	setup( props, { emit } ) {
		const { speak, failed } = usePageActions( { pathname: '/wp-admin/nav-menus.php' } );
		const pageLocation = inject( 'pageLocation', null );
		const kind = props.box.kind === 'taxonomy' ? 'taxonomy' : 'post_type';
		const name = kind === 'taxonomy' ? String( props.box.id ).replace( /^add-/, '' ) : String( props.box.id ).replace( /^add-post-type-/, '' );
		const first = props.box.panel ?? {};
		const tabs = list( first.tabs );
		const current = ref( typeof first.current === 'string' ? first.current : tabs[ 0 ]?.key ?? '' );
		const panels = reactive( { [ current.value ]: first } );
		const checked = ref( new Set() );
		const selectAll = ref( false );
		const adding = ref( false );
		const searching = ref( false );
		const query = ref( '' );
		const root = ref( null );
		let timer = null;
		let lastSearch = '';

		/** The classic ids of the box's parts. */
		const ids = kind === 'taxonomy' ? {
			root: 'taxonomy-' + name,
			tabs: 'taxonomy-' + name + '-tabs',
			tabsClass: 'taxonomy-tabs add-menu-item-tabs',
			rootClass: 'taxonomydiv',
			panel: { 'most-used': 'tabs-panel-' + name + '-pop', all: 'tabs-panel-' + name + '-all', search: 'tabs-panel-search-taxonomy-' + name },
			checklist: { 'most-used': name + 'checklist-pop', all: name + 'checklist', search: name + '-search-checklist' },
			order: [ 'most-used', 'all', 'search' ],
			search: 'quick-search-taxonomy-' + name,
			itemsType: 'taxonomy-' + name,
			submit: 'submit-taxonomy-' + name,
			submitName: 'add-taxonomy-menu-item',
			searchDisabled: false,
		} : {
			root: 'posttype-' + name,
			tabs: 'posttype-' + name + '-tabs',
			tabsClass: 'posttype-tabs add-menu-item-tabs',
			rootClass: 'posttypediv',
			panel: { recent: 'tabs-panel-posttype-' + name + '-most-recent', all: name + '-all', search: 'tabs-panel-posttype-' + name + '-search' },
			checklist: { recent: name + 'checklist-most-recent', all: name + 'checklist', search: name + '-search-checklist' },
			order: [ 'recent', 'search', 'all' ],
			search: 'quick-search-posttype-' + name,
			itemsType: 'posttype-' + name,
			submit: 'submit-posttype-' + name,
			submitName: 'add-post-type-menu-item',
			searchDisabled: true,
		};

		const tabOf = ( key ) => tabs.find( ( tab ) => tab.key === key ) ?? { key, label: '', region: '' };
		const itemsOf = ( key ) => list( panels[ key ]?.items );
		const nodesOf = ( key ) => nestItems( itemsOf( key ) );
		const hasItems = ( key ) => itemsOf( key ).length > 0;

		function clearChecks() {
			checked.value = new Set();
			selectAll.value = false;
		}

		async function read( tab, params = {} ) {
			try {
				const answer = await api.get( ROUTE, { box: props.box.id, tab, ...params } );
				panels[ tab ] = answer && typeof answer === 'object' ? answer : { items: [] };
				return true;
			} catch ( error ) {
				await failed( error, 'The menu items box could not be read:' );
				return false;
			}
		}

		async function choose( key ) {
			clearChecks();
			current.value = key;
			if ( key !== 'search' && ! panels[ key ] ) {
				await read( key, { paged: 1 } );
			}
			emit( 'empty', ! hasItems( key ) );
			await nextTick();
			root.value?.querySelector?.( '.quick-search' )?.focus?.();
		}

		async function page( number ) {
			clearChecks();
			await read( 'all', { paged: number } );
		}

		const pages = computed( () => {
			const pagination = panels.all?.pagination;
			return pagination ? pageLinks( Number( pagination.current ) || 1, Number( pagination.total ) || 1 ) : [];
		} );
		const pageHref = ( number ) => adminHref( 'nav-menus.php?' + new URLSearchParams( { [ name + '-tab' ]: 'all', paged: String( number ), 'item-type': kind, 'item-object': name } ).toString(), pageLocation ?? undefined );

		// Search ------------------------------------------------------------------------------------

		async function search( q ) {
			if ( q === lastSearch ) {
				return;
			}
			if ( q.length <= 1 ) {
				panels.search = { ...( panels.search ?? {} ), items: [], message: null };
				speak( props.labels.searchCleared ?? '' );
				return;
			}
			lastSearch = q;
			searching.value = true;
			const done = await read( 'search', { q } );
			searching.value = false;
			if ( ! done ) {
				return;
			}
			const count = itemsOf( 'search' ).length;
			if ( count === 0 ) {
				emit( 'empty', true );
				speak( props.labels.noResults ?? '', 'assertive' );
				return;
			}
			speak( String( props.labels.resultsFound ?? '%d' ).replace( '%d', () => String( count ) ), 'assertive' );
			emit( 'empty', false );
			selectAll.value = false;
		}

		function onSearchInput( event ) {
			query.value = event.target.value;
			globalThis.clearTimeout?.( timer );
			timer = globalThis.setTimeout( () => search( query.value ), SEARCH_MS );
		}
		onBeforeUnmount( () => globalThis.clearTimeout?.( timer ) );

		// Select All and Add to Menu ------------------------------------------------------------------

		function check( index, value ) {
			const next = new Set( checked.value );
			const id = current.value + ':' + index;
			if ( value ) {
				next.add( id );
			} else {
				next.delete( id );
			}
			checked.value = next;
			const all = itemsOf( current.value ).every( ( entry, at ) => next.has( current.value + ':' + at ) );
			if ( all && ! selectAll.value ) {
				selectAll.value = true;
			} else if ( selectAll.value ) {
				selectAll.value = false;
			}
		}

		function toggleAll( event ) {
			const on = event.target.checked;
			const entries = itemsOf( current.value );
			const every = entries.every( ( entry, at ) => checked.value.has( current.value + ':' + at ) );
			selectAll.value = on;
			if ( every && ! on ) {
				checked.value = new Set();
			} else if ( on ) {
				checked.value = new Set( entries.map( ( entry, at ) => current.value + ':' + at ) );
			}
		}

		async function addChecked() {
			if ( adding.value ) {
				return;
			}
			// Busy from the first step: a click while the one-location case reads View All adds
			// nothing more.
			adding.value = true;
			try {
				let entries = itemsOf( current.value ).filter( ( entry, at ) => checked.value.has( current.value + ':' + at ) );
				if ( entries.length === 0 && props.oneLocation && name === 'page' ) {
					if ( ! panels.all ) {
						await read( 'all', { paged: 1 } );
					}
					entries = itemsOf( 'all' );
				}
				if ( entries.length === 0 ) {
					return;
				}
				if ( await props.add( entries.map( itemOf ), { top: entries.some( ( entry ) => entry.addToTop === true ) } ) ) {
					clearChecks();
				}
			} finally {
				adding.value = false;
			}
		}

		// nav-menu.js init(): with one location and no menu, `#posttype-page` adds on load what
		// Add to Menu adds with nothing checked.
		onMounted( () => {
			if ( props.oneLocation && kind === 'post_type' && name === 'page' ) {
				addChecked();
			}
		} );

		watch( () => props.box.panel, ( next ) => {
			if ( next && typeof next === 'object' ) {
				for ( const key of Object.keys( panels ) ) {
					delete panels[ key ];
				}
				current.value = typeof next.current === 'string' ? next.current : current.value;
				panels[ current.value ] = next;
				clearChecks();
			}
		} );

		return { kind, name, ids, tabs, current, panels, checked, selectAll, adding, searching, query, root, tabOf, nodesOf, hasItems, choose, page, pages, pageHref, onSearchInput, resetSearch: () => {
			lastSearch = '';
		}, check, toggleAll, addChecked };
	},
	template: `
		<p v-if="tabs.length === 0">{{ box.panel?.message ?? '' }}</p>
		<div v-else ref="root" :id="ids.root" :class="ids.rootClass">
			<ul :id="ids.tabs" :class="ids.tabsClass">
				<li v-for="tab in tabs" :key="tab.key" :class="{ tabs: current === tab.key }">
					<a class="nav-tab-link" :data-type="ids.panel[ tab.key ]" :href="'#' + ids.panel[ tab.key ]" @click.prevent="choose( tab.key )">{{ tab.label }}</a>
				</li>
			</ul>

			<div v-for="key in ids.order" :key="key" :id="ids.panel[ key ]" :class="[ 'tabs-panel', { 'tabs-panel-view-all': key === 'all' }, current === key ? 'tabs-panel-active' : 'tabs-panel-inactive' ]" role="region" :aria-label="tabOf( key ).region" tabindex="0">
				<p v-if="key === 'search'" class="quick-search-wrap">
					<label :for="ids.search" class="screen-reader-text">{{ labels.search }}</label>
					<input type="search" :disabled="ids.searchDisabled && disabled" class="quick-search" :value="query" :name="ids.search" :id="ids.search" autocomplete="off" @input="onSearchInput" @blur="resetSearch" @keydown.enter.prevent />
					<span :class="[ 'spinner', { 'is-active': searching } ]"></span>
				</p>
				<div v-if="key === 'all' && pages.length" class="add-menu-item-pagelinks">
					<template v-for="( link, at ) in pages" :key="'top' + at">
						<a v-if="link.kind === 'prev'" class="prev page-numbers" :href="pageHref( link.page )" @click.prevent="page( link.page )"><span :aria-label="labels.previousPage">«</span></a>
						<a v-else-if="link.kind === 'next'" class="next page-numbers" :href="pageHref( link.page )" @click.prevent="page( link.page )"><span :aria-label="labels.nextPage">»</span></a>
						<a v-else-if="link.kind === 'page'" class="page-numbers" :href="pageHref( link.page )" @click.prevent="page( link.page )"><span class="screen-reader-text">{{ labels.page }}</span> {{ link.page }}</a>
						<span v-else-if="link.kind === 'current'" aria-current="page" class="page-numbers current"><span class="screen-reader-text">{{ labels.page }}</span> {{ link.page }}</span>
						<span v-else class="page-numbers dots">…</span>{{ ' ' }}
					</template>
				</div>
				<ul :id="ids.checklist[ key ]" class="categorychecklist form-no-clear">
					<Checklist :nodes="nodesOf( key )" :checked="checked" :tab="key" :disabled="disabled" @check="check" />
					<li v-if="key === 'search' && ! hasItems( 'search' ) && panels.search?.message"><p>{{ panels.search.message }}</p></li>
				</ul>
				<div v-if="key === 'all' && pages.length" class="add-menu-item-pagelinks">
					<template v-for="( link, at ) in pages" :key="'bottom' + at">
						<a v-if="link.kind === 'prev'" class="prev page-numbers" :href="pageHref( link.page )" @click.prevent="page( link.page )"><span :aria-label="labels.previousPage">«</span></a>
						<a v-else-if="link.kind === 'next'" class="next page-numbers" :href="pageHref( link.page )" @click.prevent="page( link.page )"><span :aria-label="labels.nextPage">»</span></a>
						<a v-else-if="link.kind === 'page'" class="page-numbers" :href="pageHref( link.page )" @click.prevent="page( link.page )"><span class="screen-reader-text">{{ labels.page }}</span> {{ link.page }}</a>
						<span v-else-if="link.kind === 'current'" aria-current="page" class="page-numbers current"><span class="screen-reader-text">{{ labels.page }}</span> {{ link.page }}</span>
						<span v-else class="page-numbers dots">…</span>{{ ' ' }}
					</template>
				</div>
			</div>

			<p class="button-controls" :data-items-type="ids.itemsType">
				<span class="list-controls hide-if-no-js">
					<input type="checkbox" :disabled="disabled" :id="name + '-tab'" class="select-all" :checked="selectAll" @change="toggleAll" />
					<label :for="name + '-tab'">{{ labels.selectAll }}</label>
				</span>
				<span class="add-to-menu">
					<input type="submit" :disabled="disabled" class="button submit-add-to-menu right" :value="labels.addToMenu" :name="ids.submitName" :id="ids.submit" @click.prevent="addChecked" />
					<span :class="[ 'spinner', { 'is-active': adding } ]"></span>
				</span>
			</p>
		</div>
	`,
};
