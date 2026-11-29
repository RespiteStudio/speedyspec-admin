/*
 * The left column of the Edit Menus tab (`#menu-settings-column`), as nav-menus.php prints it:
 * `metabox-holder`, `metabox-holder-disabled` on the add-new screen, and `form#nav-menu-meta` with
 * "Add menu items".
 *
 * The column's shell only. The Add menu items boxes (the accordion of `metaBoxes`, their tabs,
 * paging, search, Select All and Add to Menu, the plugin boxes) are the left column's own parts:
 * they add items through the page's `addItems()` and read `hiddenBoxes` and `disabled` from here.
 */
export default {
	name: 'NavMenusSettingsColumn',
	props: {
		labels: { type: Object, required: true },
		addNew: { type: Boolean, default: false },
		// The page's data: `metaBoxes`, `boxesDisabled`, `selection`.
		data: { type: Object, required: true },
		// The boxes Screen Options hides (their IDs).
		hiddenBoxes: { type: Array, default: () => [] },
	},
	emits: [ 'add' ],
	template: `
		<div id="menu-settings-column" :class="[ 'metabox-holder', { 'metabox-holder-disabled': addNew } ]">
			<div class="clear"></div>
			<form id="nav-menu-meta" class="nav-menu-meta" method="post" enctype="multipart/form-data" @submit.prevent>
				<h2>{{ labels.addMenuItems }}</h2>
			</form>
		</div>
	`,
};
