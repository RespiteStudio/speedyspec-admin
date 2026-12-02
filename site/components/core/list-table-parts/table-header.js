import InlineMarkup from '../../../kit/InlineMarkup.js';
import { adminHref } from '../dashboard-parts/links.js';
import { headerClasses } from '../list-table.js';

/*
 * What the package list tables (the Plugins lists and the multisite themes lists) share around
 * their rows, which print more than one `tr` per item and so cannot use core/list-table: the
 * header row print_column_headers() prints (thead with ids and select-all 1, tfoot without ids and
 * select-all 2, a sortable column's link), the colspan of the rows after a row, and the id of a
 * row's checkbox.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/** The number of columns shown (get_column_count()): the colspan of the rows after a row. Pure. */
export const columnCount = ( columns ) => list( columns ).filter( ( column ) => ! column.hidden ).length;

/** The id of a row's checkbox: classic's `checkbox_` and a name made of the row's key. Pure. */
export const checkboxId = ( key ) => 'checkbox_' + String( key ?? '' ).replace( /[^A-Za-z0-9_-]/g, '_' );

/**
 * The header row. Props: `columns` (with `hidden`), `withId` (thead: the cells' ids), `counter`
 * (1 in thead, 2 in tfoot), `selectAll` (whether the check column has its checkbox) and
 * `allSelected`. Emits `select-all( event )`.
 */
export default {
	name: 'PackageTableHeaderRow',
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
