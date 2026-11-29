import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';
import Contracted from '../../runtime/Contracted.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { DieError, brokenText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import PluginNote from './list-table-parts/plugin-note.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** The attributes WordPress gives, each with a name. Pure. */
export const attributesOf = ( data ) => list( data?.attributes ).filter( ( attribute ) => typeof attribute?.name === 'string' && attribute.name !== '' );

/** The form's values when it opens: the address, the dates and the checkboxes as stored. Pure. */
export function fieldsOf( data ) {
	const checked = {};
	for ( const attribute of attributesOf( data ) ) {
		checked[ attribute.name ] = attribute.checked === true;
	}
	return { url: text( data?.url?.value ), registered: text( data?.registered ), lastUpdated: text( data?.lastUpdated ), checked };
}

/**
 * What the classic form posts, as the route reads it: `blog` with the address (only when it is
 * editable: the main site posts none), the dates, and each checked checkbox that is not disabled,
 * as `'1'` (a disabled checkbox is not posted; WordPress keeps its value). Pure.
 *
 * @param {object} fields The form's values.
 * @param {object} data   The page's data (`url`, `attributes`).
 * @return {{blog: object}} The body of the request.
 */
export function postedBody( fields, data ) {
	const blog = {};
	if ( data?.url?.editable === true ) {
		blog.url = text( fields.url );
	}
	blog.registered = text( fields.registered );
	blog.last_updated = text( fields.lastUpdated );
	for ( const attribute of attributesOf( data ) ) {
		if ( attribute.disabled !== true && fields.checked?.[ attribute.name ] === true ) {
			blog[ attribute.name ] = '1';
		}
	}
	return { blog };
}

/**
 * Default implementation of core/site-info: Edit Site's Info tab (wp-admin/network/site-info.php)
 * in its classic markup: the tab strip (core/site-edit-nav), the message (`#message`), then the
 * form with its table: Site Address (URL) (`#url`, `blog[url]`; the main site's in a `code`),
 * Registered (`#blog_registered`), Last Updated (`#blog_last_updated`), the Attributes fieldset
 * with the checkboxes WordPress gives (disabled where it says); what plugins print on
 * {@see 'network_site_info_form'} (kit/LegacyHtml, with its scripts) and the note that this screen
 * does not save their fields; and Save Changes (`#submit`). The heading is the page host's.
 *
 * - Save Changes posts the data's request with the form's fields (postedBody()) and follows the
 *   answer (the tab again, with its message). A second submit while one is on its way sends
 *   nothing.
 * - A failed save says WordPress's message in a focused page notice; the typed values stay.
 * - New data (the page read again) opens the form with the stored values.
 *
 * `data.refusal` shows the classic screen's message instead of the form.
 */
export default {
	name: 'SiteInfo',
	components: { Contracted, LegacyHtml, DieError, PluginNote },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { failed, follow } = usePageActions( { pathname: '/wp-admin/network/site-info.php' } );

		const refusal = computed( () => object( props.data?.refusal ) );
		const request = computed( () => {
			const given = object( props.data?.request );
			return given && given.method === 'POST' && typeof given.route === 'string' && given.route !== '' ? given : null;
		} );
		const fields = reactive( fieldsOf( props.data ) );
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
				answer = await api.post( given.route, postedBody( fields, props.data ) );
			} catch ( reason ) {
				if ( sent === generation ) {
					sending.value = false;
					await failed( reason, 'Could not save the site info:' );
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
			Object.assign( fields, fieldsOf( props.data ) );
			dismissed.value = false;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, request, fields, dismissed, sending, submit,
			failedText: computed( () => brokenText() ),
			nav: computed( () => object( props.data?.nav ) ),
			message: computed( () => ( typeof props.data?.message?.text === 'string' && props.data.message.text !== '' ? props.data.message : null ) ),
			editable: computed( () => props.data?.url?.editable === true ),
			address: computed( () => text( props.data?.url?.value ) ),
			attributes: computed( () => attributesOf( props.data ) ),
			formHtml: computed( () => ( typeof props.data?.formHtml === 'string' && props.data.formHtml !== '' ? props.data.formHtml : null ) ),
			formNote: computed( () => ( typeof props.data?.formNote === 'string' && props.data.formNote !== '' ? props.data.formNote : null ) ),
			set: ( name ) => ( event ) => {
				fields[ name ] = text( event?.target?.value );
			},
			check: ( name ) => ( event ) => {
				fields.checked[ name ] = event?.target?.checked === true;
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-info-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-site-info-error" />
		<div v-else class="wp-admin-site-info">
			<Contracted v-if="nav" id="core/site-edit-nav" :nav="nav" />
			<div v-if="message && ! dismissed" class="notice notice-success is-dismissible" id="message"><p>{{ message.text }}</p><button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<form method="post" @submit.prevent="submit">
				<table class="form-table" role="presentation">
					<tr v-if="! editable" class="form-field">
						<th scope="row">{{ $__( 'Site Address (URL)', 'default' ) }}</th>
						<td><code>{{ address }}</code></td>
					</tr>
					<tr v-else class="form-field form-required">
						<th scope="row"><label for="url">{{ $__( 'Site Address (URL)', 'default' ) }}</label></th>
						<td><input name="blog[url]" type="url" id="url" :value="fields.url" @input="set( 'url' )( $event )" /></td>
					</tr>
					<tr class="form-field">
						<th scope="row"><label for="blog_registered">{{ $_x( 'Registered', 'site', 'default' ) }}</label></th>
						<td><input name="blog[registered]" type="text" id="blog_registered" :value="fields.registered" @input="set( 'registered' )( $event )" /></td>
					</tr>
					<tr class="form-field">
						<th scope="row"><label for="blog_last_updated">{{ $__( 'Last Updated', 'default' ) }}</label></th>
						<td><input name="blog[last_updated]" type="text" id="blog_last_updated" :value="fields.lastUpdated" @input="set( 'lastUpdated' )( $event )" /></td>
					</tr>
					<tr>
						<th scope="row">{{ $__( 'Attributes', 'default' ) }}</th>
						<td>
							<fieldset>
								<legend class="screen-reader-text">{{ $__( 'Attributes', 'default' ) }}</legend>
								<template v-for="attribute in attributes" :key="attribute.name"><label><input type="checkbox" :name="'blog[' + attribute.name + ']'" value="1" :checked="fields.checked[ attribute.name ] === true" :disabled="attribute.disabled === true" @change="check( attribute.name )( $event )" /> {{ attribute.label }}</label><br /></template>
							</fieldset>
						</td>
					</tr>
				</table>
				<template v-if="formHtml">
					<LegacyHtml :html="formHtml" />
					<PluginNote v-if="formNote" :text="formNote" />
				</template>
				<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="$__( 'Save Changes', 'default' )" :disabled="sending || ! request" /></p>
			</form>
		</div>
	`,
};
