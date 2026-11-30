import { computed, nextTick, ref, watch } from 'vue';
import { __ } from '../../runtime/text.js';
import Contracted from '../../runtime/Contracted.js';
import { SlotOutlet } from '../../runtime/slots.js';
import Button from '../../kit/Button.js';
import Interpolate from '../../kit/Interpolate.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { LegacyRows, LegacySections } from './settings-form/legacy-fields.js';
import { useSettingsForm } from './settings-form/use-settings-form.js';
import PluginNote from './list-table-parts/plugin-note.js';
import { CONTROL_IDS, FIELDS, KEEP_INPUT, needsNote } from './options-permalink/state.js';
import { tagToken, tagUsed, toggleTag } from './options-permalink/tags.js';
import RewriteRules from './options-permalink/rules.js';

const ROUTE = 'wp-admin/v1/settings/permalink';

// The classic screen's help, shown by the frame's Help panel.
export { help } from './options-permalink/help.js';

/** A value for an HTML attribute in a string InlineMarkup parses. */
const escapeAttribute = ( value ) => String( value ?? '' ).replace( /&/g, '&amp;' ).replace( /"/g, '&quot;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' );

/**
 * Default implementation of core/options-permalink: the Permalink Settings screen.
 *
 * The markup is the classic screen's form (wp-admin/options-permalink.php): the
 * introduction, Common Settings with the table of structures (`table.form-table.permalink-structure`:
 * one radio button `selection` per common structure with its example, then Custom Structure
 * with the URL base and `#permalink_structure`, and the structure tag buttons with their live
 * region), then Optional with the category, tag and (when the endpoint sends it) random
 * bases, each after the `/blog` prefix when the site has one; then the fields plugins add to
 * the `optional` section inside that table, their sections after it, Save Changes, and after
 * the form the rewrite rules block (options-permalink/rules.js). Every structure, example,
 * prefix and URL base, the tags and their texts, whether the Random base row and the rules
 * show, and the save's messages are the endpoint's: the page decides none of them. The root
 * carries the classic body class `options-permalink-php`.
 *
 * The classic JavaScript is reproduced (common.js, "Update custom permalink structure via
 * buttons"): choosing a common structure copies its value into the field; typing in or
 * clicking the field checks Custom Structure; a tag button inserts its tag at the caret (at
 * the end while the field never had focus) and checks Custom Structure, or removes it when
 * the structure has it (options-permalink/tags.js), and the live region says the tag's
 * "added" or "removed" text. The buttons of the tags the structure has are pressed and
 * labelled with their "already used" text, refreshed when a structure is chosen, a button is
 * pressed or the field changes, as classic. The tag texts are plain text from the endpoint,
 * shown only as text and attributes.
 *
 * The fields plugins add show through LegacyHtml with their scripts; each row and section
 * the endpoint does not report as saved natively (`saves: true`) has the note that this
 * screen does not save it. Saving is the shared settings form's
 * (settings-form/use-settings-form.js): every core field is in the endpoint's `unshown`, and
 * `selection` is posted at every save, as the classic form posts them.
 */
export default {
	name: 'OptionsPermalink',
	components: { Contracted, SlotOutlet, Button, Interpolate, InlineMarkup, LegacyRows, LegacySections, PluginNote, RewriteRules },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const form = useSettingsForm( {
			data: () => props.data,
			route: ROUTE,
			fields: FIELDS,
			keepInput: KEEP_INPUT,
			controlIds: CONTROL_IDS,
			// The checked radio button, which the classic form posts at every save.
			classicFields: ( values ) => ( { selection: values.selection } ),
			onSaved( next ) {
				emit( 'saved', next );
			},
		} );
		const { settings, values, errors, errorMarkup, generation } = form;

		const structures = computed( () => settings.value.structures ?? [] );
		const custom = computed( () => settings.value.custom ?? { value: '', urlBase: '' } );
		const tags = computed( () => settings.value.tags ?? [] );
		const optional = computed( () => settings.value.optional ?? { blogPrefix: '', urlBase: '', randomBase: null } );
		const rules = computed( () => settings.value.rules ?? null );
		const rows = computed( () => form.legacyRows( 'optional' ) );

		const bases = computed( () => [
			/* translators: Prefix for category permalinks. */
			{ field: 'category_base', label: __( 'Category base', 'default' ) },
			{ field: 'tag_base', label: __( 'Tag base', 'default' ) },
			{ field: 'wp_random_base', label: __( 'Random base', 'default' ), shown: optional.value.randomBase !== null && optional.value.randomBase !== undefined },
		].filter( ( base ) => form.has( base.field ) && base.shown !== false ) );

		// The structure the tag buttons were last refreshed against: as classic, on load, when a
		// structure is chosen, when a button is pressed and when the field changes.
		const tagsAgainst = ref( String( values.permalink_structure ?? '' ) );
		const refreshTags = () => {
			tagsAgainst.value = String( values.permalink_structure ?? '' );
		};
		watch( generation, refreshTags );

		const isUsed = ( item ) => tagUsed( tagsAgainst.value, item.tag );
		const announcement = ref( '' );
		const field = ref( null );
		let focused = false; // Whether the field has had focus, as classic.

		/** A common structure was chosen: its value goes into the field. */
		function choose( structure ) {
			values.selection = structure.value;
			values.permalink_structure = structure.value;
			refreshTags();
		}

		function chooseCustom() {
			values.selection = 'custom';
		}

		function onStructureInput( event ) {
			values.permalink_structure = event.target.value;
			chooseCustom();
		}

		function onStructureFocus() {
			focused = true;
		}

		/** A tag button was pressed: the tag is inserted or removed, as common.js does. */
		async function press( item ) {
			const input = field.value;
			const result = toggleTag( values.permalink_structure, item.tag, {
				selectionStart: input?.selectionStart ?? 0,
				selectionEnd: input?.selectionEnd ?? 0,
				focused,
			} );
			values.permalink_structure = result.value;
			if ( result.speak === 'added' ) {
				chooseCustom();
			}
			announcement.value = String( ( result.speak === 'added' ? item.added : item.removed ) ?? '' );
			refreshTags();
			if ( result.speak === 'added' && focused && input?.setSelectionRange ) {
				await nextTick();
				input.setSelectionRange( result.caret, result.caret );
				input.focus();
			}
		}

		// Strings with markup or character references are kept out of the template, which would decode them.
		const text = {
			/* translators: %s: Documentation URL. */
			intro: computed( () => __( 'WordPress offers you the ability to create a custom URL structure for your permalinks and archives. Custom URL structures can improve the aesthetics, usability, and forward-compatibility of your links. A <a href="%s">number of tags are available</a>, and here are some examples to get you started.', 'default' ) ),
			introUrl: computed( () => __( 'https://wordpress.org/documentation/article/customize-permalinks/', 'default' ) ),
			/* translators: %s: %postname% */
			select: computed( () => __( 'Select the permalink structure for your website. Including the %s tag makes links easy to understand, and can help your posts rank higher in search engines.', 'default' ) ),
			/* translators: %s: Placeholder that must come at the start of the URL. */
			optional: computed( () => __( 'If you like, you may enter custom structures for your category and tag URLs here. For example, using <code>topics</code> as your category base would make your category links like <code>%s/topics/uncategorized/</code>. If you leave these blank the defaults will be used.', 'default' ) ),
		};
		const introHtml = computed( () => text.intro.value.replace( /%(?:1\$)?s/, escapeAttribute( text.introUrl.value ) ) );
		const postnameTag = [ { tag: 'code', text: '%postname%' } ];
		const structureTitle = computed( () => __( 'Permalink structure', 'default' ) );

		/** Errors of the controls of a grouped row, each in an element its control references. */
		const errorsOf = ( ...names ) => names.filter( ( name ) => errors.value[ name ] ).map( ( name ) => ( { field: name, message: errors.value[ name ], markup: errorMarkup.value[ name ] ?? '' } ) );

		return {
			...form, structures, custom, tags, optional, rules, rows, bases, isUsed, announcement, field,
			choose, chooseCustom, onStructureInput, onStructureFocus, refreshTags, press, tagToken,
			text, introHtml, postnameTag, structureTitle, errorsOf, needsNote,
		};
	},
	template: `
		<div class="wp-admin-options-permalink options-permalink-php">
			<form ref="form" method="post" @submit.prevent="save" @input="onFormEdit" @change="onFormEdit">
				<SlotOutlet name="before-fields" :context="slotContext" />

				<p><InlineMarkup :html="introHtml" /></p>

				<h2 id="wp-settings-section-common-settings" class="title">{{ $__( 'Common Settings', 'default' ) }}</h2>
				<p><Interpolate :text="text.select.value" :args="postnameTag" /></p>

				<Contracted id="core/form-table" class="permalink-structure">
					<Contracted contract="core/settings-field" id="selection" :label="structureTitle" group>
						<fieldset class="structure-selection">
							<legend class="screen-reader-text">{{ structureTitle }}</legend>
							<div v-for="structure in structures" :key="structure.id" class="row">
								<input :id="'permalink-input-' + structure.id" name="selection" :aria-describedby="'permalink-' + structure.id" type="radio" :value="structure.value" :checked="values.selection !== 'custom' && values.selection === structure.value" @change="choose( structure )">
								<div>
									<label :for="'permalink-input-' + structure.id">{{ structure.label }}</label>
									<p><code :id="'permalink-' + structure.id">{{ structure.example }}</code></p>
								</div>
							</div>

							<div class="row">
								<input id="custom_selection" name="selection" type="radio" value="custom" :checked="values.selection === 'custom'" @change="chooseCustom">
								<div>
									<label for="custom_selection">{{ $__( 'Custom Structure', 'default' ) }}</label>
									<p>
										<label for="permalink_structure" class="screen-reader-text">{{ $__( 'Customize permalink structure by selecting available tags', 'default' ) }}</label>
										<span class="code">
											<code id="permalink-custom">{{ custom.urlBase }}</code>
											<input ref="field" name="permalink_structure" id="permalink_structure" type="text" :value="values.permalink_structure" class="regular-text code" v-bind="aria( 'permalink_structure', 'permalink-custom' )" @input="onStructureInput" @click="chooseCustom" @focus="onStructureFocus" @change="refreshTags">
										</span>
									</p>

									<div class="available-structure-tags hide-if-no-js">
										<div id="custom_selection_updated" aria-live="assertive" class="screen-reader-text">{{ announcement }}</div>
										<fieldset v-if="tags.length">
											<legend>{{ $__( 'Available tags:', 'default' ) }}</legend>
											<ul role="list">
												<li v-for="item in tags" :key="item.tag">
													<button type="button" :class="[ 'button', 'button-secondary', { active: isUsed( item ) } ]" :aria-label="isUsed( item ) ? item.used : item.label" :aria-pressed="isUsed( item ) ? 'true' : 'false'" @click="press( item )">{{ tagToken( item.tag ) }}</button>
												</li>
											</ul>
										</fieldset>
									</div>
								</div>
							</div>
						</fieldset>
						<p v-for="item in errorsOf( 'selection', 'permalink_structure' )" :key="item.field" :id="item.field + '-error'" class="wp-admin-field-error"><InlineMarkup v-if="item.markup" :html="item.markup" /><template v-else>{{ item.message }}</template></p>
					</Contracted>
				</Contracted>

				<h2 id="wp-settings-section-optional" class="title">{{ $__( 'Optional', 'default' ) }}</h2>
				<p class="permalink-structure-optional-description"><Interpolate :text="text.optional.value" :args="[ optional.urlBase ?? '' ]" :tags="{ code: {} }" /></p>

				<Contracted id="core/form-table">
					<Contracted v-for="base in bases" :key="base.field" contract="core/settings-field" :id="base.field" :label="base.label" :error="errors[ base.field ]" :error-markup="errorMarkup[ base.field ]">
						<span v-if="optional.blogPrefix" class="code permalink-structure-has-blog-prefix">
							<code class="no-break">{{ optional.blogPrefix }}</code>
							<input :name="base.field" :id="base.field" type="text" :value="values[ base.field ]" class="regular-text code" v-bind="aria( base.field )" @input="values[ base.field ] = $event.target.value">
						</span>
						<input v-else :name="base.field" :id="base.field" type="text" :value="values[ base.field ]" class="regular-text code" v-bind="aria( base.field )" @input="values[ base.field ] = $event.target.value">
					</Contracted>

					<template v-for="row in rows" :key="row.id">
						<LegacyRows :fields="[ row ]" :assets="legacy" />
						<tr v-if="needsNote( row )" class="wp-admin-plugin-note-row"><th scope="row"></th><td><PluginNote /></td></tr>
					</template>
				</Contracted>

				<SlotOutlet name="after-fields" :context="slotContext" />

				<template v-for="section in sections" :key="section.id">
					<LegacySections :sections="[ section ]" :assets="legacy" />
					<PluginNote v-if="needsNote( section )" />
				</template>

				<p class="submit">
					<Button variant="primary" type="submit" id="submit" name="submit" :disabled="saving" :busy="saving">{{ $__( 'Save Changes', 'default' ) }}</Button>
				</p>

				<SlotOutlet name="after-submit" :context="slotContext" />
			</form>

			<RewriteRules :rules="rules" />
		</div>
	`,
};
