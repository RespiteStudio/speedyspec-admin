import { computed } from 'vue';
import { SlotOutlet } from '../../runtime/slots.js';
import { usePageChrome } from './list-table-parts/page-chrome.js';
import AboutHeader from './about/header.js';
import WhatsNew from './about/whats-new.js';
import Credits from './about/credits.js';
import Privacy from './about/privacy.js';
import Contribute from './about/contribute.js';
import Freedoms from './about/freedoms.js';

/** WordPress admin stylesheets the page needs (core handles, see runtime/stylesheets.js). */
export const stylesheets = [ 'about' ];

/*
 * What each tab shows under the header. A tab without an entry shows the header alone.
 */
const PARTS = { about: WhatsNew, credits: Credits, privacy: Privacy, contribute: Contribute, freedoms: Freedoms };

/**
 * Default implementation of core/about: the About pages' `div.about__container` (the page host's
 * `main` is the `.wrap`), with the shared header and tab strip and the tab the data names. The
 * body has the classic class (`about-php`, …) while the page is shown.
 */
export default {
	name: 'About',
	components: { SlotOutlet, AboutHeader },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, default: () => ( {} ) },
	},
	setup( props ) {
		usePageChrome( props );
		const part = computed( () => ( Object.hasOwn( PARTS, props.data.tab ) ? PARTS[ props.data.tab ] : null ) );
		const slotContext = computed( () => ( { data: props.data } ) );
		return { part, slotContext };
	},
	template: `
		<div class="about__container">
			<SlotOutlet name="before-content" :context="slotContext" />
			<AboutHeader :data="data" :page="page" />
			<component :is="part" v-if="part" :data="data" />
			<SlotOutlet name="after-content" :context="slotContext" />
		</div>
	`,
};
