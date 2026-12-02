import NavMenusMetaBoxes from './meta-boxes.js';

/*
 * The left column of the Edit Menus tab (`#menu-settings-column`), as nav-menus.php prints it:
 * `metabox-holder`, `metabox-holder-disabled` on the add-new screen, and `form#nav-menu-meta`
 * (which never submits) with the selected menu, "Add menu items" and the boxes (meta-boxes.js):
 * the boxes WordPress lists, without those Screen Options hides, disabled when WordPress says so
 * (`boxesDisabled`). Each adds items through `add()`, the page's `POST nav-menus/items`. A click on
 * any box's `.submit-add-to-menu` is a change of the menu (`register-change`), as nav-menu.js
 * attachTabsPanelListeners() registers it.
 */
export default {
	name: 'NavMenusSettingsColumn',
	components: { NavMenusMetaBoxes },
	props: {
		labels: { type: Object, required: true },
		addNew: { type: Boolean, default: false },
		// The page's data: `metaBoxes`, `boxesDisabled`, `selection`.
		data: { type: Object, required: true },
		// The boxes Screen Options hides (their IDs).
		hiddenBoxes: { type: Array, default: () => [] },
		// `( items, { top } ) => Promise<boolean>`: adds the items to the menu shown.
		add: { type: Function, default: async () => false },
	},
	// Every click on an Add to Menu button: nav-menu.js registerChange(), whatever it adds.
	emits: [ 'register-change' ],
	methods: {
		onClick( event ) {
			if ( event.target?.classList?.contains( 'submit-add-to-menu' ) ) {
				this.$emit( 'register-change' );
			}
		},
	},
	template: `
		<div id="menu-settings-column" :class="[ 'metabox-holder', { 'metabox-holder-disabled': addNew } ]" @click="onClick">
			<div class="clear"></div>
			<form id="nav-menu-meta" class="nav-menu-meta" method="post" enctype="multipart/form-data" @submit.prevent>
				<input type="hidden" name="menu" id="nav-menu-meta-object-id" :value="String( Number( data.selection?.menuId ) || 0 )" />
				<input type="hidden" name="action" value="add-menu-item" />
				<h2>{{ labels.addMenuItems }}</h2>
				<NavMenusMetaBoxes :boxes="Array.isArray( data.metaBoxes ) ? data.metaBoxes : []" :labels="labels" :hidden-boxes="hiddenBoxes" :disabled="data.boxesDisabled === true" :one-location="data.selection?.oneLocationNoMenus === true" :add="add" />
			</form>
		</div>
	`,
};
