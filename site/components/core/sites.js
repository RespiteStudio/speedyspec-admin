import { computed, inject, ref, watch } from 'vue';
import Contracted from '../../runtime/Contracted.js';
import { SlotOutlet } from '../../runtime/slots.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { adminHref } from './dashboard-parts/links.js';
import { bulkCheck, formQuery } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { DieError, brokenText, contextRoute, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import RowCell from './sites/rows.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const BULK_ROUTE = 'wp-admin/v1/network/sites/bulk';
// What the Filter button never sends: the bulk actions and the checked rows (a list form with
// `action` would be the classic bulk post).
const BULK_FIELDS = new Set( [ 'action', 'action2', 'allblogs[]' ] );

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** What a plugin printed in the table navigation for `which`, or ''. Pure. */
export const navHtml = ( entry, which ) => {
	const html = entry?.[ which ]?.html;
	return typeof html === 'string' ? html : '';
};

/**
 * What WP_MS_Sites_List_Table::extra_tablenav() prints in a table navigation: inside
 * `div.alignleft.actions`, what {@see 'restrict_manage_sites'} printed above the table followed by
 * the Filter button (`#site-query-submit`, only when it printed something: `restrict.filter`);
 * then what {@see 'manage_sites_extra_tablenav'} printed. Emits `filter` for Filter.
 */
const NavExtra = {
	name: 'SitesNavExtra',
	components: { LegacyHtml },
	props: {
		which: { type: String, required: true },
		extraNav: { type: Object, default: null },
	},
	emits: [ 'filter' ],
	setup( props ) {
		return {
			restrict: computed( () => navHtml( props.extraNav?.restrict, props.which ) ),
			filterLabel: computed( () => ( typeof props.extraNav?.restrict?.filter === 'string' ? props.extraNav.restrict.filter : '' ) ),
			after: computed( () => navHtml( props.extraNav?.after, props.which ) ),
		};
	},
	template: `
		<div class="alignleft actions"><template v-if="restrict"><LegacyHtml tag="span" :html="restrict" />{{ ' ' }}<input v-if="filterLabel" type="submit" name="filter_action" id="site-query-submit" class="button" :value="filterLabel" @click.prevent="$emit( 'filter', filterLabel )" /></template></div>
		<LegacyHtml v-if="after" tag="span" :html="after" />
	`,
};

/**
 * Default implementation of core/sites: All Sites (wp-admin/network/sites.php) in its classic
 * markup: the Add Site action, the search subtitle, the views, the message (`#message`), the
 * search form (`form#ms-search` with `#site-search-input`), then the list form
 * (`form#form-site-list`) with the navigation above the table and the plugins' navigation, the
 * table (`#the-list`, checkboxes `allblogs[]`, none for the main site) and the navigation below
 * it. The body has the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data: the sites, columns, views, states, actions, the
 * message and where an action leads. The page reproduces common.js:
 *
 * - Search submits the search form's fields to `network/sites.php`, through the router (without
 *   classic's `action=blogs`, which the native list does not need); views, sortable headers,
 *   pages, Edit, the users count and the row actions' confirmations are links the router opens;
 *   Dashboard and Visit are the browser's.
 * - Filter (after {@see 'restrict_manage_sites'}) submits the list form's fields, less the bulk
 *   actions and the checked rows, to `network/sites.php`, as classic redirects them.
 * - Apply checks as common.js does, then posts `network/sites/bulk` (with `context=network`) with
 *   the checked sites and the list's query, and follows the answer: the list with its message, or
 *   the bulk Delete confirmation.
 * - Screen Options give the frame the table's columns and the per page, saved for screen
 *   `sites-network`.
 *
 * Answers are applied in the order their requests were sent, and dropped when the data changes or
 * the page unmounts. A failed request is WordPress's message in a page notice that takes the
 * focus. Addresses and states are text; plugin cells and navigation are their HTML
 * (kit/LegacyHtml); a plugin's row action and the message are inline markup.
 */
export default {
	name: 'Sites',
	components: { Contracted, SlotOutlet, InlineMarkup, RowCell, DieError, NavExtra },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const refusal = computed( () => object( props.data?.refusal ) );
		const query = computed( () => object( props.data?.query ) ?? {} );

		const { sendAndFollow, navigate, bulkError, columns } = useListPage( props, {
			screenId: () => 'sites-network',
			pathname: '/wp-admin/network/sites.php',
			context: 'network',
			blocked: () => pageFailed.value || Boolean( refusal.value ),
			onAnswer: ( answer ) => emit( 'saved', answer ),
			failureText,
			focusFailures: true,
		} );

		const readForm = inject( 'formEntries', ( form ) => ( form && globalThis.FormData ? [ ...new globalThis.FormData( form ) ] : [] ) );

		const headings = computed( () => object( props.data?.headings ) ?? {} );
		const items = computed( () => list( props.data?.items ).filter( ( item ) => item && Number.isInteger( item.id ) ) );
		const message = computed( () => ( typeof props.data?.message?.markup === 'string' ? props.data.message : null ) );
		const selected = ref( [] );
		const bulkValue = ref( '-1' );
		const searchEl = ref( null );
		const formEl = ref( null );
		const dismissed = ref( false );

		/** A GET of `network/sites.php` with `qs`, through the router. */
		const openList = ( qs ) => navigate( 'network/sites.php' + ( qs ? '?' + qs : '' ) );

		/** Search: the search form's fields (search_box()'s kept fields) with the term. */
		function onSearch( term ) {
			openList( formQuery( list( readForm( searchEl.value ) ), { s: term } ) );
		}

		/** Filter: the list form's fields, as classic redirects the post that has no bulk action. */
		function onFilter( label ) {
			const entries = list( readForm( formEl.value ) ).filter( ( [ name ] ) => ! BULK_FIELDS.has( name ) );
			openList( formQuery( entries, typeof label === 'string' && label !== '' ? { filter_action: label } : {} ) );
		}

		function applyBulk( value ) {
			const action = String( value ?? bulkValue.value );
			const ids = items.value.filter( ( item ) => selected.value.includes( item.id ) ).map( ( item ) => item.id );
			const check = bulkCheck( action, ids.length );
			if ( check ) {
				bulkError( check );
				return Promise.resolve();
			}
			return sendAndFollow( contextRoute( BULK_ROUTE, 'network' ), { action, ids, query: query.value }, 'Could not run the bulk action:' );
		}

		watch( () => props.data, () => {
			selected.value = [];
			bulkValue.value = '-1';
			dismissed.value = false;
		} );

		return {
			pageFailed, refusal, query, headings, items, selected, bulkValue, columns, message, dismissed, searchEl, formEl,
			applyBulk, onSearch, onFilter,
			// The notice type WordPress gives (`success` for every core message), one class token.
			messageType: computed( () => ( /^[a-z-]+$/.test( String( props.data?.message?.type ?? '' ) ) ? props.data.message.type : 'success' ) ),
			// A read that failed: the generic text of the classic screens' Ajax (no skeleton string).
			failedText: computed( () => brokenText() ),
			onNavigate: ( path ) => navigate( path ),
			href: ( path ) => adminHref( path ),
			addNew: computed( () => ( typeof props.data?.addNew?.path === 'string' ? props.data.addNew : null ) ),
			searchTitle: computed( () => ( typeof props.data?.searchTitle === 'string' && props.data.searchTitle !== '' ? props.data.searchTitle : null ) ),
			// The subtitle as classic prints it, the term in <strong> (kses'd by WordPress), when given.
			searchTitleMarkup: computed( () => ( typeof props.data?.searchTitleMarkup === 'string' && props.data.searchTitleMarkup !== '' ? props.data.searchTitleMarkup : null ) ),
			slotContext: computed( () => ( { query: query.value } ) ),
			rowClasses: ( item ) => list( item.classes ).filter( ( name ) => typeof name === 'string' ),
			selectable: ( item ) => item.selectable === true,
			checkboxLabel: ( item ) => ( typeof item.checkboxLabel === 'string' ? item.checkboxLabel : '' ),
			rowHeaderLabel: ( item ) => ( typeof item.rowHeaderLabel === 'string' ? item.rowHeaderLabel : null ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-sites-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-sites-error" />
		<div v-else class="wp-admin-sites">
			<a v-if="addNew" :href="href( addNew.path )" class="page-title-action">{{ addNew.label }}</a>
			<span v-if="searchTitleMarkup" class="subtitle"><InlineMarkup :html="searchTitleMarkup" /></span>
			<span v-else-if="searchTitle" class="subtitle">{{ searchTitle }}</span>
			<hr class="wp-header-end">

			<Contracted id="core/list-table-views" :views="data.views ?? []" :views-html="data.viewsHtml ?? null" :heading="headings.views ?? null" />

			<div v-if="message ? ! dismissed : false" :class="[ 'notice', 'notice-' + messageType, 'is-dismissible' ]" id="message"><p><InlineMarkup :html="message.markup" /></p><button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>

			<form ref="searchEl" method="get" id="ms-search" class="wp-clearfix" @submit.prevent>
				<Contracted v-if="data.search" id="core/list-table-search" :search="data.search" @search="onSearch" />
			</form>

			<form ref="formEl" id="form-site-list" method="post" @submit.prevent="onFilter( null )">
				<SlotOutlet name="before-table" :context="slotContext" />

				<Contracted id="core/list-table-nav" which="top" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk">
					<template #extra><NavExtra which="top" :extra-nav="data.extraNav ?? null" @filter="onFilter" /></template>
				</Contracted>

				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<Contracted id="core/list-table" :columns="columns" :caption="data.caption ?? null" :classes="data.classes ?? []" :items="items" body-id="the-list" :row-classes="rowClasses" :selectable="selectable" :checkbox-label="checkboxLabel" checkbox-name="allblogs[]" :row-header-label="rowHeaderLabel" v-model:selected="selected" :no-items="data.noItems ?? null">
					<template #cell="{ item, column }">
						<RowCell :item="item" :column="column" @navigate="onNavigate" />
					</template>
				</Contracted>

				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk">
					<template #extra><NavExtra which="bottom" :extra-nav="data.extraNav ?? null" @filter="onFilter" /></template>
				</Contracted>

				<SlotOutlet name="after-table" :context="slotContext" />
			</form>

			<div class="clear"></div>
		</div>
	`,
};
