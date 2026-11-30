import { computed } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { adminHref } from '../dashboard-parts/links.js';

/**
 * The current version and the last-checked line of WordPress Updates, as `update-core.php` prints
 * them (`h2.wp-current-version`, `p.update-last-checked` with the Check again link). WordPress gives
 * the texts, the date and time in the site's formats and Check again's path (`lastChecked`); the
 * link emits `check-again( path )`, which the page opens through the router.
 */
export default {
	name: 'UpdateCoreLastChecked',
	components: { InlineMarkup },
	props: {
		lastChecked: { type: Object, default: null },
	},
	emits: [ 'check-again' ],
	setup( props, { emit } ) {
		const again = computed( () => {
			const path = props.lastChecked?.checkAgain?.path;
			return typeof path === 'string' && path !== '' ? props.lastChecked.checkAgain : null;
		} );

		function onClick( event ) {
			event?.preventDefault?.();
			emit( 'check-again', again.value.path );
		}

		return { again, href: ( path ) => adminHref( path ) || null, onClick };
	},
	template: `
		<template v-if="lastChecked">
			<h2 class="wp-current-version">{{ lastChecked.currentVersion }}</h2>
			<p class="update-last-checked"><InlineMarkup :html="lastChecked.markup ?? ''" /><template v-if="again">{{ ' ' }}<a :href="href( again.path )" @click="onClick">{{ again.label }}</a></template></p>
		</template>
	`,
};
