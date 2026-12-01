import { computed, inject, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import { __ } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { adminHref } from './dashboard-parts/links.js';
import { brokenText, failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { useCredentials } from './package-parts/credentials.js';
import { useLeaveWarning } from './package-parts/leave-warning.js';
import { ROUTE, usePackagePage } from './package-parts/page-actions.js';
import LastChecked from './update-core/last-checked.js';
import AutoUpdates from './update-core/auto-updates.js';
import CoreSection from './update-core/core-section.js';
import PackagesSection from './update-core/packages-section.js';
import TranslationsSection from './update-core/translations-section.js';
import { useSectionRun, useUpdatesQueue } from './package-parts/run.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' && item !== '' );
const route = ( request ) => ROUTE + String( request?.path ?? '' ).replace( /^\/+/, '' );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );
const hasRequest = ( request ) => Boolean( request && typeof request.path === 'string' && request.path !== '' );
// The one job of a core update in the package queue.
const CORE_JOB = 'core';
// The classic notice types (wp_admin_notice()); any other shows as a success.
const NOTICE_TYPES = [ 'error', 'warning', 'info', 'success' ];

/** The class of a notice of the page data, by its type. Pure. */
export const noticeClass = ( type ) => 'notice-' + ( NOTICE_TYPES.includes( type ) ? type : 'success' );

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
 * - The Plugins, Themes and Translations sections (update-core/packages-section.js,
 *   update-core/translations-section.js) run their updates on the page (U4, package-parts/run.js),
 *   through the same queue as the core update, so that one job runs at a time and the leave
 *   warning holds while any runs. An Update button with nothing checked shows classic's "Please
 *   select one or more … to update." and sends nothing (U6). "View version … details." opens the
 *   plugin information dialog (core/plugin-information) on the changelog; its Update Now runs that
 *   plugin's update. A run's complete actions open through the router.
 *
 * Answers are dropped when new data arrives or the page unmounts.
 */
