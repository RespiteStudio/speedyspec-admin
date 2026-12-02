import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import api from '@wp-admin/api';

export const SUGGEST_ROUTE = 'wp-admin/v1/users/suggest';
// user-suggest.js's jQuery UI autocomplete: `delay: 500`, `minLength: 2`.
const DELAY = 500;
const MIN_LENGTH = 2;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The suggestions of an answer: each `{ label, value }`, text; anything else dropped. Pure. */
export const suggestionsOf = ( answer ) => list( answer ).filter( ( item ) => typeof item?.label === 'string' && typeof item?.value === 'string' );

/**
 * The Admin Email field of Add Site (`#admin-email`, `blog[email]`, of type email) with the
 * suggestions of user-suggest.js when WordPress turns them on (`suggest.enabled`): typing two
 * characters or more asks `users/suggest` after `userSuggestDelay` ms (500, injectable: tests) with
 * the field's `data-autocomplete-type` and `data-autocomplete-field` as WordPress gives them
 * (`search`, `user_email`) and no site, as classic names none (the main site's users); only the
 * newest answer shows, as a `ul.ui-autocomplete` list of the labels, as text. A click, or Up/Down
 * and Enter, puts the suggestion's value in the field; Escape or leaving the field closes the list.
 *
 * `modelValue` is the field's value; `update:modelValue` gives each change.
 */
export default {
	name: 'SiteNewAdminEmail',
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
		const optionId = ( index ) => 'admin-email-suggestion-' + index;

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
			name="blog[email]"
			type="email"
			class="regular-text wp-suggest-user"
			:class="{ open }"
			id="admin-email"
			:data-autocomplete-type="suggest?.type ?? null"
			:data-autocomplete-field="suggest?.field ?? null"
			aria-describedby="site-admin-email"
			required
			autocomplete="off"
			:value="modelValue"
			:role="enabled ? 'combobox' : null"
			:aria-expanded="enabled ? String( open ) : null"
			:aria-controls="open ? 'admin-email-suggestions' : null"
			:aria-activedescendant="activeId"
			@input="onInput"
			@keydown="onKeydown"
			@blur="close"
		/>
		<ul v-if="open" id="admin-email-suggestions" class="ui-autocomplete ui-front ui-menu ui-widget ui-widget-content" role="listbox">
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
