import { computed, ref } from 'vue';
import api from '@wp-admin/api';
import InertHtml from '../../../kit/InertHtml.js';
import LegacyHtml from '../../../kit/LegacyHtml.js';
import { failureText, usePageActions } from '../list-table-parts/page-chrome.js';

/*
 * One issue of the Status tab, in the markup of `tmpl-health-check-issue` (site-health.php): the
 * `h4.health-check-accordion-heading` with its trigger (`span.title`, `span.badge.<color>`,
 * `span.icon`), and its `div.health-check-accordion-panel`, hidden until the trigger opens it, as
 * site-health.js's accordion does.
 *
 * - A core result's description and actions are inert (kit/InertHtml): they run nothing, and keep
 *   the classes core's markup is styled by (buttons, screen-reader text, the external-link icon).
 *   A plugin's result is shown as classic prints it, its scripts run (kit/LegacyHtml): plugin JS
 *   is trusted.
 * - A click on a link WordPress lists in the result's `requests` (R2, "Update your site to use
 *   HTTPS") posts that request instead, and opens the answer's `redirect` through the router.
 * - A core link to another site opens in a new tab, as core's `target="_blank"` (which InertHtml
 *   drops) opens it; an admin link opens through the router's link rule.
 */

// The classes core's results are styled by; InertHtml keeps only these.
const CORE_CLASSES = [ 'button', 'button-primary', 'button-secondary', 'screen-reader-text', 'dashicons', 'dashicons-external' ];
const API_NAMESPACE = 'wp-admin/v1/';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

export default {
	name: 'SiteHealthIssue',
	components: { InertHtml, LegacyHtml },
	props: {
		issue: { type: Object, required: true },
	},
	setup( props ) {
		const { say, follow, where } = usePageActions( { pathname: '/wp-admin/site-health.php' } );
		const open = ref( false );
		const core = computed( () => props.issue.core !== false );
		const panelId = computed( () => 'health-check-accordion-block-' + props.issue.test );
		const badge = computed( () => ( props.issue.badge && typeof props.issue.badge === 'object' ? props.issue.badge : null ) );
		const actions = computed( () => ( typeof props.issue.actions === 'string' ? props.issue.actions : '' ) );
		let busy = false;

		async function run( request ) {
			if ( busy ) {
				return;
			}
			busy = true;
			try {
				const answer = await api.post( API_NAMESPACE + String( request.route ), request.body ?? {} );
				if ( typeof answer?.redirect === 'string' && answer.redirect !== '' ) {
					await follow( { redirect: answer.redirect } );
				}
			} catch ( error ) {
				console.warn( 'The Site Health request failed.', error );
				await say( failureText( error ) );
			} finally {
				busy = false;
			}
		}

		function onClick( event ) {
			const anchor = event.target?.closest?.( 'a[href]' );
			if ( ! core.value || ! anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ) {
				return;
			}
			const href = anchor.getAttribute( 'href' );
			const entry = list( props.issue.requests ).find( ( item ) => item?.href === href && item?.request?.method === 'POST' && typeof item.request.route === 'string' );
			if ( entry ) {
				event.preventDefault();
				run( entry.request );
				return;
			}
			const shown = where();
			let url;
			try {
				url = new URL( href, shown.origin + shown.pathname );
			} catch {
				return;
			}
			if ( ( url.protocol === 'http:' || url.protocol === 'https:' ) && url.origin !== shown.origin ) {
				event.preventDefault();
				globalThis.window?.open?.( url.href, '_blank', 'noopener' );
			}
		}

		return { open, core, panelId, badge, actions, onClick, coreClasses: CORE_CLASSES };
	},
	template: `
		<h4 class="health-check-accordion-heading">
			<button :aria-expanded="open ? 'true' : 'false'" class="health-check-accordion-trigger" :aria-controls="panelId" type="button" @click="open = ! open">
				<span class="title">{{ issue.label }}</span>
				<span v-if="badge" :class="[ 'badge', badge.color ]">{{ badge.label }}</span>
				<span class="icon"></span>
			</button>
		</h4>
		<div :id="panelId" class="health-check-accordion-panel" :hidden="! open" @click="onClick">
			<InertHtml v-if="core" :html="issue.description ?? ''" :classes="coreClasses" />
			<LegacyHtml v-else :html="issue.description ?? ''" />
			<div v-if="actions" class="actions">
				<InertHtml v-if="core" :html="actions" :classes="coreClasses" />
				<LegacyHtml v-else :html="actions" />
			</div>
		</div>
	`,
};
