/**
 * Contract of the Permalink Settings page (`options-permalink.php`).
 *
 * `data` is what `wp-admin/v1/settings/permalink` returns (the page's router data): the
 * field values as the controls show them (`selection`, the checked radio button's value or
 * `custom`; `permalink_structure`; `category_base`; `tag_base`; and `wp_random_base` when
 * random content redirect is enabled), `unshown` (every core field, which a save sends as
 * shown), `structures` (the common structures: `id`, `label`, `value`, `example`), `checked`
 * (the checked structure's id, or `custom`), `custom` (`value`, and `urlBase`, the URL the
 * custom structure follows), `tags` (the structure tags after
 * `available_permalink_structure_tags`: `tag` and its plain-text `label`, `added`, `removed`
 * and `used` texts), `optional` (`blogPrefix`, `categoryBase`, `tagBase`, `randomBase`, null
 * when the Random base row is not shown, and `urlBase`), `rules` (null, or `{ kind:
 * 'htaccess', rules }` when the site should update its `.htaccess` by hand), `nginxHelp`
 * (whether the help sidebar links the Nginx documentation), `legacySections` (the fields
 * plugins add to the `optional` section and their sections; a field or section with `saves:
 * true` is saved natively, the others show the note that this screen does not save them),
 * `title` and `bodyClasses`. `page` is the router's page. The page host renders the page
 * title as the top-level heading; an implementation renders none of its own.
 *
 * Slots `before-fields` (at the start of the form) and `after-fields` (after the Optional
 * table, before the sections plugins add) and `after-submit` get `values` (the form's
 * current values), `setValue( name, value )` and `errors` (field name => message). `saved`
 * carries the settings returned by a successful save.
 */
const fieldSlot = {
	props: {
		values: { type: 'Object', required: true },
		setValue: { type: 'Function', required: true },
		errors: { type: 'Object', required: true },
	},
};

export default {
	id: 'core/options-permalink',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {
		'before-fields': fieldSlot,
		'after-fields': fieldSlot,
		'after-submit': fieldSlot,
	},
	emits: [ 'saved' ],
};
