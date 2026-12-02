import { computed, inject, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { decodeEntities } from '../../kit/Interpolate.js';
import { bulkCheck, formQuery } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import AddForm from './privacy-requests/add-form.js';
import RowCell from './privacy-requests/rows.js';
import Results from './privacy-requests/results.js';
import { useRequestRunner } from './privacy-requests/runner.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const ROUTE = 'wp-admin/v1/privacy/requests';
// The screens' files, by request type: where the list's search leads when the page path is not known.
const FILES = { export_personal_data: 'export-personal-data.php', remove_personal_data: 'erase-personal-data.php' };

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );
// settings_errors() prints `updated` as a success.
const noticeType = ( type ) => ( type === 'updated' ? 'success' : text( type ) || 'info' );
// A notice's markup as spoken text.
const spoken = ( markup ) => decodeEntities( text( markup ).replace( /<[^>]*>/g, '' ) );

/** The screen's file (`export-personal-data.php`) from the page's path, else from the request type. Pure. */
export function screenFile( path, type ) {
	const file = text( path ).split( /[?#]/ )[ 0 ].split( '/' ).pop();
	return /^[a-z-]+\.php$/.test( file ) ? file : FILES[ type ] ?? FILES.export_personal_data;
}

/** A route call WordPress gave (`{ method: 'POST', path, body }` under wp-admin/v1), or null. Pure. */
export function routeCall( request ) {
	if ( ! isObject( request ) || request.method !== 'POST' || typeof request.path !== 'string' || ! /^[a-z0-9/_-]+$/i.test( request.path ) ) {
		return null;
	}
	return { route: 'wp-admin/v1/' + request.path.replace( /^\/+/, '' ), body: isObject( request.body ) ? request.body : {} };
}

/**
 * Default implementation of core/privacy-requests: Export Personal Data and Erase Personal Data
 * (wp-admin/export-personal-data.php, erase-personal-data.php) in their classic markup, inside the
 * page host's `.wrap`: the intro, `hr.wp-header-end`, the notices where settings_errors() prints
 * (`#setting-error-{code}`), the add form, the views, `form.search-form` and the list's form with
 * the navigation above the table (the bulk select `#bulk-action-selector-top`), the table
 * (`#the-list`, `tr#request-{id}`, each run's results row after its row) and the navigation below
 * it. The body has the classes WordPress names, and the frame the page's title, while it is shown.
 *
 * Everything WordPress decides comes as data: the rows, views, counts, statuses and dates, the
 * next step and the row actions of each row, the number of exporters or erasers, the notices of
 * each write and the export file's URL. The page:
 *
 * - Send Request, Apply (checked as common.js checks it), Complete request, Remove request and
 *   Retry post their route with the type and the list's query, then show the answer's notices and
 *   its list in place; the address does not change, as the classic POST's does not. A failed
 *   request is said in a page notice.
 * - The exporter and eraser runs reproduce privacy-tools.js (privacy-requests/runner.js).
 * - Search submits the search form's fields to the screen through the router; views, sortable
 *   headers and pages are links the router opens.
 * - Screen Options give the frame the table's columns and its items per page, saved for the
 *   screen.
 *
 * Emails, statuses and dates are text; plugin cells are their HTML (kit/LegacyHtml); notices and
 * runner messages are inline markup.
 */
export default {
	name: 'PrivacyRequests',
	components: { Contracted, InlineMarkup, AddForm, RowCell, Results },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const type = computed( () => text( props.data?.type ) );
		const file = computed( () => screenFile( props.page?.path, type.value ) );

		// The list shown: the page data's, then each write's answer's.
		const shown = shallowRef( isObject( props.data?.list ) ? props.data.list : {} );
		const listProps = {
			get data() {
				return shown.value;
			},
			get page() {
				return props.page;
			},
		};
		const { answers, failed, navigate, bulkError, columns, speak } = useListPage( listProps, {
			screenId: () => file.value.replace( /\.php$/, '' ),
			pathname: '/wp-admin/' + file.value,
			blocked: () => pageFailed.value,
			failureText,
			// Only a new visit drops the answers on their way: each write's answer replaces `shown`.
			visit: () => props.data,
		} );
		const runner = useRequestRunner( api );
		const readForm = inject( 'formEntries', ( form ) => ( form && globalThis.FormData ? [ ...new globalThis.FormData( form ) ] : [] ) );

		const query = computed( () => ( isObject( shown.value.query ) ? shown.value.query : {} ) );
		const items = computed( () => list( shown.value.items ).filter( ( item ) => item && Number.isInteger( item.id ) ) );
		const headings = computed( () => ( isObject( shown.value.headings ) ? shown.value.headings : {} ) );
		const labels = computed( () => ( isObject( props.data?.labels ) ? props.data.labels : {} ) );
		const count = computed( () => ( Number.isInteger( props.data?.runners?.count ) ? props.data.runners.count : 0 ) );
		const selected = ref( [] );
		const bulkValue = ref( '-1' );
		const notices = ref( [] );
		const dismissed = ref( [] );
		const resets = ref( 0 );
		const searchForm = ref( null );

		function showList( next ) {
			shown.value = isObject( next ) ? next : {};
			selected.value = [];
			bulkValue.value = '-1';
			runner.reset();
		}

		watch( () => props.data, ( data ) => {
			showList( data?.list );
			notices.value = [];
			dismissed.value = [];
		} );

		/** Shows a write's answer: its notices in place of the last ones, and its list. */
		function apply( answer ) {
			notices.value = list( answer?.notices ).filter( ( notice ) => typeof notice?.markup === 'string' );
			dismissed.value = [];
			for ( const notice of notices.value ) {
				speak( spoken( notice.markup ) );
			}
			if ( isObject( answer?.list ) ) {
				showList( answer.list );
			}
		}

		/** Posts a write; its answer is shown, a failure said. */
		function write( route, body, what, onAnswer = () => {} ) {
			return answers.ordered( api.post( route, { ...body, query: query.value } ), ( answer ) => {
				onAnswer();
				apply( answer );
			}, ( error ) => failed( error, what ) );
		}

		// Send Request in flight: a second submit sends nothing until the answer (or failure) is in.
		const sending = ref( false );
		async function send( { user, confirm } ) {
			if ( sending.value ) {
				return;
			}
			sending.value = true;
			try {
				await write( ROUTE, { type: type.value, user, confirm }, 'Could not add the request:', () => {
					resets.value++;
				} );
			} finally {
				sending.value = false;
			}
		}

		function applyBulk( value ) {
			const action = String( value ?? bulkValue.value );
			const ids = items.value.filter( ( item ) => selected.value.includes( item.id ) ).map( ( item ) => item.id );
			const check = bulkCheck( action, ids.length );
			if ( check ) {
				bulkError( check );
				return Promise.resolve();
			}
			return write( ROUTE + '/bulk', { type: type.value, action, ids }, 'Could not run the bulk action:' );
		}

		/** A row action or next step (privacy-requests/rows.js). */
		function act( item, what ) {
			if ( what?.kind === 'run' ) {
				return runner.run( item, what.action, { type: type.value, count: count.value } );
			}
			if ( what?.kind === 'retry' ) {
				return write( ROUTE + '/' + item.id + '/retry', { type: type.value }, 'Could not send the request again:' );
			}
			const call = routeCall( what?.request );
			if ( call ) {
				return write( call.route, call.body, 'Could not update the request:' );
			}
			return Promise.resolve();
		}

		/** The search form's GET submit, through the router. */
		function onSearch( term ) {
			const qs = formQuery( list( readForm( searchForm.value ) ), { s: term } );
			navigate( file.value + ( qs ? '?' + qs : '' ) );
		}

		const runOf = ( id ) => runner.states[ id ] ?? null;

		return {
			pageFailed, shown, headings, items, columns, labels, selected, bulkValue, notices, dismissed, resets, sending, searchForm,
			send, applyBulk, act, onSearch, runOf, noticeType, text,
			phaseOf: ( id, action ) => runner.phaseOf( id, action ),
			progressOf: ( id, action ) => runOf( id )?.actions?.[ action ]?.progress ?? '',
			form: computed( () => ( isObject( props.data?.form ) ? props.data.form : {} ) ),
			rowId: ( item ) => 'request-' + item.id,
			rowClasses: ( item ) => list( item.rowClasses ).filter( ( name ) => typeof name === 'string' ),
			checkboxLabel: ( item ) => text( item.checkboxLabel ),
			rowHeaderLabel: ( item ) => ( typeof item.rowHeaderLabel === 'string' ? item.rowHeaderLabel : null ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-privacy-requests-failed">{{ $__( 'The personal data requests could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wp-admin-privacy-requests nosubsub">
			<p>{{ text( data.intro ) }}</p>
			<hr class="wp-header-end">

			<div class="wp-admin-privacy-requests-notices"><template v-for="( notice, index ) in notices" :key="index"><div v-if="! dismissed.includes( index )" :id="notice.code ? 'setting-error-' + notice.code : null" :class="[ 'notice', 'notice-' + noticeType( notice.type ), 'settings-error', 'is-dismissible' ]"><p><strong><InlineMarkup :html="notice.markup" /></strong></p><button type="button" class="notice-dismiss" @click="dismissed.push( index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div></template></div>

			<AddForm :form="form" :resets="resets" :sending="sending" @send="send" />
			<hr />

			<Contracted id="core/list-table-views" :views="shown.views ?? []" :views-html="shown.viewsHtml ?? null" :heading="headings.views ?? null" />

			<form ref="searchForm" class="search-form wp-clearfix" @submit.prevent>
				<Contracted v-if="shown.search" id="core/list-table-search" :search="shown.search" @search="onSearch" />
			</form>

			<form method="post" class="wp-admin-privacy-requests-list" @submit.prevent>
				<Contracted id="core/list-table-nav" which="top" :bulk-actions="shown.bulkActions ?? []" :pagination="shown.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />
				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<Contracted
					id="core/list-table"
					:columns="columns"
					:caption="shown.caption ?? null"
					:classes="shown.classes ?? []"
					:items="items"
					body-id="the-list"
					:row-id="rowId"
					:row-classes="rowClasses"
					:checkbox-label="checkboxLabel"
					checkbox-name="request_id[]"
					:row-header-label="rowHeaderLabel"
					v-model:selected="selected"
					:no-items="shown.noItems ?? null"
				>
					<template #cell="{ item, column }">
						<RowCell :item="item" :column="column" :labels="labels" :phase-of="phaseOf" :progress-of="progressOf" :processing="runOf( item.id )?.processing === true" @act="act" />
					</template>
					<template #after-row="{ item }">
						<Results v-if="runOf( item.id )?.results" :results="runOf( item.id ).results" :row-classes="rowClasses( item )" />
					</template>
				</Contracted>
				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="shown.bulkActions ?? []" :pagination="shown.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />
			</form>
		</div>
	`,
};
