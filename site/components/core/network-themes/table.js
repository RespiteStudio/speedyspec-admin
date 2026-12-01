import { computed, nextTick, reactive, watch } from 'vue';
import { __, _x, sprintf } from '../../../runtime/text.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import LegacyHtml from '../../../kit/LegacyHtml.js';
import { safeUrl } from '../../../kit/url.js';
import Format from '../dashboard-parts/format.js';
import { adminHref } from '../dashboard-parts/links.js';
import { headerClasses } from '../list-table.js';
import { useSelection } from '../list-table-parts/selection.js';
import { formatArg, requestAction, toggleRequest } from './rows.js';

/*
 * The table of the multisite themes lists (the network Themes list, and Edit Site's Themes tab) in
 * the markup WP_MS_Themes_List_Table prints (display(), single_row()): `table.wp-list-table` with
 * `tbody#the-list`, each theme a `tr[data-slug]` with the classes WordPress gives it, its checkbox,
 * its name (with Site Themes' active label) and row actions, its description with the broken
 * theme's notice and the meta line, its auto-updates cell and the plugin columns; then the rows
 * plugins print after it and the update row. A theme deleted in place is the classic
 * `.plugin-deleted-tr`; updates.js's steps show in the update row.
 *
 * Names, versions, labels and texts are text; descriptions, messages and the broken theme's notice
 * are inline markup (kit/InlineMarkup); the plugins' row actions, meta, rows, cells and the
 * filtered auto-updates cell are their HTML (kit/LegacyHtml), as classic prints them.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const same = ( a, b ) => a.length === b.length && a.every( ( value, index ) => value === b[ index ] );

/** The number of columns shown (get_column_count()): the colspan of the rows after a row. Pure. */
export const columnCount = ( columns ) => list( columns ).filter( ( column ) => ! column.hidden ).length;

/** The id of a row's checkbox: classic's `checkbox_` and a name made of the stylesheet. Pure. */
export const checkboxId = ( id ) => 'checkbox_' + text( id ).replace( /[^A-Za-z0-9_-]/g, '_' );

/** The link class of a core action, as column_name() prints it. Pure. */
export const actionLinkClass = ( action ) => ( { enable: 'edit', delete: 'delete' }[ action?.action ] ?? null );

/**
 * The toggle's state after an answer: the answer's, else the row's. Pure.
 *
 * @param {object}      auto  The row's `autoUpdate`.
 * @param {object|null} state `{ busy, error, answer }`, or null.
 * @return {{enabled: boolean, text: string, nextUpdate: string|null, nextUpdateShown: boolean, action: string}} The state.
 */
export function toggleState( auto, state ) {
	const answer = state?.answer ?? null;
	const enabled = answer ? answer.enabled === true : auto?.enabled === true;
	return {
		enabled,
		text: text( answer ? answer.text : auto?.text ),
		nextUpdate: ( answer && typeof answer.nextUpdate === 'string' ? answer.nextUpdate : null ) ?? ( ! answer && typeof auto?.nextUpdate === 'string' ? auto.nextUpdate : null ),
		nextUpdateShown: answer ? answer.nextUpdateShown === true : auto?.nextUpdateShown === true,
		action: enabled ? 'disable' : 'enable',
	};
}

/**
 * The classes and text of the update notice for a step of updates.js's updateTheme(),
 * updateThemeSuccess() and updateThemeError() on `themes-network`: `text` null shows WordPress's
 * message. Pure.
 *
 * @param {object|null} state `{ phase: 'updating'|'updated'|'failed', message }`, or null.
 * @return {{classes: string[], text: string|null}} The notice.
 */
