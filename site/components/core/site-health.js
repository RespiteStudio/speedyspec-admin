import { computed, inject, onBeforeUnmount, onMounted, watch } from 'vue';
import api from '@wp-admin/api';
import { SlotOutlet } from '../../runtime/slots.js';
import LegacyHtml, { SCREEN_ASSETS } from '../../kit/LegacyHtml.js';
import { brokenText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import SiteHealthHeader from './site-health/header.js';
import SiteHealthStatus from './site-health/status.js';
import SiteHealthInfo from './site-health/info.js';
import { useStatusRunner } from './site-health/runner.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'site-health' ];

// The classic screen's help, shown by the frame's Help panel.
export { help } from './site-health/help.js';

const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );

/**
 * Default implementation of core/site-health: Site Health (wp-admin/site-health.php) in its
 * classic markup. The header (site-health/header.js: the HTTPS notice, the score, the tabs), then
 * `hr.wp-header-end`, then the current tab:
 *
 * - the Status tab (site-health/status.js), whose tests run as site-health.js runs them
 *   (site-health/runner.js): the direct results WordPress ran for the page, then each
 *   asynchronous test by the plan WordPress gives, once the screen assets are ready; then the
 *   counts are stored (`POST site-health/result`) and the answer's score shown. The site-health
 *   script never loads on the page: this replaces it.
 * - the Info tab (`debug`, site-health/info.js): the sections WordPress gives, the directory sizes
 *   and the copy; when the sizes took more than 3 seconds it asks for the stored score again
 *   (`score`), as classic's getDirectorySizes() recalculates it after its delay;
 * - any other tab: what `site_health_tab_content` printed (`tabHtml`), as classic prints it, its
 *   scripts run (kit/LegacyHtml). On the Info tab, in classic's order: what printed before core's
 *   own callback (`tabHtmlBefore`), the Info body (which core's callback prints on classic), then
 *   what printed after it (`tabHtml`).
 *
 * On every tab but Status (Info and plugin tabs) the ring shows the stored score
 * (`storedProgress`) as soon as the tab loads, as site-health.js calls recalculateProgression() on
 * load when the tab has no tests; with nothing stored the ring is hidden and keeps loading.
 *
 * The body has the classes WordPress names while the page is shown, and the frame the page's
 * title (usePageChrome()). Leaving the page stops its run; coming back (Back from Info) runs the
 * tests again, as a classic load does.
 */
export default {
	name: 'SiteHealth',
	components: { SlotOutlet, LegacyHtml, SiteHealthHeader, SiteHealthStatus, SiteHealthInfo },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, default: null },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const { speak, say } = usePageActions( { pathname: '/wp-admin/site-health.php' } );
		const frameChannel = inject( 'frameChannel', null );
		const screenAssets = inject( SCREEN_ASSETS, null );
		const statusTab = computed( () => ! pageFailed.value && isObject( props.data?.status ) );
		const infoTab = computed( () => ! pageFailed.value && ! statusTab.value && isObject( props.data?.info ) );
		const tabHtmlBefore = computed( () => ( infoTab.value && typeof props.data?.tabHtmlBefore === 'string' && props.data.tabHtmlBefore !== '' ? props.data.tabHtmlBefore : null ) );
		const tabHtml = computed( () => ( ! pageFailed.value && ! statusTab.value && typeof props.data?.tabHtml === 'string' && props.data.tabHtml !== '' ? props.data.tabHtml : null ) );

		const runner = useStatusRunner( {
			api,
			data: () => props.data,
			frameChannel,
			speak,
			say: ( message ) => say( message, { focus: false } ),
			assetsReady: () => screenAssets?.ready?.() ?? Promise.resolve(),
		} );
		const { status, progress, label, finished, allClear } = runner;

		/** Runs the Status tab's tests (again, for new data); any other tab runs none and shows the stored score. */
		function startRun() {
			runner.stop();
			if ( statusTab.value ) {
				runner.start();
			} else if ( ! pageFailed.value ) {
				runner.showStored();
			}
		}

		onMounted( startRun );
		watch( () => props.data, startRun );
		onBeforeUnmount( () => runner.stop() );

		const slotContext = computed( () => ( { data: props.data } ) );
		// Core's own words for a request that failed: the page adds no string of its own.
		const failedText = computed( () => brokenText() );
		return { failedText, pageFailed, statusTab, infoTab, tabHtmlBefore, tabHtml, showStored: () => runner.showStored(), slotContext, status, progress, label, finished, allClear };
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-health-failed">{{ failedText }}</p>
		<template v-else>
			<SlotOutlet name="before-content" :context="slotContext" />
			<SiteHealthHeader :data="data" :progress="progress" :label="label" :finished="finished" />
			<SiteHealthStatus v-if="statusTab" :status="status" :all-clear="allClear" />
			<template v-else>
				<div v-if="tabHtmlBefore" class="wp-admin-site-health-tab"><LegacyHtml :html="tabHtmlBefore" /></div>
				<SiteHealthInfo v-if="infoTab" :info="data.info" @score="showStored" />
				<div v-if="tabHtml" class="wp-admin-site-health-tab"><LegacyHtml :html="tabHtml" /></div>
			</template>
			<SlotOutlet name="after-content" :context="slotContext" />
		</template>
	`,
};
