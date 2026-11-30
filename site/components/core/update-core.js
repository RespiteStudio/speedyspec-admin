import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __ } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { adminHref } from './dashboard-parts/links.js';
import { brokenText, failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { usePackageQueue } from './package-parts/runner.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE } from './package-parts/page-actions.js';
import LastChecked from './update-core/last-checked.js';
import AutoUpdates from './update-core/auto-updates.js';
import CoreSection from './update-core/core-section.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' && item !== '' );
const route = ( request ) => ROUTE + String( request?.path ?? '' ).replace( /^\/+/, '' );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );
const hasRequest = ( request ) => Boolean( request && typeof request.path === 'string' && request.path !== '' );
// The one job of a core update in the package queue.
const CORE_JOB = 'core';

/**
 * The lines a core update's error shows, as do_core_upgrade() prints them: the lines the upgrader
 * sent before it stopped (`data.log`), the error's message, then classic's "Installation failed."
 * when WordPress gives it (`data.failed`). Pure.
 *
 * @param {object} error The API's error.
 * @return {Array<{markup: string}|{text: string}>} The lines: the log is inline markup, the
 *         message and `failed` text.
 */
export function failedLines( error ) {
	const lines = [ ...strings( error?.data?.log ).map( ( markup ) => ( { markup } ) ), { text: failureText( error ) } ];
	if ( typeof error?.data?.failed === 'string' && error.data.failed !== '' ) {
		lines.push( { text: error.data.failed } );
	}
	return lines;
}

/**
 * The lines a core update's success shows, as do_core_upgrade() prints them: the upgrader's log,
 * then classic's texts WordPress built (`messages`). Pure.
 *
 * @param {object} answer The answer of `POST updates/core`.
 * @return {Array<{markup: string}>} The lines.
 */
export const doneLines = ( answer ) => [ ...strings( answer?.log ), ...strings( answer?.messages ) ].map( ( markup ) => ( { markup } ) );

/**
 * Default implementation of core/update-core: WordPress Updates (wp-admin/update-core.php) in its
 * classic markup: the intro, the notices of the query, the current version and the last-checked
 * line with Check again (update-core/last-checked.js), and for a user who may update WordPress the
 * auto-update box (update-core/auto-updates.js) and the offers (update-core/core-section.js); then
 * what `core_upgrade_preamble` printed (kit/LegacyHtml). The body has the classes WordPress names
 * while it is shown.
 *
 * Everything WordPress decides comes as data; the page sends the requests it is given:
 *
 * - Check again opens its path through the router.
 * - Update and Re-install are one job of the package queue (package-parts/runner.js): while it runs
 *   the page shows "Update WordPress" above the listing, whose buttons are disabled, and leaving
 *   asks updates.js's question (package-parts/leave-warning.js). Credentials WordPress asks for open
 *   the Connection Information dialog (core/filesystem-credentials): submitted, the job is sent
 *   again with them; cancelled, "Update canceled." is spoken and the listing is back. Its answer
 *   shows in place of the listing, as do_core_upgrade()'s page: the log and classic's texts, then
 *   the About screen through the router; or the log, the error and "Installation failed.".
 * - Hide this update, Bring back this update and the auto-update switch post their request and
 *   follow the answer (the router reads the page again); a failure is said in a page notice.
 *
 * Answers are dropped when new data arrives or the page unmounts.
 */
