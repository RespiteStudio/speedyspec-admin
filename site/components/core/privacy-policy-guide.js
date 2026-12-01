import { computed, inject, onBeforeUnmount, ref } from 'vue';
import { __ } from '../../runtime/text.js';
import { toPagePath } from '../../runtime/router.js';
import { adminBase } from '../../runtime/menu.js';
import InertHtml from '../../kit/InertHtml.js';
import { decodeEntities } from '../../kit/Interpolate.js';
import { usePageChrome } from './list-table-parts/page-chrome.js';
import Accordion from './privacy-policy-guide/accordion.js';
import { copyPolicy } from './privacy-policy-guide/copy.js';

// How long "Copied!" shows after a copy, as privacy-tools.js's copy handler.
const COPIED_FOR = 3000;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isText = ( value ) => typeof value === 'string' && value !== '';

/**
 * Default implementation of core/privacy-policy-guide: the Privacy Policy Guide
 * (wp-admin/privacy-policy-guide.php) in its classic markup. Its root carries the classic body
 * class `privacy-settings`, for core's edit.css; the body has the classes WordPress names while
 * the page is shown, and the frame the page's title (usePageChrome()).
 *
 * - The tab strip as WordPress gives it (the Policy Guide current, its address one the user can
 *   open), then the introduction.
 * - The guide's accordion: core's default policy content. Then one accordion section per
 *   suggested policy (privacy-policy-guide/accordion.js), its trigger with the plugin's name and
 *   its Removed or Updated badge, its panel with the copy content (the removed notice, then the
 *   policy) and, unless removed, the actions toolbar.
 * - Policy texts are content: inert markup (kit/InertHtml) with `keepClasses` kept, so that core's
 *   styles and the copy find the tutorial; nothing in them runs.
 * - Copy (privacy-policy-guide/copy.js) writes the policy without its tutorial; on success
 *   "Copied!" shows for 3 seconds since the last copy, and it is said, as privacy-tools.js does.
 *   A copy that fails shows and says nothing, as classic's.
 */
