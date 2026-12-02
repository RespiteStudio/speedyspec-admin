import { computed, onBeforeUnmount, ref, watch } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { DieError, brokenText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** The write of the data when it can be sent: a `POST` with a route. Pure. */
export const sendable = ( request ) => ( request && request.method === 'POST' && typeof request.route === 'string' && request.route !== '' ? request : null );

/** The email link's outcome the data gives (`{ deleted, markup }`), or null for the form. Pure. */
export const outcomeOf = ( data ) => {
	const outcome = object( data?.outcome );
	return outcome && typeof outcome.markup === 'string' ? outcome : null;
};

/**
 * Default implementation of core/site-delete: a site admin's Delete Site (wp-admin/ms-delete-site.php)
 * in its classic markup: the two paragraphs (the first inline markup, kit/InlineMarkup), then the
 * form (`form[name=deletedirect]`) with the `#confirmdelete` checkbox and its label in `strong`,
 * and Delete My Site Permanently (`#submit`). The heading is the page host's.
 *
 * - Delete My Site Permanently with the box checked posts `{ confirm: true }` to the data's
 *   request, then shows the answer's text (inline markup) in place of the paragraphs and the form,
 *   as classic after its post. Unchecked, it sends nothing and the form stays, as classic shows
 *   the form again. A second submit while one is on its way sends nothing.
 * - A failed request says WordPress's message in a focused page notice; the form stays, as it
 *   was.
 * - The email's link (`data.outcome`) shows its text alone: the site deleted, or the stale link.
 * - New data (the page read again) shows the form again.
 *
 * `data.refusal` shows the classic screen's message instead of the page.
 */
export default {
	name: 'SiteDelete',
	components: { InlineMarkup, DieError },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { failed } = usePageActions( { pathname: '/wp-admin/ms-delete-site.php' } );

		const refusal = computed( () => object( props.data?.refusal ) );
		const outcome = computed( () => outcomeOf( props.data ) );
		const request = computed( () => sendable( object( props.data?.request ) ) );
		const confirmed = ref( false );
		const sending = ref( false );
		const sentMarkup = ref( null );
		let generation = 0;

		async function submit() {
			const given = request.value;
			if ( sending.value || ! given || ! confirmed.value ) {
				return;
			}
			const sent = generation;
			sending.value = true;
			let answer;
			try {
				answer = await api.post( given.route, { confirm: true } );
			} catch ( reason ) {
				if ( sent === generation ) {
					sending.value = false;
					await failed( reason, 'Could not send the Delete Site email:' );
				}
				return;
			}
			if ( sent !== generation ) {
				return;
			}
			sending.value = false;
			sentMarkup.value = typeof answer?.markup === 'string' ? answer.markup : '';
			emit( 'saved', answer );
		}

		watch( () => props.data, () => {
			generation++;
			sending.value = false;
			confirmed.value = false;
			sentMarkup.value = null;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, outcome, request, confirmed, sending, sentMarkup, submit,
			failedText: computed( () => brokenText() ),
			intro: computed( () => text( props.data?.intro ) ),
			remember: computed( () => text( props.data?.remember ) ),
			confirmLabel: computed( () => text( props.data?.confirmLabel ) ),
			button: computed( () => text( props.data?.button ) ),
			check: ( event ) => {
				confirmed.value = event?.target?.checked === true;
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-delete-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-site-delete-error" />
		<div v-else-if="outcome" class="wp-admin-site-delete wp-admin-site-delete-outcome">
			<p><InlineMarkup :html="outcome.markup" /></p>
		</div>
		<div v-else-if="sentMarkup !== null" class="wp-admin-site-delete wp-admin-site-delete-sent">
			<p><InlineMarkup :html="sentMarkup" /></p>
		</div>
		<div v-else class="wp-admin-site-delete">
			<p><InlineMarkup :html="intro" /></p>
			<p>{{ remember }}</p>
			<form method="post" name="deletedirect" @submit.prevent="submit">
				<input type="hidden" name="action" value="deleteblog" />
				<p><input id="confirmdelete" type="checkbox" name="confirmdelete" value="1" :checked="confirmed" @change="check( $event )" />{{ ' ' }}<label for="confirmdelete"><strong>{{ confirmLabel }}</strong></label></p>
				<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="button" :disabled="sending || ! request" /></p>
			</form>
		</div>
	`,
};
