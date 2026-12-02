import { computed, inject, ref, watch } from 'vue';
import Contracted from '../../runtime/Contracted.js';
import { __ } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { bulkCheck, formQuery } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { DieError, brokenText, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import ThemesTable from './ms-themes-parts/table.js';
import { bodyOf, filteredThemeAction, hasRequest, rowsWith } from './ms-themes-parts/rows.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

// The admin API's routes, which WordPress gives relative to it.
const ROUTE = 'wp-admin/v1/';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** The admin API path of a request WordPress gives (`{ route }`, relative to the API). Pure. */
export const routeOf = ( request ) => ROUTE + text( request?.route ).replace( /^\/+/, '' );

/** The notice class of a message's type: one class token, `success` when it is not one. Pure. */
export const noticeType = ( type ) => ( /^[a-z-]+$/.test( text( type ) ) ? text( type ) : 'success' );

/**
 * What a bulk action posts: the action, the checked stylesheets, in the table's order, and the
 * list's query. Pure.
 *
 * @param {string}   action The bulk action.
 * @param {object[]} items  The rows shown.
 * @param {string[]} ids    The checked stylesheets.
 * @param {object}   query  The list's query.
 * @return {{action: string, themes: string[], list: object}} The body.
 */
export const bulkBody = ( action, items, ids, query ) => ( {
	action: String( action ),
	themes: list( items ).map( ( item ) => item?.id ).filter( ( id ) => list( ids ).includes( id ) ),
	list: object( query ) ?? {},
} );

/**
 * Default implementation of core/site-themes: Edit Site's Themes tab
 * (wp-admin/network/site-themes.php) in its classic markup: the tab strip (core/site-edit-nav,
 * with Visit and Dashboard), the messages (each `#message`), the note, the search form
 * (`#theme-search-input`, the site's `id`), the views, then the list form with the navigation
 * above the table, the table the network Themes list shares (ms-themes-parts/table.js: the site's
 * theme labelled, Enable and Disable, no Delete, no update row and no auto-updates) and the
 * navigation below it. The heading is the page host's; the body has the classes WordPress names
 * while it is shown.
 *
 * Everything WordPress decides comes as data: the themes, columns, views, actions, the site's
 * theme, the messages and every request. The page reproduces common.js:
 *
 * - Enable and Disable post their request and follow the answer; in row actions plugins filtered,
 *   the classic Enable and Disable links do the same (a plugin's link goes where it leads).
 * - Apply checks as common.js does, then posts the bulk request WordPress gives with the checked
 *   stylesheets and the list's query, and follows the answer.
 * - The search submits the search form's fields (the site's `id`, the kept fields) with the term
 *   to `network/site-themes.php`, through the router; the views, the sortable header, the pages
 *   and the tabs are links the router opens.
 * - Screen Options give the frame the table's columns and the per page, saved for screen
 *   `site-themes-network` in the network context.
 *
 * Answers are applied in the order their requests were sent, and dropped when the data changes or
 * the page unmounts. A failed request is WordPress's message in a page notice. Names, the site's
 * name and labels are text; the messages are inline markup; plugin output is its HTML.
 *
 * `data.refusal` shows the classic screen's message instead of the tab.
 */
export default {
	name: 'SiteThemes',
	components: { Contracted, InlineMarkup, DieError, ThemesTable },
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
			screenId: () => 'site-themes-network',
			pathname: '/wp-admin/network/site-themes.php',
			context: 'network',
			blocked: () => pageFailed.value || Boolean( refusal.value ),
			onAnswer: ( answer ) => emit( 'saved', answer ),
			failureText,
		} );
		const readForm = inject( 'formEntries', ( form ) => ( form && globalThis.FormData ? [ ...new globalThis.FormData( form ) ] : [] ) );

		const selected = ref( [] );
		const bulkValue = ref( '-1' );
		const dismissed = ref( [] );
		const searchEl = ref( null );

		const headings = computed( () => object( props.data?.headings ) ?? {} );
		const items = computed( () => rowsWith( props.data?.items, {} ) );
		const views = computed( () => list( props.data?.views ) );
		const messages = computed( () => list( props.data?.messages ).filter( ( message ) => typeof message?.markup === 'string' ) );

		/** A row's core action: Enable or Disable posts its request and follows the answer. */
		function act( item, action ) {
			if ( ! action || ! hasRequest( action.request ) ) {
				return Promise.resolve();
			}
			return sendAndFollow( routeOf( action.request ), bodyOf( action.request ), 'Could not change the theme:' );
		}

		/** A click in row actions plugins filtered: a classic Enable or Disable link runs natively. */
		function onActionsHtml( item, event ) {
			const action = filteredThemeAction( event, item );
			if ( ! action || action.action === 'delete' ) {
				return;
			}
			event.preventDefault?.();
			act( item, action );
		}

		function applyBulk( value ) {
			const action = String( value ?? bulkValue.value );
			const check = bulkCheck( action, selected.value.length );
			if ( check ) {
				bulkError( check );
				return Promise.resolve();
			}
			const request = object( props.data?.bulkRequest );
			if ( ! hasRequest( request ) ) {
				return Promise.resolve();
			}
			return sendAndFollow( routeOf( request ), bulkBody( action, items.value, selected.value, query.value ), 'Could not run the bulk action:' );
		}

		/** Search: the search form's fields (the site's `id`, search_box()'s kept fields) with the term, through the router. */
		function onSearch( term ) {
			const qs = formQuery( list( readForm( searchEl.value ) ), { s: term } );
			navigate( 'network/site-themes.php' + ( qs ? '?' + qs : '' ) );
		}

		watch( () => props.data, () => {
			selected.value = [];
			bulkValue.value = '-1';
			dismissed.value = [];
		} );

		return {
			pageFailed, refusal, query, headings, items, views, messages, selected, bulkValue, columns, dismissed, searchEl,
			act, onActionsHtml, applyBulk, onSearch, noticeType,
			failedText: computed( () => brokenText() ),
			nav: computed( () => object( props.data?.nav ) ),
			note: computed( () => ( typeof props.data?.note === 'string' && props.data.note !== '' ? props.data.note : null ) ),
			siteId: computed( () => ( Number.isInteger( props.data?.id ) ? String( props.data.id ) : '' ) ),
			dismissLabel: computed( () => __( 'Dismiss this notice.', 'default' ) ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-themes-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-site-themes-error" />
		<div v-else class="wp-admin-site-themes">
			<Contracted v-if="nav" id="core/site-edit-nav" :nav="nav" />

			<template v-for="( message, index ) in messages" :key="index">
				<div v-if="! dismissed.includes( index )" id="message" :class="[ 'notice', 'notice-' + noticeType( message.type ), { 'is-dismissible': message.dismissible === true } ]"><p><InlineMarkup :html="message.markup" /></p><button v-if="message.dismissible === true" type="button" class="notice-dismiss" @click="dismissed.push( index )"><span class="screen-reader-text">{{ dismissLabel }}</span></button></div>
			</template>

			<p v-if="note" class="wp-admin-site-themes-note">{{ note }}</p>

			<form ref="searchEl" method="get" class="wp-admin-site-themes-search" @submit.prevent>
				<Contracted v-if="data.search" id="core/list-table-search" :search="data.search" @search="onSearch" />
				<input type="hidden" name="id" :value="siteId" />
			</form>

			<Contracted id="core/list-table-views" :views="views" :views-html="data.viewsHtml ?? null" :heading="headings.views ?? null" />

			<form method="post" class="wp-admin-site-themes-form" @submit.prevent>
				<input type="hidden" name="id" :value="siteId" />

				<Contracted id="core/list-table-nav" which="top" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />

				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<ThemesTable :columns="columns" :classes="data.classes ?? []" :caption="data.caption ?? null" :items="items" :select-all="( data.bulkActions ?? [] ).length > 0" :no-items="data.noItems ?? null" v-model:selected="selected" @act="act" @actions-html="onActionsHtml" />

				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />
			</form>
		</div>
	`,
};
