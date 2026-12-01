import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { adminHref } from './dashboard-parts/links.js';
import { DieError, brokenText, failureText, formErrorsOf, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import PluginNote from './list-table-parts/plugin-note.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
// The fields the form posts, by id, and the field an error may name.
const FIELDS = [ 'username', 'email' ];

const decode = ( value ) => value.replace( /&#0?38;|&amp;/g, '&' );
const encode = ( value ) => value.replace( /&/g, '&amp;' ).replace( /"/g, '&quot;' );

/**
 * The links of WordPress's message markup, made addresses of the admin site: a path relative to
 * the admin (`network/user-edit.php?user_id=9&…`, as WordPress gives Edit user) becomes the admin
 * site's address of that page, on the site shown; an absolute http(s) URL stays; anything else is no
 * link (adminHref()). Only the `href` values of the markup WordPress kses'd change. Pure.
 *
 * @param {string} markup The message's markup.
 * @param {object} where  Location (`pathname`).
 * @return {string} The markup.
 */
export function rebaseLinks( markup, where ) {
	return text( markup ).replace( /\shref="([^"]*)"/g, ( match, href ) => ' href="' + encode( adminHref( decode( href ), where ) ) + '"' );
}

/** The form's values when it opens: empty, as classic. Pure. */
export const fieldsOf = () => ( { username: '', email: '' } );

/**
 * Default implementation of core/network-user-new: Add User of the network admin
 * (wp-admin/network/user-new.php) in its classic markup: the message (`#message`) or the errors
 * (`#message`, an error notice with a paragraph each), then the form (`#adduser`, `novalidate`, as
 * classic) with the required note and the table: the fields WordPress gives (Username,
 * `user[username]`, and Email, `user[email]`, each required) and the static text; what plugins print
 * on {@see 'network_user_new_form'} (kit/LegacyHtml, with its scripts) and the note that this screen
 * does not save their fields; and Add User (`#add-user`). No password and no role, as classic. The
 * body has the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data: the fields and their labels, the errors, the message
 * and its link, and where the write leads.
 *
 * - Add User posts the data's request with the typed `{ username, email }` and follows the answer
 *   (Add User again, with the message of the added user). A second submit while one is on its way
 *   sends nothing.
 * - The errors WordPress answers (classic shows them above the form) show together, as inline
 *   markup; the first field they name is focused and each named row marked `form-invalid` (the
 *   notice takes the focus when none is named); every typed value stays, where classic's re-rendered
 *   form is empty. Any other failure says WordPress's message in a focused page notice.
 * - New data (the page read again after the write) opens the form empty.
 *
 * The message is WordPress's markup through kit/InlineMarkup, its admin links made addresses of the
 * admin site (rebaseLinks()). `data.refusal` shows the classic screen's message instead of the form.
 */
export default {
	name: 'NetworkUserNew',
	components: { InlineMarkup, LegacyHtml, DieError, PluginNote },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { speak, failed, follow, where } = usePageActions( { pathname: '/wp-admin/network/user-new.php' } );

		const refusal = computed( () => object( props.data?.refusal ) );
		const request = computed( () => {
			const given = object( props.data?.request );
			return given && given.method === 'POST' && typeof given.route === 'string' && given.route !== '' ? given : null;
		} );
		const fieldList = computed( () => list( props.data?.fields ).filter( ( field ) => FIELDS.includes( field?.id ) ) );
		const message = computed( () => ( typeof props.data?.message?.markup === 'string' ? props.data.message : null ) );

		const fields = reactive( fieldsOf() );
		const errors = ref( [] );
		const invalid = ref( [] );
		const dismissed = ref( false );
		const errorsDismissed = ref( false );
		const sending = ref( false );
		const formEl = ref( null );
		const errorEl = ref( null );
		let generation = 0;

		/** Shows WordPress's errors (in place of the message) and focuses the first field they name, else the notice. */
		async function showErrors( given ) {
			errors.value = given;
			// Classic shows only the errors: the message of an earlier added user goes.
			dismissed.value = true;
			errorsDismissed.value = false;
			invalid.value = given.map( ( error ) => error.field ).filter( ( id, index, all ) => FIELDS.includes( id ) && all.indexOf( id ) === index );
			await nextTick();
			const target = invalid.value.length > 0 ? formEl.value?.querySelector?.( '#' + invalid.value[ 0 ] ) : errorEl.value;
			target?.focus?.();
		}

		function clearErrors() {
			errors.value = [];
			invalid.value = [];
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
				answer = await api.post( given.route, { username: text( fields.username ), email: text( fields.email ) } );
			} catch ( reason ) {
				if ( sent !== generation ) {
					return;
				}
				sending.value = false;
				const found = formErrorsOf( reason );
				if ( found.length === 0 ) {
					clearErrors();
					await failed( reason, 'Could not add the user:' );
					return;
				}
				console.warn( 'Could not add the user:', reason );
				speak( failureText( reason ) );
				await showErrors( found );
				return;
			}
			if ( sent !== generation ) {
				return;
			}
			sending.value = false;
			clearErrors();
			emit( 'saved', answer );
			await follow( answer );
		}

		watch( () => props.data, () => {
			generation++;
			sending.value = false;
			Object.assign( fields, fieldsOf() );
			clearErrors();
			dismissed.value = false;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, request, fieldList, message, fields, errors, dismissed, errorsDismissed, sending, formEl, errorEl, submit,
			failedText: computed( () => brokenText() ),
			messageMarkup: computed( () => ( message.value ? rebaseLinks( message.value.markup, where() ) : '' ) ),
			messageType: computed( () => ( /^[a-z]+$/.test( String( message.value?.type ?? '' ) ) ? message.value.type : 'success' ) ),
			requiredMessage: computed( () => text( props.data?.required?.message ) ),
			indicator: computed( () => text( props.data?.required?.indicator ) ),
			staticText: computed( () => text( props.data?.text ) ),
			buttonLabel: computed( () => text( props.data?.button ) ),
			formHtml: computed( () => ( typeof props.data?.formHtml === 'string' && props.data.formHtml !== '' ? props.data.formHtml : null ) ),
			formNote: computed( () => ( typeof props.data?.formNote === 'string' && props.data.formNote !== '' ? props.data.formNote : null ) ),
			rowClass: ( id ) => ( { 'form-invalid': invalid.value.includes( id ) } ),
			maxlength: ( field ) => ( Number.isInteger( field.maxlength ) && field.maxlength > 0 ? field.maxlength : null ),
			inputType: ( field ) => ( field.type === 'email' ? 'email' : 'text' ),
			setField: ( name ) => ( event ) => {
				fields[ name ] = text( event?.target?.value );
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-user-new-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-network-user-new-error" />
		<div v-else class="wp-admin-network-user-new">
			<div v-if="message && ! dismissed" :class="[ 'notice', 'notice-' + messageType, 'is-dismissible' ]" id="message"><p><InlineMarkup :html="messageMarkup" /></p><button type="button" class="notice-dismiss" @click="dismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<div v-if="errors.length > 0 && ! errorsDismissed" ref="errorEl" id="message" class="notice notice-error is-dismissible" tabindex="-1"><p v-for="( error, index ) in errors" :key="index + ':' + error.code"><InlineMarkup :html="error.message" /></p><button type="button" class="notice-dismiss" @click="errorsDismissed = true"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			<form ref="formEl" id="adduser" method="post" novalidate="novalidate" @submit.prevent="submit">
				<p><InlineMarkup :html="requiredMessage" spans /></p>
				<table class="form-table" role="presentation">
					<tr v-for="field in fieldList" :key="field.id" class="form-field form-required" :class="rowClass( field.id )">
						<th scope="row"><label :for="field.id">{{ field.label }} <InlineMarkup :html="indicator" spans /></label></th>
						<td>
							<input v-if="field.id === 'username'" :type="inputType( field )" class="regular-text" :name="field.name" :id="field.id" autocapitalize="none" autocorrect="off" :maxlength="maxlength( field )" required="required" :value="fields[ field.id ]" @input="setField( field.id )( $event )" />
							<input v-else :type="inputType( field )" class="regular-text" :name="field.name" :id="field.id" :maxlength="maxlength( field )" required="required" :value="fields[ field.id ]" @input="setField( field.id )( $event )" />
						</td>
					</tr>
					<tr class="form-field">
						<td colspan="2" class="td-full">{{ staticText }}</td>
					</tr>
				</table>
				<template v-if="formHtml">
					<LegacyHtml :html="formHtml" />
					<PluginNote v-if="formNote" :text="formNote" />
				</template>
				<p class="submit"><input type="submit" name="add-user" id="add-user" class="button button-primary" :value="buttonLabel" :disabled="sending || ! request" /></p>
			</form>
		</div>
	`,
};
