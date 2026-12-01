import { adminHref } from '../dashboard-parts/links.js';
import NavMenusItemSettings from './item-settings.js';

/*
 * A menu item of the editor's list (`li.menu-item`), as Walker_Nav_Menu_Edit::start_el() prints
 * it: `#menu-item-<id>` with `menu-item-depth-<n>`, `menu-item-<object>`,
 * `menu-item-edit-active|inactive`, and `menu-item-invalid` or `pending`; its handle (the bulk
 * checkbox, the title, "sub item" below the top level, the type and the edit link); its settings
 * (item-settings.js); and the `ul.menu-item-transport` the drag uses.
 *
 * nav-menu.js:
 *
 * - The edit link opens or closes the settings; the first opening keeps a copy of the fields
 *   (eventOnClickEditLink()), which Cancel puts back with the title before it closes them
 *   (eventOnClickCancelLink()).
 * - The Navigation Label updates the title as it is typed, "(no label)" with `no-title` when it is
 *   empty (initPreviewing()).
 * - Remove asks the editor to remove the item (eventOnClickMenuItemDelete()).
 * - The edit link is labelled with the item's place (`place.focus`); an arrow key on it asks the
 *   editor to move the item (`key`), as do the settings' move buttons and selects (`move`,
 *   `parent`, `order`).
 *
 * Everything shown is text. The item is the editor's: this part edits it in place.
 */

/** The fields Cancel puts back, as getItemData() reads them. */
export const FIELDS = [ 'title', 'url', 'attrTitle', 'target', 'classes', 'xfn', 'description' ];

/** A copy of the item's fields. Pure. */
export const fieldsOf = ( entry ) => Object.fromEntries( FIELDS.map( ( name ) => [ name, entry[ name ] ] ) );

export default {
	name: 'NavMenusItem',
	components: { NavMenusItemSettings },
	props: {
		entry: { type: Object, required: true },
		labels: { type: Object, required: true },
		columns: { type: Array, default: () => [] },
		bulk: { type: Boolean, default: false },
		parentId: { type: Number, default: 0 },
		position: { type: Number, default: 0 },
		// The editor's placeOf(): `moves`, `parents`, `orders`, `focus`.
		place: { type: Object, default: null },
	},
	emits: [ 'remove', 'check', 'change', 'key', 'move', 'parent', 'order' ],
	setup( props, { emit } ) {
		// The editor's item now: a save that shows the answer's page gives this part a new one.
		function toggle() {
			const entry = props.entry;
			if ( ! entry.open && entry.snapshot === null ) {
				entry.snapshot = fieldsOf( entry );
			}
			entry.open = ! entry.open;
		}

		function retitle() {
			const entry = props.entry;
			const title = typeof entry.title === 'string' ? entry.title : '';
			entry.noTitle = title === '';
			entry.shown = title === '' ? props.labels.noLabel ?? '' : title;
		}

		function cancel() {
			const entry = props.entry;
			if ( entry.snapshot ) {
				Object.assign( entry, entry.snapshot );
				entry.shown = entry.snapshot.title;
			}
			entry.open = false;
		}

		const editHref = () => adminHref( 'nav-menus.php?edit-menu-item=' + props.entry.id ) + '#menu-item-settings-' + props.entry.id;

		return { toggle, retitle, cancel, editHref, check: ( event ) => emit( 'check', event.target.checked ) };
	},
	template: `
		<li :id="'menu-item-' + entry.id" :class="[ 'menu-item', 'menu-item-depth-' + entry.depth, 'menu-item-' + entry.object, entry.open ? 'menu-item-edit-active' : 'menu-item-edit-inactive', { 'menu-item-invalid': entry.invalid, pending: entry.pending } ]">
			<div class="menu-item-bar">
				<div class="menu-item-handle">
					<label class="item-title" :for="'menu-item-checkbox-' + entry.id">
						<input :id="'menu-item-checkbox-' + entry.id" type="checkbox" class="menu-item-checkbox" :data-menu-item-id="entry.id" :disabled="! bulk" :checked="entry.checked" @change="check" />
						<span :class="[ 'menu-item-title', { 'no-title': entry.noTitle } ]">{{ entry.shown }}</span>
						{{ ' ' }}<span class="is-submenu" v-show="entry.depth > 0">{{ labels.subItem }}</span>
					</label>
					<span class="item-controls">
						<span class="item-type">{{ entry.typeLabel }}</span>
						{{ ' ' }}<a class="item-edit" :id="'edit-' + entry.id" :href="editHref()" :aria-label="place?.focus ?? labels.editItem" @click.prevent="toggle" @keydown="$emit( 'key', $event )"><span class="screen-reader-text">{{ labels.edit }}</span></a>
					</span>
				</div>
			</div>

			<NavMenusItemSettings :entry="entry" :labels="labels" :columns="columns" :parent-id="parentId" :position="position" :place="place" @title="retitle" @remove="$emit( 'remove' )" @cancel="cancel" @change="$emit( 'change' )" @move="( dir ) => $emit( 'move', dir )" @parent="( id ) => $emit( 'parent', id )" @order="( order ) => $emit( 'order', order )" />
			<ul class="menu-item-transport"></ul>
		</li>
	`,
};
