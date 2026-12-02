import { ref, watch } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { noticeType } from './fields.js';

/**
 * A notice of Network Settings as wp_admin_notice() prints it there: the message WordPress gives
 * (inline markup: "Settings saved.", "Network admin email updated.", and the pending change of the
 * network admin email, above the form and inside the address's row), its type, id and dismiss
 * button, and, where classic adds its "Cancel request" link (`cancel`), the cancel of the pending
 * address: a button that emits `cancel`, as General Settings' cancel. The page deletes the data's
 * `cancelRoute` (`DELETE network/settings/admin-email`) and shows the fresh state.
 *
 * `inline` is the notice inside the row (classic's `additional_classes` `inline`). Dismiss removes
 * the notice, with its focused button, and emits `dismissed`: the page moves focus on.
 */
export default {
	name: 'NetworkSettingsNotice',
	components: { InlineMarkup },
	props: {
		notice: { type: Object, required: true },
		cancelLabel: { type: String, default: '' },
		cancelling: { type: Boolean, default: false },
		inline: { type: Boolean, default: false },
	},
	emits: [ 'cancel', 'dismissed' ],
	setup( props, { emit } ) {
		const dismissed = ref( false );
		watch( () => props.notice, () => {
			dismissed.value = false;
		} );
		return {
			dismissed,
			dismiss: () => {
				dismissed.value = true;
				emit( 'dismissed' );
			},
			classes: () => [ 'notice', 'notice-' + noticeType( props.notice.type ), { inline: props.inline, 'is-dismissible': props.notice.dismissible === true } ],
			markup: () => ( typeof props.notice.markup === 'string' ? props.notice.markup : '' ),
			id: () => ( typeof props.notice.id === 'string' && props.notice.id !== '' ? props.notice.id : null ),
		};
	},
	template: `
		<div v-if="! dismissed" :id="id()" :class="classes()">
			<p><InlineMarkup :html="markup()" /><template v-if="notice.cancel === true && cancelLabel"> <button type="button" class="button-link wp-admin-network-settings-cancel" :disabled="cancelling" @click="$emit( 'cancel' )">{{ cancelLabel }}</button></template></p>
			<button v-if="notice.dismissible === true" type="button" class="notice-dismiss" @click="dismiss"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button>
		</div>
	`,
};