export default {
	name: 'UpdateCore',
	components: { Contracted, InlineMarkup, LegacyHtml, LastChecked, AutoUpdates, CoreSection, PackagesSection, TranslationsSection },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { router, speak, where, failed, follow } = usePageActions( { pathname: '/wp-admin/update-core.php' } );
		const credentials = useCredentials();
		const frame = inject( 'frameChannel', null );
		const { navigate, openDetails, details } = usePackagePage( { router, where, type: 'plugin' } );

		// The core update's run: null, or `{ phase: 'running'|'done'|'failed', lines }`.
		const run = shallowRef( null );
		// A dismissal or the switch is on its way.
		const writing = ref( false );
		const dismissed = ref( [] );
		// Classic's "Please select one or more … to update." after an Update with nothing checked (U6).
		const noneSelected = ref( null );
		let generation = 0;

		// One queue for every job of the page: the core update and the sections' runs.
		const packages = useUpdatesQueue( credentials );
		const coreHandlers = {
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
		};

		// Leaving while the update runs or waits for credentials asks first, as updates.js does.
		useLeaveWarning( packages.busy );

		const labels = computed( () => props.data?.labels ?? {} );
		const runHost = {
			saved: ( answer ) => emit( 'saved', answer ),
			menuCounts: ( counts ) => frame?.setMenuCounts?.( counts ),
			follow: ( answer ) => follow( answer ),
			speak: ( message ) => speak( message ),
		};
		const sectionRun = ( kind ) => useSectionRun( { section: computed( () => props.data?.[ kind ] ?? null ), kind, queue: packages, labels, host: runHost } );
		const runs = { plugins: sectionRun( 'plugins' ), themes: sectionRun( 'themes' ), translations: sectionRun( 'translations' ) };

		const busy = computed( () => writing.value || run.value !== null );
		// While any job runs or waits, or a dismissal or the switch is on its way, nothing else starts.
		const sectionsBusy = computed( () => packages.busy.value || writing.value || ( run.value !== null && run.value.phase === 'running' ) );
		// The core buttons and the switch: also while a section's run is active.
		const coreBusy = computed( () => busy.value || sectionsBusy.value );
		const listing = computed( () => run.value === null || run.value.phase === 'running' );
		const notices = computed( () => list( props.data?.notices )
			.map( ( notice, index ) => ( { ...notice, index } ) )
			.filter( ( notice ) => typeof notice?.markup === 'string' && ! dismissed.value.includes( notice.index ) ) );
		const hrefOf = ( action ) => adminHref( action?.path, where() ?? undefined );

		function update( button ) {
			if ( coreBusy.value || ! hasRequest( button?.request ) ) {
				return;
			}
			run.value = { phase: 'running', lines: [] };
			packages.add( { kind: 'update', key: CORE_JOB, body: { ...body( button.request ) } }, { path: route( button.request ), ...coreHandlers } );
		}

		/** An Update button of a section: what its form submits, run on the page (U4); none checked says so (U6). */
		function submitSection( kind, what ) {
			if ( sectionsBusy.value ) {
				return;
			}
			noneSelected.value = null;
			if ( kind !== 'translations' && list( what ).length === 0 ) {
				const message = labels.value?.noneSelected?.[ kind ];
				if ( typeof message === 'string' && message !== '' ) {
					noneSelected.value = message;
					speak( message );
				}
				return;
			}
			runs[ kind ].start( what );
		}

		/** A complete action of a run: its admin path through the router. */
		function openAction( action ) {
			if ( typeof action?.path === 'string' && action.path !== '' ) {
				navigate( action.path );
			}
		}

		const loadInformation = ( slug, section ) => api.get( ROUTE + 'plugins/information', { slug, section } );

		/**
		 * The information dialog's footer: Update Now runs the update of that plugin's row, with the
		 * row's request (the update-core screen), as updates.js queues what the frame posts. The other
		 * buttons have nothing to do on this screen.
		 */
		async function actInformation( action, button ) {
			const file = typeof button?.file === 'string' ? button.file : '';
			const item = list( runs.plugins.shown.value?.items ).find( ( row ) => row?.file === file && row.checkbox === true );
			if ( action !== 'update' || ! item ) {
				return;
			}
			details.value = null;
			submitSection( 'plugins', [ file ] );
		}

		/** A write whose answer leads somewhere: a dismissal, the switch. */
		async function sendAndFollow( request, what ) {
			if ( coreBusy.value || ! hasRequest( request ) ) {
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
			try {
				await follow( answer );
			} catch ( error ) {
				console.warn( 'Could not open where the answer leads:', error );
			} finally {
				// The buttons work again, whether the router opened the target or not.
				if ( at === generation ) {
					writing.value = false;
				}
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
			noneSelected.value = null;
			details.value = null;
			if ( ! packages.busy.value ) {
				run.value = null;
				Object.values( runs ).forEach( ( section ) => section.reset() );
			}
		} );
		onBeforeUnmount( () => {
			generation++;
			packages.reset();
		} );

		return {
			pageFailed, brokenText, run, coreBusy, sectionsBusy, listing, notices, noticeClass, noneSelected, press, checkAgain, runs, labels, hrefOf, submitSection, openAction,
			details, openDetails, loadInformation, actInformation,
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
				<div v-if="noneSelected" class="notice notice-error"><p>{{ noneSelected }}</p></div>
				<div v-for="notice in notices" :key="notice.index" :class="[ 'notice', noticeClass( notice.type ), { 'is-dismissible': notice.dismissible } ]">
					<p><InlineMarkup :html="notice.markup" /></p>
					<button v-if="notice.dismissible" type="button" class="notice-dismiss" @click="dismiss( notice.index )"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
				</div>
				<LastChecked :last-checked="data.lastChecked ?? null" @check-again="checkAgain" />
				<template v-if="data.core">
					<AutoUpdates :auto-updates="data.core.autoUpdates ?? null" :busy="coreBusy" @toggle="toggleAutoUpdates" />
					<CoreSection :section="data.core" :busy="coreBusy" @press="press" />
				</template>
				<PackagesSection v-if="runs.plugins.shown.value || runs.plugins.run.value" kind="plugins" :section="runs.plugins.shown.value" :run="runs.plugins.run.value" :labels="labels" :busy="sectionsBusy" :href-of="hrefOf" @submit="submitSection( 'plugins', $event )" @details="openDetails" @navigate="openAction" />
				<PackagesSection v-if="runs.themes.shown.value || runs.themes.run.value" kind="themes" :section="runs.themes.shown.value" :run="runs.themes.run.value" :labels="labels" :busy="sectionsBusy" :href-of="hrefOf" @submit="submitSection( 'themes', $event )" @navigate="openAction" />
				<TranslationsSection v-if="runs.translations.shown.value || runs.translations.run.value" :section="runs.translations.shown.value" :run="runs.translations.run.value" :labels="labels" :complete-actions="labels.completeActions?.translations ?? []" :busy="sectionsBusy" :href-of="hrefOf" @submit="submitSection( 'translations', $event )" @navigate="openAction" />
				<LegacyHtml v-if="typeof data.preambleHtml === 'string'" :html="data.preambleHtml" />
			</template>
			<Contracted v-if="details" :key="details.key" id="core/plugin-information" :slug="details.slug" :section="details.section" :load="loadInformation" :act="actInformation" @close="details = null" />
			<Contracted v-if="credentialsOpen" id="core/filesystem-credentials" :form="credentialsForm ?? {}" :open="credentialsOpen" @submit="submitCredentials" @cancel="cancelCredentials" />
		</div>
	`,
};