export default {
	name: 'PrivacyPolicyGuide',
	components: { Accordion, InertHtml },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const speak = inject( 'speak', null ) ?? ( ( message ) => globalThis.wp?.a11y?.speak?.( message ) );
		const clipboard = inject( 'clipboard', null ) ?? globalThis.navigator?.clipboard ?? null;
		const clipboardItem = inject( 'clipboardItem', null ) ?? globalThis.ClipboardItem;
		const copyTimers = inject( 'copyTimers', globalThis );
		const where = inject( 'pageLocation', null ) ?? globalThis.location ?? { pathname: '/wp-admin/', search: '' };

		const base = computed( () => adminBase( toPagePath( where ).siteId ) );
		const tabs = computed( () => list( props.data?.tabs ).filter( ( tab ) => tab && isText( tab.label ) && isText( tab.path ) ) );
		const guideHtml = computed( () => ( typeof props.data?.guide?.html === 'string' ? props.data.guide.html : '' ) );
		const keepClasses = computed( () => list( props.data?.keepClasses ).filter( ( name ) => typeof name === 'string' ) );
		const sections = computed( () => list( props.data?.sections ).filter( ( section ) => section && Number.isInteger( section.id ) && typeof section.pluginName === 'string' ) );
		const badgeClass = ( badge ) => [ 'badge', badge.kind === 'removed' ? 'red' : 'blue' ];

		// The section whose "Copied!" shows, and its timer.
		const copied = ref( null );
		let timer = null;
		let alive = true;
		onBeforeUnmount( () => {
			alive = false;
			copyTimers.clearTimeout( timer );
		} );

		async function copy( section, event ) {
			const panel = event?.currentTarget?.closest?.( '.privacy-settings-accordion-panel' ) ?? null;
			const done = await copyPolicy( panel, { clipboard, ClipboardItem: clipboardItem } );
			if ( ! done || ! alive ) {
				return;
			}
			copyTimers.clearTimeout( timer );
			copied.value = section.id;
			speak( __( 'The suggested policy text has been copied to your clipboard.', 'default' ) );
			timer = copyTimers.setTimeout( () => {
				copied.value = null;
				timer = null;
			}, COPIED_FOR );
		}

		// A core string with an entity, kept out of the template, which would show it as it is.
		const intro = computed( () => decodeEntities( __( 'This text template will help you to create your website&#8217;s privacy policy.', 'default' ) ) );

		return { pageFailed, base, tabs, guideHtml, keepClasses, sections, badgeClass, copied, copy, intro };
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-privacy-policy-guide-failed">{{ $__( 'The Privacy Policy Guide could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wp-admin-privacy-policy-guide privacy-settings">
			<div class="privacy-settings-header">
				<nav class="privacy-settings-tabs-wrapper hide-if-no-js" :aria-label="$__( 'Secondary menu', 'default' )">
					<a v-for="tab in tabs" :key="tab.path" :href="base + tab.path" :class="[ 'privacy-settings-tab', { active: tab.current === true } ]" :aria-current="tab.current === true ? 'true' : null">{{ tab.label }}</a>
				</nav>
			</div>

			<hr class="wp-header-end">

			<div class="privacy-settings-body hide-if-no-js">
				<h2>{{ $__( 'Privacy Policy Guide', 'default' ) }}</h2>
				<h3 class="section-title">{{ $__( 'Introduction', 'default' ) }}</h3>
				<p>{{ intro }}</p>
				<p>{{ $__( 'The template contains a suggestion of sections you most likely will need. Under each section heading, you will find a short summary of what information you should provide, which will help you to get started. Some sections include suggested policy content, others will have to be completed with information from your theme and plugins.', 'default' ) }}</p>
				<p>{{ $__( 'Please edit your privacy policy content, making sure to delete the summaries, and adding any information from your theme and plugins. Once you publish your policy page, remember to add it to your navigation menu.', 'default' ) }}</p>
				<p>{{ $__( 'It is your responsibility to write a comprehensive privacy policy, to make sure it reflects all national and international legal requirements on privacy, and to keep your policy current and accurate.', 'default' ) }}</p>
				<div class="privacy-settings-accordion">
					<Accordion id="privacy-settings-accordion-block-privacy-policy-guide">
						<template #title><span class="title">{{ $__( 'Privacy Policy Guide', 'default' ) }}</span></template>
						<InertHtml :html="guideHtml" :classes="keepClasses" />
					</Accordion>
				</div>
				<hr class="hr-separator">
				<h3 class="section-title">{{ $__( 'Policies', 'default' ) }}</h3>
				<div class="privacy-settings-accordion wp-privacy-policy-guide">
					<Accordion v-for="section in sections" :key="section.id" :id="'privacy-settings-accordion-block-' + section.id" panel-class="privacy-text-box-body">
						<template #title>
							<span class="title">{{ section.pluginName }}</span>
							<span v-if="section.badge && typeof section.badge.text === 'string'" :class="badgeClass( section.badge )"> {{ section.badge.text }}</span>
						</template>
						<div class="privacy-text-copy-content">
							<div v-if="typeof section.removedNotice === 'string' && section.removedNotice !== ''" class="notice notice-info inline"><p>{{ section.removedNotice }}</p></div>
							<InertHtml :html="typeof section.policyHtml === 'string' ? section.policyHtml : ''" :classes="keepClasses" />
						</div>
						<div v-if="section.copy" class="privacy-settings-accordion-actions">
							<span :class="[ 'success', { visible: copied === section.id } ]" aria-hidden="true">{{ $__( 'Copied!', 'default' ) }}</span>
							<button type="button" class="privacy-text-copy button" @click="copy( section, $event )">
								<span aria-hidden="true">{{ section.copy.label }}</span>
								<span class="screen-reader-text">{{ section.copy.screenReaderText }}</span>
							</button>
						</div>
					</Accordion>
				</div>
			</div>
		</div>
	`,
};
