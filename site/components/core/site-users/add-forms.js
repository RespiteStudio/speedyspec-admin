import { computed, inject, onBeforeUnmount, reactive, ref, watch } from 'vue';
import api from '@wp-admin/api';

/*
 * Edit Site Users' Add Existing User and Add New User forms (`network/site-users.php:334-402`),
 * from the data WordPress gives (`addExisting`, `addNew`): which form shows, the site's roles and
 * its default role, the note. The Username field of Add Existing User suggests users as
 * user-suggest.js does, over `GET users/suggest` with the site's `site_id` (classic's
 * `current_site_id`), so that only users not on the site are offered.
 */

export const SUGGEST_ROUTE = 'wp-admin/v1/users/suggest';
// user-suggest.js's jQuery UI autocomplete: `delay: 500`, `minLength: 2`.
const DELAY = 500;
const MIN_LENGTH = 2;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The suggestions of an answer: each `{ label, value }`, text; anything else dropped. Pure. */
export const suggestionsOf = ( answer ) => list( answer ).filter( ( item ) => typeof item?.label === 'string' && typeof item?.value === 'string' );

/** The role options WordPress gives, each with a value. Pure. */
export const rolesOf = ( form ) => list( form?.roles ).filter( ( role ) => typeof role?.value === 'string' );

/** The role a form opens with: WordPress's default, else the first option (as a browser selects it). Pure. */
export function defaultRoleOf( form ) {
	const roles = rolesOf( form );
	const given = text( form?.defaultRole );
	return roles.some( ( role ) => role.value === given ) ? given : ( roles[ 0 ]?.value ?? '' );
}

/**
 * What a form posts, as the route reads it: Add Existing User `{ mode: 'existing', login, role }`
 * (classic's `newuser` and `new_role`), Add New User `{ mode: 'new', username, email, role }`
 * (`user[username]`, `user[email]`, `new_role`). Pure.
 *
 * @param {'existing'|'new'} mode   The form.
 * @param {object}           fields The form's values.
 * @return {object} The body of the request.
 */
export function addBody( mode, fields ) {
	if ( mode === 'new' ) {
		return { mode: 'new', username: text( fields?.username ), email: text( fields?.email ), role: text( fields?.role ) };
	}
	return { mode: 'existing', login: text( fields?.login ), role: text( fields?.role ) };
}

/**
 * The Username field of Add Existing User (`#newuser`, `newuser`, `regular-text wp-suggest-user`)
 * with user-suggest.js's suggestions when WordPress turns them on (`suggest.enabled`): typing two
 * characters or more asks `users/suggest` after `userSuggestDelay` ms (500, injectable: tests)
 * with `autocomplete_type` and `autocomplete_field` as WordPress gives them (`add`, `user_login`)
 * and `site_id`; only the newest answer shows, as a `ul.ui-autocomplete` list of the labels, as
 * text. A click, or Up/Down and Enter, puts the suggestion's value in the field; Escape or leaving
 * the field closes the list.
 */
const SuggestUser = {
	name: 'SiteUsersSuggestUser',
	props: {
		modelValue: { type: String, default: '' },
		suggest: { type: Object, default: null },
	},
	emits: [ 'update:modelValue' ],
	setup( props, { emit } ) {
		const delay = inject( 'userSuggestDelay', DELAY );
		const suggestions = ref( [] );
		const active = ref( -1 );
		let asked = 0;
		let timer = null;
		let gone = false;

		const enabled = computed( () => props.suggest?.enabled === true );
		const open = computed( () => suggestions.value.length > 0 );
		const optionId = ( index ) => 'newuser-suggestion-' + index;

		function close() {
			asked++;
			if ( timer !== null ) {
				clearTimeout( timer );
				timer = null;
			}
			suggestions.value = [];
			active.value = -1;
		}

		function ask( term ) {
			const mine = ++asked;
			const payload = { term, autocomplete_type: text( props.suggest?.type ), autocomplete_field: text( props.suggest?.field ) };
			if ( Number.isInteger( props.suggest?.siteId ) ) {
				payload.site_id = props.suggest.siteId;
			}
			api.get( SUGGEST_ROUTE, payload ).then( ( answer ) => {
				if ( ! gone && mine === asked ) {
					suggestions.value = suggestionsOf( answer );
					active.value = -1;
				}
			}, ( error ) => {
				console.warn( 'Could not suggest users:', error );
			} );
		}

		function onInput( event ) {
			const value = text( event?.target?.value );
			emit( 'update:modelValue', value );
			if ( ! enabled.value ) {
				return;
			}
			close();
			if ( value.length < MIN_LENGTH ) {
				return;
			}
			timer = setTimeout( () => {
				timer = null;
				ask( value );
			}, delay );
		}

		function choose( index ) {
			const item = suggestions.value[ index ];
			if ( item ) {
				emit( 'update:modelValue', item.value );
			}
			close();
		}

		function onKeydown( event ) {
			if ( ! open.value ) {
				return;
			}
			const count = suggestions.value.length;
			if ( event.key === 'ArrowDown' || event.key === 'ArrowUp' ) {
				event.preventDefault();
				// Positions 0 … count, where count is "none chosen", as jQuery UI's menu cycles.
				const step = event.key === 'ArrowDown' ? 1 : -1;
				const position = ( ( active.value < 0 ? count : active.value ) + step + count + 1 ) % ( count + 1 );
				active.value = position === count ? -1 : position;
			} else if ( event.key === 'Enter' && active.value >= 0 ) {
				event.preventDefault();
				choose( active.value );
			} else if ( event.key === 'Escape' ) {
				close();
			}
		}

		watch( () => props.suggest, close );
		onBeforeUnmount( () => {
			gone = true;
			close();
		} );

		return {
			enabled, suggestions, active, open, optionId, onInput, onKeydown, choose, close,
			activeId: computed( () => ( active.value >= 0 ? optionId( active.value ) : null ) ),
		};
	},
	template: `
		<input
			type="text"
			class="regular-text wp-suggest-user"
			:class="{ open }"
			name="newuser"
			id="newuser"
			autocomplete="off"
			:value="modelValue"
			:role="enabled ? 'combobox' : null"
			:aria-expanded="enabled ? String( open ) : null"
			:aria-controls="open ? 'newuser-suggestions' : null"
			:aria-activedescendant="activeId"
			@input="onInput"
			@keydown="onKeydown"
			@blur="close"
		/>
		<ul v-if="open" id="newuser-suggestions" class="ui-autocomplete ui-front ui-menu ui-widget ui-widget-content" role="listbox">
			<li
				v-for="( item, index ) in suggestions"
				:key="index"
				:id="optionId( index )"
				class="ui-menu-item"
				role="option"
				:aria-selected="String( index === active )"
				@mousedown.prevent
				@click="choose( index )"
			><div class="ui-menu-item-wrapper" :class="{ 'ui-state-active': index === active }">{{ item.label }}</div></li>
		</ul>
	`,
};

