import { computed, watch } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { useSelection } from '../list-table-parts/selection.js';
import RunView from '../package-parts/run-view.js';
import { checkboxKeys, rowKey, submitted } from '../package-parts/selection.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' );

/**
 * A row's texts as classic prints them in its cell: after the sentence, each line follows a `<br />`;
 * the PHP annotation (a line WordPress gives as `<em>…</em>`) opens a new paragraph, as classic's
 * `</p><p><em>`. Pure.
 *
 * @param {string[]} lines The row's `lines`.
 * @return {string[][]} The lines of each paragraph: the first follows the sentence.
 */
export function paragraphsOf( lines ) {
	const paragraphs = [ [] ];
	for ( const line of strings( lines ) ) {
		if ( line.startsWith( '<em>' ) ) {
			paragraphs.push( [ line ] );
		} else {
			paragraphs[ paragraphs.length - 1 ].push( line );
		}
	}
	return paragraphs;
}

/**
 * The Plugins or Themes section of WordPress Updates, as list_plugin_updates() and
 * list_theme_updates() print it: the `h2` (with its count), then the empty text, or the intro (and
 * the themes' child themes note) and `form.upgrade` with the top and bottom buttons
 * (`#upgrade-plugins`, `#upgrade-plugins-2`, …) around `table.widefat.updates-table`, whose head
 * and foot hold the select-all (`#plugins-select-all`, `-2`), and one row per update: the
 * `checked[]` checkbox when WordPress gives one (`checkbox`), the icon (the plugins dashicon without
 * one) or the screenshot, the name in `strong`, the sentence, a plugin's details link, and its
 * texts. Every text is WordPress's, through kit/InlineMarkup.
 *
 * The boxes are checked as common.js checks them (list-table-parts/selection.js), over the rows
 * with a checkbox only, so that Select All never reaches a row without one. An Update button emits
 * `submit( keys )` with what the classic form would post (package-parts/selection.js submitted()),
 * which may be none; the details link emits `details( slug, section )`.
 *
 * A run (`run`, package-parts/run.js) shows under the heading (package-parts/run-view.js); while it
 * runs, the listing is hidden. `section` is the section to show (the last answer's after a run).
 */