export function updateNotice( state ) {
	if ( state?.phase === 'updating' ) {
		return { classes: [ 'updating-message', 'notice-warning' ], text: __( 'Updating...', 'default' ) };
	}
	if ( state?.phase === 'updated' ) {
		return { classes: [ 'updated-message', 'notice-success' ], text: _x( 'Updated!', 'theme', 'default' ) };
	}
	if ( state?.phase === 'failed' ) {
		/* translators: %s: Error string for a failed update. */
		return { classes: [ 'notice-error' ], text: sprintf( __( 'Update failed: %s', 'default' ), text( state.message ) ) };
	}
	return { classes: [ 'notice-warning' ], text: null };
}

/** A header row (thead with ids and select-all 1, tfoot without ids and select-all 2). */
const HeaderRow = {
	name: 'NetworkThemesHeaderRow',
	components: { InlineMarkup },
	props: {
		columns: { type: Array, required: true },
		withId: { type: Boolean, default: false },
		counter: { type: Number, required: true },
		selectAll: { type: Boolean, default: true },
		allSelected: { type: Boolean, default: false },
	},
	emits: [ 'select-all' ],
	setup() {
		const sorted = ( column ) => column.sorted === 'asc' || column.sorted === 'desc';
		const ariaSort = ( column ) => ( column.sortable && column.sorted === 'asc' ? 'ascending' : column.sortable && column.sorted === 'desc' ? 'descending' : null );
		return { headerClasses, sorted, ariaSort, href: ( path ) => adminHref( path ) };
	},
	template: `
		<tr>
			<template v-for="column in columns" :key="column.key">
				<td v-if="column.key === 'cb'" :id="withId ? 'cb' : null" :class="headerClasses( column )"><template v-if="selectAll"><input :id="'cb-select-all-' + counter" type="checkbox" :checked="allSelected" @click="$emit( 'select-all', $event )" /><label :for="'cb-select-all-' + counter"><!-- translators: Hidden accessibility text. --><span class="screen-reader-text">{{ $__( 'Select All', 'default' ) }}</span></label></template></td>
				<th v-else scope="col" :id="withId ? column.key : null" :class="headerClasses( column )" :aria-sort="ariaSort( column )" :abbr="column.sortable?.abbr || null">
					<a v-if="column.sortable" :href="href( column.sortable.url )"><span><InlineMarkup :html="column.label ?? ''" /></span><span class="sorting-indicators"><span class="sorting-indicator asc" aria-hidden="true"></span><span class="sorting-indicator desc" aria-hidden="true"></span></span><template v-if="! sorted( column )">{{ ' ' }}<!-- translators: Hidden accessibility text. --><span class="screen-reader-text">{{ column.sortable.initialDesc ? $__( 'Sort descending.', 'default' ) : $__( 'Sort ascending.', 'default' ) }}</span></template></a>
					<InlineMarkup v-else :html="column.label ?? ''" />
				</th>
			</template>
		</tr>
	`,
};

