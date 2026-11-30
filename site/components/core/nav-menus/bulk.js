/*
 * Bulk Select (nav-menu.js 5.8): the two bars around the list, and what Remove Selected Items says.
 *
 * - Either switcher turns bulk mode on or off for both (`bulk-selection` on the bars and the list,
 *   the item checkboxes enabled).
 * - The items checked are listed for deletion, in the order they were checked, as "name (type)",
 *   ", " between and "." after the last (attachPendingMenuItemsListForDeletion()).
 * - Remove Selected Items, enabled while an item is checked, removes them with no question and
 *   speaks "Deleted menu item: item A, item B." (deletionSpeech()).
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/**
 * What Remove Selected Items speaks: `itemsDeleted` with each name in `menuItemDeletion`, joined
 * with ", ". Pure.
 *
 * @param {string[]} names  The names removed, in order.
 * @param {object}   labels The page's labels.
 * @return {string} The sentence.
 */
export function deletionSpeech( names, labels ) {
	const each = list( names ).map( ( name ) => String( labels?.menuItemDeletion ?? '%s' ).replace( '%s', () => name ) );
	return String( labels?.itemsDeleted ?? '%s' ).replace( '%s', () => each.join( ', ' ) );
}

/** A bulk bar: the switcher, and at the bottom Remove Selected Items with the list. */
export const BulkActions = {
	name: 'NavMenusBulkActions',
	props: {
		where: { type: String, required: true }, // `top` or `bottom`.
		on: { type: Boolean, default: false },
		shown: { type: Boolean, default: true },
		pending: { type: Array, default: () => [] }, // `[ { id, name, type } ]`, in the order checked.
		describedBy: { type: Boolean, default: false },
		labels: { type: Object, required: true },
	},
	emits: [ 'toggle', 'remove' ],
	template: `
		<div :id="'nav-menu-bulk-actions-' + where" :class="[ 'bulk-actions', { 'bulk-selection': on } ]" v-show="shown">
			<label class="bulk-select-button" :for="'bulk-select-switcher-' + where">
				<input type="checkbox" :id="'bulk-select-switcher-' + where" name="bulk-select-switcher-top" class="bulk-select-switcher" :checked="on" @change="$emit( 'toggle', $event.target.checked )">
				<span class="bulk-select-button-label">{{ labels.bulkSelect }}</span>
			</label>
			<template v-if="where === 'bottom'">
				<input type="button" :class="[ 'deletion', 'menu-items-delete', { disabled: pending.length === 0 } ]" :value="labels.removeSelected" :aria-describedby="describedBy ? 'pending-menu-items-to-delete' : null" @click.prevent="pending.length > 0 && $emit( 'remove' )">
				<div id="pending-menu-items-to-delete">
					<p>{{ labels.pendingDeletion }}</p>
					<ul><li v-for="( entry, index ) in pending" :key="entry.id" :data-menu-item-id="entry.id"><span class="pending-menu-item-name">{{ entry.name }}</span> <span class="pending-menu-item-type">({{ entry.type }})</span><span class="separator">{{ index === pending.length - 1 ? '.' : ', ' }}</span></li></ul>
				</div>
			</template>
		</div>
	`,
};