export default {
	name: 'UpdateCorePackagesSection',
	components: { InlineMarkup, RunView },
	props: {
		kind: { type: String, required: true },
		section: { type: Object, default: null },
		run: { type: Object, default: null },
		labels: { type: Object, default: () => ( {} ) },
		busy: { type: Boolean, default: false },
		hrefOf: { type: Function, required: true },
	},
	emits: [ 'submit', 'details', 'navigate' ],
	setup( props, { emit } ) {
		const items = computed( () => list( props.section?.items ).filter( ( item ) => rowKey( props.kind, item ) !== '' ) );
		const keys = computed( () => checkboxKeys( props.kind, items.value ) );
		const selection = useSelection( keys );
		const hasItems = computed( () => items.value.length > 0 );
		const listing = computed( () => props.section !== null && ( props.run === null || props.run.phase !== 'running' ) );

		// A new section (a run's answer, new data) starts with nothing checked, as a new classic page.
		watch( () => props.section, () => selection.clear() );

		function submit( event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'submit', submitted( props.kind, items.value, selection.selected.value ) );
			}
		}

		function details( item, event ) {
			event?.preventDefault?.();
			emit( 'details', item.details.slug, item.details.section || 'changelog' );
		}

		const detailsPath = ( item ) => 'plugin-install.php?tab=plugin-information&plugin=' + encodeURIComponent( item.details.slug ) + '&section=' + encodeURIComponent( item.details.section || 'changelog' );

		return {
			items, hasItems, listing, submit, details, paragraphsOf, strings,
			keyOf: ( item ) => rowKey( props.kind, item ),
			isSelected: ( item ) => selection.selected.value.includes( rowKey( props.kind, item ) ),
			headerChecked: selection.headerChecked,
			toggle: ( item, event ) => selection.toggle( rowKey( props.kind, item ), event ),
			toggleAll: ( event ) => selection.toggleAll( Boolean( event?.target?.checked ), event ),
			detailsHref: ( item ) => props.hrefOf( { path: detailsPath( item ) } ),
			hasDetails: ( item ) => props.kind === 'plugins' && typeof item?.details?.slug === 'string' && item.details.slug !== '',
		};
	},
	template: `
		<div :class="'wp-admin-update-core-' + kind">
			<h2 v-if="section">{{ section.title }}<template v-if="hasItems && section.count !== null">{{ ' ' }}<span class="count">({{ section.count }})</span></template></h2>
			<RunView v-if="run" :state="run.state" :labels="labels?.run?.[ kind ] ?? {}" :complete-actions="run.completeActions ?? []" :href-of="hrefOf" @navigate="$emit( 'navigate', $event )" />
			<template v-if="listing">
				<p v-if="! hasItems">{{ section.empty }}</p>
				<template v-else>
					<p v-if="typeof section.intro === 'string'"><InlineMarkup :html="section.intro" /></p>
					<p v-if="kind === 'themes' && typeof section.childNote === 'string'"><InlineMarkup :html="section.childNote" /></p>
					<form method="post" :name="'upgrade-' + kind" class="upgrade" @submit.prevent>
						<p><input :id="'upgrade-' + kind" class="button" type="submit" :value="section.submit" name="upgrade" :disabled="busy" @click="submit( $event )" /></p>
						<table class="widefat updates-table" :id="'update-' + kind + '-table'">
							<thead>
								<tr>
									<td class="manage-column check-column"><input type="checkbox" :id="kind + '-select-all'" :checked="headerChecked" @click="toggleAll( $event )" /></td>
									<td class="manage-column"><label :for="kind + '-select-all'">{{ section.selectAll }}</label></td>
								</tr>
							</thead>
							<tbody class="plugins">
								<tr v-for="item in items" :key="keyOf( item )">
									<td class="check-column"><template v-if="item.checkbox === true"><input type="checkbox" name="checked[]" :id="item.checkboxId" :value="keyOf( item )" :checked="isSelected( item )" @click="toggle( item, $event )" /><label :for="item.checkboxId"><span class="screen-reader-text">{{ item.selectLabel }}</span></label></template></td>
									<td class="plugin-title">
										<p v-for="( lines, index ) in paragraphsOf( item.lines )" :key="index"><template v-if="index === 0"><template v-if="kind === 'themes'"><img :src="item.screenshot" width="85" height="64" class="updates-table-screenshot" alt="" /></template><img v-else-if="item.icon && typeof item.icon.src === 'string'" :src="item.icon.src" alt="" class="plugin-icon" /><span v-else class="dashicons dashicons-admin-plugins"></span>{{ ' ' }}<strong><InlineMarkup :html="item.name ?? ''" /></strong>{{ ' ' }}<InlineMarkup :html="item.markup ?? ''" /><template v-if="hasDetails( item )">{{ ' ' }}<a :href="detailsHref( item )" class="thickbox open-plugin-details-modal" :aria-label="item.details.ariaLabel || null" @click="details( item, $event )">{{ item.details.label }}</a></template><template v-for="( line, at ) in lines" :key="at"><br /><InlineMarkup :html="line" /></template></template><template v-else><template v-for="( line, at ) in lines" :key="at"><br v-if="at > 0" /><InlineMarkup :html="line" /></template></template></p>
									</td>
								</tr>
							</tbody>
							<tfoot>
								<tr>
									<td class="manage-column check-column"><input type="checkbox" :id="kind + '-select-all-2'" :checked="headerChecked" @click="toggleAll( $event )" /></td>
									<td class="manage-column"><label :for="kind + '-select-all-2'">{{ section.selectAll }}</label></td>
								</tr>
							</tfoot>
						</table>
						<p><input :id="'upgrade-' + kind + '-2'" class="button" type="submit" :value="section.submit" name="upgrade" :disabled="busy" @click="submit( $event )" /></p>
					</form>
				</template>
			</template>
		</div>
	`,
};
