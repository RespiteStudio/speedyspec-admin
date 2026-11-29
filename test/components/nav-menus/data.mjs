// What wp_admin_get_nav_menus_page() and the Menus routes answer (wp-includes/admin/nav-menus-page.php,
// class-wp-rest-admin-nav-menus-controller.php), built for the Menus page's component tests, and the
// page mounted the way the router mounts it. A test passes what differs.
import { h, isRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { SCREEN_ASSETS } from '../../../site/kit/LegacyHtml.js';
import { noticeElementId } from '../../../site/runtime/notices.js';

export { settle };

/** _wp_admin_nav_menus_labels(), as WordPress sends it in English. */
export const LABELS = {
	moveUp: 'Move up one',
	moveDown: 'Move down one',
	moveToTop: 'Move to the top',
	moveUnder: 'Move under %s',
	moveOutFrom: 'Move out from under %s',
	under: 'Under %s',
	outFrom: 'Out from under %s',
	menuFocus: 'Edit %1$s (%2$s, %3$d of %4$d)',
	subMenuFocus: 'Edit %1$s (%2$s, sub-item %3$d of %4$d under %5$s)',
	subMenuMoreDepthFocus: 'Edit %1$s (%2$s, sub-item %3$d of %4$d under %5$s, level %6$d)',
	menuItemDeletion: 'item %s',
	itemsDeleted: 'Deleted menu item: %s.',
	itemAdded: 'Menu item added',
	itemRemoved: 'Menu item removed',
	movedUp: 'Menu item moved up',
	movedDown: 'Menu item moved down',
	movedTop: 'Menu item moved to the top',
	movedLeft: 'Menu item moved out of submenu',
	movedRight: 'Menu item is now a sub-item',
	parentUpdated: 'Menu parent updated',
	orderUpdated: 'Menu order updated',
	noParent: 'No Parent',
	ofTotal: '%1$s of %2$s',
	noLabel: '(no label)',
	searchCleared: 'Search results cleared',
	unsavedChanges: 'The changes you made will be lost if you navigate away from this page.',
	deleteMenuConfirm: "You are about to permanently delete this menu.\n'Cancel' to stop, 'OK' to delete.",
	noResults: 'No results found.',
	resultsFound: '%d Search Results Found',
	secondaryMenu: 'Secondary menu',
	addMenuItems: 'Add menu items',
	menuStructure: 'Menu structure',
	menuName: 'Menu Name',
	bulkSelect: 'Bulk Select',
	removeSelected: 'Remove Selected Items',
	pendingDeletion: 'List of menu items selected for deletion:',
	menuSettings: 'Menu Settings',
	autoAddLegend: 'Auto add pages',
	autoAddLabel: 'Automatically add new top-level pages to this menu',
	locationLegend: 'Menu location',
	currentlySetTo: '(Currently set to: %s)',
	subItem: 'sub item',
	moveUpAria: 'Move up',
	moveDownAria: 'Move down',
	editItem: 'Edit menu item',
	edit: 'Edit',
	url: 'URL',
	navigationLabel: 'Navigation Label',
	titleAttribute: 'Title Attribute',
	openInNewTab: 'Open link in a new tab',
	cssClasses: 'CSS Classes (optional)',
	xfn: 'Link Relationship (XFN)',
	description: 'Description',
	descriptionHelp: 'The description will be displayed in the menu if the active theme supports it.',
	menuParent: 'Menu Parent',
	menuOrder: 'Menu Order',
	move: 'Move',
	upOne: 'Up one',
	downOne: 'Down one',
	toTheTop: 'To the top',
	original: 'Original: %s',
	remove: 'Remove',
	cancel: 'Cancel',
	search: 'Search',
	selectAll: 'Select All',
	addToMenu: 'Add to Menu',
	linkText: 'Link Text',
	urlPlaceholder: 'https://',
	invalidUrl: 'Please provide a valid link.',
	previousPage: 'Previous page',
	nextPage: 'Next page',
	page: 'Page',
	menuLocation: 'Menu Location',
	assignedMenu: 'Assigned Menu',
	selectMenu: '— Select a Menu —',
	editMenu: 'Edit',
	editSelectedMenu: 'Edit selected menu',
	useNewMenu: 'Use new menu',
	saveChanges: 'Save Changes',
};

/** A menu item as _wp_admin_nav_menu_item() gives it: a custom link unless `over` says otherwise. */
export const item = ( id, over = {} ) => {
	const title = over.title ?? 'Item ' + id;
	return {
		id,
		depth: 0,
		parentId: 0,
		position: id,
		objectId: id,
		object: 'custom',
		type: 'custom',
		typeLabel: 'Custom Link',
		title,
		url: 'https://example.org/' + id,
		attrTitle: '',
		target: '',
		classes: '',
		xfn: '',
		description: '',
		originalTitle: null,
		originalUrl: null,
		invalid: false,
		pending: false,
		label: title,
		customFieldsHtml: null,
		...over,
	};
};

/** A page item: its original title and link ("Original:"), its type label "Page". */
export const pageItem = ( id, objectId, over = {} ) => item( id, {
	objectId,
	object: 'page',
	type: 'post_type',
	typeLabel: 'Page',
	url: '',
	title: 'About',
	label: 'About',
	originalTitle: 'About',
	originalUrl: 'http://localhost:8931/about/',
	...over,
} );

/** The items of the default menu: Home, About (a page) with a child Team, then Blog. */
export const ITEMS = () => [
	item( 11, { title: 'Home', label: 'Home', url: 'http://localhost:8931/' } ),
	pageItem( 12, 2 ),
	item( 13, { title: 'Team', label: 'Team', depth: 1, parentId: 12 } ),
	item( 14, { title: 'Blog', label: 'Blog' } ),
];

/** The menus of the manage bar's select (_wp_admin_nav_menus_options()). */
export const MENUS = () => [
	{ id: 5, name: 'Main', truncated: 'Main', locations: [ 'Primary menu' ], moreLocations: false },
	{ id: 6, name: 'Footer links', truncated: 'Footer links', locations: [], moreLocations: false },
];

/** The editor of menu 5 (_wp_admin_nav_menus_editor()). `over` replaces any of its keys. */
export const editor = ( over = {} ) => ( {
	id: 5,
	name: 'Main',
	saveLabel: 'Save Menu',
	autoAdd: false,
	locations: [
		{ key: 'primary', label: 'Primary menu', checked: true, heldBy: null },
		{ key: 'footer', label: 'Secondary menu', checked: false, heldBy: 'Footer links' },
	],
	items: ITEMS(),
	instructions: 'Add menu items from the column on the left.',
	pendingNotice: null,
	invalidNotice: null,
	dragInstructions: 'Drag the items into the order you prefer. Click the arrow on the right of the item to reveal additional configuration options.',
	nameDescription: null,
	useLocation: null,
	zeroMenuState: false,
	settingsHidden: false,
	bulk: true,
	footer: { kind: 'delete', label: 'Delete Menu', path: null },
	...over,
} );

/** The manage bar for several menus. */
export const MANY = ( over = {} ) => ( {
	kind: 'many',
	label: 'Select a menu to edit:',
	placeholder: null,
	submit: 'Select',
	markup: 'or <a href="nav-menus.php?action=edit&amp;menu=0">create a new menu</a>. Do not forget to save your changes!',
	srText: 'Click the Save Menu button to save your changes.',
	...over,
} );

export const SCREEN_OPTIONS = () => ( {
	boxes: [
		{ id: 'add-post-type-page', label: 'Pages', hidden: false },
		{ id: 'add-post-type-post', label: 'Posts', hidden: false },
		{ id: 'add-custom-links', label: 'Custom Links', hidden: false },
		{ id: 'add-category', label: 'Categories', hidden: false },
		{ id: 'add-post_tag', label: 'Tags', hidden: true },
	],
	columns: [
		{ key: 'link-target', label: 'Link Target', hidden: true },
		{ key: 'title-attribute', label: 'Title Attribute', hidden: true },
		{ key: 'css-classes', label: 'CSS Classes', hidden: true },
		{ key: 'xfn', label: 'Link Relationship (XFN)', hidden: true },
		{ key: 'description', label: 'Description', hidden: true },
	],
	columnsLegend: 'Show advanced menu properties',
	show: true,
} );

/** The Menus page with menu 5 selected among two menus. `over` replaces any of its keys. */
export const menusData = ( over = {} ) => ( {
	title: 'Menus',
	error: null,
	bodyClasses: [ 'nav-menus-php', 'menu-max-depth-1' ],
	tab: 'edit',
	tabs: [
		{ key: 'edit', label: 'Edit Menus', path: 'nav-menus.php', current: true },
		{ key: 'locations', label: 'Manage Locations', path: 'nav-menus.php?action=locations', current: false },
	],
	liveLink: { label: 'Manage with Live Preview', href: 'customize.php?autofocus%5Bpanel%5D=nav_menus&return=%2Fwp-admin%2Fnav-menus.php' },
	supportNotice: null,
	messages: [],
	menus: MENUS(),
	selection: { menuId: 5, addNew: false, oneLocationNoMenus: false, locationsTab: false, recentlyEdited: 5 },
	boxesDisabled: false,
	manage: MANY(),
	menu: editor(),
	metaBoxes: [],
	locationsTable: null,
	screenOptions: SCREEN_OPTIONS(),
	labels: LABELS,
	limits: { depthStep: 30, maxDepth: 11 },
	...over,
} );

/** The add-new screen (`?action=edit&menu=0`) with two menus. */
export const addNewData = ( over = {} ) => menusData( {
	bodyClasses: [ 'nav-menus-php', 'menu-max-depth-0' ],
	selection: { menuId: 0, addNew: true, oneLocationNoMenus: false, locationsTab: false, recentlyEdited: 5 },
	boxesDisabled: true,
	manage: MANY( { placeholder: '— Select —' } ),
	menu: editor( {
		id: 0,
		name: '',
		saveLabel: 'Create Menu',
		locations: [
			{ key: 'primary', label: 'Primary menu', checked: false, heldBy: 'Main' },
			{ key: 'footer', label: 'Secondary menu', checked: false, heldBy: 'Footer links' },
		],
		items: [],
		instructions: null,
		dragInstructions: null,
		nameDescription: 'Give your menu a name, then click Create Menu.',
		bulk: false,
		footer: { kind: 'cancel', label: 'Cancel', path: 'nav-menus.php' },
	} ),
	...over,
} );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data } );