/** The form's values when it opens: empty fields and WordPress's default role. Pure. */
const fieldsOf = ( addExisting, addNew ) => ( {
	existing: { login: '', role: defaultRoleOf( addExisting ) },
	created: { username: '', email: '', role: defaultRoleOf( addNew ) },
} );

/**
 * The two add forms, in classic's markup: `h2#add-existing-user` and `form#adduser` (Username
 * `#newuser`, Role `#new_role_adduser`, Add User `#submit-add-existing-user`), then
 * `h2#add-new-user` and `form#add-new-user-form` (Username `#user_username`, Email `#user_email`,
 * Role `#new_role_newuser`, the note, Add User `#submit-add-user`); each only when WordPress gives
 * it. Emits `add( body )` with addBody()'s body; `sending` disables both buttons. New data (`addExisting`,
 * `addNew`) opens the forms again, empty, with the default roles; a failed add keeps the typed
 * values.
 */
export default {
	name: 'SiteUsersAddForms',
	components: { SuggestUser },
	props: {
		addExisting: { type: Object, default: null },
		addNew: { type: Object, default: null },
		sending: { type: Boolean, default: false },
	},
	emits: [ 'add' ],
	setup( props, { emit } ) {
		const fields = reactive( fieldsOf( props.addExisting, props.addNew ) );

		watch( () => [ props.addExisting, props.addNew ], () => {
			Object.assign( fields, fieldsOf( props.addExisting, props.addNew ) );
		} );

		return {
			fields,
			existingRoles: computed( () => rolesOf( props.addExisting ) ),
			newRoles: computed( () => rolesOf( props.addNew ) ),
			note: computed( () => text( props.addNew?.note ) ),
			submitExisting: () => emit( 'add', addBody( 'existing', fields.existing ) ),
			submitNew: () => emit( 'add', addBody( 'new', fields.created ) ),
		};
	},
	template: `
		<template v-if="addExisting">
			<h2 id="add-existing-user">{{ $__( 'Add Existing User', 'default' ) }}</h2>
			<form id="adduser" method="post" @submit.prevent="submitExisting">
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="newuser">{{ $__( 'Username', 'default' ) }}</label></th>
						<td><SuggestUser v-model="fields.existing.login" :suggest="addExisting.suggest ?? null" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="new_role_adduser">{{ $__( 'Role', 'default' ) }}</label></th>
						<td><select name="new_role" id="new_role_adduser" :value="fields.existing.role" @change="fields.existing.role = $event.target.value"><option v-for="role in existingRoles" :key="role.value" :value="role.value">{{ role.label }}</option></select></td>
					</tr>
				</table>
				<p class="submit"><input type="submit" name="add-user" id="submit-add-existing-user" class="button button-primary" :value="$__( 'Add User', 'default' )" :disabled="sending" /></p>
			</form>
		</template>
		<template v-if="addNew">
			<h2 id="add-new-user">{{ $__( 'Add New User', 'default' ) }}</h2>
			<form id="add-new-user-form" method="post" @submit.prevent="submitNew">
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="user_username">{{ $__( 'Username', 'default' ) }}</label></th>
						<td><input type="text" class="regular-text ltr" name="user[username]" id="user_username" :value="fields.created.username" @input="fields.created.username = $event.target.value" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="user_email">{{ $__( 'Email', 'default' ) }}</label></th>
						<td><input type="text" class="regular-text ltr" name="user[email]" id="user_email" :value="fields.created.email" @input="fields.created.email = $event.target.value" /></td>
					</tr>
					<tr>
						<th scope="row"><label for="new_role_newuser">{{ $__( 'Role', 'default' ) }}</label></th>
						<td><select name="new_role" id="new_role_newuser" :value="fields.created.role" @change="fields.created.role = $event.target.value"><option v-for="role in newRoles" :key="role.value" :value="role.value">{{ role.label }}</option></select></td>
					</tr>
					<tr class="form-field">
						<td colspan="2" class="td-full">{{ note }}</td>
					</tr>
				</table>
				<p class="submit"><input type="submit" name="add-user" id="submit-add-user" class="button button-primary" :value="$__( 'Add User', 'default' )" :disabled="sending" /></p>
			</form>
		</template>
	`,
};
