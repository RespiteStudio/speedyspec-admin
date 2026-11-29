import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { DieError, brokenText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import PluginNote from './list-table-parts/plugin-note.js';
import { classicFields, initialValues } from './site-settings/form-state.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const KINDS = new Set( [ 'text', 'textarea', 'readonly', 'code' ] );

/** The rows WordPress gives, each with a name and a known kind. Pure. */
export const rowsOf = ( data ) => list( data?.options ).filter( ( option ) => typeof option?.name === 'string' && option.name !== '' && KINDS.has( option.kind ) );

/**
 * Default implementation of core/site-settings: Edit Site's Settings tab
 * (wp-admin/network/site-settings.php) in its classic markup: the tab strip (core/site-edit-nav),
 * the message (`#message`), then the form with its table: one row per option WordPress gives, the
 * name as the label (`class="code"`), and an input (`all-options`, with `ltr` where WordPress
 * says), a textarea (5 rows, 40 columns), the disabled SERIALIZED DATA input, or the main site's
 * address in a `code`; then core's Site Upload Space Quota row (upload_space_setting()), and the
 * rows plugins print on {@see 'wpmueditblogaction'} (kit/LegacyHtml in a `tbody`, with their
 * scripts), with the note that this screen does not save their fields; and Save Changes.
 *
 * - Save Changes posts `{ option }`, the fields the classic form posts
 *   (site-settings/form-state.js classicFields()), to the data's request and follows the answer.
 *   A second submit while one is on its way sends nothing.
 * - A failed save says WordPress's message in a focused page notice; the typed values stay.
 * - New data opens the form with the stored values.
 *
 * Option names and values are text. `data.refusal` shows the classic screen's message instead.
 */
export default {
	name: 'SiteSettings',
	components: { Contracted, LegacyHtml, DieError, PluginNote },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { failed, follow } = usePageActions( { pathname: '/wp-admin/network/site-settings.php' } );

		const refusal = computed( () => object( props.data?.refusal ) );
		const request = computed( () => {
			const given = object( props.data?.request );
			return given && given.method === 'POST' && typeof given.route === 'string' && given.route !== '' ? given : null;
		} );
		const rows = computed( () => rowsOf( props.data ) );
		const quota = computed( () => object( props.data?.quota ) );
		const values = reactive( initialValues( rowsOf( props.data ) ) );
		const typedQuota = ref( text( quota.value?.value ) );
		const dismissed = ref( false );
		const sending = ref( false );
		let generation = 0;

		async function submit() {
			const given = request.value;
			if ( sending.value || ! given ) {
				return;
			}
			const sent = generation;
			sending.value = true;
			let answer;
			try {
				answer = await api.post( given.route, { option: classicFields( rows.value, values, quota.value ? { value: typedQuota.value } : null ) } );
			} catch ( reason ) {
				if ( sent === generation ) {
					sending.value = false;
					await failed( reason, 'Could not save the site options:' );
				}
				return;
			}
			if ( sent !== generation ) {
				return;
			}
			sending.value = false;
			emit( 'saved', answer );
			await follow( answer );
		}

		watch( () => props.data, () => {
			generation++;
			sending.value = false;
			for ( const name of Object.keys( values ) ) {
				delete values[ name ];
			}
			Object.assign( values, initialValues( rowsOf( props.data ) ) );
			typedQuota.value = text( quota.value?.value );
			dismissed.value = false;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, request, rows, quota, values, typedQuota, dismissed, sending, submit,
			failedText: computed( () => brokenText() ),
			nav: computed( () => object( props.data?.nav ) ),
			message: computed( () => ( typeof props.data?.message?.text === 'string' && props.data.message.text !== '' ? props.data.message : null ) ),
			formHtml: computed( () => ( typeof props.data?.formHtml === 'string' && props.data.formHtml !== '' ? props.data.formHtml : null ) ),
			formNote: computed( () => ( typeof props.data?.formNote === 'string' && props.data.formNote !== '' ? props.data.formNote : null ) ),
			fieldClass: ( row ) => [ 'all-options', { disabled: row.kind === 'readonly', ltr: row.ltr === true } ],
			fieldName: ( row ) => 'option[' + row.name + ']',
			set: ( name ) => ( event ) => {
				values[ name ] = text( event?.target?.value );
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-settings-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-site-settings-error" />
		<div v-else class="wp-admin-site-settings">
			<Contracted v-if="nav" id="core/site-edit-nav" :nav="nav" />
			<div v-if="message && ! dismissed" class="notice notice-success is-dismissible" id="message"><p>{{ message.text }}</p><button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<form method="post" @submit.prevent="submit">
				<table class="form-table" role="presentation">
					<tbody>
						<tr v-for="row in rows" :key="row.name" class="form-field">
							<th scope="row"><label :for="row.name" class="code">{{ row.name }}</label></th>
							<td v-if="row.kind === 'textarea'"><textarea :class="fieldClass( row )" rows="5" cols="40" :name="fieldName( row )" :id="row.name" :value="values[ row.name ]" @input="set( row.name )( $event )"></textarea></td>
							<td v-else-if="row.kind === 'code'"><code>{{ row.value }}</code></td>
							<td v-else-if="row.kind === 'readonly'"><input :class="fieldClass( row )" :name="fieldName( row )" type="text" :id="row.name" :value="row.value" size="40" disabled /></td>
							<td v-else><input :class="fieldClass( row )" :name="fieldName( row )" type="text" :id="row.name" :value="values[ row.name ]" size="40" @input="set( row.name )( $event )" /></td>
						</tr>
						<tr v-if="quota">
							<th><label for="blog-upload-space-number">{{ quota.label }}</label></th>
							<td>
								<input type="number" step="1" min="0" style="width: 100px" name="option[blog_upload_space]" id="blog-upload-space-number" aria-describedby="blog-upload-space-desc" :value="typedQuota" @input="typedQuota = $event.target.value" />
								<span id="blog-upload-space-desc"><span class="screen-reader-text">{{ quota.unit }}</span> {{ quota.description }}</span>
							</td>
						</tr>
					</tbody>
					<LegacyHtml v-if="formHtml" tag="tbody" :html="formHtml" />
				</table>
				<PluginNote v-if="formHtml && formNote" :text="formNote" />
				<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="$__( 'Save Changes', 'default' )" :disabled="sending || ! request" /></p>
			</form>
		</div>
	`,
};
