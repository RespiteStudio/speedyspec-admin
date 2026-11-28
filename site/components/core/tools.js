import { computed } from 'vue';
import LegacyHtml from '../../kit/LegacyHtml.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { usePageChrome } from './list-table-parts/page-chrome.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/**
 * Default implementation of core/tools: Available Tools (wp-admin/tools.php) in its classic
 * markup. Each card WordPress gives is a `div.card` with its `h2.title` and its sentence (inline
 * markup: its link to Import opens through the router's link rule), then what `tool_box` printed,
 * as classic prints it. The body has the classes WordPress names while the page is shown, and the
 * frame the page's title (usePageChrome()).
 */
export default {
	name: 'Tools',
	components: { LegacyHtml, InlineMarkup },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const cards = computed( () => list( props.data?.cards ).filter( ( card ) => card && typeof card.title === 'string' && typeof card.markup === 'string' ) );
		return { pageFailed, cards };
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-tools-failed">{{ $__( 'The Tools page could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wp-admin-tools">
			<div v-for="card in cards" :key="card.id" class="card">
				<h2 class="title">{{ card.title }}</h2>
				<p><InlineMarkup :html="card.markup" /></p>
			</div>
			<LegacyHtml v-if="typeof data.toolBoxHtml === 'string'" :html="data.toolBoxHtml" />
		</div>
	`,
};
