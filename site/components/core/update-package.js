import { computed, inject, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __ } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { adminHref } from './dashboard-parts/links.js';
import { brokenText, failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE, fatalTarget, usePackagePage } from './package-parts/page-actions.js';
import { useUploadFlow } from './package-parts/upload-flow.js';
import { ThemeUploadResult, UploadResult } from './package-parts/upload-result.js';
// The run WordPress Updates shares.
import { useSectionRun, useUpdatesQueue } from './package-parts/run.js';
import RunView, { CompleteActions } from './package-parts/run-view.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( typeof value === 'string' ? value : '' );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' && item !== '' );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );
const routeOf = ( request ) => text( request?.path ?? request?.route ).replace( /^\/+/, '' );
// The views whose jobs are plugin or theme updates (WordPress Updates' run, package-parts/run.js).
const UPDATE_VIEWS = [ 'bulk', 'single' ];

/**
 * The jobs of an update action as the rows WordPress Updates' run reads (package-parts/run.js): a
 * plugin's `file` and `details.slug`, a theme's `stylesheet`, and the name and request. Pure.
 *
 * @param {object[]} jobs The data's jobs.
 * @param {'plugins'|'themes'} kind The section.
 * @return {object[]} The rows.
 */
export const rowsOf = ( jobs, kind ) => list( jobs ).filter( ( job ) => typeof job?.key === 'string' && job.key !== '' ).map( ( job ) => ( kind === 'plugins'
	? { file: job.key, name: text( job.name ), request: job.request, details: { slug: text( job.slug ) } }
	: { stylesheet: job.key, name: text( job.name ), request: job.request } ) );

/**
 * The admin path of an error output frame (`data.scrape` of a `plugin_activation_fatal` answer), or
 * null for anything that is not a relative admin path. Pure.
 *
 * @param {object|null} scrape The scrape: `{ path }`.
 * @return {string|null} The path.
 */
export const scrapeOf = ( scrape ) => {
	const path = text( scrape?.path );
	return /^(?:network\/)?[a-z0-9-]+\.php(?:\?[^\s]*)?$/i.test( path ) ? path : null;
};

/**
 * Default implementation of core/update-package: an `update.php` action (update the selected
 * plugins or themes, update one, reactivate, install, or install an upload) as the classic screen
 * runs it, from its page data. The page host shows the title; the body has the classes WordPress
 * names while it is shown.
 *
 * Everything WordPress decides comes as data; the page sends the requests it is given:
 *
 * - A link whose nonce WordPress did not confirm shows the expired-link text, and one whose item
 *   cannot be read its refusal; neither sends anything.
 * - A confirmed page (`autoStart`) runs its jobs once it is shown, one at a time through the
 *   package queue (package-parts/runner.js, through WordPress Updates' useUpdatesQueue()), as the
 *   classic GET runs its upgrader on load; leaving while one runs asks updates.js's question.
 *   Credentials WordPress asks for open the Connection Information dialog (core/filesystem-credentials).
 * - Plugin and theme updates are WordPress Updates' runs (package-parts/run.js, package-parts/run-view.js),
 *   with updates.js's events: the bulk skin's per-item view (`bulk`), or each item's upgrader lines
 *   (`single`); then the complete actions (the last answer's for `bulk`, the data's after a success
 *   or a failure for `single`).
 * - An install shows the installer's success text and the actions whose labels WordPress gives:
 *   a plugin's Activate (its request with the answer's plugin; in the network admin, Network
 *   Activate opens the answer's `activate.networkPath`, classic's link), a theme's Live Preview and
 *   Activate (from the answer), or in the network admin its Network Enable (the label's path); then
 *   the complete actions; an error shows its message.
 * - An upload shows the upload's result as Add Plugins and Add Themes do (package-parts/upload-flow.js):
 *   the log and its actions, or the overwrite comparison with Replace and Cancel.
 * - A reactivation shows `update.php`'s success text, or its failure text and the error output in a
 *   frame that runs no script.
 * - A complete action with a path opens through the router.
 *
 * Answers are dropped when new data arrives or the page unmounts.
 */