/** The description cell's content: the broken theme's notice, the description, the meta line. */
const Description = {
	name: 'NetworkThemesDescription',
	components: { InlineMarkup, LegacyHtml, Format },
	props: {
		item: { type: Object, required: true },
	},
	setup( props ) {
		const meta = computed( () => list( props.item.meta ).filter( ( entry ) => entry && typeof entry.kind === 'string' ) );
		const classes = computed( () => {
			const given = list( props.item.classes );
			return [ given.includes( 'active' ) ? 'active' : 'inactive', ...( given.includes( 'update' ) ? [ 'update' ] : [] ), 'second', 'theme-version-author-uri' ];
		} );
		/* translators: %s: Theme author. */
		const byFormat = () => __( 'By %s', 'default' );
		/* translators: %s: Theme name. */
		const childFormat = () => __( 'Child theme of %s', 'default' );
		return {
			meta, classes, byFormat, childFormat,
			argOf: ( format, entry ) => formatArg( format, entry.text ),
			siteHref: ( url ) => safeUrl( text( url ), { protocols: [ 'http:', 'https:' ] } ),
		};
	},
	template: `
		<div v-if="item.error" class="notice notice-error inline"><p><InlineMarkup :html="item.error" /></p></div>
		<div class="theme-description"><p><InlineMarkup :html="item.description ?? ''" /></p></div>
		<div :class="classes"><LegacyHtml v-if="typeof item.metaHtml === 'string'" tag="span" :html="item.metaHtml" /><template v-else><template v-for="( entry, index ) in meta" :key="index"><template v-if="index > 0">{{ ' | ' }}</template><template v-if="entry.kind === 'author' && argOf( byFormat(), entry ) !== null"><Format :text="byFormat()"><template #arg1><a v-if="siteHref( entry.url )" :href="siteHref( entry.url )">{{ argOf( byFormat(), entry ) }}</a><template v-else>{{ argOf( byFormat(), entry ) }}</template></template></Format></template><a v-else-if="entry.kind === 'site' && siteHref( entry.url )" :href="siteHref( entry.url )" :aria-label="entry.ariaLabel || null">{{ entry.text }}</a><template v-else-if="entry.kind === 'parent' && argOf( childFormat(), entry ) !== null"><Format :text="childFormat()"><template #arg1><strong>{{ argOf( childFormat(), entry ) }}</strong></template></Format></template><template v-else>{{ entry.text }}</template></template></template></div>
	`,
};

/**
 * The Automatic Updates cell's content, as column_autoupdates() prints it (the toggle, or the
 * state as a label, the next update's time, and the hidden error notice), and as updates.js
 * changes it: Enabling... or Disabling... with the spinner, then the answer's label and time, or
 * the error in the notice. A cell a plugin filtered is its HTML; a click on its
 * `.toggle-auto-update` (`data-wp-action`) emits `filtered`.
 */
const AutoUpdates = {
	name: 'NetworkThemesAutoUpdates',
	components: { InlineMarkup, LegacyHtml },
	props: {
		item: { type: Object, required: true },
		state: { type: Object, default: null },
	},
	emits: [ 'toggle', 'filtered' ],
	setup( props, { emit } ) {
		const auto = computed( () => props.item.autoUpdate ?? {} );
		const shown = computed( () => toggleState( auto.value, props.state ) );
		const busy = computed( () => props.state?.busy === true );
		const label = computed( () => {
			if ( ! busy.value ) {
				return shown.value.text;
			}
			return shown.value.action === 'enable' ? __( 'Enabling...', 'default' ) : __( 'Disabling...', 'default' );
		} );

		function onToggle( event ) {
			event?.preventDefault?.();
			if ( ! busy.value ) {
				emit( 'toggle', props.item, shown.value.action );
			}
		}

		function onFiltered( event ) {
			const toggle = event?.target?.closest?.( '.toggle-auto-update' );
			const action = toggle?.getAttribute?.( 'data-wp-action' );
			if ( ! toggle || event.defaultPrevented || ( action !== 'enable' && action !== 'disable' ) ) {
				return;
			}
			event.preventDefault();
			if ( ! busy.value ) {
				emit( 'filtered', props.item, action );
			}
		}

		return { auto, shown, busy, label, onToggle, onFiltered, canToggle: computed( () => toggleRequest( props.item ) !== null ) };
	},
	template: `
		<LegacyHtml v-if="typeof auto.html === 'string'" tag="span" :html="auto.html" @click="onFiltered" />
		<template v-else>
			<a v-if="canToggle" href="#" class="toggle-auto-update aria-button-if-js" role="button" :data-wp-action="shown.action" @click="onToggle"><span :class="[ 'dashicons', 'dashicons-update', 'spin', { hidden: ! busy } ]" aria-hidden="true"></span><span class="label">{{ label }}</span></a>
			<span v-else class="label">{{ shown.text }}</span>
			<div v-if="shown.nextUpdate" :class="[ 'auto-update-time', { hidden: ! shown.nextUpdateShown } ]"><InlineMarkup :html="shown.nextUpdate" /></div>
		</template>
		<div :class="[ 'notice', 'notice-error', 'notice-alt', 'inline', { hidden: ! state?.error } ]"><p>{{ state?.error ?? '' }}</p></div>
	`,
};

