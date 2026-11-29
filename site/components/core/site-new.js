import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { adminHref } from './dashboard-parts/links.js';
import { DieError, brokenText, failureText, formErrorsOf, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import PluginNote from './list-table-parts/plugin-note.js';
import AdminEmail from './site-new/admin-email.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
// The fields an error may name (its `field`, the id of the field).
const FIELDS = [ 'site-address', 'site-title', 'site-language', 'admin-email' ];

const decode = ( value ) => value.replace( /&#0?38;|&amp;/g, '&' );
const encode = ( value ) => value.replace( /&/g, '&amp;' ).replace( /"/g, '&quot;' );

/**
 * The links of WordPress's message markup, made addresses of the admin site: a path relative to
 * the admin (`network/site-info.php?id=9`, as WordPress gives Edit Site) becomes the admin site's
 * address of that page, on the site shown; an absolute http(s) URL stays; anything else is no link
 * (adminHref()). Only the `href` values of the markup WordPress kses'd change. Pure.
 *
 * @param {string} markup The message's markup.
 * @param {object} where  Location (`pathname`).
 * @return {string} The markup.
 */
export function rebaseLinks( markup, where ) {
	return text( markup ).replace( /\shref="([^"]*)"/g, ( match, href ) => ' href="' + encode( adminHref( decode( href ), where ) ) + '"' );
}

/** The form's values when it opens: empty fields, the language WordPress selects. Pure. */
export const fieldsOf = ( data ) => ( {
	domain: '',
	title: '',
	email: '',
	language: text( data?.language?.selected ),
} );

/**
 * What the classic form posts, as the route reads it: `blog` with the address part, the title and
 * the email, and `language` (`WPLANG`) only when the select shows. Pure.
 *
 * @param {object} fields The form's values.
 * @param {object} data   The page's data (`language`).
 * @return {object} The body of the request.
 */
export function postedBody( fields, data ) {
	const body = { blog: { domain: text( fields.domain ), title: text( fields.title ), email: text( fields.email ) } };
	if ( object( data?.language ) ) {
		body.language = text( fields.language );
	}
	return body;
}

/**
 * Default implementation of core/site-new: Add Site (wp-admin/network/site-new.php) in its classic
 * markup: the message (`#message`), the required note, then the form (`novalidate`, as classic)
 * with the table: Site Address (URL) (`#site-address`, `blog[domain]`, with the network's domain
 * and path before it or its domain after it, and its description), Site Title (`#site-title`),
 * the Site Language (`#site-language`, `WPLANG`) WordPress offers, Admin Email (`#admin-email`,
 * site-new/admin-email.js) and its notes (`#site-admin-email`); what plugins print on
 * {@see 'network_site_new_form'} (kit/LegacyHtml, with its scripts) and the note that this screen
 * does not save their fields; and Add Site (`#add-site`). The body has the classes WordPress names
 * while it is shown.
 *
 * Everything WordPress decides comes as data: the address prefix or suffix, whether the language
 * select shows and its options, the suggestions, the errors, the message and where the write leads.
 *
 * - Add Site posts the data's request with the typed fields (postedBody()) and follows the answer
 *   (Add Site again, with the message of the added site). A second submit while one is on its way
 *   sends nothing.
 * - An error WordPress answers (classic wp_die()s it) shows in an error notice above the form, as
 *   inline markup (the reserved names keep their `code`); the field it names is focused and its
 *   row marked `form-invalid` (the notice takes the focus when it names none); every typed value
 *   stays. Any other failure says WordPress's message in a focused page notice.
 * - New data (the page read again after the write) opens the form empty.
 *
 * The message is WordPress's markup through kit/InlineMarkup, its admin links made addresses of the
 * admin site (rebaseLinks()). `data.refusal` shows the classic screen's message instead of the form.
 */
export default {
	name: 'SiteNew',
	components: { InlineMarkup, LegacyHtml, DieError, PluginNote, AdminEmail },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { speak, failed, follow, where } = usePageActions( { pathname: '/wp-admin/network/site-new.php' } );

		const refusal = computed( () => object( props.data?.refusal ) );
		const request = computed( () => {
			const given = object( props.data?.request );
			return given && given.method === 'POST' && typeof given.route === 'string' && given.route !== '' ? given : null;
		} );
		const address = computed( () => object( props.data?.address ) ?? {} );
		const language = computed( () => object( props.data?.language ) );
		const languageOptions = computed( () => list( language.value?.options ).filter( ( option ) => typeof option?.value === 'string' ) );
		const groups = computed( () => {
			const given = object( language.value?.groups );
			return given && typeof given.installed === 'string' && typeof given.available === 'string' ? given : null;
		} );
		const message = computed( () => ( typeof props.data?.message?.markup === 'string' ? props.data.message : null ) );

		const fields = reactive( fieldsOf( props.data ) );
		const errors = ref( [] );
		const invalid = ref( null );
		const dismissed = ref( false );
		const sending = ref( false );
		const formEl = ref( null );
		const errorEl = ref( null );
		let generation = 0;

		/** Shows WordPress's errors and focuses the field the first names, else the notice. */
		async function showErrors( given ) {
			errors.value = given;
			const field = given.map( ( error ) => error.field ).find( ( id ) => FIELDS.includes( id ) ) ?? null;
			invalid.value = field;
			await nextTick();
			const target = field ? formEl.value?.querySelector?.( '#' + field ) : errorEl.value;
			target?.focus?.();
		}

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
				if ( sent !== generation ) {
					return;
				}
				sending.value = false;
				const found = formErrorsOf( reason );
				if ( found.length === 0 ) {
					errors.value = [];
					invalid.value = null;
					await failed( reason, 'Could not add the site:' );
					return;
				}
				console.warn( 'Could not add the site:', reason );
				speak( failureText( reason ) );
				await showErrors( found );
				return;
			}
			if ( sent !== generation ) {
				return;
			}
			sending.value = false;
			errors.value = [];
			invalid.value = null;
			emit( 'saved', answer );
			await follow( answer );
		}

		watch( () => props.data, () => {
			generation++;
			sending.value = false;
			Object.assign( fields, fieldsOf( props.data ) );
			errors.value = [];
			invalid.value = null;
			dismissed.value = false;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, request, address, language, languageOptions, groups, message, fields, errors, invalid,
			dismissed, sending, formEl, errorEl, submit,
			failedText: computed( () => brokenText() ),
			messageMarkup: computed( () => ( message.value ? rebaseLinks( message.value.markup, where() ) : '' ) ),
			messageType: computed( () => ( /^[a-z]+$/.test( String( message.value?.type ?? '' ) ) ? message.value.type : 'success' ) ),
			requiredMessage: computed( () => text( props.data?.required?.message ) ),
			indicator: computed( () => text( props.data?.required?.indicator ) ),
			notes: computed( () => list( props.data?.emailNotes ).filter( ( note ) => typeof note === 'string' ) ),
			formHtml: computed( () => ( typeof props.data?.formHtml === 'string' && props.data.formHtml !== '' ? props.data.formHtml : null ) ),
			formNote: computed( () => ( typeof props.data?.formNote === 'string' && props.data.formNote !== '' ? props.data.formNote : null ) ),
			grouped: ( installed ) => languageOptions.value.filter( ( option ) => ( option.installed === true ) === installed ),
			rowClass: ( id ) => ( { 'form-invalid': invalid.value === id } ),
			setField: ( name ) => ( event ) => {
				fields[ name ] = text( event?.target?.value );
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-site-new-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-site-new-error" />
		<div v-else class="wp-admin-site-new">
			<div v-if="errors.length > 0" ref="errorEl" class="notice notice-error" tabindex="-1"><p v-for="( error, index ) in errors" :key="index + ':' + error.code"><InlineMarkup :html="error.message" /></p></div>
			<div v-if="message && ! dismissed" :class="[ 'notice', 'notice-' + messageType, 'is-dismissible' ]" id="message"><p><InlineMarkup :html="messageMarkup" /></p><button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<p><InlineMarkup :html="requiredMessage" spans /></p>
			<form ref="formEl" method="post" enctype="multipart/form-data" novalidate="novalidate" @submit.prevent="submit">
				<table class="form-table" role="presentation">
					<tr class="form-field form-required" :class="rowClass( 'site-address' )">
						<th scope="row"><label for="site-address">{{ $__( 'Site Address (URL)', 'default' ) }} <InlineMarkup :html="indicator" spans /></label></th>
						<td>
							<span class="code"><template v-if="address.suffix"><input name="blog[domain]" type="text" class="regular-text code" id="site-address" aria-describedby="site-address-desc" autocapitalize="none" autocorrect="off" required :value="fields.domain" @input="setField( 'domain' )( $event )" /><code class="no-break">{{ address.suffix }}</code></template><template v-else><code class="no-break">{{ address.prefix ?? '' }}</code><input name="blog[domain]" type="text" class="regular-text code" id="site-address" aria-describedby="site-address-desc" autocapitalize="none" autocorrect="off" required :value="fields.domain" @input="setField( 'domain' )( $event )" /></template></span>
							<p class="description" id="site-address-desc">{{ address.description ?? '' }}</p>
						</td>
					</tr>
					<tr class="form-field form-required" :class="rowClass( 'site-title' )">
						<th scope="row"><label for="site-title">{{ $__( 'Site Title', 'default' ) }} <InlineMarkup :html="indicator" spans /></label></th>
						<td><input name="blog[title]" type="text" class="regular-text" id="site-title" required :value="fields.title" @input="setField( 'title' )( $event )" /></td>
					</tr>
					<tr v-if="language" class="form-field form-required" :class="rowClass( 'site-language' )">
						<th scope="row"><label for="site-language">{{ $__( 'Site Language', 'default' ) }}<span class="dashicons dashicons-translation" aria-hidden="true"></span></label></th>
						<td>
							<select name="WPLANG" id="site-language" :value="fields.language" @change="setField( 'language' )( $event )">
								<template v-if="groups">
									<optgroup :label="groups.installed">
										<option v-for="option in grouped( true )" :key="option.value" :value="option.value" data-installed="1">{{ option.label }}</option>
									</optgroup>
									<optgroup :label="groups.available">
										<option v-for="option in grouped( false )" :key="option.value" :value="option.value">{{ option.label }}</option>
									</optgroup>
								</template>
								<template v-else>
									<option v-for="option in languageOptions" :key="option.value" :value="option.value" :data-installed="option.installed === true ? '1' : null">{{ option.label }}</option>
								</template>
							</select>
						</td>
					</tr>
					<tr class="form-field form-required" :class="rowClass( 'admin-email' )">
						<th scope="row"><label for="admin-email">{{ $__( 'Admin Email', 'default' ) }} <InlineMarkup :html="indicator" spans /></label></th>
						<td><AdminEmail v-model="fields.email" :suggest="data.suggest ?? null" /></td>
					</tr>
					<tr class="form-field">
						<td colspan="2" class="td-full"><p id="site-admin-email"><template v-for="( note, index ) in notes" :key="index"><br v-if="index > 0" />{{ note }}</template></p></td>
					</tr>
				</table>
				<template v-if="formHtml">
					<LegacyHtml :html="formHtml" />
					<PluginNote v-if="formNote" :text="formNote" />
				</template>
				<p class="submit"><input type="submit" name="add-site" id="add-site" class="button button-primary" :value="$__( 'Add Site', 'default' )" :disabled="sending || ! request" /></p>
			</form>
		</div>
	`,
};
