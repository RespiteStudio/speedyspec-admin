import { computed, nextTick, ref } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import Spinner from '../../kit/Spinner.js';
import { DieError, brokenText, failureText, usePageChrome } from './list-table-parts/page-chrome.js';
import PluginNote from './list-table-parts/plugin-note.js';
import { useSettingsForm } from './settings-form/use-settings-form.js';
import {
	CONTROL_IDS, FIELDS, KEEP_INPUT, around, checkboxValue, checkedMenus, classicFields, descriptionId, labelled, markupOf, menuItemsOf, sectionsOf, settingsOf, withMenu,
} from './network-settings/fields.js';
import NetworkSettingsLanguage, { installs } from './network-settings/language.js';
import NetworkSettingsNotice from './network-settings/admin-email.js';

const ROUTE = 'wp-admin/v1/';
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const given = ( value ) => ( typeof value === 'string' && value !== '' ? value : null );

/**
 * Default implementation of core/network-settings: Network Settings of the network admin
 * (wp-admin/network/settings.php) in its classic markup: the messages (`#message` for "Settings
 * saved.", "Network admin email updated.", the pending change of the address with "Cancel
 * request"), then the form (`novalidate`) with one heading (its classic id) and table per section
 * WordPress gives (Operational, Registration, New Site, Upload, and Language and Menu when classic
 * shows them), each row's control with classic's name, id, classes and description; what plugins
 * print on {@see 'wpmu_options'} after the Menu section (kit/LegacyHtml, with its scripts), with
 * the note above it that this screen does not save those fields; and Save Changes. The body has
 * the classes WordPress names while it is shown.
 *
 * Everything WordPress decides comes as data: the sections and rows, every value, label, text,
 * choice and notice, which languages are installed, and both routes. The form is the shared
 * settings form (settings-form/use-settings-form.js), reading the rows' values from the sections
 * (network-settings/fields.js settingsOf()):
 *
 * - Save Changes posts every field shown to the data's `saveRoute` (it carries `context=network`),
 *   as classic posts the whole form (F2): checkboxes as booleans, the menus as an object of the
 *   checked ones (`{}` when none is). The answer's settings are shown with its notice ("Settings
 *   saved."); a failed answer says WordPress's message and the typed values stay.
 * - While the save runs, the language spinner shows when the chosen language is not installed
 *   (network_settings_add_js()).
 * - "Cancel request" deletes the data's `cancelRoute` and shows the fresh pending state; the typed
 *   values stay, and focus moves to the address field (the focused button is gone). A failed
 *   cancel says WordPress's message, and the pending notice stays.
 * - Dismiss removes a notice; focus moves to the address field from the row's notice, else to
 *   the page's heading.
 *
 * Values are text in the controls; notices and descriptions are WordPress's inline markup.
 * `data.refusal` shows the classic screen's message instead of the form.
 */
