import { computed, inject, ref, watch } from 'vue';
import Contracted from '../../runtime/Contracted.js';
import { SlotOutlet } from '../../runtime/slots.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { adminHref } from './dashboard-parts/links.js';
import { bulkCheck, formQuery } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { DieError, brokenText, contextRoute, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import RowCell from './network-users/rows.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const BULK_ROUTE = 'wp-admin/v1/network/users/bulk';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** The notice class of a message's type: one class token, `success` when it is not one. Pure. */
export const noticeType = ( type ) => ( /^[a-z-]+$/.test( String( type ?? '' ) ) ? String( type ) : 'success' );

/**
 * Default implementation of core/network-users: the network admin's Users list
 * (wp-admin/network/users.php) in its classic markup: the Add User action, the search subtitle,
 * the messages (each `#message`), the views, the search form (`form.search-form` with
 * `#all-user-search-input`), then the list form (`form#form-user-list`) with the navigation above
 * the table, the table (`#the-list`, `tr#user-{id}`, checkboxes `allusers[]`, none for a super
 * admin) and the navigation below it. The body has the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data: the users, columns, views, sites, actions, the
 * messages and where an action leads. The page reproduces common.js:
 *
 * - Search submits the search form's fields to `network/users.php`, through the router; views,
 *   sortable headers, pages, the login and Edit (the user's Edit User), Delete (the native
 *   confirmation) and each site's link and Edit (Edit Site) are links the router opens; View
 *   is the browser's.
 * - Apply checks as common.js does, then posts `network/users/bulk` (with `context=network`)
 *   with the checked users and the list's query, and follows the answer: the list with its
 *   message, or the delete confirmation of the checked users.
 * - Screen Options give the frame the table's columns and the per page, saved for screen
 *   `users-network`.
 *
 * Answers are applied in the order their requests were sent, and dropped when the data changes or
 * the page unmounts. A failed request is WordPress's message in a page notice that takes the
 * focus. Logins, names, emails and site addresses are text; plugin cells and site actions are
 * their HTML (kit/LegacyHtml); a plugin's row action and the messages are inline markup.
 */
export default {
	name: 'NetworkUsers',
	components: { Contracted, SlotOutlet, InlineMarkup, RowCell, DieError },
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
			screenId: () => 'users-network',
			pathname: '/wp-admin/network/users.php',
			context: 'network',
			blocked: () => pageFailed.value || Boolean( refusal.value ),
			onAnswer: ( answer ) => emit( 'saved', answer ),
			failureText,
			focusFailures: true,
		} );

		const readForm = inject( 'formEntries', ( form ) => ( form && globalThis.FormData ? [ ...new globalThis.FormData( form ) ] : [] ) );

		const headings = computed( () => object( props.data?.headings ) ?? {} );
		const items = computed( () => list( props.data?.items ).filter( ( item ) => item && Number.isInteger( item.id ) ) );
		// Every message WordPress gives, an empty one too: classic prints a plugin action's empty notice.
		const messages = computed( () => list( props.data?.messages ).filter( ( message ) => typeof message?.markup === 'string' ) );
		const selected = ref( [] );
		const bulkValue = ref( '-1' );
		const searchEl = ref( null );
		const dismissed = ref( [] );

		/** Search: the search form's fields (search_box()'s kept fields) with the term, through the router. */
		function onSearch( term ) {
			const qs = formQuery( list( readForm( searchEl.value ) ), { s: term } );
			navigate( 'network/users.php' + ( qs ? '?' + qs : '' ) );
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
			dismissed.value = [];
		} );

		return {
			pageFailed, refusal, query, headings, items, selected, bulkValue, columns, messages, dismissed, searchEl,
			applyBulk, onSearch, noticeType,
			// A read that failed: the generic text of the classic screens' Ajax (no skeleton string).
			failedText: computed( () => brokenText() ),
			onNavigate: ( path ) => navigate( path ),
			href: ( path ) => adminHref( path ),
			addNew: computed( () => ( typeof props.data?.addNew?.path === 'string' ? props.data.addNew : null ) ),
			searchTitle: computed( () => ( typeof props.data?.searchTitle === 'string' && props.data.searchTitle !== '' ? props.data.searchTitle : null ) ),
			// The subtitle as classic prints it, the term in <strong> (kses'd by WordPress), when given.
			searchTitleMarkup: computed( () => ( typeof props.data?.searchTitleMarkup === 'string' && props.data.searchTitleMarkup !== '' ? props.data.searchTitleMarkup : null ) ),
			slotContext: computed( () => ( { query: query.value } ) ),
			rowId: ( item ) => 'user-' + item.id,
			rowClasses: ( item ) => list( item.classes ).filter( ( name ) => typeof name === 'string' ),
			selectable: ( item ) => item.selectable === true,
			checkboxLabel: ( item ) => ( typeof item.checkboxLabel === 'string' ? item.checkboxLabel : '' ),
			rowHeaderLabel: ( item ) => ( typeof item.rowHeaderLabel === 'string' ? item.rowHeaderLabel : null ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-users-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-network-users-error" />
		<div v-else class="wp-admin-network-users">
			<a v-if="addNew" :href="href( addNew.path )" class="page-title-action">{{ addNew.label }}</a>
			<span v-if="searchTitleMarkup" class="subtitle"><InlineMarkup :html="searchTitleMarkup" /></span>
			<span v-else-if="searchTitle" class="subtitle">{{ searchTitle }}</span>
			<hr class="wp-header-end">

			<template v-for="( message, index ) in messages" :key="index">
				<div v-if="! dismissed.includes( index )" id="message" :class="[ 'notice', 'notice-' + noticeType( message.type ), 'is-dismissible' ]"><p><InlineMarkup :html="message.markup" /></p><button type="button" class="notice-dismiss" @click="dismissed.push( index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			</template>

			<Contracted id="core/list-table-views" :views="data.views ?? []" :views-html="data.viewsHtml ?? null" :heading="headings.views ?? null" />

			<form ref="searchEl" method="get" class="search-form" @submit.prevent>
				<Contracted v-if="data.search" id="core/list-table-search" :search="data.search" @search="onSearch" />
			</form>

			<form id="form-user-list" method="post" @submit.prevent>
				<SlotOutlet name="before-table" :context="slotContext" />

				<Contracted id="core/list-table-nav" which="top" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />

				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<Contracted id="core/list-table" :columns="columns" :caption="data.caption ?? null" :classes="data.classes ?? []" :items="items" body-id="the-list" :row-id="rowId" :row-classes="rowClasses" :selectable="selectable" :checkbox-label="checkboxLabel" checkbox-name="allusers[]" :row-header-label="rowHeaderLabel" v-model:selected="selected" :no-items="data.noItems ?? null">
					<template #cell="{ item, column }">
						<RowCell :item="item" :column="column" @navigate="onNavigate" />
					</template>
				</Contracted>

				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />

				<SlotOutlet name="after-table" :context="slotContext" />
			</form>

			<div class="clear"></div>
		</div>
	`,
};