export default {
	name: 'UpdatePackage',
	components: { Contracted, InlineMarkup, RunView, CompleteActions, UploadResult, ThemeUploadResult },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { router, speak, where, failed, follow } = usePageActions( { pathname: '/wp-admin/update.php' } );
		const credentials = useCredentials();
		const frame = inject( 'frameChannel', null );
		const type = computed( () => ( props.data?.kind === 'theme' ? 'theme' : 'plugin' ) );
		const kind = computed( () => type.value + 's' );
		const view = computed( () => text( props.data?.view ) );
		const { navigate } = usePackagePage( { router, where, type: type.value } );

		const queue = useUpdatesQueue( credentials );
		useLeaveWarning( queue.busy );

		const host = {
			saved: ( answer ) => emit( 'saved', answer ),
			menuCounts: ( counts ) => frame?.setMenuCounts?.( counts ),
			follow: ( answer ) => follow( answer ),
			speak: ( message ) => speak( message ),
		};

		// Plugin and theme updates: WordPress Updates' run over the jobs, one run per kind (new data may change it).
		const runOf = ( of ) => useSectionRun( {
			section: computed( () => ( { items: rowsOf( props.data?.jobs, of ) } ) ),
			kind: of,
			queue,
			labels: computed( () => ( { completeActions: { [ of ]: list( props.data?.completeActions ) } } ) ),
			host,
		} );
		const runs = { plugins: runOf( 'plugins' ), themes: runOf( 'themes' ) };
		const updateRun = computed( () => runs[ kind.value ].run.value );
		const singleItem = computed( () => list( updateRun.value?.state?.items )[ 0 ] ?? null );
		const singleActions = computed( () => {
			const item = singleItem.value;
			if ( ! item || ( item.phase !== 'done' && item.phase !== 'failed' ) ) {
				return [];
			}
			return list( item.phase === 'done' ? props.data?.completeActions : props.data?.failedActions );
		} );

		// One job of an install, an upload or a reactivation: null, or `{ phase, answer, error }`.
		const job = shallowRef( null );
		let generation = 0;

		// The upload's result and its actions (Replace, Cancel, Activate), one flow per package type.
		const uploadOf = ( of ) => useUploadFlow( { api, credentials, follow, failed, onAnswer: ( answer ) => emit( 'saved', answer ), type: of } );
		const uploads = { plugin: uploadOf( 'plugin' ), theme: uploadOf( 'theme' ) };
		const upload = computed( () => uploads[ type.value ] );

		function startJob( item ) {
			const at = generation;
			job.value = { phase: 'running', answer: null, error: null };
			queue.add( { kind: view.value === 'reactivate' ? 'update' : 'install', key: item.key, body: { ...body( item.request ) } }, {
				path: ROUTE + routeOf( item.request ),
				succeed: ( done, answer ) => {
					if ( at !== generation ) {
						return;
					}
					emit( 'saved', answer );
					job.value = { phase: 'done', answer: answer ?? {}, error: null };
					if ( view.value === 'upload' ) {
						upload.value.result.value = answer && typeof answer === 'object' ? answer : null;
					}
				},
				fail: ( done, error ) => {
					if ( at !== generation ) {
						return;
					}
					console.warn( 'Could not run the update action:', error );
					job.value = { phase: 'failed', answer: null, error };
				},
				dropped: () => {
					if ( at !== generation ) {
						return;
					}
					job.value = null;
					speak( __( 'Update canceled.', 'default' ) );
				},
			} );
		}

		function start() {
			if ( props.data?.autoStart !== true ) {
				return;
			}
			if ( UPDATE_VIEWS.includes( view.value ) ) {
				runs[ kind.value ].start( rowsOf( props.data?.jobs, kind.value ).map( ( row ) => row.file ?? row.stylesheet ) );
				return;
			}
			const first = list( props.data?.jobs ).find( ( item ) => typeof item?.key === 'string' && routeOf( item.request ) !== '' );
			if ( first ) {
				startJob( first );
			}
		}

		function reset() {
			generation++;
			queue.reset();
			Object.values( runs ).forEach( ( run ) => run.reset() );
			Object.values( uploads ).forEach( ( flow ) => flow.reset() );
			job.value = null;
		}

		// An install's actions, from the labels WordPress gives and the answer: a plugin's Activate (its
		// request, or in the network admin the answer's `networkPath`, classic's link); a theme's Live
		// Preview and Activate, or in the network admin its Network Enable. Only the labels given show.
		const installActions = computed( () => {
			const answer = job.value?.phase === 'done' ? job.value.answer : null;
			const labels = props.data?.labels?.install ?? {};
			if ( ! answer || view.value !== 'install' ) {
				return [];
			}
			const actions = [];
			if ( type.value === 'theme' ) {
				if ( text( labels.preview?.label ) !== '' && typeof answer.customize?.path === 'string' && answer.customize.path !== '' ) {
					actions.push( { key: 'preview', label: labels.preview.label, path: answer.customize.path } );
				}
				if ( text( labels.activate?.label ) !== '' && routeOf( answer.activate?.request ) !== '' ) {
					actions.push( { key: 'activate', label: labels.activate.label, request: answer.activate.request } );
				}
				if ( text( labels.networkEnable?.label ) !== '' && text( labels.networkEnable.path ) !== '' ) {
					actions.push( { key: 'network_enable', label: labels.networkEnable.label, path: labels.networkEnable.path } );
				}
			} else if ( answer.activate?.allowed === true && text( answer.plugin ) !== '' && labels.activate ) {
				const key = text( labels.activate.key ) || 'activate_plugin';
				const request = labels.activate.request;
				if ( routeOf( request ) !== '' ) {
					actions.push( { key, label: text( labels.activate.label ), request: { ...request, body: { ...body( request ), plugin: answer.plugin } } } );
				} else if ( key === 'network_activate' && text( answer.activate.networkPath ) !== '' ) {
					actions.push( { key, label: text( labels.activate.label ), path: answer.activate.networkPath } );
				}
			}
			return actions;
		} );
		// Classic's classes: Live Preview's, a plain link for Network Enable, else a primary button.
		const INSTALL_CLASSES = { preview: 'hide-if-no-customize load-customize', network_enable: null };
		const installClass = ( action ) => ( Object.hasOwn( INSTALL_CLASSES, action.key ) ? INSTALL_CLASSES[ action.key ] : 'button button-primary' );

		async function runAction( action ) {
			if ( action?.request ) {
				try {
					const answer = await api.post( ROUTE + routeOf( action.request ), body( action.request ) );
					emit( 'saved', answer );
					await follow( answer );
				} catch ( error ) {
					const target = fatalTarget( error, type.value );
					await ( target ? follow( target ) : failed( error, `Could not activate the ${ type.value }:` ) );
				}
				return;
			}
			if ( typeof action?.path === 'string' && action.path !== '' ) {
				navigate( action.path );
			}
		}

		watch( () => props.data, () => {
			reset();
			start();
		} );
		onMounted( start );
		onBeforeUnmount( reset );

		return {
			pageFailed, brokenText, view, type, updateRun, singleItem, singleActions, job, installActions, installClass, runAction,
			hrefOf: ( action ) => adminHref( action?.path, where() ?? undefined ),
			openAction: ( action ) => runAction( action ),
			jobMessage: computed( () => ( job.value?.phase === 'failed' ? failureText( job.value.error ) : '' ) ),
			jobLog: computed( () => strings( job.value?.error?.data?.log ) ),
			scrapePath: computed( () => {
				const path = scrapeOf( job.value?.error?.data?.scrape );
				return path ? adminHref( path, where() ?? undefined ) : null;
			} ),
			uploadResult: computed( () => upload.value.result.value ), uploadBusy: computed( () => upload.value.busy.value || queue.busy.value ),
			replaceUploaded: ( comparison ) => upload.value.replaceUploaded( comparison ),
			cancelUploaded: () => upload.value.cancelUploaded(),
			activateUploaded: ( action ) => upload.value.activateUploaded( action ),
			openPath: ( path ) => navigate( path ),
			credentialsForm: credentials.form, credentialsOpen: credentials.open, submitCredentials: credentials.submit, cancelCredentials: credentials.cancel,
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-update-package-failed">{{ brokenText() }}</p>
		<div v-else class="wp-admin-update-package">
			<p v-if="data.expired" class="wp-admin-update-package-expired"><InlineMarkup :html="data.expired.markup ?? ''" /></p>
			<p v-else-if="data.refusal" class="wp-admin-update-package-refusal"><InlineMarkup :html="data.refusal.markup ?? ''" /></p>
			<template v-else-if="view === 'bulk'">
				<RunView v-if="updateRun" :state="updateRun.state" :labels="data.labels?.run ?? {}" :complete-actions="updateRun.completeActions ?? []" :href-of="hrefOf" @navigate="openAction" />
			</template>
			<template v-else-if="view === 'single'">
				<div v-if="singleItem" class="wp-admin-update-package-log">
					<p v-if="singleItem.phase === 'running'"><span class="spinner is-active"></span></p>
					<p v-for="( line, index ) in singleItem.log" :key="index"><InlineMarkup :html="line" /></p>
					<p v-if="singleItem.phase === 'failed' && singleItem.message !== ''">{{ singleItem.message }}</p>
					<CompleteActions :actions="singleActions" :href-of="hrefOf" @navigate="openAction" />
				</div>
			</template>
			<template v-else-if="view === 'install'">
				<div v-if="job" class="wp-admin-update-package-log">
					<p v-if="job.phase === 'running'"><span class="spinner is-active"></span></p>
					<template v-else-if="job.phase === 'done'">
						<p>{{ data.labels?.install?.success }}</p>
						<p v-if="installActions.length > 0"><template v-for="( action, index ) in installActions" :key="action.key"><template v-if="index > 0">{{ ' ' }}</template><a :class="installClass( action )" :href="action.request ? '#' : hrefOf( action )" target="_parent" @click.prevent="runAction( action )">{{ action.label }}</a></template></p>
					</template>
					<template v-else-if="job.phase === 'failed'">
						<p v-for="( line, index ) in jobLog" :key="index"><InlineMarkup :html="line" /></p>
						<p>{{ jobMessage }}</p>
					</template>
					<CompleteActions v-if="job.phase !== 'running'" :actions="data.completeActions ?? []" :href-of="hrefOf" @navigate="openAction" />
				</div>
			</template>
			<template v-else-if="view === 'upload'">
				<p v-if="job && job.phase === 'running'"><span class="spinner is-active"></span></p>
				<p v-else-if="job && job.phase === 'failed'">{{ jobMessage }}</p>
				<template v-else-if="uploadResult">
					<ThemeUploadResult v-if="type === 'theme'" :result="uploadResult" :busy="uploadBusy" @activate="activateUploaded" @overwrite="replaceUploaded" @cancel="cancelUploaded" @open="openPath" />
					<UploadResult v-else :result="uploadResult" :busy="uploadBusy" @activate="activateUploaded" @overwrite="replaceUploaded" @cancel="cancelUploaded" />
				</template>
			</template>
			<template v-else-if="view === 'reactivate'">
				<div v-if="job && job.phase !== 'running'" class="wp-admin-update-package-reactivation">
					<p v-if="job.phase === 'done'">{{ data.labels?.reactivate?.success }}</p>
					<template v-else-if="job.error?.code === 'plugin_activation_fatal'">
						<p>{{ data.labels?.reactivate?.failure }}</p>
						<iframe v-if="scrapePath" :src="scrapePath" sandbox="" :title="data.labels?.reactivate?.frameTitle ?? ''" style="border:0" width="100%" height="70"></iframe>
					</template>
					<p v-else>{{ jobMessage }}</p>
				</div>
			</template>
			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
		</div>
	`,
};
