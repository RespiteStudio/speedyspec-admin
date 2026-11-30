import { computed, ref } from 'vue';
import { decodeEntities } from '../../../kit/Interpolate.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { __ } from '../../../runtime/text.js';
import { adminHref } from '../dashboard-parts/links.js';

/*
 * The Site Health header, in the markup of site-health.php (`div.health-check-header`) as
 * site-health.js changes it:
 *
 * - the notice of the HTTPS update (`https_updated`, the page's `notice`: `div#message`, its
 *   markup inline, dismissible);
 * - the score: `div.site-health-progress-wrapper` with the ring and its label. While the tests run
 *   it is `loading` ("Results are still loading…"); once scored it is `green` or `orange`, the
 *   ring's `#bar` offset and the label WordPress's score gives. A run that scored nothing hides the
 *   ring and keeps loading, as recalculateProgression() does.
 * - the tabs (`nav.health-check-tabs-wrapper`, its classes WordPress's): the inline ones, and,
 *   with more than four, the others in the ellipsis button's menu, which a click shows or hides
 *   (`visible`). A tab is `active` when WordPress says it is current. Its link opens through the
 *   router's link rule.
 *
 * The page host renders the page's heading (`h1`), so the header renders none (core/frame).
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );
const NOTICE_TYPES = [ 'success', 'error', 'warning', 'info' ];

export default {
	name: 'SiteHealthHeader',
	components: { InlineMarkup },
	props: {
		data: { type: Object, required: true },
		// The score shown (wp_admin_site_health_progress()'s `progress`), or null.
		progress: { type: Object, default: null },
		// WordPress's name of the label: `good`, `improvable` or `loading`.
		label: { type: String, default: 'loading' },
		// Whether the run is scored.
		finished: { type: Boolean, default: false },
	},
	setup( props ) {
		const dismissed = ref( false );
		const moreShown = ref( false );
		const notice = computed( () => ( ! dismissed.value && isObject( props.data.notice ) && typeof props.data.notice.markup === 'string' ? props.data.notice : null ) );
		const noticeType = computed( () => ( NOTICE_TYPES.includes( notice.value?.type ) ? notice.value.type : 'info' ) );
		const tabs = computed( () => ( isObject( props.data.tabs ) ? props.data.tabs : {} ) );
		const navClasses = computed( () => list( tabs.value.classes ).filter( ( name ) => typeof name === 'string' ) );
		const inline = computed( () => list( tabs.value.inline ).filter( isObject ) );
		const more = computed( () => list( tabs.value.more ).filter( isObject ) );
		const wrapperClass = computed( () => {
			if ( ! props.finished || ! props.progress ) {
				return 'loading';
			}
			return props.progress.status === 'good' ? 'green' : 'orange';
		} );
		const ringHidden = computed( () => props.finished && ! props.progress );
		const barStyle = computed( () => ( props.finished && props.progress ? { strokeDashoffset: props.progress.dashOffset + 'px' } : null ) );
		const labelText = computed( () => {
			if ( props.finished && props.progress && props.label === 'good' ) {
				return __( 'Good', 'default' );
			}
			if ( props.finished && props.progress && props.label === 'improvable' ) {
				return __( 'Should be improved', 'default' );
			}
			return decodeEntities( __( 'Results are still loading&hellip;', 'default' ) );
		} );
		const href = ( tab ) => adminHref( typeof tab.path === 'string' ? tab.path : '' );
		return { dismissed, moreShown, notice, noticeType, navClasses, inline, more, wrapperClass, ringHidden, barStyle, labelText, href };
	},
	template: `
		<div class="health-check-header">
			<div v-if="notice" id="message" :class="[ 'notice', 'notice-' + noticeType, 'is-dismissible' ]">
				<p><InlineMarkup :html="notice.markup" /></p>
				<button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
			</div>

			<div :class="[ 'health-check-title-section', 'site-health-progress-wrapper', wrapperClass, 'hide-if-no-js' ]">
				<div :class="[ 'site-health-progress', { hidden: ringHidden } ]">
					<svg aria-hidden="true" focusable="false" width="100%" height="100%" viewBox="0 0 200 200" version="1.1" xmlns="http://www.w3.org/2000/svg">
						<circle r="90" cx="100" cy="100" fill="transparent" stroke-dasharray="565.48" stroke-dashoffset="0"></circle>
						<circle id="bar" r="90" cx="100" cy="100" fill="transparent" stroke-dasharray="565.48" stroke-dashoffset="0" :style="barStyle"></circle>
					</svg>
				</div>
				<div class="site-health-progress-label">{{ labelText }}</div>
			</div>

			<nav :class="navClasses" :aria-label="$__( 'Secondary menu', 'default' )">
				<a v-for="tab in inline" :key="tab.slug" :href="href( tab )" :class="[ 'health-check-tab', { active: tab.current === true } ]">{{ tab.label }}</a>
				<button v-if="more.length > 0" type="button" :class="[ 'health-check-tab', 'health-check-offscreen-nav-wrapper', { visible: moreShown } ]" aria-haspopup="true" @click="moreShown = ! moreShown">
					<span class="dashicons dashicons-ellipsis"></span>
					<span class="screen-reader-text">{{ $__( 'Show or hide extra menu items', 'default' ) }}</span>
					<div class="health-check-offscreen-nav">
						<a v-for="tab in more" :key="tab.slug" :href="href( tab )" :class="[ 'health-check-tab', { active: tab.current === true } ]">{{ tab.label }}</a>
					</div>
				</button>
			</nav>
		</div>
		<hr class="wp-header-end">
	`,
};
