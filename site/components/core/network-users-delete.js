import { computed, onBeforeUnmount, ref, watch } from 'vue';
import api from '@wp-admin/api';
import LegacyHtml from '../../kit/LegacyHtml.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import Format from './dashboard-parts/format.js';
import { DieError, brokenText, queryRoute, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import PluginNote from './list-table-parts/plugin-note.js';
import { chooseMode, chooseUser, choiceOf, deletionBody } from './network-users-delete/form-state.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The request of the data when it can be sent: a `DELETE` with a route. Pure. */
export const sendable = ( request ) => ( request && typeof request.route === 'string' && request.route !== '' && request.method === 'DELETE' ? request : null );

/** A site's home URL as a link: an http(s) address only, else none. Pure. */
export const siteHref = ( url ) => ( typeof url === 'string' && /^https?:\/\//i.test( url.trim() ) && ! /[\u0000-\u001f\u007f]/.test( url ) ? url.trim() : null );

/**
 * Default implementation of core/network-users-delete: the delete confirmation of the network
 * Users list (wp-admin/network/users.php `deleteuser`, confirm_delete_users()) in its classic
 * markup: the intro, `form.delete-and-reassign-users-form` with `table.form-table`, a row per
 * user (the login; for a user with sites the fieldset with its legend and, for each site listed,
 * its "Site:" line and either "This user does not have any content." or a fieldset with the two
 * required radios `delete[{site}][{user}]` and `select#reassign_user_{site}_{user}`; for a user
 * without sites "User has no sites or content and will be deleted."), what plugins print on
 * {@see 'delete_user_form'} with the note that this screen does not save their fields, the outro
 * and Confirm Deletion (`#confirm-users-deletion`). The heading is the page host's.
 *
 * WordPress decides who is listed, on which sites, the content, whom it may go to and where the
 * confirmation leads. The page keeps the choices (choosing a user checks Attribute and "Select a
 * user" unchecks it, as common.js does), sends the data's DELETE with the body classic's form
 * posts (network-users-delete/form-state.js) in its query (page-chrome.js queryRoute()), and
 * follows the answer. The browser checks the required radios before the form submits. A failed request is WordPress's message in a page
 * notice that takes the focus, and the choices are kept. Logins and site names are text; the
 * legends and the refusal are inline markup (kit/InlineMarkup).
 */
export default {
	name: 'NetworkUsersDelete',
	components: { LegacyHtml, InlineMarkup, Format, DieError, PluginNote },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { failed, follow } = usePageActions( { pathname: '/wp-admin/network/users.php' } );

		const refusal = computed( () => object( props.data?.refusal ) );
		const request = computed( () => sendable( object( props.data?.request ) ) );
		const texts = computed( () => object( props.data?.texts ) ?? {} );
		const users = computed( () => list( props.data?.users ).filter( ( user ) => user && Number.isInteger( user.id ) ) );
		const choices = ref( {} );
		const sending = ref( false );
		let generation = 0;

		async function confirm() {
			const given = request.value;
			if ( sending.value || ! given ) {
				return;
			}
			const sent = generation;
			sending.value = true;
			let answer;
			try {
				answer = await api.del( queryRoute( given.route, deletionBody( props.data, choices.value ) ) );
			} catch ( error ) {
				if ( sent === generation ) {
					sending.value = false;
					await failed( error, 'Could not delete the users:' );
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
			choices.value = {};
			sending.value = false;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, request, texts, users, sending, confirm, text, siteHref,
			failedText: computed( () => brokenText() ),
			refusalMarkup: computed( () => ( typeof refusal.value?.markup === 'string' ? refusal.value.markup : null ) ),
			formHtml: computed( () => ( typeof props.data?.formHtml === 'string' && props.data.formHtml !== '' ? props.data.formHtml : null ) ),
			sitesOf: ( user ) => list( user.sites ).filter( ( site ) => site && Number.isInteger( site.id ) ),
			reassignOf: ( site ) => list( site.reassign ).filter( ( option ) => option && Number.isInteger( option.id ) ),
			mode: ( site, user ) => choiceOf( choices.value, site.id, user.id ).mode,
			reassign: ( site, user ) => choiceOf( choices.value, site.id, user.id ).reassign,
			setMode: ( site, user, mode ) => {
				choices.value = chooseMode( choices.value, site.id, user.id, mode );
			},
			setUser: ( site, user, value ) => {
				choices.value = chooseUser( choices.value, site.id, user.id, value );
			},
			key: ( site, user ) => site.id + '_' + user.id,
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-users-delete-failed">{{ failedText }}</p>
		<div v-else-if="refusal" class="wp-admin-network-users-delete-error"><p><InlineMarkup v-if="refusalMarkup" :html="refusalMarkup" /><template v-else>{{ text( refusal.message ) }}</template></p></div>
		<div v-else class="wp-admin-network-users-delete">
			<p>{{ text( data.intro ) }}</p>
			<form method="post" class="delete-and-reassign-users-form" @submit.prevent="confirm">
				<table class="form-table" role="presentation">
					<tr v-for="user in users" :key="user.id">
						<th scope="row">{{ text( user.login ) }}</th>
						<td v-if="user.noSites === true"><p>{{ text( texts.noSites ) }}</p></td>
						<td v-else><fieldset><legend><InlineMarkup :html="text( user.legend )" /></legend>
							<template v-for="site in sitesOf( user )" :key="site.id">
								<template v-if="site.hasContent !== true">
									<p><Format :text="text( texts.site )"><template #arg1><a :href="siteHref( site.url )">{{ text( site.name ) }}</a></template></Format></p>
									<p>{{ text( texts.noContent ) }}</p>
								</template>
								<fieldset v-else>
									<legend><Format :text="text( texts.site )"><template #arg1><a :href="siteHref( site.url )">{{ text( site.name ) }}</a></template></Format></legend>
									<ul>
										<li>
											<input type="radio" :id="'delete_option_' + key( site, user )" :name="'delete[' + site.id + '][' + user.id + ']'" value="delete" required :checked="mode( site, user ) === 'delete'" @change="setMode( site, user, 'delete' )" />
											<label :for="'delete_option_' + key( site, user )">{{ text( texts.delete ) }}</label>
										</li>
										<li>
											<input type="radio" :id="'reassign_option_' + key( site, user )" :name="'delete[' + site.id + '][' + user.id + ']'" value="reassign" required :checked="mode( site, user ) === 'reassign'" @change="setMode( site, user, 'reassign' )" />
											<label :for="'reassign_option_' + key( site, user )">{{ text( texts.reassign ) }}</label>
											{{ ' ' }}<label :for="'reassign_user_' + key( site, user )" class="screen-reader-text">{{ text( texts.reassignUser ) }}</label>
											<select :name="'blog[' + user.id + '][' + site.id + ']'" :id="'reassign_user_' + key( site, user )" :value="reassign( site, user )" @change="setUser( site, user, $event.target.value )">
												<option value="-1">{{ text( texts.selectUser ) }}</option>
												<option v-for="option in reassignOf( site )" :key="option.id" :value="String( option.id )">{{ text( option.label ) }}</option>
											</select>
										</li>
									</ul>
								</fieldset>
							</template>
						</fieldset></td>
					</tr>
				</table>
				<template v-if="formHtml">
					<LegacyHtml :html="formHtml" />
					<PluginNote />
				</template>
				<p>{{ text( data.outro ) }}</p>
				<input type="submit" name="submit" id="confirm-users-deletion" class="button button-primary" :value="text( data.button )" :disabled="sending || ! request" />
			</form>
		</div>
	`,
};