/**
 * The update row (wp_theme_update_row(): `tr.plugin-update-tr` with WordPress's message in
 * `div.update-message`), and a failed delete's notice, as updates.js's deleteThemeError() adds an
 * update row for it. Emits `update( item )` for "update now" (the message's `#` link, which
 * WordPress gives only when the update can run here).
 */
const UpdateRow = {
	name: 'NetworkThemesUpdateRow',
	components: { InlineMarkup, LegacyHtml },
	props: {
		item: { type: Object, required: true },
		colspan: { type: Number, required: true },
		state: { type: Object, default: null },
		deleteError: { type: String, default: null },
	},
	emits: [ 'update' ],
	setup( props, { emit } ) {
		const update = computed( () => ( props.item.update && typeof props.item.update === 'object' ? props.item.update : null ) );
		const notice = computed( () => updateNotice( props.state ) );

		function onMessage( event ) {
			const link = event?.target?.closest?.( 'a' );
			if ( ! link || event.defaultPrevented || ( link.getAttribute( 'href' ) ?? '' ) !== '#' ) {
				return;
			}
			event.preventDefault();
			if ( update.value?.request ) {
				emit( 'update', props.item );
			}
		}

		return { update, notice, onMessage };
	},
	template: `
		<tr :class="[ 'plugin-update-tr', { active: ( item.classes ?? [] ).includes( 'active' ) } ]" :id="item.id + '-update'" :data-slug="item.id">
			<td :colspan="String( colspan )" class="plugin-update colspanchange">
				<div v-if="update || state" :class="[ 'update-message', 'notice', 'inline', ...notice.classes, 'notice-alt' ]">
					<p v-if="notice.text !== null">{{ notice.text }}</p>
					<p v-else @click="onMessage"><InlineMarkup :html="update.message ?? ''" /><LegacyHtml v-if="typeof update.extraHtml === 'string'" tag="span" :html="update.extraHtml" /></p>
				</div>
				<div v-if="deleteError" class="update-message notice inline notice-error notice-alt"><p>{{ deleteError }}</p></div>
			</td>
		</tr>
	`,
};

/**
 * Default export: the table. Props: `columns` (with `hidden` as Screen Options set it), `classes`,
 * `caption`, `items` (network-themes/rows.js rowsWith()), `selected` (v-model: the checked
 * stylesheets), `selectAll` (whether the views have bulk actions), `noItems`, and the page's state
 * of each theme, by stylesheet: `jobs` (`{ kind, phase }` of a package job queued or running),
 * `updates` (the update's step), `deleteErrors`, `deleted` (`{ name }` of a theme deleted in place)
 * and `autoStates`.
 *
 * Emits `act( item, action )` (a core action), `actions-html( item, event )` (a click in filtered
 * row actions), `update( item )`, `toggle( item, action )` and `filtered-toggle( item, action )`.
 */
