import { computed } from 'vue';
import { __ } from '../../../runtime/text.js';
import { adminHref } from '../dashboard-parts/links.js';
import { TABS, headerText, tabPath } from './tabs.js';

/**
 * The About pages' header: the heading (the page's own `h1`, which the page host focuses after
 * navigation), the line under it, and the tab strip, as classic about.php and its sibling
 * screens print them.
 */
export default {
	name: 'AboutHeader',
	props: {
		data: { type: Object, required: true },
		page: { type: Object, default: () => ( {} ) },
	},
	setup( props ) {
		const text = computed( () => headerText( props.data.tab ) );
		// The data's heading, else the page's title (as the page host's own heading falls back).
		const title = computed( () => {
			const given = props.data.heading?.title;
			return typeof given === 'string' && given !== '' ? given : props.page?.title ?? '';
		} );
		const tabs = computed( () => TABS.map( ( tab ) => ( {
			id: tab.id,
			label: tab.label,
			href: adminHref( tabPath( tab.id, props.data.context ) ),
			current: tab.id === props.data.tab,
		} ) ) );
		return { text, title, tabs, menuLabel: () => __( 'Secondary menu', 'default' ) };
	},
	template: `
		<div class="about__header">
			<div class="about__header-title">
				<h1 tabindex="-1">{{ title }}</h1>
			</div>
			<div v-if="text !== null" class="about__header-text">{{ text }}</div>
		</div>
		<nav class="about__header-navigation nav-tab-wrapper wp-clearfix" :aria-label="menuLabel()">
			<a v-for="tab in tabs" :key="tab.id" :href="tab.href" :class="[ 'nav-tab', { 'nav-tab-active': tab.current } ]" :aria-current="tab.current ? 'page' : undefined">{{ tab.label }}</a>
		</nav>
	`,
};
