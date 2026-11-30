import { ref, watch } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';

/*
 * The manage bar above the editor (`div.manage-menus`), as nav-menus.php prints it for the menus
 * WordPress lists (`manage.kind`):
 *
 * - `first`: no menu yet, "Create your first menu below." with its screen-reader text;
 * - `one`: "Edit your menu below, or create a new menu. …" (inline markup);
 * - `many`: the classic GET form, "Select a menu to edit:", `select#select-menu-to-edit` (each
 *   menu's name, with the locations it holds in parentheses and "…" past the listed ones; "—
 *   Select —" first on the add-new screen), Select, then "or create a new menu. …".
 *
 * Select emits `select` with the chosen menu's ID: the page opens it through the router, as the
 * form's GET loads `nav-menus.php?action=edit&menu=<id>`.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

/** An option's text: the name, then ` (A, B, C …)` for the locations it holds. Pure. */
export function optionText( menu ) {
	const locations = list( menu?.locations ).filter( ( label ) => typeof label === 'string' );
	const name = typeof menu?.truncated === 'string' ? menu.truncated : String( menu?.name ?? '' );
	if ( locations.length === 0 ) {
		return name;
	}
	return name + ' (' + locations.join( ', ' ) + ( menu.moreLocations === true ? ' …' : '' ) + ')';
}

/** The address Select opens: the editor of the menu, relative to `wp-admin/`. Pure. */
export const selectPath = ( id ) => 'nav-menus.php?' + new URLSearchParams( { action: 'edit', menu: String( Number( id ) || 0 ) } ).toString();

export default {
	name: 'NavMenusSelection',
	components: { InlineMarkup },
	props: {
		manage: { type: Object, required: true },
		menus: { type: Array, default: () => [] },
		selected: { type: Number, default: 0 },
	},
	emits: [ 'select' ],
	setup( props, { emit } ) {
		const chosen = ref( String( props.selected ) );
		watch( () => props.selected, ( value ) => {
			chosen.value = String( value );
		} );

		return { chosen, optionText, submit: () => emit( 'select', Number( chosen.value ) || 0 ) };
	},
	template: `
		<div class="manage-menus">
			<span v-if="manage.kind === 'first'" class="first-menu-message">
				{{ manage.message }}
				<span class="screen-reader-text">{{ manage.srText }}</span>
			</span>
			<span v-else-if="manage.kind === 'one'" class="add-edit-menu-action">
				<InlineMarkup :html="manage.markup ?? ''" />{{ ' ' }}<span class="screen-reader-text">{{ manage.srText }}</span>
			</span>
			<form v-else method="get" action="nav-menus.php" @submit.prevent="submit">
				<input type="hidden" name="action" value="edit" />
				<label for="select-menu-to-edit" class="selected-menu">{{ manage.label }}</label>
				{{ ' ' }}<select name="menu" id="select-menu-to-edit" v-model="chosen">
					<option v-if="manage.placeholder" value="0">{{ manage.placeholder }}</option>
					<option v-for="menu in menus" :key="menu.id" :value="String( menu.id )">{{ optionText( menu ) }}</option>
				</select>
				{{ ' ' }}<span class="submit-btn"><input type="submit" class="button" :value="manage.submit"></span>
				{{ ' ' }}<span class="add-new-menu-action">
					<InlineMarkup :html="manage.markup ?? ''" />{{ ' ' }}<span class="screen-reader-text">{{ manage.srText }}</span>
				</span>
			</form>
		</div>
	`,
};
