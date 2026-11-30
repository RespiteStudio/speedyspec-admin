import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __, sprintf } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { usePackageQueue } from './package-parts/runner.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE, usePackagePage } from './package-parts/page-actions.js';

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );
const hasRequest = ( request ) => Boolean( request && typeof request.route === 'string' && request.route !== '' );
const routeOf = ( request ) => ROUTE + text( request?.route ).replace( /^\/+/, '' );
const isAction = ( action ) => Boolean( action && typeof action === 'object' && typeof action.kind === 'string' );

/**
 * Default implementation of core/press-this: the "Installation Required" prompt of
 * wp-admin/press-this.php, as its wp_die() page shows it: the message, a line break, then the
 * action (Install Now, Activate Press This, or the main site's sentence), in one paragraph. The
 * body has the classes WordPress names while it is shown.
 *
 * Install Now is a package job (package-parts/runner.js) with the prompt's request:
 * "Installing..." while it runs, marked `install-now updating-message` as updates.js marks it;
 * the answer's `action` (Activate Press This) replaces it; a failure is said in an error notice
 * ("Installation failed: %s") and Install Now comes back. A job that needs filesystem credentials
 * opens the Connection Information dialog (core/filesystem-credentials). Activate Press This posts
 * its request and follows the answer through the router. Leaving while the install runs asks
 * updates.js's question first. Answers are dropped when the page's data changes or it unmounts.
 */
export default {
	name: 'PressThis',
	components: { Contracted, InlineMarkup },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { router, speak, where, failed, follow } = usePageActions( { pathname: '/wp-admin/press-this.php', failureText } );
		const credentials = useCredentials();
		const { fatalTarget, announceDropped } = usePackagePage( { router, where } );

		// The action an answer gave, the install's step, and the install's error notice.
		const override = shallowRef( null );
		const state = reactive( { installing: false } );
		const error = ref( null );
		let activating = false;
		let generation = 0;

		const action = computed( () => override.value ?? ( isAction( props.data?.action ) ? props.data.action : null ) );

		// Install Now (updates.js installPlugin()) -------------------------------------------------

		const KEY = 'press-this';
		let route = '';

		function install() {
			const request = action.value?.request;
			if ( state.installing || ! hasRequest( request ) ) {
				return;
			}
			packages.add( { kind: 'install', key: KEY, body: { ...body( request ) } }, () => {
				route = routeOf( request );
				state.installing = true;
				error.value = null;
			} );
		}

		const packages = usePackageQueue( {
			credentials,
			path: () => route,
			begin: () => speak( __( 'Installing... please wait.', 'default' ) ),
			succeed: ( job, answer ) => {
				state.installing = false;
				emit( 'saved', answer );
				if ( isAction( answer?.action ) ) {
					override.value = answer.action;
				}
				speak( __( 'Installation completed successfully.', 'default' ) );
			},
			fail: ( job, reason ) => {
				state.installing = false;
				const said = sprintf( __( 'Installation failed: %s', 'default' ), failureText( reason ) );
				console.warn( 'Could not install Press This:', reason );
				error.value = said;
				speak( said, 'assertive' );
			},
			dropped: ( dropped ) => {
				announceDropped( dropped );
				state.installing = false;
				speak( __( 'Update canceled.', 'default' ) );
			},
		} );

		useLeaveWarning( packages.busy );

		// Activate Press This ----------------------------------------------------------------------

		async function activate() {
			const request = action.value?.request;
			if ( activating || ! hasRequest( request ) ) {
				return;
			}
			const at = generation;
			activating = true;
			try {
				const answer = await api.post( routeOf( request ), body( request ) );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				await follow( answer );
			} catch ( reason ) {
				if ( at !== generation ) {
					return;
				}
				// A plugin that fatals on activation: the classic error page.
				const target = fatalTarget( reason );
				if ( target ) {
					await follow( target );
					return;
				}
				failed( reason, 'Could not activate Press This:' );
			} finally {
				activating = false;
			}
		}

		function press( event ) {
			event?.preventDefault?.();
			if ( action.value?.kind === 'install' ) {
				install();
			} else if ( action.value?.kind === 'activate' ) {
				activate();
			}
		}

		// Lifecycle ----------------------------------------------------------------------------------

		function reset() {
			generation++;
			packages.reset();
			override.value = null;
			state.installing = false;
			error.value = null;
			activating = false;
			credentials.clear();
		}

		watch( () => props.data, reset, { immediate: true } );
		onBeforeUnmount( () => {
			generation++;
			packages.reset();
		} );

		const link = computed( () => {
			if ( action.value?.kind === 'install' && state.installing ) {
				return { classes: [ 'install-now', 'updating-message' ], text: __( 'Installing...', 'default' ), slug: text( body( action.value.request ).slug ) || undefined };
			}
			return { classes: action.value?.kind === 'install' ? [ 'install-now' ] : [], text: text( action.value?.label ), slug: action.value?.kind === 'install' ? text( body( action.value.request ).slug ) || undefined : undefined };
		} );

		return {
			pageFailed, action, link, error, press,
			credentialsForm: credentials.form, credentialsOpen: credentials.open, submitCredentials: credentials.submit, cancelCredentials: credentials.cancel,
			dismissError: () => {
				error.value = null;
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-press-this-failed">{{ $__( 'The Press This page could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wp-admin-press-this">
			<div v-if="error" class="notice notice-error is-dismissible"><p>{{ error }}</p><button type="button" class="notice-dismiss" @click="dismissError"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<p>{{ data.message }}<template v-if="action"><br /><InlineMarkup v-if="action.kind === 'text'" :html="action.markup ?? ''" /><a v-else href="#" :class="link.classes" :aria-label="link.text" :data-slug="link.slug" :data-name="link.slug" @click="press">{{ link.text }}</a></template></p>
			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
		</div>
	`,
};
