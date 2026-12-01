import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __, sprintf } from '../../runtime/text.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import Interpolate from '../../kit/Interpolate.js';
import { failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { usePackageQueue } from './package-parts/runner.js';
import { announce } from './package-parts/events.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE, usePackagePage } from './package-parts/page-actions.js';
import ImporterRows, { importerName } from './import/rows.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'list-tables' ];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );
const hasRequest = ( request ) => Boolean( request && typeof request.route === 'string' && request.route !== '' );
const routeOf = ( request ) => ROUTE + text( request?.route ).replace( /^\/+/, '' );
const isRow = ( row ) => Boolean( row && typeof row.id === 'string' && row.action && typeof row.action === 'object' );
// The slug a row's install names: its action's, else its Details'.
const slugOf = ( row ) => text( row?.action?.slug ) || text( row?.details?.slug );

/**
 * Default implementation of core/import: Import (wp-admin/import.php) in its classic markup: the
 * notices updates.js adds, the invalid importer's error, the intro, the importer rows
 * (import/rows.js), the plugin directory sentence and what `import_filters` printed. The body has
 * the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data. The page reproduces updates.js's importer install
 * (installPlugin() with installImporterSuccess() and installImporterError()):
 *
 * - Install Now is a package job (package-parts/runner.js) with the row's request; "Installing..."
 *   while it runs; the answer's `importer` replaces the row's action, the success notice's Run
 *   importer runs the row's new request. A failure is said in a notice and Install Now comes back.
 *   A job that needs filesystem credentials opens the Connection Information dialog
 *   (core/filesystem-credentials): submitted, the queue resumes with them; cancelled, Install Now
 *   comes back and "Update canceled." is spoken.
 * - Run Importer of an installed importer posts its request and follows the answer through the
 *   router; of a registered importer it opens its path.
 * - Details opens the plugin information dialog (core/plugin-information), whose footer's Install
 *   Now runs the row's install.
 *
 * Leaving the page while an install runs or waits asks updates.js's question first
 * (package-parts/leave-warning.js). Answers are dropped when the page's data changes or the page
 * unmounts.
 */
export default {
	name: 'Import',
	components: { Contracted, LegacyHtml, InlineMarkup, Interpolate, ImporterRows },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { router, speak, where, failed, follow } = usePageActions( { pathname: '/wp-admin/import.php', failureText } );
		const credentials = useCredentials();
		const { navigate, openDetails, details, fatalTarget, announceDropped } = usePackagePage( { router, where } );

		// The rows an answer replaced, by id, and each install's step, by row id.
		const overrides = shallowRef( {} );
		const states = reactive( {} );
		// The success notice (`{ id }` of the row it runs), and the error notices (`{ id, message }`).
		const installed = ref( null );
		const errors = ref( [] );
		const activating = new Set();

		const rows = computed( () => list( props.data?.importers ).filter( isRow ).map( ( row ) => overrides.value[ row.id ] ?? row ) );
		const rowOf = ( id ) => rows.value.find( ( row ) => row.id === id ) ?? null;

		let generation = 0;

		// The importer install (updates.js installPlugin() on import.php) ---------------------------

		// What each queued job is about, by its key (the plugin's slug): its row and who waits.
		const jobInfo = new Map();

		function install( row ) {
			const request = row?.action?.request;
			const slug = slugOf( row );
			if ( ! hasRequest( request ) || slug === '' ) {
				return Promise.resolve();
			}
			return new Promise( ( resolve ) => {
				const queued = packages.add( { kind: 'install', key: slug, body: { ...body( request ) } }, () => {
					jobInfo.set( slug, { id: row.id, name: importerName( row ), route: routeOf( request ), done: resolve } );
					states[ row.id ] = { phase: 'installing' };
				} );
				if ( ! queued ) {
					resolve();
				}
			} );
		}

		function finish( job ) {
			const info = jobInfo.get( job.key );
			jobInfo.delete( job.key );
			if ( info ) {
				delete states[ info.id ];
			}
			info?.done?.();
		}

		function begin( job ) {
			speak( __( 'Installing... please wait.', 'default' ) );
			announce( 'wp-plugin-installing', { slug: job.key } );
		}

		/** The answer's `importer`: the new action of the row whose install it names; its Details goes. */
		function showImporter( answer ) {
			const importer = answer?.importer;
			if ( ! importer || typeof importer.slug !== 'string' || ! importer.action || typeof importer.action !== 'object' ) {
				return null;
			}
			const row = rows.value.find( ( item ) => slugOf( item ) === importer.slug );
			if ( ! row ) {
				return null;
			}
			overrides.value = { ...overrides.value, [ row.id ]: { ...row, action: importer.action, details: null } };
			return row.id;
		}

		function succeed( job, answer ) {
			const info = jobInfo.get( job.key ) ?? {};
			emit( 'saved', answer );
			// The notice's Run importer runs the row's new action: without a listed importer in the
			// answer the row keeps Install Now, so no notice offers to run it.
			const id = showImporter( answer );
			if ( id === null ) {
				console.warn( 'The install answer names no listed importer:', answer, info.id ?? null );
			}
			installed.value = id === null ? null : { id };
			speak( __( 'Installation completed successfully.', 'default' ) );
			announce( 'wp-importer-install-success', { install: 'plugin', slug: text( answer?.slug ) || job.key, pluginName: text( answer?.pluginName ), plugin: text( answer?.plugin ), activateUrl: '' } );
			finish( job );
		}

		function fail( job, error ) {
			const info = jobInfo.get( job.key ) ?? {};
			const message = failureText( error );
			const said = sprintf( __( 'Installation failed: %s', 'default' ), message );
			const id = text( error?.code ) || 'install-error';
			console.warn( 'Could not install the importer:', error );
			// As addAdminNotice(): a notice of the same id is replaced.
			errors.value = [ ...errors.value.filter( ( notice ) => notice.id !== id ), { id, message: said } ];
			speak( said, 'assertive' );
			announce( 'wp-importer-install-error', { install: 'plugin', slug: job.key, pluginName: info.name ?? '', errorCode: text( error?.code ), errorMessage: message } );
			finish( job );
		}

		const packages = usePackageQueue( {
			credentials,
			path: ( job ) => jobInfo.get( job.key )?.route,
			begin,
			succeed,
			fail,
			dropped: ( dropped ) => {
				announceDropped( dropped );
				dropped.forEach( finish );
				speak( __( 'Update canceled.', 'default' ) );
			},
		} );

		// Leaving while an install runs or waits asks first, as updates.js does.
		useLeaveWarning( packages.busy );

		// Run Importer -------------------------------------------------------------------------------

		/** An installed importer: its activation, whose answer leads to the importer's screen. */
		async function activate( row ) {
			const request = row?.action?.request;
			if ( ! hasRequest( request ) || activating.has( row.id ) ) {
				return;
			}
			const at = generation;
			activating.add( row.id );
			try {
				const answer = await api.post( routeOf( request ), body( request ) );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				await follow( answer );
			} catch ( error ) {
				if ( at !== generation ) {
					return;
				}
				// A plugin that fatals on activation: the classic error page.
				const target = fatalTarget( error );
				if ( target ) {
					await follow( target );
					return;
				}
				failed( error, 'Could not activate the importer:' );
			} finally {
				activating.delete( row.id );
			}
		}

		/** A row's action: Run Importer opens or activates, Install Now installs. */
		function act( row ) {
			const kind = row?.action?.kind;
			if ( kind === 'run' ) {
				return navigate( text( row.action.path ) );
			}
			if ( kind === 'activate' ) {
				return activate( row );
			}
			if ( kind === 'install' && ! states[ row.id ] ) {
				return install( row );
			}
			return Promise.resolve();
		}

		/** The success notice's Run importer: the same request as the row's. */
		function runInstalled( event ) {
			if ( ! event?.target?.closest?.( 'a' ) ) {
				return;
			}
			event.preventDefault();
			const row = rowOf( installed.value?.id );
			if ( row ) {
				act( row );
			}
		}

		// The plugin information dialog ------------------------------------------------------------

		const loadInformation = ( slug, section ) => api.get( ROUTE + 'plugins/information', { slug, section } );

		/** The dialog's footer button: Install Now runs the row's install, then the dialog reads again; Activate runs the row's. */
		async function actInformation( action ) {
			const shown = details.value;
			const row = shown ? rows.value.find( ( item ) => slugOf( item ) === shown.slug ) : null;
			if ( ! row ) {
				return;
			}
			if ( action === 'activate' ) {
				details.value = null;
				await act( row );
				return;
			}
			if ( action !== 'install' ) {
				return;
			}
			await act( row );
			if ( details.value === shown ) {
				openDetails( shown.slug, shown.section );
			}
		}

		// Lifecycle ----------------------------------------------------------------------------------

		/** The data of a new visit: everything the page held goes. */
		function reset() {
			generation++;
			packages.reset();
			for ( const info of jobInfo.values() ) {
				info.done?.();
			}
			jobInfo.clear();
			overrides.value = {};
			Object.keys( states ).forEach( ( key ) => delete states[ key ] );
			activating.clear();
			installed.value = null;
			errors.value = [];
			details.value = null;
			credentials.clear();
		}

		watch( () => props.data, reset, { immediate: true } );
		onBeforeUnmount( () => {
			generation++;
			packages.reset();
		} );

		return {
			pageFailed, rows, states, installed, errors, details,
			credentialsForm: credentials.form, credentialsOpen: credentials.open, submitCredentials: credentials.submit, cancelCredentials: credentials.cancel,
			linkTags: { a: { href: '#' } },
			intro: computed( () => __( 'If you have posts or comments in another system, WordPress can import those into this site. To get started, choose a system to import from below:', 'default' ) ),
			installedText: computed( () => __( 'Importer installed successfully. <a href="%s">Run importer</a>', 'default' ) ),
			act, openDetails, loadInformation, actInformation, runInstalled,
			dismissError: ( id ) => {
				errors.value = errors.value.filter( ( notice ) => notice.id !== id );
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-import-failed">{{ $__( 'The importers could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wp-admin-import">
			<div v-if="installed" id="install-success" class="notice notice-success is-dismissible"><p @click="runInstalled"><Interpolate :text="installedText" :args="[ '#' ]" :tags="linkTags" /></p><button type="button" class="notice-dismiss" @click="installed = null"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<div v-for="notice in errors" :key="notice.id" :id="notice.id" class="notice notice-error is-dismissible"><p>{{ notice.message }}</p><button type="button" class="notice-dismiss" @click="dismissError( notice.id )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<div v-if="data.invalid?.markup" class="notice error"><p><InlineMarkup :html="data.invalid.markup" /></p></div>
			<p>{{ intro }}</p>

			<p v-if="data.none" class="import-none">{{ data.none }}</p>
			<ImporterRows v-else-if="rows.length > 0" :rows="rows" :states="states" @act="act" @details="openDetails" />

			<p v-if="data.directoryLink?.markup" class="import-directory"><InlineMarkup :html="data.directoryLink.markup" /></p>

			<LegacyHtml v-if="typeof data.filtersHtml === 'string'" :html="data.filtersHtml" />

			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
			<Contracted v-if="details" :key="details.key" id="core/plugin-information" :slug="details.slug" :section="details.section" :load="loadInformation" :act="actInformation" @close="details = null" />
		</div>
	`,
};