export const loadContracts = () => fillContracts( [ 'nav-menus' ] );

/** A host that records what the page gives it: notices, speech, the router's targets, the leave warning, the frame's titles and screen options. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/nav-menus.php', search: '?menu=5' } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [], dirty: [], leave: [], options: [], withdrawn: 0 };
	record.provide = {
		notices: {
			add: ( notice ) => {
				record.notices.push( notice );
				const id = 'notice-' + record.notices.length;
				const element = document.createElement( 'div' );
				element.id = noticeElementId( id );
				element.tabIndex = -1;
				document.body.appendChild( element );
				return id;
			},
		},
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: {
			navigate: async ( url, options ) => {
				record.navigated.push( options ? [ url, options ] : url );
				return true;
			},
			follow: async ( answer, options ) => {
				record.followed.push( options ? [ answer, options ] : answer );
				return true;
			},
			refresh: async () => {},
		},
		pageState: {
			setDirty: ( value ) => record.dirty.push( value ),
			isDirty: () => record.dirty.at( -1 ) ?? false,
			setLeaveWarning: ( message ) => record.leave.push( message ),
		},
		screenOptions: {
			set: ( options ) => {
				record.options.push( options );
				return () => {
					record.withdrawn++;
				};
			},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
		[ SCREEN_ASSETS ]: { ready: () => Promise.resolve() },
	};
	return record;
}

/**
 * Mounts the Menus page (`core/nav-menus`) with `data` (or a ref of it, which the page follows
 * as the router's new data); `provide` adds to what it injects.
 */
