import { computed, inject, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __, sprintf } from '../../runtime/text.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import Format from './dashboard-parts/format.js';
import { adminHref } from './dashboard-parts/links.js';
import { bulkCheck } from './list-table-parts/list-form.js';
import { useListPage } from './list-table-parts/list-page.js';
import { useLiveSearch } from './list-table-parts/live-search.js';
import { DieError, contextRoute, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import { usePackageQueue } from './package-parts/runner.js';
import { announce } from './package-parts/events.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE, usePackagePage } from './package-parts/page-actions.js';
import PluginsTable, { filteredPluginAction, hasRequest } from './plugins/rows.js';
import { planBulk, requestAction, updateRequest } from './plugins/bulk.js';
import { bumpedViews } from './package-parts/auto-updates.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const BULK_ROUTE = ROUTE + 'plugins/bulk';
// updates.js: no live search below two characters (wp.updates.searchMinCharacters), after a pause.
const SEARCH_MIN = 2;
const SEARCH_PAUSE = 500;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const route = ( request ) => ROUTE + String( request?.path ?? '' ).replace( /^\/+/, '' );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );

/**
 * The query of `DELETE plugins/recent`: the list's query as `list[key]=value`, the form WordPress
 * reads an object from in a query string. Pure.
 *
 * @param {object} query The list's query.
 * @return {string} The query string, without `?`.
 */
export function listParams( query ) {
	const params = new URLSearchParams();
	for ( const [ key, value ] of Object.entries( query ?? {} ) ) {
		if ( typeof value === 'string' || typeof value === 'number' ) {
			params.append( 'list[' + key + ']', String( value ) );
		}
	}
	return params.toString();
}

/**
 * The admin context of the list, from its data: `network` for the network admin's copy
 * (`network/plugins.php`), else `site`. Pure.
 *
 * @param {object} data The page's data.
 * @return {'site'|'network'} The context.
 */
export const listContext = ( data ) => ( data?.context === 'network' ? 'network' : 'site' );

/**
 * The address the live search opens, as updates.js writes it: the term and the view, on the list
 * of the context. Pure.
 *
 * @param {string} term      The term typed.
 * @param {string} status    The current view.
 * @param {string} [context] The list's context (listContext()). Default `site`.
 * @return {string} The admin path.
 */
export const searchPath = ( term, status, context = 'site' ) => ( context === 'network' ? 'network/' : '' ) + 'plugins.php?' + new URLSearchParams( { s: term, plugin_status: status || 'all' } ).toString();

/**
 * The admin path of a scrape frame, or null for anything that is not a relative admin path (of the
 * site's admin, or of the network's: `network/plugins.php?…`). Pure.
 */
export const scrapePath = ( scrape ) => {
	const path = text( scrape?.path );
	return /^(?:network\/)?[a-z0-9-]+\.php(?:\?[^\s]*)?$/i.test( path ) ? adminHref( path ) : null;
};

/**
 * Default implementation of core/plugins: the Plugins list (wp-admin/plugins.php) in its classic
 * markup: Add Plugin, the search subtitle, the messages (the fatal activation error with the classic
 * error output in a frame that runs no script), what plugins print before the views, the views, the
 * search form (`form.search-plugins`, `#plugin-search-input`), then `form#bulk-action-form` with the
 * navigation (Clear List in the Recently Active view, the Must-Use and Drop-ins note), the table
 * (`#the-list`, plugins/rows.js) and the navigation below it. The body has the classes WordPress
 * names while it is shown.
 *
 * Everything WordPress decides comes as data. The page reproduces common.js and updates.js:
 *
 * - Activate, Deactivate and Resume post their request and follow the answer; a fatal activation
 *   follows the classic error page its error gives (`data.redirect`).
 * - Delete asks the action's question; Delete and "update now" are package jobs, one at a time
 *   (package-parts/queue.js), with updates.js's texts and events (package-parts/events.js); the
 *   answer's fresh row, views and menu counts are shown. A job that needs filesystem credentials
 *   opens the Connection Information dialog (core/filesystem-credentials): submitted, the queue
 *   resumes with them; cancelled, it is emptied and each job announced once.
 * - Bulk Update and Delete queue a job per checked row; the other bulk actions post `plugins/bulk`.
 * - The auto-updates toggle, Clear List, "View details" (core/plugin-information) and the live
 *   search (after a pause, with the view kept, history replaced).
 * - Screen Options give the frame the table's columns and the per page, saved for screen `plugins`.
 *
 * In the network admin (`network/plugins.php`, the data's `context` `network`) the same page runs
 * the network's list: its screen is `plugins-network` (Screen Options are saved there, in the
 * network context), its address and the live search's are the network's, and the routes it builds
 * itself (`plugins/bulk`, `plugins/recent`, `plugins/information`) carry `context=network`
 * (contextRoute()). The routes WordPress gives the rows already carry it.
 *
 * Leaving the page while a package job runs or waits asks updates.js's question first
 * (package-parts/leave-warning.js). Fresh data for the page shown (a live search, which opens in
 * place; a reload) keeps the queue and the search field; a new visit starts afresh.
 *
 * Answers other than the queue's are dropped when the data changes or the page unmounts. A
 * failed request is WordPress's message in a page notice.
 */
