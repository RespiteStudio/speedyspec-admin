import { reactive, watch } from 'vue';
import LegacyHtml from '../../../kit/LegacyHtml.js';
import { adminHref } from '../dashboard-parts/links.js';

/*
 * The Manage Locations tab's form (`#menu-locations-wrap`), as nav-menus.php prints it and
 * nav-menu.js initManageLocations() runs it: `table#menu-locations-table` with a row per location
 * (its label, `select#locations-<loc>` with "— Select a Menu —" and each menu, the assigned one
 * `data-orig`), the Edit link of the assigned menu, shown only while the original menu is selected
 * once a select changed, and Use new menu; Save Changes (`#nav-menu-locations`) emits `save` with
 * `{ location: menuId }` for every row. Both links are admin links the router opens. After the
 * form, what `after_menu_locations_table` printed (kit/LegacyHtml, with its scripts).
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

export default {
	name: 'NavMenusLocations',
	components: { LegacyHtml },
	props: {
		table: { type: Object, required: true },
		labels: { type: Object, required: true },
		busy: { type: Boolean, default: false },
		// The page's location, for the admin links.
		where: { type: Object, default: null },
	},
	emits: [ 'save', 'change' ],
	setup( props, { emit } ) {
		const chosen = reactive( {} );
		const changed = reactive( {} );
		function reset() {
			for ( const key of Object.keys( chosen ) ) {
				delete chosen[ key ];
				delete changed[ key ];
			}
			for ( const row of list( props.table.rows ) ) {
				chosen[ row.key ] = String( Number( row.assigned ) || 0 );
			}
		}
		reset();
		watch( () => props.table, reset );

		function pick( row, value ) {
			chosen[ row.key ] = value;
			changed[ row.key ] = true;
			emit( 'change' );
		}

		/** The Edit link shows while the original is selected (once a select changed). */
		const editShown = ( row ) => ! changed[ row.key ] || ( Number( row.assigned ) > 0 && chosen[ row.key ] === String( row.assigned ) );

		const save = () => emit( 'save', Object.fromEntries( list( props.table.rows ).map( ( row ) => [ row.key, Number( chosen[ row.key ] ) || 0 ] ) ) );
		const href = ( path ) => adminHref( typeof path === 'string' ? path : '', props.where ?? undefined );

		return { chosen, pick, editShown, save, href, list };
	},
	template: `
		<div id="menu-locations-wrap">
			<form method="post" :action="href( 'nav-menus.php?action=locations' )" @submit.prevent="save">
				<table class="widefat fixed" id="menu-locations-table">
					<thead>
						<tr>
							<th scope="col" class="manage-column column-locations">{{ labels.menuLocation }}</th>
							<th scope="col" class="manage-column column-menus">{{ labels.assignedMenu }}</th>
						</tr>
					</thead>
					<tbody class="menu-locations">
						<tr v-for="row in list( table.rows )" :key="row.key" class="menu-locations-row">
							<td class="menu-location-title"><label :for="'locations-' + row.key">{{ row.label }}</label></td>
							<td class="menu-location-menus">
								<select :name="'menu-locations[' + row.key + ']'" :id="'locations-' + row.key" :value="chosen[ row.key ]" @change="pick( row, $event.target.value )">
									<option value="0" :selected="chosen[ row.key ] === '0'">{{ labels.selectMenu }}</option>
									<option v-for="option in list( row.options )" :key="option.id" :data-orig="option.id === row.assigned ? 'true' : null" :value="String( option.id )" :selected="chosen[ row.key ] === String( option.id )">{{ option.name }}</option>
								</select>
								<div class="locations-row-links">
									<span v-if="row.editPath" class="locations-edit-menu-link" :style="editShown( row ) ? null : 'display: none;'"><a :href="href( row.editPath )"><span aria-hidden="true">{{ labels.editMenu }}</span> <span class="screen-reader-text">{{ labels.editSelectedMenu }}</span></a></span>
									<span class="locations-add-menu-link"><a :href="href( row.newPath )">{{ labels.useNewMenu }}</a></span>
								</div>
							</td>
						</tr>
					</tbody>
				</table>
				<p class="button-controls wp-clearfix"><input type="submit" name="nav-menu-locations" id="nav-menu-locations" class="button button-primary left" :value="labels.saveChanges" :disabled="busy" @click.prevent="save" /></p>
			</form>
		</div>
		<LegacyHtml v-if="typeof table.afterHtml === 'string' && table.afterHtml !== ''" class="wp-admin-nav-menus-after-locations" :html="table.afterHtml" />
	`,
};