export async function mountMenus( data = menusData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/nav-menus', data: isRef( data ) ? data.value : data, page: { path: 'nav-menus.php', title: 'Menus' } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The items shown, each `[ id, depth ]`, in order. */
export const shownItems = ( wrapper ) => wrapper.findAll( '#menu-to-edit > li.menu-item' ).map( ( li ) => [ Number( li.attributes( 'id' ).replace( 'menu-item-', '' ) ), Number( /menu-item-depth-(\d+)/.exec( li.attributes( 'class' ) )[ 1 ] ) ] );

/** The `li` of an item. */
export const itemOf = ( wrapper, id ) => wrapper.find( '#menu-item-' + id );

/** Opens an item's settings through its edit link. */
export const openItem = ( wrapper, id ) => wrapper.find( '#edit-' + id ).trigger( 'click' );

/** Clicks Save Menu (the header's) or the footer's. */
export const clickSave = ( wrapper, where = 'header' ) => wrapper.find( '#save_menu_' + where ).trigger( 'click' );

/** A checklist item of a box as _wp_admin_nav_menu_checklist_items() gives it: a page unless `over` says otherwise. */
export const boxItem = ( key, objectId, over = {} ) => ( {
	key,
	objectId,
	object: 'page',
	parentId: 0,
	type: 'post_type',
	title: 'Page ' + objectId,
	url: 'http://localhost:8931/?page_id=' + objectId,
	target: '',
	attrTitle: '',
	classes: '',
	xfn: '',
	label: 'Page ' + objectId,
	postStates: [],
	addToTop: false,
	depth: 0,
	...over,
} );

/** A post type box's panel (_wp_admin_nav_menu_post_type_panel()); `over` replaces any of its keys. */
export const postTypePanel = ( name, over = {} ) => ( {
	box: 'add-post-type-' + name,
	kind: 'post_type',
	tabs: [
		{ key: 'recent', label: 'Most Recent', region: 'Most Recent' },
		{ key: 'all', label: 'View All', region: name === 'page' ? 'All Pages' : 'All Posts' },
		{ key: 'search', label: 'Search', region: name === 'page' ? 'Search Pages' : 'Search Posts' },
	],
	current: 'recent',
	items: [],
	pagination: null,
	specials: [],
	message: null,
	...over,
} );

/** A taxonomy box's panel (_wp_admin_nav_menu_taxonomy_panel()). */
export const taxonomyPanel = ( name, over = {} ) => ( {
	box: 'add-' + name,
	kind: 'taxonomy',
	tabs: [
		{ key: 'most-used', label: 'Most Used', region: 'Most Used' },
		{ key: 'all', label: 'View All', region: 'All Categories' },
		{ key: 'search', label: 'Search', region: 'Search Categories' },
	],
	current: 'most-used',
	items: [],
	pagination: null,
	specials: [],
	message: null,
	...over,
} );

/** The boxes of _wp_admin_nav_menus_meta_boxes(): Pages (open), Posts, Custom Links, Categories, and Tags hidden. */
export const BOXES = () => [
	{ id: 'add-post-type-page', title: 'Pages', kind: 'post_type', open: true, hidden: false, panel: postTypePanel( 'page', { items: [ boxItem( -1, 0, { object: '', type: 'custom', title: 'Home', label: 'Home', url: 'http://localhost:8931/', addToTop: true } ), boxItem( -2, 2, { title: 'About', label: 'About' } ), boxItem( -3, 3, { title: 'Team', label: 'Team', depth: 1, parentId: 0 } ) ] } ) },
	{ id: 'add-post-type-post', title: 'Posts', kind: 'post_type', open: false, hidden: false, panel: postTypePanel( 'post', { items: [ boxItem( -4, 7, { object: 'post', title: 'Hello', label: 'Hello' } ) ] } ) },
	{ id: 'add-custom-links', title: 'Custom Links', kind: 'custom', open: false, hidden: false },
	{ id: 'add-category', title: 'Categories', kind: 'taxonomy', open: false, hidden: false, panel: taxonomyPanel( 'category', { items: [ boxItem( -5, 1, { object: 'category', type: 'taxonomy', title: 'Uncategorized', label: 'Uncategorized' } ) ] } ) },
	{ id: 'add-post_tag', title: 'Tags', kind: 'taxonomy', open: false, hidden: true, panel: taxonomyPanel( 'post_tag', { box: 'add-post_tag' } ) },
];

/** The Manage Locations tab (`?action=locations`) with two locations, Primary held by menu 5. */
export const locationsData = ( over = {} ) => menusData( {
	tab: 'locations',
	tabs: [
		{ key: 'edit', label: 'Edit Menus', path: 'nav-menus.php', current: false },
		{ key: 'locations', label: 'Manage Locations', path: 'nav-menus.php?action=locations', current: true },
	],
	liveLink: { label: 'Manage with Live Preview', href: 'customize.php?autofocus%5Bsection%5D=menu_locations' },
	selection: { menuId: 5, addNew: false, oneLocationNoMenus: false, locationsTab: true, recentlyEdited: 5 },
	menu: null,
	locationsTable: {
		intro: 'Your theme supports 2 menus. Select which menu appears in each location.',
		rows: [
			{ key: 'primary', label: 'Primary menu', assigned: 5, options: [ { id: 5, name: 'Main' }, { id: 6, name: 'Footer links' } ], editPath: 'nav-menus.php?action=edit&menu=5', newPath: 'nav-menus.php?action=edit&menu=0&use-location=primary' },
			{ key: 'footer', label: 'Secondary menu', assigned: 0, options: [ { id: 5, name: 'Main' }, { id: 6, name: 'Footer links' } ], editPath: null, newPath: 'nav-menus.php?action=edit&menu=0&use-location=footer' },
		],
		afterHtml: null,
	},
	screenOptions: { ...SCREEN_OPTIONS(), show: false },
	...over,
} );
