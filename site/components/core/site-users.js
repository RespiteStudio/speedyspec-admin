import { computed, inject, ref, watch } from 'vue';
import Contracted from '../../runtime/Contracted.js';
import { SlotOutlet } from '../../runtime/slots.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { __ } from '../../runtime/text.js';
import { bulkCheck, formQuery } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { DieError, brokenText, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import { actionSpan } from './list-table-parts/row-actions.js';
import RowCell, { actionRequest, userActions } from './site-users/rows.js';
import AddForms from './site-users/add-forms.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** The role change's select and button of a table navigation (extra_tablenav()). Pure. */
export const roleControls = ( which ) => ( which === 'bottom' ? { select: 'new_role2', button: 'changeit2' } : { select: 'new_role', button: 'changeit' } );

/** What a plugin printed in the table navigation for `which`, or ''. Pure. */
export const navHtml = ( entry, which ) => {
	const html = entry?.[ which ]?.html;
	return typeof html === 'string' ? html : '';
};

/** A write WordPress describes (`{ method: 'POST', route }`), or null. Pure. */
export const requestOf = ( given ) => ( given && given.method === 'POST' && typeof given.route === 'string' && given.route !== '' ? given : null );

/**
 * What the role change posts: the role of the button's own select (the top `new_role` or the
 * bottom `new_role2`, which classic does not recognise; the native list sends either as the one
 * role change), for the checked rows, with the list's query. Pure.
 *
 * @param {string}   role  The role chosen ('' for none: WordPress refuses it).
 * @param {number[]} users The checked rows.
 * @param {object}   query The list's query.
 * @return {object} The body of the bulk request.
 */
export const promoteBody = ( role, users, query ) => ( { action: 'promote', role: String( role ?? '' ), users: [ ...users ], query } );

/**
 * The core action a click in row actions plugins filtered (`actionsHtml`) runs, or null: the
 * action whose key is the class of the clicked control's span and is in the row's `coreActions`.
 * Pure over the DOM.
 *
 * @param {Event}  event The click.
 * @param {object} item  The row (`actions`, `coreActions`).
 * @return {object|null} The action.
 */
export function filteredUserAction( event, item ) {
	if ( ! event || event.defaultPrevented || ! Array.isArray( item?.coreActions ) ) {
		return null;
	}
	const control = event.target?.closest?.( 'a, button' ) ?? null;
	const span = control ? actionSpan( control, event.currentTarget ?? null ) : null;
	const key = String( span?.getAttribute?.( 'class' ) ?? '' ).trim();
	if ( key === '' || ! item.coreActions.includes( key ) ) {
		return null;
	}
	return userActions( item.actions ).find( ( action ) => action.action === key ) ?? null;
}

/**
 * What WP_Users_List_Table::extra_tablenav() prints in a table navigation: the role change (its
 * hidden label, the select with its first option, the roles and No role, and Change), only with
 * `roleChange` and rows; what {@see 'restrict_manage_users'} printed, inside the same div; then
 * what {@see 'manage_users_extra_tablenav'} printed. Emits `change-role` for Change.
 */
const NavExtra = {
	name: 'SiteUsersNavExtra',
	components: { LegacyHtml },
	props: {
		which: { type: String, required: true },
		roleChange: { type: Object, default: null },
		roleOptions: { type: Array, required: true },
		hasItems: { type: Boolean, required: true },
		extraNav: { type: Object, default: null },
		role: { type: String, required: true },
	},
	emits: [ 'update:role', 'change-role' ],
	setup( props ) {
		return {
			controls: computed( () => roleControls( props.which ) ),
			restrict: computed( () => navHtml( props.extraNav?.restrict, props.which ) ),
			after: computed( () => navHtml( props.extraNav?.after, props.which ) ),
		};
	},
	template: `
		<div class="alignleft actions">
			<template v-if="roleChange ? hasItems : false">
				<label class="screen-reader-text" :for="controls.select">{{ roleChange.label }}</label>
				<select :name="controls.select" :id="controls.select" :value="role" @change="$emit( 'update:role', $event.target.value )">
					<option value="">{{ roleChange.label }}</option>
					<option v-for="option in roleOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
				</select>
				{{ ' ' }}<input type="submit" :name="controls.button" :id="controls.button" class="button" :value="roleChange.button" @click.prevent="$emit( 'change-role' )" />
			</template>
			<LegacyHtml v-if="restrict" tag="span" :html="restrict" />
		</div>
		<LegacyHtml v-if="after" tag="span" :html="after" />
	`,
};

/**
 * Default implementation of core/site-users: Edit Site's Users tab
 * (wp-admin/network/site-users.php) in its classic markup: the tab strip (core/site-edit-nav), the
 * message (`#message`), the search form (`form.search-form` with `#user-search-input` and the
 * site's `id`), the role views, then the list form with the navigation above the table (the role
 * change `#new_role` and `#changeit`, the plugins' navigation), the table (`#the-list`,
 * `tr#user-{id}`, checkboxes `users[]`) and the navigation below it (`#new_role2`, `#changeit2`);
 * what plugins print after the list ({@see 'network_site_users_after_list_table'}, kit/LegacyHtml
 * with its scripts); and the add forms (site-users/add-forms.js). The heading is the page host's;
 * the body has the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data: the users, columns, views, roles and actions, the
 * forms, the message and where a write leads. The page reproduces common.js and user-suggest.js:
 *
 * - Search submits the search form's fields (the site's `id`, the kept order) with the term to
 *   `network/site-users.php`, through the router; views, sortable headers, pages, the tabs and
 *   Edit are links the router opens.
 * - Either Change posts `requests.bulk` (`promote`) with the role of its own select.
 * - Apply checks as common.js does, then posts `requests.bulk` with the checked rows.
 * - Remove posts its own request; Send password reset posts
 *   `users/{id}/password-reset?context=network` (the path WordPress gives) and shows the message
 *   WordPress answers. In row actions plugins filtered, a core action does the same.
 * - Add User posts `requests.add` with its form's fields.
 * - Screen Options give the frame the table's columns and the per page, saved for screen
 *   `site-users-network` in the network context.
 *
 * Every write carries the list's `query` where the route takes it, and the page follows the answer
 * (the tab with its message). Answers are applied in the order their requests were sent, and
 * dropped when the data changes or the page unmounts. A failed request is WordPress's message in
 * a page notice that takes the focus; the typed values stay. Logins, names, emails, roles and the
 * site's name are text; plugin cells, navigation and the after-list output are their HTML.
 *
 * `data.refusal` shows the classic screen's message instead of the page.
 */
export default {
	name: 'SiteUsers',
	components: { Contracted, SlotOutlet, LegacyHtml, RowCell, DieError, NavExtra, AddForms },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const refusal = computed( () => object( props.data?.refusal ) );
		const query = computed( () => object( props.data?.query ) ?? {} );
		const sending = ref( false );

		const { sendAndFollow, navigate, bulkError, columns, notices, speak } = useListPage( props, {
			screenId: () => 'site-users-network',
			pathname: '/wp-admin/network/site-users.php',
			context: 'network',
			blocked: () => pageFailed.value || Boolean( refusal.value ),
			onAnswer: ( answer ) => {
				emit( 'saved', answer );
				// Send password reset answers its message, and leads nowhere.
				if ( typeof answer?.message === 'string' && answer.message !== '' && ! answer.redirect && ! answer.location ) {
					notices?.add?.( { type: 'success', message: answer.message, dismissible: true, scope: 'page' } );
					speak( answer.message );
				}
			},
			failureText,
			focusFailures: true,
		} );

		const readForm = inject( 'formEntries', ( form ) => ( form && globalThis.FormData ? [ ...new globalThis.FormData( form ) ] : [] ) );

		const headings = computed( () => object( props.data?.headings ) ?? {} );
		const items = computed( () => list( props.data?.items ).filter( ( item ) => item && Number.isInteger( item.id ) ) );
		const roleChange = computed( () => object( props.data?.roleChange ) );
		const roleOptions = computed( () => list( roleChange.value?.options ).filter( ( option ) => option && typeof option.value === 'string' ) );
		const requests = computed( () => object( props.data?.requests ) ?? {} );
		const roles = ref( { top: '', bottom: '' } );
		const selected = ref( [] );
		const bulkValue = ref( '-1' );
		const searchEl = ref( null );
		const dismissed = ref( false );

		const checkedIds = () => items.value.filter( ( item ) => selected.value.includes( item.id ) ).map( ( item ) => item.id );
		const bulkRoute = () => requestOf( requests.value.bulk )?.route ?? null;

		/** Posts a write and follows the answer; the add forms' buttons wait for it. */
		async function send( route, body, what ) {
			if ( ! route ) {
				return;
			}
			sending.value = true;
			try {
				await sendAndFollow( route, body, what );
			} finally {
				sending.value = false;
			}
		}

		/** Search: the search form's fields with the term, through the router. */
		function onSearch( term ) {
			const qs = formQuery( list( readForm( searchEl.value ) ), { s: term } );
			navigate( 'network/site-users.php' + ( qs ? '?' + qs : '' ) );
		}

		function changeRole( which ) {
			return send( bulkRoute(), promoteBody( roles.value[ which ], checkedIds(), query.value ), 'Could not change the roles:' );
		}

		function applyBulk( value ) {
			const action = String( value ?? bulkValue.value );
			const ids = checkedIds();
			const check = bulkCheck( action, ids.length );
			if ( check ) {
				bulkError( check );
				return Promise.resolve();
			}
			return send( bulkRoute(), { action, users: ids, query: query.value }, 'Could not run the bulk action:' );
		}

		/** A row action: its route (Remove, Send password reset), or its address (Edit). */
		function act( item, action ) {
			const request = actionRequest( action?.request );
			if ( request ) {
				const body = action.action === 'remove' ? { ...request.body, query: query.value } : request.body;
				return send( request.route, body, action.action === 'remove' ? 'Could not remove the user:' : 'Could not send the password reset:' );
			}
			if ( typeof action?.url === 'string' && action.url !== '' && ! /^[a-z][a-z0-9+.-]*:/i.test( action.url ) ) {
				navigate( action.url );
			}
			return Promise.resolve();
		}

		/** A click in row actions plugins filtered: a core action runs natively; View and a plugin's link go where they lead. */
		function onActionsHtml( item, event ) {
			const action = filteredUserAction( event, item );
			if ( ! action || action.action === 'view' ) {
				return;
			}
			event.preventDefault?.();
			act( item, action );
		}

		function onAdd( body ) {
			// A second Add User while one is on its way sends nothing.
			if ( sending.value ) {
				return Promise.resolve();
			}
			return send( requestOf( requests.value.add )?.route ?? null, body, 'Could not add the user:' );
		}

		watch( () => props.data, () => {
			selected.value = [];
			bulkValue.value = '-1';
			roles.value = { top: '', bottom: '' };
			dismissed.value = false;
			sending.value = false;
		} );

		return {
			pageFailed, refusal, query, headings, items, selected, bulkValue, columns, searchEl, dismissed, roleChange, roleOptions, roles, sending,
			act, onActionsHtml, applyBulk, changeRole, onSearch, onAdd,
			failedText: computed( () => brokenText() ),
			nav: computed( () => object( props.data?.nav ) ),
			siteId: computed( () => ( Number.isInteger( props.data?.id ) ? String( props.data.id ) : '' ) ),
			// Classic prints a notice for every `update`, empty for a key it does not know.
			message: computed( () => ( typeof props.data?.message?.text === 'string' ? props.data.message : null ) ),
			messageType: computed( () => ( /^[a-z-]+$/.test( String( props.data?.message?.type ?? '' ) ) ? props.data.message.type : 'error' ) ),
			afterListHtml: computed( () => ( typeof props.data?.afterListHtml === 'string' && props.data.afterListHtml !== '' ? props.data.afterListHtml : null ) ),
			addExisting: computed( () => object( props.data?.addExisting ) ),
			addNew: computed( () => object( props.data?.addNew ) ),
			dismissLabel: computed( () => __( 'Dismiss this notice.', 'default' ) ),
			slotContext: computed( () => ( { query: query.value } ) ),
			rowId: ( item ) => 'user-' + item.id,
			selectable: ( item ) => item.selectable === true,
			checkboxLabel: ( item ) => ( typeof item.checkboxLabel === 'string' ? item.checkboxLabel : '' ),
			rowHeaderLabel: ( item ) => ( typeof item.rowHeaderLabel === 'string' ? item.rowHeaderLabel : null ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-users-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-site-users-error" />
		<div v-else class="wp-admin-site-users">
			<Contracted v-if="nav" id="core/site-edit-nav" :nav="nav" />
			<div v-if="message ? ! dismissed : false" :class="[ 'notice', 'notice-' + messageType, 'is-dismissible' ]" id="message"><p>{{ message.text }}</p><button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ dismissLabel }}</span></button></div>

			<form ref="searchEl" class="search-form" method="get" @submit.prevent>
				<Contracted v-if="data.search" id="core/list-table-search" :search="data.search" @search="onSearch" />
				<input type="hidden" name="id" :value="siteId" />
			</form>

			<Contracted id="core/list-table-views" :views="data.views ?? []" :views-html="data.viewsHtml ?? null" :heading="headings.views ?? null" />

			<form method="post" class="wp-admin-site-users-form" @submit.prevent>
				<input type="hidden" name="id" :value="siteId" />

				<SlotOutlet name="before-table" :context="slotContext" />

				<Contracted id="core/list-table-nav" which="top" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk">
					<template #extra><NavExtra which="top" :role-change="roleChange" :role-options="roleOptions" :has-items="items.length > 0" :extra-nav="data.extraNav ?? null" v-model:role="roles.top" @change-role="changeRole( 'top' )" /></template>
				</Contracted>

				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<Contracted id="core/list-table" :columns="columns" :caption="data.caption ?? null" :classes="data.classes ?? []" :items="items" body-id="the-list" :row-id="rowId" :selectable="selectable" :checkbox-label="checkboxLabel" checkbox-name="users[]" :row-header-label="rowHeaderLabel" v-model:selected="selected" :no-items="data.noItems ?? null">
					<template #cell="{ item, column }">
						<RowCell :item="item" :column="column" @act="act" @actions-html="onActionsHtml" />
					</template>
				</Contracted>

				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk">
					<template #extra><NavExtra which="bottom" :role-change="roleChange" :role-options="roleOptions" :has-items="items.length > 0" :extra-nav="data.extraNav ?? null" v-model:role="roles.bottom" @change-role="changeRole( 'bottom' )" /></template>
				</Contracted>

				<SlotOutlet name="after-table" :context="slotContext" />
			</form>

			<LegacyHtml v-if="afterListHtml" :html="afterListHtml" />

			<AddForms :add-existing="addExisting" :add-new="addNew" :sending="sending" @add="onAdd" />
		</div>
	`,
};