export default {
	name: 'NetworkSettings',
	components: { InlineMarkup, LegacyHtml, Spinner, DieError, PluginNote, NetworkSettingsLanguage, NetworkSettingsNotice },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const refusal = computed( () => object( props.data?.refusal ) );

		const form = useSettingsForm( {
			data: () => props.data,
			settingsOf,
			route: ROUTE + text( props.data?.saveRoute ),
			fields: FIELDS,
			keepInput: KEEP_INPUT,
			controlIds: CONTROL_IDS,
			classicFields,
			onSaved: ( next ) => emit( 'saved', next ),
		} );
		const { settings, values, saving, show, addNotice } = form;

		const cancelling = ref( false );
		const sections = computed( () => sectionsOf( settings.value ) );
		const messages = computed( () => ( Array.isArray( settings.value.messages ) ? settings.value.messages.filter( ( message ) => typeof message?.markup === 'string' ) : [] ) );
		const language = computed( () => object( settings.value.language ) );
		const installing = computed( () => saving.value && installs( language.value, values.WPLANG ) );

		// A cancel (classic loads a new page) and Dismiss remove the notice in place, with its focused
		// button: focus moves on, to the address field or the page's heading.
		async function focusAfter( target ) {
			await nextTick();
			const field = globalThis.document?.getElementById?.( CONTROL_IDS.new_admin_email );
			const heading = globalThis.document?.querySelector?.( '#wp-admin-page > h1' );
			( target === 'field' ? field ?? heading : heading ?? field )?.focus?.();
		}

		async function cancelPending() {
			const route = given( settings.value.cancelRoute );
			if ( cancelling.value || ! route ) {
				return;
			}
			cancelling.value = true;
			try {
				const next = await api.del( ROUTE + route );
				const input = { ...values };
				show( next );
				Object.assign( values, input );
				focusAfter( 'field' );
			} catch ( reason ) {
				console.warn( 'Could not cancel the pending network admin email:', reason );
				addNotice( { type: 'error', message: failureText( reason ) } );
			} finally {
				cancelling.value = false;
			}
		}

		const set = ( name, value ) => form.setValue( name, value );

		return {
			...form, pageFailed, refusal, sections, messages, language, installing, cancelling, cancelPending,
			dismissed: ( inline ) => focusAfter( inline ? 'field' : 'heading' ),
			failedText: computed( () => brokenText() ),
			registrationNote: computed( () => given( settings.value.registrationNote ) ),
			pluginFieldsHtml: computed( () => given( settings.value.pluginFieldsHtml ) ),
			pluginFieldsNote: computed( () => given( settings.value.pluginFieldsNote ) ),
			cancelLabel: computed( () => text( settings.value.cancelLabel ) ),
			canSave: computed( () => given( props.data?.saveRoute ) !== null ),
			menuItems: computed( () => menuItemsOf( settings.value ) ),
			around, checkboxValue, labelled, markupOf,
			descId: ( field ) => ( given( field.description ) ? descriptionId( field ) : null ),
			describedBy: ( field ) => form.aria( field.name, given( field.description ) ? descriptionId( field ) : null )[ 'aria-describedby' ],
			setText: ( name ) => ( event ) => set( name, text( event?.target?.value ) ),
			setChecked: ( name ) => ( event ) => set( name, event?.target?.checked === true ),
			setMenu: ( key ) => ( event ) => set( 'menu_items', withMenu( values.menu_items, key, event?.target?.checked === true ) ),
			menuChecked: ( key ) => checkedMenus( values.menu_items ).includes( key ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-settings-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-network-settings-error" />
		<div v-else class="wp-admin-network-settings">
			<NetworkSettingsNotice v-for="( message, index ) in messages" :key="index + ':' + message.markup" :notice="message" :cancel-label="cancelLabel" :cancelling="cancelling" @cancel="cancelPending" @dismissed="dismissed( false )" />
			<form ref="form" method="post" novalidate="novalidate" @submit.prevent="save">
				<template v-for="section in sections" :key="section.id">
					<h2 :id="section.id">{{ section.title }}</h2>
					<table v-if="section.id === 'wp-settings-section-menu-settings'" id="menu" class="form-table">
						<tr v-for="field in section.fields" :key="field.name">
							<th scope="row">{{ field.label }}</th>
							<td>
								<fieldset><legend class="screen-reader-text">{{ field.label }}</legend><template v-for="item in menuItems" :key="item.key"><label><input type="checkbox" :name="'menu_items[' + item.key + ']'" value="1" :checked="menuChecked( item.key )" @change="setMenu( item.key )( $event )" /> {{ item.label }}</label><br /></template></fieldset>
							</td>
						</tr>
					</table>
					<table v-else class="form-table" role="presentation">
						<tr v-for="field in section.fields" :key="field.name" :id="field.name === 'add_new_users' ? 'addnewusers' : null" :class="{ 'has-error': errors[ field.name ] }">
							<th v-if="field.type === 'language'"><label for="WPLANG">{{ field.label }}<span class="dashicons dashicons-translation" aria-hidden="true"></span></label></th>
							<th v-else-if="labelled( field )" scope="row"><label :for="field.id">{{ field.label }}</label></th>
							<th v-else scope="row">{{ field.label }}</th>
							<td>
								<fieldset v-if="field.type === 'radio'">
									<legend class="screen-reader-text">{{ field.label }}</legend>
									<template v-for="( option, index ) in field.options ?? []" :key="option.value"><br v-if="index > 0" /><label><input :name="field.name" type="radio" :id="field.id + ( index + 1 )" :value="option.value" :checked="values[ field.name ] === option.value" @change="setText( field.name )( $event )" /> {{ option.label }}</label></template>
									<p v-if="registrationNote" class="description"><InlineMarkup :html="registrationNote" /></p>
								</fieldset>
								<template v-else-if="field.type === 'checkbox' && field.input">
									<label><input type="checkbox" :id="field.id" :name="field.name" :value="checkboxValue( field )" :checked="values[ field.name ]" @change="setChecked( field.name )( $event )" /> {{ around( field.text ).before }}</label><label><input :name="field.input.name" type="number" :min="field.input.min" v-bind="markupOf( field.input )" :id="field.input.id" :aria-describedby="describedBy( field.input )" :value="values[ field.input.name ]" @input="setText( field.input.name )( $event )" />{{ around( field.text ).after }}</label><br />
									<p v-if="descId( field.input )" :class="field.input.descriptionHidden ? 'screen-reader-text' : 'description'" :id="descId( field.input )"><InlineMarkup :html="field.input.description" /></p>
									<p v-if="errors[ field.input.name ]" :id="field.input.name + '-error'" class="wp-admin-field-error">{{ errors[ field.input.name ] }}</p>
								</template>
								<label v-else-if="field.type === 'checkbox'"><input :name="field.name" type="checkbox" :id="field.id" :value="checkboxValue( field )" :checked="values[ field.name ]" @change="setChecked( field.name )( $event )" /> {{ field.text }}</label>
								<NetworkSettingsLanguage v-else-if="field.type === 'language' && language" :language="language" :model-value="values.WPLANG ?? ''" :described-by="describedBy( field )" @update:model-value="setText( 'WPLANG' )( { target: { value: $event } } )" />
								<textarea v-else-if="field.type === 'textarea'" :name="field.name" :id="field.id" :aria-describedby="describedBy( field )" v-bind="markupOf( field )" :value="values[ field.name ]" @input="setText( field.name )( $event )"></textarea>
								<template v-else-if="field.type === 'number'">{{ around( field.text ).before }}<input :name="field.name" type="number" :min="field.min" v-bind="markupOf( field )" :id="field.id" :aria-describedby="describedBy( field )" :value="values[ field.name ]" @input="setText( field.name )( $event )" />{{ around( field.text ).after }}</template>
								<input v-else :name="field.name" :type="[ 'email', 'url' ].includes( field.type ) ? field.type : 'text'" :id="field.id" :aria-describedby="describedBy( field )" v-bind="markupOf( field )" :value="values[ field.name ]" @input="setText( field.name )( $event )" />
								<p v-if="descId( field ) && ! ( field.type === 'checkbox' && field.input )" :class="field.descriptionHidden ? 'screen-reader-text' : 'description'" :id="descId( field )"><InlineMarkup :html="field.description" /></p>
								<NetworkSettingsNotice v-if="field.notice && typeof field.notice.markup === 'string'" :notice="field.notice" :cancel-label="cancelLabel" :cancelling="cancelling" inline @cancel="cancelPending" @dismissed="dismissed( true )" />
								<p v-if="errors[ field.name ]" :id="field.name + '-error'" class="wp-admin-field-error">{{ errors[ field.name ] }}</p>
							</td>
						</tr>
					</table>
				</template>
				<template v-if="pluginFieldsHtml">
					<PluginNote v-if="pluginFieldsNote" :text="pluginFieldsNote" />
					<LegacyHtml :html="pluginFieldsHtml" />
				</template>
				<p class="submit">
					<input type="submit" name="submit" id="submit" class="button button-primary" :value="$__( 'Save Changes', 'default' )" :disabled="saving || ! canSave" />
					<Spinner v-if="installing" class="language-install-spinner" />
				</p>
			</form>
		</div>
	`,
};
