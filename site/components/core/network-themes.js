import { computed, inject, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __, _x, sprintf } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import Format from './dashboard-parts/format.js';
import { adminHref } from './dashboard-parts/links.js';
import { bulkCheck, formQuery } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { DieError, brokenText, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import { usePackageQueue } from './package-parts/runner.js';
import { announce } from './package-parts/events.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE, usePackagePage } from './package-parts/page-actions.js';
import ThemesTable from './network-themes/table.js';
import { bodyOf, filteredThemeAction, hasRequest, planBulk, requestAction, rowsWith, toggleRequest, updateRequest } from './network-themes/rows.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const route = ( request ) => ROUTE + text( request?.route ).replace( /^\/+/, '' );

/** The notice class of a message's type: one class token, `success` when it is not one. Pure. */
export const noticeType = ( type ) => ( /^[a-z-]+$/.test( text( type ) ) ? text( type ) : 'success' );

/**
 * A view's label with its count changed by `delta`, never below zero, as updates.js changes the
 * Auto-updates Enabled and Disabled counts after a toggle. Pure.
 *
 * @param {string} labelHtml The view's label (`Auto-updates Enabled <span class="count">(1)</span>`).
 * @param {number} delta     +1 or -1.
 * @return {string} The label.
 */
export const countedLabel = ( labelHtml, delta ) => text( labelHtml ).replace( /(<span class="count">\()(\d+)(\)<\/span>)/, ( match, open, count, close ) => open + Math.max( 0, Number( count ) + delta ) + close );

/**
 * Default implementation of core/network-themes: the network admin's Themes list
 * (wp-admin/network/themes.php) in its classic markup: Add Theme, the search subtitle, the
 * messages (each `#message`), the search form (`#theme-search-input`), the views and the Broken
 * view's note, then `form#bulk-action-form` with the navigation above the table, the table
 * (network-themes/table.js) and the navigation below it. The body has the classes WordPress names
 * while it is shown.
 *
 * Everything WordPress decides comes as data: the themes, columns, views, actions, texts, the
 * messages and every request. The page reproduces common.js and updates.js on `themes-network`:
 *
 * - Network Enable and Network Disable post their request and follow the answer.
 * - Delete asks the action's question; Delete and "update now" are package jobs, one at a time
 *   (package-parts/queue.js), with updates.js's texts and `wp-theme-*` events
 *   (package-parts/events.js); the answer's fresh row, views and menu counts are shown, a deleted
 *   theme as classic's deleted row. A job that needs filesystem credentials opens the Connection
 *   Information dialog (core/filesystem-credentials): submitted, the queue resumes with them;
 *   cancelled, it is emptied and each job announced once.
 * - Bulk Update and Delete (after updates.js's network question) queue a job per checked row; the
 *   other bulk actions post the bulk request WordPress gives and follow the answer.
 * - The auto-updates toggle posts its request and shows the answer, with the views' counts.
 * - The search submits the search form's fields to `network/themes.php`, through the router; the
 *   views, the sortable header and the pages are links the router opens.
 * - Screen Options give the frame the table's columns and the per page, saved for screen
 *   `themes-network` in the network context.
 *
 * Leaving the page while a package job runs or waits asks updates.js's question first
 * (package-parts/leave-warning.js). Answers other than the queue's are dropped when the data
 * changes or the page unmounts. A failed request is WordPress's message: in a page notice, or
 * where updates.js shows it.
 */
export default {
	name: 'NetworkThemes',
	components: { Contracted, InlineMarkup, Format, DieError, ThemesTable },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const refusal = computed( () => object( props.data?.refusal ) );
		const query = computed( () => object( props.data?.query ) ?? {} );

		const { router, speak, where, answers, failed, follow, sendAndFollow, navigate, bulkError, columns, errorText } = useListPage( props, {
			screenId: () => 'themes-network',
			pathname: '/wp-admin/network/themes.php',
			context: 'network',
			blocked: () => pageFailed.value || Boolean( refusal.value ),
			onAnswer: ( answer ) => emit( 'saved', answer ),
			failureText,
		} );
		const frame = inject( 'frameChannel', null );
		const credentials = useCredentials();
		const { announceDropped } = usePackagePage( { router, where, type: 'theme' } );
		const readForm = inject( 'formEntries', ( form ) => ( form && globalThis.FormData ? [ ...new globalThis.FormData( form ) ] : [] ) );

		// The state of the rows while the page is shown, by stylesheet.
		const overrides = shallowRef( {} );
		const viewsOverride = shallowRef( null );
		const jobs = reactive( {} );
		const updates = reactive( {} );
		const deleteErrors = reactive( {} );
		const deleted = reactive( {} );
		const autoStates = reactive( {} );
		const selected = ref( [] );
		const bulkValue = ref( '-1' );
		const dismissed = ref( [] );
		const searchEl = ref( null );

		const headings = computed( () => object( props.data?.headings ) ?? {} );
		const items = computed( () => rowsWith( props.data?.items, overrides.value ) );
		const views = computed( () => viewsOverride.value ?? list( props.data?.views ) );
		const messages = computed( () => list( props.data?.messages ).filter( ( message ) => typeof message?.markup === 'string' ) );
		const status = computed( () => text( query.value.theme_status ) || views.value.find( ( view ) => view?.current )?.key || 'all' );
		const itemOf = ( id ) => items.value.find( ( item ) => item.id === id ) ?? null;
		const clear = ( map ) => Object.keys( map ).forEach( ( key ) => delete map[ key ] );

		/** The `themes-network` part of an answer: the fresh row (or none, the theme gone), the views and the menu counts. */
		function applyPart( id, answer ) {
			if ( object( answer?.row ) && answer.row.id === id ) {
				overrides.value = { ...overrides.value, [ id ]: answer.row };
			}
			if ( Array.isArray( answer?.views ) && answer.views.length > 0 ) {
				viewsOverride.value = answer.views;
			}
			if ( object( answer?.menuCounts ) ) {
				frame?.setMenuCounts?.( answer.menuCounts );
			}
		}

		// The package queue (updates.js `wp.updates.queue`) ----------------------------------------

		let generation = 0;
		// The route each queued job posts to (the request its row gives), by stylesheet.
		const jobRoutes = new Map();

		const packages = usePackageQueue( {
			credentials,
			path: ( job ) => jobRoutes.get( job.key ),
			begin: ( job ) => begin( job ),
			succeed: ( job, answer ) => succeed( job, answer ),
			fail: ( job, error ) => fail( job, error ),
			dropped: ( dropped ) => {
				// As updates.js queues it: `{ action, data: { slug } }` (classicJob()).
				announceDropped( dropped );
				const started = dropped.some( ( job ) => job.kind === 'update' && updates[ job.key ]?.phase === 'updating' );
				dropped.forEach( putBack );
				if ( started ) {
					speak( __( 'Update canceled.', 'default' ) );
				}
			},
		} );

		// Leaving while a job runs or waits asks first, as updates.js does.
		useLeaveWarning( packages.busy );

		/** Queues a package job with the request WordPress gave the row. */
		function queueJob( kind, item, request ) {
			if ( ! hasRequest( request ) || ! item ) {
				return false;
			}
			return packages.add( { kind, key: item.id, body: { ...bodyOf( request ) } }, () => {
				jobRoutes.set( item.id, route( request ) );
				jobs[ item.id ] = { kind, phase: 'queued', name: text( item.name ) };
				delete deleteErrors[ item.id ];
			} );
		}

		function begin( job ) {
			jobs[ job.key ] = { ...jobs[ job.key ], phase: 'running' };
			if ( job.kind === 'update' ) {
				updates[ job.key ] = { phase: 'updating' };
				speak( __( 'Updating... please wait.', 'default' ) );
				announce( 'wp-theme-updating', { slug: job.key }, 'theme' );
				return;
			}
			speak( __( 'Deleting...', 'default' ) );
			announce( 'wp-theme-deleting', { slug: job.key }, 'theme' );
		}

		function succeed( job, answer ) {
			const info = jobs[ job.key ] ?? {};
			delete jobs[ job.key ];
			emit( 'saved', answer );
			const slug = text( answer?.slug ) || job.key;
			if ( job.kind === 'update' ) {
				updates[ job.key ] = { phase: 'updated' };
				applyPart( job.key, answer );
				speak( __( 'Update completed successfully.', 'default' ) );
				announce( 'wp-theme-update-success', { update: 'theme', slug, themeName: text( answer?.themeName ?? info.name ), oldVersion: text( answer?.oldVersion ), newVersion: text( answer?.newVersion ) }, 'theme' );
				return;
			}
			deleted[ job.key ] = { name: text( itemOf( job.key )?.name ?? info.name ) };
			selected.value = selected.value.filter( ( id ) => id !== job.key );
			applyPart( job.key, { ...answer, row: null } );
			speak( _x( 'Deleted!', 'theme', 'default' ) );
			announce( 'wp-theme-delete-success', { delete: 'theme', slug }, 'theme' );
		}

		function fail( job, error ) {
			delete jobs[ job.key ];
			const message = errorText( error );
			console.warn( job.kind === 'update' ? 'Could not update the theme:' : 'Could not delete the theme:', error );
			if ( job.kind === 'update' ) {
				updates[ job.key ] = { phase: 'failed', message };
				/* translators: %s: Error string for a failed update. */
				speak( sprintf( __( 'Update failed: %s', 'default' ), message ), 'assertive' );
				announce( 'wp-theme-update-error', { update: 'theme', slug: job.key, errorCode: text( error?.code ), errorMessage: message }, 'theme' );
				return;
			}
			/* translators: %s: Error string for a failed deletion. */
			const said = sprintf( __( 'Deletion failed: %s', 'default' ), message );
			deleteErrors[ job.key ] = said;
			speak( said, 'assertive' );
			announce( 'wp-theme-delete-error', { delete: 'theme', slug: job.key, errorCode: text( error?.code ), errorMessage: message }, 'theme' );
		}

		/** Puts a dropped job's row back as it was. */
		function putBack( job ) {
			delete jobs[ job.key ];
			if ( job.kind === 'update' ) {
				delete updates[ job.key ];
			}
		}

		// Actions ----------------------------------------------------------------------------------

		/** A row's core action: Delete asks first and is a package job; Network Enable and Disable post and follow. */
		function act( item, action ) {
			if ( ! action || ! hasRequest( action.request ) ) {
				return;
			}
			if ( action.action === 'delete' ) {
				if ( jobs[ item.id ] ) {
					return;
				}
				if ( typeof action.confirm === 'string' && action.confirm !== '' && ! globalThis.confirm?.( action.confirm ) ) {
					return;
				}
				queueJob( 'delete', item, action.request );
				return;
			}
			sendAndFollow( route( action.request ), bodyOf( action.request ), 'Could not change the theme:' );
		}

		/** A click in row actions plugins filtered: a core link runs natively, as updates.js does. */
		function onActionsHtml( item, event ) {
			const action = filteredThemeAction( event, item );
			if ( ! action ) {
				return;
			}
			event.preventDefault?.();
			act( item, action );
		}

		function onUpdate( item ) {
			if ( ! [ 'queued', 'running' ].includes( jobs[ item.id ]?.phase ) ) {
				queueJob( 'update', item, updateRequest( item ) );
			}
		}

		function applyBulk( value ) {
			const action = String( value ?? bulkValue.value );
			const ids = [ ...selected.value ];
			const check = bulkCheck( action, ids.length );
			if ( check ) {
				bulkError( check );
				return Promise.resolve();
			}
			const plan = planBulk( action, items.value, ids );
			if ( plan.kind === 'bulk' ) {
				const request = object( props.data?.bulkRequest );
				if ( ! hasRequest( request ) ) {
					return Promise.resolve();
				}
				return sendAndFollow( route( request ), { action, themes: plan.ids, list: query.value }, 'Could not run the bulk action:' );
			}
			if ( plan.kind === 'delete' && ! globalThis.confirm?.( __( 'Caution: These themes may be active on other sites in the network. Are you sure you want to proceed?', 'default' ) ) ) {
				return Promise.resolve();
			}
			// As updates.js: the checked rows that are not queued are unchecked.
			selected.value = selected.value.filter( ( id ) => plan.ids.includes( id ) );
			for ( const id of plan.ids ) {
				const item = itemOf( id );
				if ( item && ! jobs[ id ] ) {
					queueJob( plan.kind, item, plan.kind === 'update' ? updateRequest( item ) : requestAction( item, 'delete' )?.request );
				}
			}
			return Promise.resolve();
		}

		// The auto-updates toggle --------------------------------------------------------------------

		function bumpViews( action ) {
			const delta = action === 'enable' ? 1 : -1;
			viewsOverride.value = views.value.map( ( view ) => {
				if ( view?.key === 'auto-update-enabled' || view?.key === 'auto-update-disabled' ) {
					const change = view.key === 'auto-update-enabled' ? delta : -delta;
					const count = Math.max( 0, Number( view.count ?? 0 ) + change );
					return { ...view, count, labelHtml: countedLabel( view.labelHtml, change ), label: text( view.label ).replace( /\(\d+\)/, '(' + count + ')' ) };
				}
				return view;
			} );
		}

		async function toggleAutoUpdates( item, action, { refresh = false } = {} ) {
			const request = toggleRequest( item );
			if ( ! request || autoStates[ item.id ]?.busy ) {
				return;
			}
			const at = generation;
			autoStates[ item.id ] = { ...( autoStates[ item.id ] ?? {} ), busy: true, error: null };
			try {
				const answer = await api.post( route( request ), { ...bodyOf( request ), state: action } );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				autoStates[ item.id ] = { busy: false, error: null, answer };
				bumpViews( action );
				speak( action === 'enable' ? __( 'Auto-updates enabled', 'default' ) : __( 'Auto-updates disabled', 'default' ) );
				if ( refresh ) {
					await router?.refresh?.();
				}
			} catch ( error ) {
				if ( at !== generation ) {
					return;
				}
				console.warn( 'Could not change the automatic updates:', error );
				const message = errorText( error, __( 'The request could not be completed.', 'default' ) );
				autoStates[ item.id ] = { ...( autoStates[ item.id ] ?? {} ), busy: false, error: message };
				speak( message, 'assertive' );
			}
		}

		// The search ---------------------------------------------------------------------------------

		/** Search: the search form's fields (search_box()'s kept fields) with the term, through the router. */
		function onSearch( term ) {
			const qs = formQuery( list( readForm( searchEl.value ) ), { s: term } );
			navigate( 'network/themes.php' + ( qs ? '?' + qs : '' ) );
		}

		// Lifecycle ----------------------------------------------------------------------------------

		/** The data of a new visit, or fresh data: what the page held goes, except the jobs still queued or running. */
		function reset() {
			generation++;
			answers.reset();
			const pending = Object.keys( jobs ).filter( ( id ) => [ 'queued', 'running' ].includes( jobs[ id ]?.phase ) );
			overrides.value = Object.fromEntries( Object.entries( overrides.value ).filter( ( [ id ] ) => pending.includes( id ) ) );
			viewsOverride.value = null;
			[ updates, deleteErrors, deleted, autoStates ].forEach( ( map ) => Object.keys( map ).filter( ( id ) => ! pending.includes( id ) ).forEach( ( id ) => delete map[ id ] ) );
			selected.value = [];
			bulkValue.value = '-1';
			dismissed.value = [];
		}

		watch( () => props.data, ( data, old ) => {
			if ( old !== undefined ) {
				reset();
			}
		} );
		onBeforeUnmount( () => {
			generation++;
			packages.reset();
			jobRoutes.clear();
			clear( jobs );
		} );

		return {
			pageFailed, refusal, query, headings, items, views, messages, status, selected, bulkValue, columns, dismissed, searchEl,
			jobs, updates, deleteErrors, deleted, autoStates,
			credentialsForm: credentials.form, credentialsOpen: credentials.open, submitCredentials: credentials.submit, cancelCredentials: credentials.cancel,
			act, onActionsHtml, onUpdate, applyBulk, onSearch, noticeType,
			onToggle: ( item, action ) => toggleAutoUpdates( item, action ),
			onFilteredToggle: ( item, action ) => toggleAutoUpdates( item, action, { refresh: true } ),
			// A read that failed: the generic text of the classic screens' Ajax (no skeleton string).
			failedText: computed( () => brokenText() ),
			href: ( path ) => adminHref( path ),
			addNew: computed( () => ( typeof props.data?.heading?.addNew?.path === 'string' ? props.data.heading.addNew : null ) ),
			searchTerm: computed( () => ( typeof props.data?.heading?.search === 'string' && props.data.heading.search !== '' ? props.data.heading.search : null ) ),
			paged: computed( () => String( props.data?.pagination?.page ?? 1 ) ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-themes-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-network-themes-error" />
		<div v-else class="wp-admin-network-themes">
			<a v-if="addNew" :href="href( addNew.path )" class="page-title-action">{{ addNew.label }}</a>
			<span v-if="searchTerm" class="subtitle"><Format :text="$__( 'Search results for: %s', 'default' )"><template #arg1><strong>{{ searchTerm }}</strong></template></Format></span>
			<hr class="wp-header-end">

			<template v-for="( message, index ) in messages" :key="index">
				<div v-if="! dismissed.includes( index )" id="message" :class="[ 'notice', 'notice-' + noticeType( message.type ), { 'is-dismissible': message.dismissible === true } ]"><p><InlineMarkup :html="message.markup" /></p><button v-if="message.dismissible === true" type="button" class="notice-dismiss" @click="dismissed.push( index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			</template>

			<form ref="searchEl" method="get" class="search-form" @submit.prevent>
				<Contracted v-if="data.search" id="core/list-table-search" :search="data.search" @search="onSearch" />
			</form>

			<Contracted id="core/list-table-views" :views="views" :views-html="data.viewsHtml ?? null" :heading="headings.views ?? null" />

			<p v-if="typeof data.brokenNote === 'string' && data.brokenNote !== ''" class="clear">{{ data.brokenNote }}</p>

			<form id="bulk-action-form" method="post" @submit.prevent>
				<input type="hidden" name="theme_status" :value="status" />
				<input type="hidden" name="paged" :value="paged" />

				<Contracted id="core/list-table-nav" which="top" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />

				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<ThemesTable :columns="columns" :classes="data.classes ?? []" :caption="data.caption ?? null" :items="items" :select-all="( data.bulkActions ?? [] ).length > 0" :no-items="data.noItems ?? null" v-model:selected="selected" :jobs="jobs" :updates="updates" :delete-errors="deleteErrors" :deleted="deleted" :auto-states="autoStates" @act="act" @actions-html="onActionsHtml" @update="onUpdate" @toggle="onToggle" @filtered-toggle="onFilteredToggle" />

				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk" />
			</form>

			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
		</div>
	`,
};