export default {
	name: 'NetworkThemesTable',
	components: { HeaderRow, Description, AutoUpdates, UpdateRow, InlineMarkup, LegacyHtml, Format },
	props: {
		columns: { type: Array, required: true },
		classes: { type: Array, default: () => [] },
		caption: { type: String, default: null },
		items: { type: Array, required: true },
		selected: { type: Array, default: () => [] },
		selectAll: { type: Boolean, default: true },
		noItems: { type: String, default: null },
		jobs: { type: Object, default: () => ( {} ) },
		updates: { type: Object, default: () => ( {} ) },
		deleteErrors: { type: Object, default: () => ( {} ) },
		deleted: { type: Object, default: () => ( {} ) },
		autoStates: { type: Object, default: () => ( {} ) },
	},
	emits: [ 'update:selected', 'act', 'actions-html', 'update', 'toggle', 'filtered-toggle' ],
	setup( props, { emit } ) {
		const shownColumns = computed( () => list( props.columns ).filter( ( column ) => typeof column?.key === 'string' && column.key !== '' ) );
		const colspan = computed( () => columnCount( shownColumns.value ) );
		const canSelect = ( item ) => item.checkbox?.selectable === true && ! props.deleted[ item.id ];
		const keys = computed( () => list( props.items ).filter( canSelect ).map( ( item ) => item.id ) );
		const selection = useSelection( keys );

		watch( () => props.selected, ( value ) => {
			const next = list( value ).filter( ( key ) => keys.value.includes( key ) );
			if ( ! same( next, selection.selected.value ) ) {
				selection.selected.value = next;
				selection.syncHeader();
			}
		}, { immediate: true } );
		watch( selection.selected, ( value ) => {
			if ( ! same( value, list( props.selected ) ) ) {
				emit( 'update:selected', [ ...value ] );
			}
		} );

		const expanded = reactive( new Set() );
		const rowClasses = ( item ) => [
			...list( item.classes ).filter( ( name ) => typeof name === 'string' ),
			...( props.jobs[ item.id ] ? [ 'is-enqueued' ] : [] ),
			...( expanded.has( item.id ) ? [ 'is-expanded' ] : [] ),
		];
		const hidden = ( column ) => ( column.hidden ? [ 'hidden' ] : [] );
		const actions = ( item ) => list( item.actions ).filter( ( action ) => action && typeof action.action === 'string' );
		const cellHtml = ( item, column ) => {
			const cell = item?.cells?.[ column.key ];
			return typeof cell?.html === 'string' ? cell.html : '';
		};
		const deleting = ( item ) => props.jobs[ item.id ]?.kind === 'delete' && props.jobs[ item.id ]?.phase === 'running';

		return {
			shownColumns, colspan, selection, canSelect, rowClasses, hidden, actions, cellHtml, deleting,
			checkboxId, actionLinkClass,
			hasRequest: ( action ) => requestAction( { actions: [ action ] }, action?.action ) !== null,
			hasUpdateRow: ( item ) => Boolean( item.update ) || Boolean( props.updates[ item.id ] ) || Boolean( props.deleteErrors[ item.id ] ),
			/* translators: %s: Theme name. */
			deletedText: () => _x( '%s was successfully deleted.', 'theme', 'default' ),
			isSelected: ( id ) => selection.selected.value.includes( id ),
			onRow: ( id, event ) => selection.toggle( id, event ),
			onAll: ( event ) => {
				selection.toggleAll( Boolean( event?.target?.checked ), event );
				nextTick( () => {
					if ( event?.target && typeof event.target === 'object' ) {
						event.target.checked = selection.headerChecked.value;
					}
				} );
			},
			toggleRow: ( id ) => ( expanded.has( id ) ? expanded.delete( id ) : expanded.add( id ) ),
			onAction: ( item, action, event ) => {
				event?.preventDefault?.();
				emit( 'act', item, action );
			},
			onActionsHtml: ( item, event ) => emit( 'actions-html', item, event ),
			onUpdate: ( item ) => emit( 'update', item ),
			onToggle: ( item, action ) => emit( 'toggle', item, action ),
			onFiltered: ( item, action ) => emit( 'filtered-toggle', item, action ),
		};
	},
	template: `
		<table :class="[ 'wp-list-table', ...classes ]">
			<caption v-if="caption" class="screen-reader-text">{{ caption }}</caption>
			<thead>
				<HeaderRow :columns="shownColumns" :with-id="true" :counter="1" :select-all="selectAll" :all-selected="selection.headerChecked.value" @select-all="onAll" />
			</thead>
			<tbody id="the-list">
				<template v-if="items.length > 0">
					<template v-for="item in items" :key="item.id">
						<tr v-if="deleted[ item.id ]" class="plugin-deleted-tr inactive deleted" :id="item.id + '-deleted'" :data-slug="item.id"><td :colspan="String( colspan )" class="plugin-update colspanchange"><Format :text="deletedText()"><template #arg1><strong>{{ deleted[ item.id ].name }}</strong></template></Format></td></tr>
						<template v-else>
							<tr :class="rowClasses( item )" :data-slug="item.id">
								<template v-for="column in shownColumns" :key="column.key">
									<td v-if="column.key === 'cb'" class="check-column"><template v-if="item.checkbox?.selectable"><input type="checkbox" name="checked[]" :value="item.id" :id="checkboxId( item.id )" :disabled="! canSelect( item )" :checked="isSelected( item.id )" @click="onRow( item.id, $event )" /><label :for="checkboxId( item.id )"><span class="screen-reader-text">{{ item.checkbox?.label ?? '' }}</span></label></template></td>
									<th v-else-if="column.key === 'name'" scope="row" :class="[ 'theme-title', 'column-primary', ...hidden( column ) ]" :aria-label="item.name ?? ''"><strong>{{ item.name ?? '' }}<template v-if="item.activeLabel">{{ ' — ' + item.activeLabel }}</template></strong>
										<LegacyHtml v-if="typeof item.actionsHtml === 'string'" class="row-actions visible" :html="item.actionsHtml" @click="onActionsHtml( item, $event )" />
										<div v-else class="row-actions visible"><span v-for="( action, index ) in actions( item )" :key="action.action" :class="action.action"><a v-if="hasRequest( action )" href="#" :class="actionLinkClass( action )" :aria-label="action.ariaLabel || null" @click="onAction( item, action, $event )">{{ action.action === 'delete' && deleting( item ) ? $__( 'Deleting...', 'default' ) : action.text }}</a><template v-else>{{ action.text }}</template>{{ index < actions( item ).length - 1 ? ' | ' : '' }}</span></div>
										<!-- translators: Hidden accessibility text. -->
										<button type="button" class="toggle-row" @click="toggleRow( item.id )"><span class="screen-reader-text">{{ $__( 'Show more details', 'default' ) }}</span></button>
									</th>
									<td v-else-if="column.key === 'description'" :class="[ 'column-description', 'desc', ...hidden( column ) ]"><Description :item="item" /></td>
									<td v-else-if="column.key === 'auto-updates'" :class="[ 'column-auto-updates', ...hidden( column ) ]"><AutoUpdates v-if="item.autoUpdate" :item="item" :state="autoStates[ item.id ] ?? null" @toggle="onToggle" @filtered="onFiltered" /></td>
									<td v-else :class="[ column.key, 'column-' + column.key, ...hidden( column ) ]"><LegacyHtml v-if="cellHtml( item, column )" :html="cellHtml( item, column )" /></td>
								</template>
							</tr>
							<tr v-if="typeof item.afterHtml === 'string'" class="wp-admin-theme-after-rows"><td :colspan="String( colspan )" class="colspanchange"><table class="wp-admin-theme-after-table"><LegacyHtml tag="tbody" :html="item.afterHtml" /></table></td></tr>
							<UpdateRow v-if="hasUpdateRow( item )" :item="item" :colspan="colspan" :state="updates[ item.id ] ?? null" :delete-error="deleteErrors[ item.id ] ?? null" @update="onUpdate" />
						</template>
					</template>
				</template>
				<tr v-else class="no-items"><td class="colspanchange" :colspan="String( colspan )"><InlineMarkup :html="noItems ?? ''" /></td></tr>
			</tbody>
			<tfoot>
				<HeaderRow :columns="shownColumns" :counter="2" :select-all="selectAll" :all-selected="selection.headerChecked.value" @select-all="onAll" />
			</tfoot>
		</table>
	`,
};