export default {
	name: 'UpdateCore',
	components: { Contracted, InlineMarkup, LegacyHtml, LastChecked, AutoUpdates, CoreSection },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { router, speak, where, failed, follow } = usePageActions( { pathname: '/wp-admin/update-core.php' } );
		const credentials = useCredentials();

		// The core update's run: null, or `{ phase: 'running'|'done'|'failed', lines }`.
		const run = shallowRef( null );
		// A dismissal or the switch is on its way.
		const writing = ref( false );
		// The route the core update's job posts to (the queue keeps a job's kind, key and body).
		let corePath = '';
		const dismissed = ref( [] );
		let generation = 0;

		const packages = usePackageQueue( {
			credentials,
			path: () => corePath,
			begin: () => {},
			succeed: async ( job, answer ) => {
				const at = generation;
				emit( 'saved', answer );
				run.value = { phase: 'done', lines: doneLines( answer ) };
				// The queue is settled; once the leave warning has followed it off, the About screen opens.
				await nextTick();
				if ( at === generation ) {
					follow( answer );
				}
			},
			fail: ( job, error ) => {
				console.warn( 'Could not update WordPress:', error );
				run.value = { phase: 'failed', lines: failedLines( error ) };
			},
			dropped: () => {
				run.value = null;
				speak( __( 'Update canceled.', 'default' ) );
			},
		} );

		// Leaving while the update runs or waits for credentials asks first, as updates.js does.
		useLeaveWarning( packages.busy );

		const busy = computed( () => writing.value || run.value !== null );
		const listing = computed( () => run.value === null || run.value.phase === 'running' );
		const notices = computed( () => list( props.data?.notices )
			.map( ( notice, index ) => ( { ...notice, index } ) )
			.filter( ( notice ) => typeof notice?.markup === 'string' && ! dismissed.value.includes( notice.index ) ) );

		function update( button ) {
			if ( busy.value || ! hasRequest( button?.request ) ) {
				return;
			}
			run.value = { phase: 'running', lines: [] };
			corePath = route( button.request );
			packages.add( { kind: 'update', key: CORE_JOB, body: { ...body( button.request ) } } );
		}

		/** A write whose answer leads somewhere: a dismissal, the switch. */
		async function sendAndFollow( request, what ) {
			if ( busy.value || ! hasRequest( request ) ) {
				return;
			}
			const at = generation;
			writing.value = true;
			let answer;
			try {
				answer = await api.post( route( request ), body( request ) );
			} catch ( error ) {
				if ( at === generation ) {
					writing.value = false;
					failed( error, what );
				}
				return;
			}
			if ( at !== generation ) {
				return;
			}
			emit( 'saved', answer );
			await follow( answer );
			if ( at === generation ) {
				writing.value = false;
			}
		}

		function press( button ) {
			if ( button?.name === 'upgrade' ) {
				update( button );
				return;
			}
			sendAndFollow( button?.request, button?.name === 'undismiss' ? 'Could not bring back the update:' : 'Could not hide the update:' );
		}

		function checkAgain( path ) {
			const url = adminHref( path, where() ?? undefined );
			if ( url === '' ) {
				return;
			}
			if ( router?.navigate ) {
				router.navigate( url );
				return;
			}
			globalThis.location?.assign?.( url );
		}

		// New data (a write's answer followed, Check again): what the page held goes, unless the
		// core update is still on its way (its answer leads away).
		watch( () => props.data, () => {
			generation++;
			writing.value = false;
			dismissed.value = [];
			if ( ! packages.busy.value ) {
				run.value = null;
			}
		} );
		onBeforeUnmount( () => {
			generation++;
			packages.reset();
		} );

		return {
			pageFailed, brokenText, run, busy, listing, notices, press, checkAgain,
			toggleAutoUpdates: ( request ) => sendAndFollow( request, 'Could not change the automatic updates:' ),
			dismiss: ( index ) => {
				dismissed.value = [ ...dismissed.value, index ];
			},
			credentialsForm: credentials.form, credentialsOpen: credentials.open, submitCredentials: credentials.submit, cancelCredentials: credentials.cancel,
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-update-core-failed">{{ brokenText() }}</p>
		<div v-else class="wp-admin-update-core">
			<div v-if="run" class="wp-admin-update-core-run">
				<h2>{{ $__( 'Update WordPress', 'default' ) }}</h2>
				<p v-for="( line, index ) in run.lines" :key="index"><InlineMarkup v-if="typeof line.markup === 'string'" :html="line.markup" /><template v-else>{{ line.text }}</template></p>
			</div>
			<template v-if="listing">
				<p>{{ data.intro }}</p>
				<div v-for="notice in notices" :key="notice.index" :class="[ 'notice', notice.type === 'error' ? 'notice-error' : 'notice-success', { 'is-dismissible': notice.dismissible } ]">
					<p><InlineMarkup :html="notice.markup" /></p>
					<button v-if="notice.dismissible" type="button" class="notice-dismiss" @click="dismiss( notice.index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
				</div>
				<LastChecked :last-checked="data.lastChecked ?? null" @check-again="checkAgain" />
				<template v-if="data.core">
					<AutoUpdates :auto-updates="data.core.autoUpdates ?? null" :busy="busy" @toggle="toggleAutoUpdates" />
					<CoreSection :section="data.core" :busy="busy" @press="press" />
				</template>
				<LegacyHtml v-if="typeof data.preambleHtml === 'string'" :html="data.preambleHtml" />
			</template>
			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
		</div>
	`,
};
