import { computed, watch } from 'vue';
import { sprintf } from '../../../runtime/text.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { useSelection } from '../list-table-parts/selection.js';
import { CompleteActions, escapeHtml } from '../package-parts/run-view.js';
import { checkboxKeys, translationBody } from '../package-parts/selection.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' );
const text = ( value ) => ( typeof value === 'string' ? value : '' );

/**
 * The Translations section of WordPress Updates, as list_translation_updates() prints it: the `h2`
 * (with its count), then the empty text (on a localized site), or `form.upgrade` holding the two
 * intro sentences, the top and bottom buttons (`#upgrade-translations`, `-2`) and
 * `table.widefat.updates-table` with the select-all in its head and foot
 * (`#translations-select-all`, `-2`) and one row per update: its hidden `translations[]` field,
 * its `checked[]` checkbox, checked unless WordPress deferred it, the project's name (text) and the
 * sentence (escaped markup, with the deferral note).
 *
 * The boxes are checked as common.js checks them (list-table-parts/selection.js). An Update button
 * emits `submit( fields )` with translationBody()'s `translations` and `checked`: every row is
 * sent, so WordPress defers the unchecked ones (all unchecked included).
 *
 * A run (`run`, package-parts/run.js) shows under the heading: while it runs, the heading of each
 * checked translation (Language_Pack_Upgrader_Skin::before()); then each result's heading, the log
 * and the complete actions (`completeActions`); or the error's lines. The listing is hidden while
 * it runs; after a run it is the answer's `section` (none on en_US), after a failure the data's.
 */
export default {
	name: 'UpdateCoreTranslationsSection',
	components: { InlineMarkup, CompleteActions },
	props: {
		section: { type: Object, default: null },
		run: { type: Object, default: null },
		labels: { type: Object, default: () => ( {} ) },
		completeActions: { type: Array, default: () => [] },
		busy: { type: Boolean, default: false },
		hrefOf: { type: Function, required: true },
	},
	emits: [ 'submit', 'navigate' ],
	setup( props, { emit } ) {
		const items = computed( () => list( props.section?.items ).filter( ( item ) => typeof item?.id === 'string' && item.id !== '' ) );
		const keys = computed( () => checkboxKeys( 'translations', items.value ) );
		const selection = useSelection( keys );
		const hasItems = computed( () => items.value.length > 0 );
		const listing = computed( () => props.section !== null && ( props.run === null || props.run.phase !== 'running' ) );
		const header = computed( () => text( props.labels?.run?.translations?.skin_before_update_header ) );

		// The rows WordPress gives checked start checked; a new section starts as WordPress gives it.
		const fromSection = () => {
			selection.clear();
			selection.selected.value = items.value.filter( ( item ) => item.checked === true ).map( ( item ) => item.id );
		};
		fromSection();
		watch( () => props.section, fromSection );

		function submit( event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'submit', translationBody( items.value, selection.selected.value ) );
			}
		}

		return {
			items, hasItems, listing, submit, strings,
			isSelected: ( item ) => selection.selected.value.includes( item.id ),
			headerChecked: selection.headerChecked,
			toggle: ( item, event ) => selection.toggle( item.id, event ),
			toggleAll: ( event ) => selection.toggleAll( Boolean( event?.target?.checked ), event ),
			pendingHeading: ( item ) => sprintf( header.value, escapeHtml( item.name ), escapeHtml( item.language ) ),
		};
	},
	template: `
		<div class="wp-admin-update-core-translations">
			<h2 v-if="section">{{ section.title }}<template v-if="hasItems && section.count !== null">{{ ' ' }}<span class="count">({{ section.count }})</span></template></h2>
			<div v-if="run" class="wp-admin-update-run">
				<template v-if="run.phase === 'running'">
					<div v-for="item in run.pending" :key="item.id" class="update-messages lp-show-latest"><h2><InlineMarkup :html="pendingHeading( item )" /></h2></div>
				</template>
				<template v-else-if="run.phase === 'done'">
					<div v-for="result in run.results" :key="result.id" class="update-messages lp-show-latest"><h2><InlineMarkup :html="result.title" /></h2></div>
					<div v-if="run.log.length > 0" class="update-messages"><p><template v-for="( line, index ) in run.log" :key="index"><br v-if="index > 0" /><InlineMarkup :html="line" /></template></p></div>
					<CompleteActions :actions="completeActions" :href-of="hrefOf" @navigate="$emit( 'navigate', $event )" />
				</template>
				<template v-else>
					<p v-for="( line, index ) in run.lines" :key="index"><InlineMarkup v-if="typeof line.markup === 'string'" :html="line.markup" /><template v-else>{{ line.text }}</template></p>
				</template>
			</div>
			<template v-if="listing">
				<p v-if="! hasItems">{{ section.empty }}</p>
				<form v-else method="post" name="upgrade-translations" class="upgrade" @submit.prevent>
					<p v-for="( sentence, index ) in strings( section.intro )" :key="'intro-' + index"><InlineMarkup :html="sentence" /></p>
					<p><input id="upgrade-translations" class="button" type="submit" :value="section.submit" name="upgrade" :disabled="busy" @click="submit( $event )" /></p>
					<table class="widefat updates-table" id="update-translations-table">
						<thead>
							<tr>
								<td class="manage-column check-column"><input type="checkbox" id="translations-select-all" :checked="headerChecked" @click="toggleAll( $event )" /></td>
								<td class="manage-column"><label for="translations-select-all">{{ section.selectAll }}</label></td>
							</tr>
						</thead>
						<tbody class="plugins">
							<tr v-for="item in items" :key="item.id">
								<td class="check-column"><input type="hidden" name="translations[]" :value="item.id" /><input type="checkbox" name="checked[]" :id="item.checkboxId" :value="item.id" :checked="isSelected( item )" @click="toggle( item, $event )" /><label :for="item.checkboxId"><span class="screen-reader-text">{{ item.selectLabel }}</span></label></td>
								<td class="plugin-title"><p><strong>{{ item.name }}</strong>{{ ' ' }}<InlineMarkup :html="item.markup ?? ''" /></p></td>
							</tr>
						</tbody>
						<tfoot>
							<tr>
								<td class="manage-column check-column"><input type="checkbox" id="translations-select-all-2" :checked="headerChecked" @click="toggleAll( $event )" /></td>
								<td class="manage-column"><label for="translations-select-all-2">{{ section.selectAll }}</label></td>
							</tr>
						</tfoot>
					</table>
					<p><input id="upgrade-translations-2" class="button" type="submit" :value="section.submit" name="upgrade" :disabled="busy" @click="submit( $event )" /></p>
				</form>
			</template>
		</div>
	`,
};
