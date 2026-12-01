import { computed } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import LegacyHtml from '../../../kit/LegacyHtml.js';

/**
 * The auto-update box of WordPress Updates, as core_auto_updates_settings() prints it: the
 * auto-update message when WordPress gives one, `p.auto-update-status` with the status and, when
 * WordPress offers it, the switch (`a.core-auto-update-settings-link` with its classic class), then
 * what `after_core_auto_updates_settings` printed (kit/LegacyHtml, its scripts run, as classic).
 *
 * The switch emits `toggle( request )`; the page posts it and follows the answer. While `busy`, a
 * click does nothing.
 */
export default {
	name: 'UpdateCoreAutoUpdates',
	components: { InlineMarkup, LegacyHtml },
	props: {
		autoUpdates: { type: Object, default: null },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'toggle' ],
	setup( props, { emit } ) {
		const toggle = computed( () => {
			const given = props.autoUpdates?.toggle;
			return given && typeof given.label === 'string' && given.request && typeof given.request.path === 'string' ? given : null;
		} );

		function onClick( event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'toggle', toggle.value.request );
			}
		}

		return { toggle, onClick };
	},
	template: `
		<template v-if="autoUpdates">
			<p v-if="typeof autoUpdates.message === 'string' && autoUpdates.message !== ''"><InlineMarkup :html="autoUpdates.message" /></p>
			<p class="auto-update-status"><InlineMarkup :html="autoUpdates.status ?? ''" /><template v-if="toggle"><br /><a href="#" :class="[ 'core-auto-update-settings-link', toggle.id ]" :aria-disabled="busy ? 'true' : null" @click="onClick">{{ toggle.label }}</a></template></p>
			<LegacyHtml v-if="typeof autoUpdates.afterHtml === 'string'" :html="autoUpdates.afterHtml" />
		</template>
	`,
};
