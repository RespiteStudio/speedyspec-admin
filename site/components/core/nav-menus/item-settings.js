import { nextTick, onMounted, ref, watch } from 'vue';
import LegacyHtml, { FILLED_EVENT } from '../../../kit/LegacyHtml.js';
import PluginNote from '../list-table-parts/plugin-note.js';

/*
 * The settings of a menu item (`div.menu-item-settings`), as Walker_Nav_Menu_Edit::start_el()
 * prints them, with classic's ids, names and classes: URL (custom links only), Navigation Label,
 * Title Attribute, Open link in a new tab, CSS Classes, Link Relationship (XFN), Description; what
 * plugins print on `wp_nav_menu_item_custom_fields` (kit/LegacyHtml, with its scripts, beside the
 * note that this screen does not save those fields); Original, Remove and Cancel; and the hidden
 * `menu-item-data-*` fields.
 *
 * Between the fields and the plugins' output, the Menu Parent and Menu Order selects
 * (`.field-move-combo`); after it, the `.field-move` buttons (Up one, Down one, Out from under %s,
 * Under %s, To the top), each shown where the item can move that way (`place`, the editor's
 * placeOf()), the whole set only with more than one item. Each asks the editor to move the item.
 *
 * The advanced fields hidden by Screen Options carry `hidden-field` (nav-menu.js columns.checked()
 * and unchecked()), the plugin's `.field-<key>` elements too. The fields edit the item they are
 * given (`entry`), which belongs to the editor.
 */

