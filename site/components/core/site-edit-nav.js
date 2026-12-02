import { computed, inject } from 'vue';
import { adminHref } from './dashboard-parts/links.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/**
 * The tabs WordPress gives, each with its admin site address (adminHref()); a tab without a
 * usable address is left out. Pure.
 *
 * @param {object} nav   The strip's data (`tabs`).
 * @param {object} where Location (`pathname`).
 * @return {Array<{id: string, label: string, href: string, current: boolean, native: boolean}>} The tabs.
 */
export function tabsOf( nav, where ) {
	return list( nav?.tabs )
		.filter( ( tab ) => tab && typeof tab.path === 'string' )
		.map( ( tab ) => ( { id: text( tab.id ), label: text( tab.label ), href: adminHref( tab.path, where ), current: tab.current === true, native: tab.native === true } ) )
		.filter( ( tab ) => tab.href !== '' );
}

/**
 * Default implementation of core/site-edit-nav: the Edit Site header's links and tab strip, in
 * network_edit_site_nav()'s markup: `p.edit-site-actions` (Visit | Dashboard), then
 * `nav.nav-tab-wrapper` (`aria-label` "Secondary menu") with one `a.nav-tab` per tab, its `id`,
 * and `nav-tab-active` with `aria-current="page"` on the current one.
 *
 * Every link is an address of the admin site: a tab opens through the router (router.navigate()),
 * which shows a native tab natively and any other (`native` false: Site Themes, a plugin's tab)
 * as its classic screen in the frame, as WordPress's router answers it. The strip never decides
 * which tab is native; `data-native` says what WordPress sent. Without a router the link is the
 * browser's. Labels are text.
 */
export default {
	name: 'SiteEditNav',
	props: {
		nav: { type: Object, required: true },
	},
	setup( props ) {
		const router = inject( 'router', null );
		const givenLocation = inject( 'pageLocation', null );
		const where = () => givenLocation ?? globalThis.location ?? { pathname: '/wp-admin/network/', search: '' };

		const actions = computed( () => list( props.nav?.actions )
			.map( ( action ) => ( { label: text( action?.label ), href: adminHref( text( action?.href ), where() ) } ) )
			.filter( ( action ) => action.href !== '' ) );
		const tabs = computed( () => tabsOf( props.nav, where() ) );

		function open( event, tab ) {
			if ( ! router?.navigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ) {
				return;
			}
			event.preventDefault();
			router.navigate( tab.href );
		}

		return { actions, tabs, open };
	},
	template: `
		<p v-if="actions.length > 0" class="edit-site-actions"><template v-for="( action, index ) in actions" :key="index"><template v-if="index > 0"> | </template><a :href="action.href">{{ action.label }}</a></template></p>
		<nav class="nav-tab-wrapper wp-clearfix" :aria-label="$__( 'Secondary menu', 'default' )">
			<a v-for="tab in tabs" :key="tab.id" :href="tab.href" :id="tab.id" :class="[ 'nav-tab', { 'nav-tab-active': tab.current } ]" :aria-current="tab.current ? 'page' : null" :data-native="tab.native ? 'true' : 'false'" @click="open( $event, tab )">{{ tab.label }}</a>
		</nav>
	`,
};
