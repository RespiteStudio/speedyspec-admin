/**
 * Contract of the Menus page (`nav-menus.php`).
 *
 * `data` is the page's router data (wp_admin_get_nav_menus_page()), or `failed` true when the
 * page could not be prepared:
 *
 * - `title` ("Menus"), `bodyClasses` (`nav-menus-php`, `menu-max-depth-<n>`), `error` (null, or
 *   the classic refusal `{ kind: 'die', status, heading, message }`, text: the theme supports
 *   neither menus nor widgets, or the user may not edit theme options).
 * - `tab` (`edit` or `locations`) and `tabs` (`[ { key, label, path, current } ]`, paths relative
 *   to `wp-admin/`); `liveLink` (null, or `{ label, href }`: Manage with Live Preview, only with
 *   `customize`); `supportNotice` (null, or `{ markup }`, inline markup); `messages` (`[ { type,
 *   markup } ]`, none on a read).
 * - `menus` (`[ { id, name, truncated, locations, moreLocations } ]`, text: the manage bar's
 *   options, `locations` the labels listed after the name, `moreLocations` for the ellipsis) and
 *   `manage` (`{ kind: 'first', message, srText }`, `{ kind: 'one', markup, srText }` or `{ kind:
 *   'many', label, placeholder, submit, markup, srText }`; `placeholder` "— Select —" on the
 *   add-new screen, else null).
 * - `selection` (`{ menuId, addNew, oneLocationNoMenus, locationsTab, recentlyEdited }`, see
 *   wp_admin_nav_menu_selection()) and `boxesDisabled` (whether the boxes' inputs are disabled).
 * - `menu` (null on the Locations tab, else the editor): `id` (0 for a new menu), `name` (text),
 *   `saveLabel` (Create Menu or Save Menu), `autoAdd`, `locations` (null without `menus` support,
 *   else `[ { key, label, checked, heldBy } ]`, `heldBy` the name of the menu that holds the
 *   location, text, or null), `items`, `instructions` (null without a menu), `pendingNotice`,
 *   `invalidNotice`, `dragInstructions` (null on the add-new screen), `nameDescription` (on the
 *   add-new screen), `useLocation` (Use new menu's location, or null), `zeroMenuState`,
 *   `settingsHidden` (both the one-location case), `bulk` (whether the bulk bars show) and
 *   `footer` (null, `{ kind: 'cancel', label, path }` or `{ kind: 'delete', label, path: null }`).
 * - Each of `menu.items`, in the edit walker's order: `{ id, depth, parentId, position, objectId,
 *   object, type, typeLabel, title, url, attrTitle, target, classes, xfn, description,
 *   originalTitle, originalUrl, invalid, pending, label, customFieldsHtml }` (`typeLabel`,
 *   `originalTitle` and `label` text; `customFieldsHtml` what plugins print on
 *   `wp_nav_menu_item_custom_fields`, HTML, or null).
 * - `metaBoxes` (the Add menu items boxes, in order: `{ id, title, kind, open, hidden, panel |
 *   html }`), `locationsTable` (on the Locations tab: `{ intro, rows, afterHtml }`): see
 *   wp_admin_get_nav_menus_page(); shown by the left column and the Locations tab.
 * - Each of `locationsTable.rows`, in the order the theme registers its locations: `{ key, label,
 *   assigned, options: [ { id, name } ], editPath, newPath }`: `key` the location's slug, `label`
 *   its name (text), `assigned` the ID of the menu that holds it (0 for none), `options` every menu
 *   the select offers (`name` text, cut to 40 characters as classic), `editPath` the edit address
 *   of the menu WordPress has stored for it (relative to the admin, or null) and `newPath` Use new
 *   menu's address (`nav-menus.php?action=edit&menu=0&use-location=<key>`).
 * - A box's `panel` (also the answer of `GET nav-menus/meta-box`, see
 *   wp_admin_nav_menu_meta_box_panel()): `{ box, kind ('post_type' or 'taxonomy'), tabs: [ { key,
 *   label, region } ], current, items, pagination (null, or `{ current, total }`), specials: [ {
 *   objectId, kind ('front', 'home', 'posts', 'privacy', 'archive') } ], message ("No items." or
 *   "No results found.", or null) }`. Each of its `items`, in the checklist walker's order: `{
 *   key, objectId, object, parentId, type, title, url, target, attrTitle, classes, xfn, label,
 *   postStates, addToTop, depth }`: `key` the checkbox's `menu-item[<key>]` index (the object ID,
 *   or a negative placeholder for a special such as Home or an archive), `label` and `postStates`
 *   (`[ text ]`, a page's states such as "Front Page") text, `addToTop` true for Home and the
 *   front page (Add to Menu puts them first), `depth` the checklist's nesting.
 * - `screenOptions` (`{ boxes: [ { id, label, hidden } ], columns: [ { key, label, hidden } ],
 *   columnsLegend, show }`), `labels` (the texts of the screen and of nav-menu.js, keyed) and
 *   `limits` (`{ depthStep, maxDepth }`).
 *
 * WordPress decides which menu is shown, every text, label and state, the locations and who holds
 * them, the notices and where a write leads; the implementation shows them, reproduces
 * nav-menu.js, and sends:
 *
 * - Select: the router opens `nav-menus.php?action=edit&menu=<id>`.
 * - Create Menu: `POST wp-admin/v1/nav-menus` `{ name, autoAdd, locations, useLocation,
 *   zeroMenuState, items }`; the answer's `redirect` is followed; a refused name's notices
 *   (`data.notices` of the error) are shown.
 * - Save Menu: `POST wp-admin/v1/nav-menus/<id>` `{ name, autoAdd, locations: { key: bool }, items:
 *   [ { id, objectId, object, type, parentId, position, title, url, attrTitle, target, classes,
 *   xfn, description } ] }`, the whole list in order (an item left out is deleted); the answer's
 *   `notices` (`[ { type, markup } ]`) are shown with its `page`, or its `redirect` is followed.
 * - Delete Menu, after classic's question: `DELETE wp-admin/v1/nav-menus/<id>`; then the menu
 *   WordPress shows next, or the answer's `redirect`.
 * - Add to Menu (the boxes of `metaBoxes`, Custom Links, a plugin box's checked `menu-item[n][…]`
 *   inputs): `POST wp-admin/v1/nav-menus/items` `{ menu, items: [ { objectId, object, type, title,
 *   url, … } ] }`; the answer's `items` (each as `menu.items`, `pending`) are appended, or first
 *   for Home or the front page.
 * - A box's tabs, View All's pages and Search: `GET wp-admin/v1/nav-menus/meta-box` `{ box, tab:
 *   'recent'|'all'|'search'|'most-used', paged, q }`, answering the panel.
 * - Manage Locations' Save Changes: `POST wp-admin/v1/nav-menus/locations` `{ locations: { key:
 *   menuId } }`; the answer's `notices` are shown with its `page`.
 * - Screen Options: `POST wp-admin/v1/screen-preferences/nav-menus` with `hidden` (the boxes) or
 *   `columnsHidden` (the advanced menu properties).
 *
 * Every text of the data is shown as text; WordPress's markup through kit/InlineMarkup, which
 * runs nothing; plugin output (`customFieldsHtml`, plugin boxes, `afterHtml`) through
 * kit/LegacyHtml, with its scripts. `page` is the router's page; the page host renders its title
 * as the top-level heading.
 *
 * `saved` carries the answer of each Save Menu.
 */
export default {
	id: 'core/nav-menus',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [ 'saved' ],
};