export default {
	name: 'NavMenusItemSettings',
	components: { LegacyHtml, PluginNote },
	props: {
		entry: { type: Object, required: true },
		labels: { type: Object, required: true },
		// `[ { key, hidden } ]`: the Screen Options' advanced menu properties.
		columns: { type: Array, default: () => [] },
		parentId: { type: Number, default: 0 },
		position: { type: Number, default: 0 },
		place: { type: Object, default: null },
	},
	emits: [ 'title', 'remove', 'cancel', 'change', 'move', 'parent', 'order' ],
	setup( props ) {
		const pluginFields = ref( null );
		const hidden = ( key ) => props.columns.some( ( column ) => column.key === key && column.hidden === true );

		/** The plugin's `.field-<key>` elements, hidden as the columns say (columns.checked()). */
		function hidePluginFields() {
			const root = pluginFields.value?.element?.() ?? pluginFields.value?.$el ?? null;
			if ( ! root?.querySelectorAll ) {
				return;
			}
			for ( const column of props.columns ) {
				if ( typeof column?.key !== 'string' || ! /^[A-Za-z0-9_-]+$/.test( column.key ) ) {
					continue;
				}
				root.querySelectorAll( '.field-' + column.key ).forEach( ( element ) => element.classList.toggle( 'hidden-field', column.hidden === true ) );
			}
		}
		watch( () => props.columns, () => nextTick( hidePluginFields ), { deep: true } );
		onMounted( () => {
			nextTick( hidePluginFields );
			( pluginFields.value?.element?.() ?? pluginFields.value?.$el )?.addEventListener?.( FILLED_EVENT, hidePluginFields );
		} );

		const [ originalBefore, originalAfter ] = String( props.labels.original ?? '%s' ).split( '%s' );

		const moves = () => props.place?.moves ?? {};
		const shown = ( dir ) => ( moves()[ dir ] === true ? 'display: inline;' : 'display: none;' );
		const named = ( text, name ) => ( typeof name === 'string' ? String( text ?? '%s' ).replace( '%s', () => name ) : '' );

		return { pluginFields, hidden, originalBefore, originalAfter: originalAfter ?? '', moves, shown, named };
	},
	template: `
		<div class="menu-item-settings wp-clearfix" :id="'menu-item-settings-' + entry.id">
			<p v-if="entry.type === 'custom'" class="field-url description description-wide">
				<label :for="'edit-menu-item-url-' + entry.id">
					{{ labels.url }}<br />
					<input type="text" :id="'edit-menu-item-url-' + entry.id" class="widefat code edit-menu-item-url" :name="'menu-item-url[' + entry.id + ']'" v-model="entry.url" />
				</label>
			</p>
			<p class="description description-wide">
				<label :for="'edit-menu-item-title-' + entry.id">
					{{ labels.navigationLabel }}<br />
					<input type="text" :id="'edit-menu-item-title-' + entry.id" class="widefat edit-menu-item-title" :name="'menu-item-title[' + entry.id + ']'" v-model="entry.title" @input="$emit( 'title' )" @change="$emit( 'title' )" />
				</label>
			</p>
			<p :class="[ 'field-title-attribute', 'field-attr-title', 'description', 'description-wide', { 'hidden-field': hidden( 'title-attribute' ) } ]">
				<label :for="'edit-menu-item-attr-title-' + entry.id">
					{{ labels.titleAttribute }}<br />
					<input type="text" :id="'edit-menu-item-attr-title-' + entry.id" class="widefat edit-menu-item-attr-title" :name="'menu-item-attr-title[' + entry.id + ']'" v-model="entry.attrTitle" />
				</label>
			</p>
			<p :class="[ 'field-link-target', 'description', { 'hidden-field': hidden( 'link-target' ) } ]">
				<label :for="'edit-menu-item-target-' + entry.id">
					<input type="checkbox" :id="'edit-menu-item-target-' + entry.id" value="_blank" :name="'menu-item-target[' + entry.id + ']'" :checked="entry.target === '_blank'" @change="entry.target = $event.target.checked ? '_blank' : ''" />
					{{ labels.openInNewTab }}
				</label>
			</p>
			<div class="description-group">
				<p :class="[ 'field-css-classes', 'description', 'description-thin', { 'hidden-field': hidden( 'css-classes' ) } ]">
					<label :for="'edit-menu-item-classes-' + entry.id">
						{{ labels.cssClasses }}<br />
						<input type="text" :id="'edit-menu-item-classes-' + entry.id" class="widefat code edit-menu-item-classes" :name="'menu-item-classes[' + entry.id + ']'" v-model="entry.classes" />
					</label>
				</p>
				<p :class="[ 'field-xfn', 'description', 'description-thin', { 'hidden-field': hidden( 'xfn' ) } ]">
					<label :for="'edit-menu-item-xfn-' + entry.id">
						{{ labels.xfn }}<br />
						<input type="text" :id="'edit-menu-item-xfn-' + entry.id" class="widefat code edit-menu-item-xfn" :name="'menu-item-xfn[' + entry.id + ']'" v-model="entry.xfn" />
					</label>
				</p>
			</div>
			<p :class="[ 'field-description', 'description', 'description-wide', { 'hidden-field': hidden( 'description' ) } ]">
				<label :for="'edit-menu-item-description-' + entry.id">
					{{ labels.description }}<br />
					<textarea :id="'edit-menu-item-description-' + entry.id" class="widefat edit-menu-item-description" rows="3" cols="20" :name="'menu-item-description[' + entry.id + ']'" v-model="entry.description"></textarea>
					<span class="description">{{ labels.descriptionHelp }}</span>
				</label>
			</p>

			<div class="field-move-combo description-group">
				<p class="description description-wide">
					<label :for="'edit-menu-item-parent-' + entry.id">{{ labels.menuParent }}</label>
					<select class="edit-menu-item-parent widefat" :id="'edit-menu-item-parent-' + entry.id" :name="'menu-item-parent[' + entry.id + ']'" @change="$emit( 'parent', Number( $event.target.value ) || 0 )">
						<option v-for="option in place?.parents ?? []" :key="option.value" :value="String( option.value )" :selected="option.selected">{{ option.label }}</option>
					</select>
				</p>
				<p class="description description-wide">
					<label :for="'edit-menu-item-order-' + entry.id">{{ labels.menuOrder }}</label>
					<select class="edit-menu-item-order widefat" :id="'edit-menu-item-order-' + entry.id" :name="'menu-item-order[' + entry.id + ']'" @change="$emit( 'order', Number( $event.target.value ) || 0 )">
						<option v-for="option in place?.orders ?? []" :key="option.value" :value="String( option.value )" :selected="option.selected">{{ option.label }}</option>
					</select>
				</p>
			</div>

			<template v-if="typeof entry.customFieldsHtml === 'string'">
				<LegacyHtml ref="pluginFields" class="wp-admin-nav-menus-item-fields" :html="entry.customFieldsHtml" @change="$emit( 'change' )" />
				<PluginNote />
			</template>

			<fieldset class="field-move hide-if-no-js description description-wide" :style="moves().shown === true ? null : 'display: none;'">
				<span class="field-move-visual-label" aria-hidden="true">{{ labels.move }}</span>
				{{ ' ' }}<button type="button" class="button-link menus-move menus-move-up" data-dir="up" :style="shown( 'up' )" :aria-label="labels.moveUp" @click="$emit( 'move', 'up' )">{{ labels.upOne }}</button>
				{{ ' ' }}<button type="button" class="button-link menus-move menus-move-down" data-dir="down" :style="shown( 'down' )" :aria-label="labels.moveDown" @click="$emit( 'move', 'down' )">{{ labels.downOne }}</button>
				{{ ' ' }}<button type="button" class="button-link menus-move menus-move-left" data-dir="left" :style="shown( 'left' )" :aria-label="moves().left ? named( labels.moveOutFrom, moves().outFrom ) : null" @click="$emit( 'move', 'left' )">{{ moves().left ? named( labels.outFrom, moves().outFrom ) : '' }}</button>
				{{ ' ' }}<button type="button" class="button-link menus-move menus-move-right" data-dir="right" :style="shown( 'right' )" :aria-label="moves().right ? named( labels.moveUnder, moves().under ) : null" @click="$emit( 'move', 'right' )">{{ moves().right ? named( labels.under, moves().under ) : '' }}</button>
				{{ ' ' }}<button type="button" class="button-link menus-move menus-move-top" data-dir="top" :style="shown( 'top' )" :aria-label="labels.moveToTop" @click="$emit( 'move', 'top' )">{{ labels.toTheTop }}</button>
			</fieldset>

			<div class="menu-item-actions description-wide submitbox">
				<p v-if="typeof entry.originalTitle === 'string'" class="link-to-original">{{ originalBefore }}<a :href="entry.originalUrl ?? ''">{{ entry.originalTitle }}</a>{{ originalAfter }}</p>
				<a class="item-delete submitdelete deletion" :id="'delete-' + entry.id" :href="'#menu-item-' + entry.id" @click.prevent="$emit( 'remove' )">{{ labels.remove }}</a>
				<span class="meta-sep hide-if-no-js"> | </span>
				<a class="item-cancel submitcancel hide-if-no-js" :id="'cancel-' + entry.id" :href="'#menu-item-settings-' + entry.id" @click.prevent="$emit( 'cancel' )">{{ labels.cancel }}</a>
			</div>

			<input class="menu-item-data-db-id" type="hidden" :name="'menu-item-db-id[' + entry.id + ']'" :value="entry.id" />
			<input class="menu-item-data-object-id" type="hidden" :name="'menu-item-object-id[' + entry.id + ']'" :value="entry.objectId" />
			<input class="menu-item-data-object" type="hidden" :name="'menu-item-object[' + entry.id + ']'" :value="entry.object" />
			<input class="menu-item-data-parent-id" type="hidden" :name="'menu-item-parent-id[' + entry.id + ']'" :value="parentId" />
			<input class="menu-item-data-position" type="hidden" :name="'menu-item-position[' + entry.id + ']'" :value="position" />
			<input class="menu-item-data-type" type="hidden" :name="'menu-item-type[' + entry.id + ']'" :value="entry.type" />
		</div>
	`,
};