export default {
	name: 'Plugins',
	components: { Contracted, LegacyHtml, InlineMarkup, Format, DieError, PluginsTable },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const refusal = computed( () => ( props.data?.refusal && typeof props.data.refusal === 'object' ? props.data.refusal : null ) );
		const query = computed( () => ( props.data?.query && typeof props.data.query === 'object' && ! Array.isArray( props.data.query ) ? props.data.query : {} ) );

		// The admin the list runs in, for the page shown: a visit is a new page (PageHost keys it).
		const context = listContext( props.data );
		const network = context === 'network';
		const { router, speak, where, answers, failed, follow, sendAndFollow, bulkError, columns, errorText } = useListPage( props, {
			screenId: () => ( network ? 'plugins-network' : 'plugins' ),
			pathname: network ? '/wp-admin/network/plugins.php' : '/wp-admin/plugins.php',
			context,
			blocked: () => pageFailed.value || Boolean( refusal.value ),
			onAnswer: ( answer ) => emit( 'saved', answer ),
			failureText,
		} );
		const frame = inject( 'frameChannel', null );
		const credentials = useCredentials();
		const { navigate, openDetails, details, fatalTarget, announceDropped } = usePackagePage( { router, where, type: 'plugin' } );

		// The state of the rows while the page is shown, by plugin file.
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

		const headings = computed( () => ( props.data?.headings && typeof props.data.headings === 'object' ? props.data.headings : {} ) );
		const items = computed( () => list( props.data?.items ).filter( ( item ) => item && typeof item.file === 'string' ).map( ( item ) => overrides.value[ item.file ] ?? item ) );
		const views = computed( () => viewsOverride.value ?? list( props.data?.views ) );
		const messages = computed( () => list( props.data?.messages ).filter( ( message ) => typeof message?.markup === 'string' ) );
		const status = computed( () => text( query.value.plugin_status ) || views.value.find( ( view ) => view?.current )?.key || 'all' );
		const itemOf = ( file ) => items.value.find( ( item ) => item.file === file ) ?? null;
		const clear = ( map ) => Object.keys( map ).forEach( ( key ) => delete map[ key ] );

		// Answers --------------------------------------------------------------------------------

		/** Shows the `plugins` builder part of an answer: the fresh row, the views and the menu counts. */
		function applyPart( file, answer ) {
			if ( answer?.row && typeof answer.row === 'object' && answer.row.file === file ) {
				overrides.value = { ...overrides.value, [ file ]: answer.row };
			}
			if ( Array.isArray( answer?.views ) ) {
				viewsOverride.value = answer.views;
			}
			if ( answer?.menuCounts ) {
				frame?.setMenuCounts?.( answer.menuCounts );
			}
		}

		/** A route whose answer leads somewhere: a fatal activation leads to the classic error page. */
		function sendRequest( request, extra, what ) {
			return answers.ordered( api.post( route( request ), { ...body( request ), ...extra } ), ( answer ) => {
				emit( 'saved', answer );
				follow( answer );
			}, ( error ) => {
				const target = fatalTarget( error );
				if ( target ) {
					follow( target );
					return;
				}
				failed( error, what );
			} );
		}

		// The package queue (updates.js `wp.updates.queue`) ----------------------------------------

		let generation = 0;

		const classicArgs = ( job ) => ( { plugin: job.key, slug: jobs[ job.key ]?.slug ?? '' } );

		// The route each queued job posts to: the request its row gives (Delete's, the update row's), by file.
		const jobRoutes = new Map();

		const packages = usePackageQueue( {
			credentials,
			path: ( job ) => jobRoutes.get( job.key ),
			begin: ( job ) => begin( job ),
			succeed: ( job, answer ) => succeed( job, answer ),
			fail: ( job, error ) => fail( job, error ),
			dropped: ( dropped ) => {
				// As updates.js queues it: `{ action, data: { plugin, slug } }` (classicJob()).
				announceDropped( dropped, ( job ) => jobs[ job.key ]?.slug ?? '' );
				dropped.forEach( putBack );
			},
		} );

		// Leaving while a job runs or waits asks first, as updates.js does.
		useLeaveWarning( packages.busy );

		// Who waits for each queued job to settle (the information dialog's footer), by key.
		const waiting = new Map();
		const settled = ( key ) => {
			waiting.get( key )?.();
			waiting.delete( key );
		};

		/**
		 * Queues a package job with the request WordPress gave the row (or the information dialog's
		 * button), and the list it answers for. An update or delete is keyed by the plugin file, an
		 * install (a missing dependency's Install Now) by its slug. Resolves when the job settles.
		 */
		function queueJob( kind, item, request ) {
			if ( ! request || typeof request.path !== 'string' || request.path === '' ) {
				return Promise.resolve();
			}
			const key = kind === 'install' ? text( item.slug ) : text( item.file );
			if ( key === '' ) {
				return Promise.resolve();
			}
			const jobBody = { ...body( request ), screen: 'plugins', query: query.value };
			return new Promise( ( resolve ) => {
				const queued = packages.add( { kind, key, body: jobBody }, () => {
					jobRoutes.set( key, route( request ) );
					jobs[ key ] = { kind, phase: 'queued', slug: text( item.slug ?? item.id ), name: text( item.name ) };
					delete deleteErrors[ key ];
					waiting.set( key, resolve );
				} );
				if ( ! queued ) {
					resolve();
				}
			} );
		}

		function begin( job ) {
			jobs[ job.key ] = { ...jobs[ job.key ], phase: 'running' };
			if ( job.kind === 'install' ) {
				speak( __( 'Installing... please wait.', 'default' ) );
				announce( 'wp-plugin-installing', { slug: job.key } );
			} else if ( job.kind === 'update' ) {
				updates[ job.key ] = { phase: 'updating' };
				announce( 'wp-plugin-updating', classicArgs( job ) );
			} else {
				speak( __( 'Deleting...', 'default' ) );
				announce( 'wp-plugin-deleting', classicArgs( job ) );
			}
		}

		function succeed( job, answer ) {
			const info = jobs[ job.key ] ?? {};
			delete jobs[ job.key ];
			emit( 'saved', answer );
			settled( job.key );
			if ( job.kind === 'install' ) {
				// The plugin is not in the list until it is read again, as on the classic list.
				applyPart( text( answer?.plugin ), { ...answer, row: null } );
				speak( __( 'Installation completed successfully.', 'default' ) );
				announce( 'wp-plugin-install-success', { install: 'plugin', slug: text( answer?.slug ?? job.key ), pluginName: text( answer?.pluginName ?? info.name ), plugin: text( answer?.plugin ), activate: text( answer?.activate ) } );
				return;
			}
			if ( job.kind === 'update' ) {
				updates[ job.key ] = { phase: 'updated', pluginName: text( answer?.pluginName ?? info.name ) };
				applyPart( job.key, answer );
				speak( __( 'Update completed successfully.', 'default' ) );
				announce( 'wp-plugin-update-success', { update: 'plugin', plugin: job.key, slug: text( answer?.slug ?? info.slug ), pluginName: text( answer?.pluginName ?? info.name ), oldVersion: text( answer?.oldVersion ), newVersion: text( answer?.newVersion ) } );
				return;
			}
			deleted[ job.key ] = { name: text( answer?.pluginName ?? info.name ) };
			selected.value = selected.value.filter( ( file ) => file !== job.key );
			applyPart( job.key, { ...answer, row: null } );
			announce( 'wp-plugin-delete-success', { delete: 'plugin', plugin: job.key, slug: text( answer?.slug ?? info.slug ), pluginName: text( answer?.pluginName ?? info.name ) } );
		}

		function fail( job, error ) {
			const info = jobs[ job.key ] ?? {};
			delete jobs[ job.key ];
			settled( job.key );
			const message = errorText( error );
			if ( job.kind === 'install' ) {
				announce( 'wp-plugin-install-error', { install: 'plugin', slug: job.key, errorCode: text( error?.code ), errorMessage: message } );
				failed( error, 'Could not install the plugin:' );
				return;
			}
			console.warn( job.kind === 'update' ? 'Could not update the plugin:' : 'Could not delete the plugin:', error );
			if ( job.kind === 'update' ) {
				updates[ job.key ] = { phase: 'failed', message };
				speak( sprintf( __( 'Update failed: %s', 'default' ), message ), 'assertive' );
				announce( 'wp-plugin-update-error', { update: 'plugin', plugin: job.key, slug: info.slug ?? '', pluginName: info.name ?? '', errorCode: text( error?.code ), errorMessage: message } );
				return;
			}
			deleteErrors[ job.key ] = message;
			announce( 'wp-plugin-delete-error', { delete: 'plugin', plugin: job.key, slug: info.slug ?? '', errorCode: text( error?.code ), errorMessage: message } );
		}

		/** Puts a dropped job's row back as it was, and says so for an update that had started. */
		function putBack( job ) {
			const started = updates[ job.key ]?.phase === 'updating';
			delete jobs[ job.key ];
			settled( job.key );
			if ( job.kind === 'update' ) {
				delete updates[ job.key ];
				if ( started ) {
					speak( __( 'Update canceled.', 'default' ) );
				}
			}
		}

		// Actions ----------------------------------------------------------------------------------

		/** A row's core action: Delete asks first and is a package job; the others post and follow. */
		function act( item, action ) {
			if ( ! hasRequest( action ) ) {
				return;
			}
			if ( action.action === 'delete' ) {
				if ( typeof action.confirm === 'string' && action.confirm !== '' && ! globalThis.confirm?.( action.confirm ) ) {
					return;
				}
				queueJob( 'delete', item, action.request );
				return;
			}
			sendRequest( action.request, { list: query.value }, 'Could not change the plugin:' );
		}

		/** A click in row actions plugins filtered: a core link (its classic id) runs natively. */
		function onActionsHtml( item, event ) {
			const action = filteredPluginAction( event, item );
			if ( ! action ) {
				return;
			}
			event.preventDefault?.();
			act( item, action );
		}

		function onUpdate( item ) {
			queueJob( 'update', item, updateRequest( item ) );
		}

		function applyBulk( value ) {
			const action = String( value ?? bulkValue.value );
			const files = [ ...selected.value ];
			const check = bulkCheck( action, files.length );
			if ( check ) {
				bulkError( check );
				return Promise.resolve();
			}
			const plan = planBulk( action, items.value, files );
			if ( plan.kind === 'bulk' ) {
				return sendAndFollow( contextRoute( BULK_ROUTE, context ), { action, plugins: plan.files, list: query.value }, 'Could not run the bulk action:' );
			}
			if ( plan.kind === 'delete' && ! globalThis.confirm?.( __( 'Are you sure you want to delete the selected plugins and their data?', 'default' ) ) ) {
				return Promise.resolve();
			}
			// As updates.js: the checked rows that are not queued are unchecked.
			selected.value = selected.value.filter( ( file ) => plan.files.includes( file ) );
			for ( const file of plan.files ) {
				const item = itemOf( file );
				if ( item ) {
					queueJob( plan.kind, item, plan.kind === 'update' ? updateRequest( item ) : requestAction( item, 'delete' )?.request );
				}
			}
			return Promise.resolve();
		}

		/** Clear List: `DELETE plugins/recent` with the list's query, then the answer. */
		function clearRecent() {
			const qs = listParams( query.value );
			return answers.ordered( api.del( contextRoute( ROUTE + 'plugins/recent' + ( qs ? '?' + qs : '' ), context ) ), ( answer ) => {
				emit( 'saved', answer );
				follow( answer );
			}, ( error ) => failed( error, 'Could not clear the list:' ) );
		}

		// The auto-updates toggle --------------------------------------------------------------------

		function bumpViews( action ) {
			viewsOverride.value = bumpedViews( views.value, action );
		}

		async function toggleAutoUpdates( item, action, { refresh = false } = {} ) {
			const request = item.autoUpdate?.request;
			if ( ! request || autoStates[ item.file ]?.busy ) {
				return;
			}
			const at = generation;
			autoStates[ item.file ] = { ...( autoStates[ item.file ] ?? {} ), busy: true, error: null };
			try {
				const answer = await api.post( route( request ), { ...body( request ), state: action } );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				autoStates[ item.file ] = { busy: false, error: null, answer };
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
				autoStates[ item.file ] = { ...( autoStates[ item.file ] ?? {} ), busy: false, error: message };
				speak( message, 'assertive' );
			}
		}

		// The plugin information dialog ------------------------------------------------------------

		// In the network admin the query rides in the route (contextRoute()), where the context joins it.
		const loadInformation = ( slug, section ) => ( network
			? api.get( contextRoute( ROUTE + 'plugins/information?' + new URLSearchParams( { slug, section } ).toString(), context ) )
			: api.get( ROUTE + 'plugins/information', { slug, section } ) );

		/**
		 * The dialog's footer button, as the classic frame posts it to this list (updates.js's
		 * `message` handler): the request its button gives. Install Now (a missing dependency's
		 * "Requires:" link) and Update Now are package jobs; the button is busy until the job settles,
		 * then the dialog reads the plugin again. Activate posts and goes where the activation leads.
		 */
		async function actInformation( action, button ) {
			const shown = details.value;
			const request = button?.request;
			if ( ! shown || typeof request?.path !== 'string' || request.path === '' ) {
				return;
			}
			if ( action === 'activate' ) {
				details.value = null;
				await sendRequest( request, { list: query.value }, 'Could not activate the plugin:' );
				return;
			}
			if ( action !== 'install' && action !== 'update' ) {
				return;
			}
			const file = text( button.file );
			const item = action === 'update' ? itemOf( file ) ?? { file, slug: shown.slug, name: '' } : { slug: text( body( request ).slug ) || shown.slug, name: '' };
			await queueJob( action, item, request );
			if ( details.value === shown ) {
				openDetails( shown.slug, shown.section );
			}
		}

		// The live search (updates.js) ----------------------------------------------------------------

		const search = useLiveSearch( { delay: SEARCH_PAUSE, min: SEARCH_MIN, path: ( value ) => searchPath( value, status.value, context ), navigate } );

		// Lifecycle ----------------------------------------------------------------------------------

		/** The data of a new visit: everything the page held goes. */
		function reset() {
			generation++;
			packages.reset();
			for ( const resolve of waiting.values() ) {
				resolve();
			}
			waiting.clear();
			jobRoutes.clear();
			overrides.value = {};
			viewsOverride.value = null;
			[ jobs, updates, deleteErrors, deleted, autoStates ].forEach( clear );
			selected.value = [];
			bulkValue.value = '-1';
			dismissed.value = [];
			details.value = null;
			credentials.clear();
			search.reset( props.data?.search?.value );
		}

		/**
		 * Fresh data for the page shown (a live search in place, a reload of the same address), as
		 * updates.js's Ajax search replaces only the rows: the package queue and its rows' states,
		 * the held credentials, an open dialog and the search field's text stay; what the data
		 * decides is read again, and only rows still listed stay checked. A row an answer replaced
		 * keeps that answer only while a job of its plugin waits or runs; every other row (an update
		 * or delete that finished, say) is the fresh data's, with its cells and toggle.
		 */
		function refreshed() {
			overrides.value = Object.fromEntries( Object.entries( overrides.value ).filter( ( [ file ] ) => [ 'queued', 'running' ].includes( jobs[ file ]?.phase ) ) );
			viewsOverride.value = null;
			clear( autoStates );
			dismissed.value = [];
			selected.value = selected.value.filter( ( file ) => items.value.some( ( item ) => item.file === file ) );
		}

		watch( () => props.data, ( data, old ) => ( old === undefined ? reset() : refreshed() ), { immediate: true } );
		onBeforeUnmount( () => {
			generation++;
			packages.reset();
		} );

		return {
			pageFailed, refusal, query, headings, items, views, messages, status, selected, bulkValue, columns, dismissed, details, term: search.term,
			jobs, updates, deleteErrors, deleted, autoStates,
			credentialsForm: credentials.form, credentialsOpen: credentials.open, submitCredentials: credentials.submit, cancelCredentials: credentials.cancel,
			act, onActionsHtml, onUpdate, applyBulk, clearRecent, openDetails, loadInformation, actInformation, onSearchInput: search.onInput, onSearchSubmit: search.onSubmit,
			onToggle: ( item, action ) => toggleAutoUpdates( item, action ),
			onFilteredToggle: ( item, action ) => toggleAutoUpdates( item, action, { refresh: true } ),
			scrapePath,
			href: ( path ) => adminHref( path ),
			paged: computed( () => String( props.data?.pagination?.page ?? 1 ) ),
			searchKeep: computed( () => list( props.data?.search?.keep ).filter( ( field ) => typeof field?.name === 'string' && field.name !== '' ) ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-plugins-failed">{{ $__( 'The plugins could not be loaded.', 'wp-admin-site' ) }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-plugins-error" />
		<div v-else class="wp-admin-plugins">
			<a v-if="data.heading?.addNew?.path" :href="href( data.heading.addNew.path )" class="page-title-action">{{ data.heading.addNew.label }}</a>
			<span v-if="data.heading?.search" class="subtitle"><Format :text="$__( 'Search results for: %s', 'default' )"><template #arg1><strong>{{ data.heading.search }}</strong></template></Format></span>
			<hr class="wp-header-end">

			<template v-for="( message, index ) in messages" :key="index">
				<div v-if="message.type === 'warning'" class="notice notice-warning"><p><InlineMarkup :html="message.markup" /></p></div>
				<div v-else-if="! dismissed.includes( index )" id="message" :class="[ 'notice', message.type === 'error' ? 'error' : 'updated', { 'is-dismissible': message.dismissible === true } ]"><p><InlineMarkup :html="message.markup" /><iframe v-if="scrapePath( message.scrape )" :src="scrapePath( message.scrape )" sandbox="" :title="$__( 'Plugin error output', 'wp-admin-site' )" style="border:0" width="100%" height="70px"></iframe></p><button v-if="message.dismissible === true" type="button" class="notice-dismiss" @click="dismissed.push( index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			</template>

			<LegacyHtml v-if="typeof data.preHtml === 'string'" :html="data.preHtml" />

			<Contracted id="core/list-table-views" :views="views" :views-html="data.viewsHtml ?? null" :heading="headings.views ?? null" />

			<form class="search-form search-plugins" method="get" @submit="onSearchSubmit">
				<template v-if="data.search?.shown">
					<input v-for="field in searchKeep" :key="field.name" type="hidden" :name="field.name" :value="field.value" />
					<p class="search-box">
						<label :for="data.search.inputId">{{ data.search.label }}</label>
						<input type="search" :id="data.search.inputId" class="wp-filter-search" name="s" :value="term" aria-describedby="live-search-desc" @input="onSearchInput" @keyup="onSearchInput" />
						{{ ' ' }}<input type="submit" id="search-submit" class="button hide-if-js" :value="data.search.label" @click="onSearchSubmit" />
					</p>
				</template>
			</form>

			<form method="post" id="bulk-action-form" @submit.prevent>
				<input type="hidden" name="plugin_status" :value="status" />
				<input type="hidden" name="paged" :value="paged" />

				<Contracted id="core/list-table-nav" which="top" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :heading="headings.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk">
					<template #extra><div v-if="data.recent || data.tablenavNote" class="alignleft actions"><input v-if="data.recent" type="submit" name="clear-recent-list" id="clear-recent-list" class="button" :value="data.recent.label" @click.prevent="clearRecent" /><p v-else><InlineMarkup :html="data.tablenavNote" /></p></div></template>
				</Contracted>

				<h2 v-if="headings.list" class="screen-reader-text">{{ headings.list }}</h2>
				<PluginsTable :columns="columns" :classes="data.classes ?? []" :caption="data.caption ?? null" :items="items" :select-all="( data.bulkActions ?? [] ).length > 0" :no-items="data.noItems ?? null" v-model:selected="selected" :jobs="jobs" :updates="updates" :delete-errors="deleteErrors" :deleted="deleted" :auto-states="autoStates" @act="act" @actions-html="onActionsHtml" @update="onUpdate" @details="openDetails" @toggle="onToggle" @filtered-toggle="onFilteredToggle" />

				<Contracted id="core/list-table-nav" which="bottom" :bulk-actions="data.bulkActions ?? []" :pagination="data.pagination ?? null" :has-items="items.length > 0" v-model:bulkValue="bulkValue" @bulk="applyBulk">
					<template #extra><div v-if="data.recent || data.tablenavNote" class="alignleft actions"><input v-if="data.recent" type="submit" name="clear-recent-list" id="clear-recent-list" class="button" :value="data.recent.label" @click.prevent="clearRecent" /></div></template>
				</Contracted>
			</form>

			<span class="spinner"></span>

			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
			<Contracted v-if="details" :key="details.key" id="core/plugin-information" :slug="details.slug" :section="details.section" :load="loadInformation" :act="actInformation" @close="details = null" />
		</div>
	`,
};
