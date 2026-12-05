/**
 * Network Settings' form as data: the fields WordPress gives in `data.sections`, their values as
 * the form holds them, what a save sends, and the classic markup of each control. No Vue, no
 * document.
 *
 * WordPress decides which sections and rows show, every value, label and text
 * (wp_admin_get_network_settings()); this module only reads them. The markup of a control (its
 * classes, size, the value a checkbox posts) is the classic form's (`network/settings.php`), fixed
 * by its name.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/**
 * The names the form posts, in screen order (wp_admin_network_settings_names()): classic's 22,
 * with `admin_site_url` (the detached admin's address, since 1.1.0) after the network admin email.
 */
export const FIELDS = [
	'site_name', 'new_admin_email', 'admin_site_url',
	'registration', 'registrationnotification', 'add_new_users', 'illegal_names', 'limited_email_domains', 'banned_email_domains',
	'welcome_email', 'welcome_user_email', 'first_post', 'first_page', 'first_comment', 'first_comment_author', 'first_comment_email', 'first_comment_url',
	'upload_space_check_disabled', 'blog_upload_space', 'upload_filetypes', 'fileupload_maxk',
	'WPLANG',
	'menu_items',
];

/** The fields whose typed value stays when a save fails (the selectors show the saved value again). */
export const KEEP_INPUT = FIELDS.filter( ( name ) => ! [ 'registration', 'WPLANG' ].includes( name ) );

/** The control that takes focus for a field whose control id is not its name. */
export const CONTROL_IDS = { new_admin_email: 'admin_email', registration: 'registration1' };

const TYPES = new Set( [ 'text', 'email', 'url', 'number', 'textarea', 'radio', 'checkbox', 'language', 'menu' ] );

/** Whether a row of the data is one the page shows: a name and a known type. Pure. */
const isField = ( field ) => typeof field?.name === 'string' && field.name !== '' && TYPES.has( field.type );

/** The sections WordPress gives, each with its rows (a nested `input` kept only when it is a field). Pure. */
export function sectionsOf( data ) {
	return list( data?.sections )
		.filter( ( section ) => typeof section?.id === 'string' && typeof section?.title === 'string' )
		.map( ( section ) => ( {
			...section,
			fields: list( section.fields ).filter( isField ).map( ( field ) => ( { ...field, input: isField( field.input ) ? field.input : null } ) ),
		} ) );
}

/** Every row of the sections, with the controls nested in a row's text, in screen order. Pure. */
export const rowsOf = ( data ) => sectionsOf( data ).flatMap( ( section ) => section.fields.flatMap( ( field ) => ( field.input ? [ field, field.input ] : [ field ] ) ) );

/** The menus a site administrator may be given (`menuItems`), each with a key and a label. Pure. */
export const menuItemsOf = ( data ) => list( data?.menuItems ).filter( ( item ) => typeof item?.key === 'string' && item.key !== '' ).map( ( item ) => ( { key: item.key, label: text( item.label ) } ) );

/**
 * The menus as the form holds them: the checked keys, sorted and unique, as one JSON string. A
 * string, so the shared form's `!==` compares the menus by what is checked (an object would be a
 * new one, or Vue's proxy of it, after every render, and the form would never be clean). Pure.
 *
 * @param {string[]} keys The checked menu keys.
 * @return {string} The value.
 */
export const menusValue = ( keys ) => JSON.stringify( [ ...new Set( list( keys ).map( String ) ) ].sort() );

/** The checked menu keys of a menus value (menusValue()); none for anything else. Pure. */
export function checkedMenus( value ) {
	try {
		return list( JSON.parse( typeof value === 'string' ? value : '[]' ) ).filter( ( key ) => typeof key === 'string' );
	} catch {
		return [];
	}
}

/** The menus value with `key` checked or not. Pure. */
export const withMenu = ( value, key, checked ) => menusValue( checked ? [ ...checkedMenus( value ), key ] : checkedMenus( value ).filter( ( item ) => item !== key ) );

/**
 * A row's value as the form holds it: a checkbox's whether it is checked, the menus as the checked
 * keys among the menus WordPress gives (menusValue()), any other a string. Pure.
 *
 * @param {object} field The row.
 * @param {object} data  The page data (`menuItems`).
 * @return {string|boolean} The value.
 */
export function valueOf( field, data ) {
	if ( field.type === 'checkbox' ) {
		return field.value === true;
	}
	if ( field.type === 'menu' ) {
		const checked = list( field.value ).map( String );
		return menusValue( menuItemsOf( data ).map( ( { key } ) => key ).filter( ( key ) => checked.includes( key ) ) );
	}
	return text( field.value );
}

/**
 * The settings the shared form reads (see use-settings-form.js `settingsOf`): the page data with
 * each shown field's value at the top level, under its name. A save's answer is the page data
 * again, so it is read the same way. Pure.
 *
 * @param {object} data The page data, or a save's answer.
 * @return {object} The data and the values.
 */
export function settingsOf( data ) {
	const settings = { ...( object( data ) ?? {} ) };
	for ( const field of rowsOf( data ) ) {
		if ( FIELDS.includes( field.name ) ) {
			settings[ field.name ] = valueOf( field, data );
		}
	}
	return settings;
}

/**
 * What every save sends, as classic posts the whole form (F2): each shown field with the value the
 * form has, checkboxes as booleans, and `menu_items` (held as menusValue()) as an object of the
 * checked menus, each true (`{}` when none is). Pure.
 *
 * @param {object} values The form's values.
 * @return {object} Field => value.
 */
export function classicFields( values ) {
	const body = {};
	for ( const name of FIELDS ) {
		if ( ! Object.hasOwn( values, name ) ) {
			continue;
		}
		if ( name === 'menu_items' ) {
			const menus = {};
			for ( const key of checkedMenus( values[ name ] ) ) {
				menus[ key ] = true;
			}
			body[ name ] = menus;
		} else {
			body[ name ] = values[ name ];
		}
	}
	return body;
}

/** The id of a row's description, as classic names it (`illegal_names` → `illegal-names-desc`). Pure. */
export const descriptionId = ( field ) => text( field?.id ).replace( /_/g, '-' ) + '-desc';

// The classic markup of the controls, by name (network/settings.php:127-416).
const LARGE = { class: 'large-text', size: '45' };
const NEW_SITE_TEXTAREA = { class: 'large-text', rows: '5', cols: '45' };
const NEW_SITE_INPUT = { size: '40' };
const MARKUP = {
	site_name: { class: 'regular-text' },
	new_admin_email: { class: 'regular-text' },
	illegal_names: LARGE,
	limited_email_domains: { cols: '45', rows: '5' },
	banned_email_domains: { cols: '45', rows: '5' },
	welcome_email: NEW_SITE_TEXTAREA,
	welcome_user_email: NEW_SITE_TEXTAREA,
	first_post: NEW_SITE_TEXTAREA,
	first_page: NEW_SITE_TEXTAREA,
	first_comment: NEW_SITE_TEXTAREA,
	first_comment_author: NEW_SITE_INPUT,
	first_comment_email: NEW_SITE_INPUT,
	first_comment_url: NEW_SITE_INPUT,
	blog_upload_space: { style: 'width: 100px' },
	upload_filetypes: LARGE,
	fileupload_maxk: { style: 'width: 100px' },
};

/** The attributes of a control besides its name, id and value: classic's, by name. Pure. */
export const markupOf = ( field ) => MARKUP[ field?.name ] ?? {};

// The value each checkbox posts on the classic form.
const CHECKBOX_VALUES = { registrationnotification: 'yes', add_new_users: '1', upload_space_check_disabled: '0' };

/** The `value` attribute of a checkbox, as classic prints it. Pure. */
export const checkboxValue = ( field ) => CHECKBOX_VALUES[ field?.name ] ?? '1';

/** Whether a row's heading is a label of its control (a field with one control of its own). Pure. */
export const labelled = ( field ) => [ 'text', 'email', 'url', 'number', 'textarea', 'language' ].includes( field?.type );

/**
 * A text around a control (`Limit total size of files uploaded to %s MB`, `%s KB`), split at its
 * `%s`: what comes before the control and what comes after. Pure.
 *
 * @param {string|null} given The text.
 * @return {{before: string, after: string}} The parts.
 */
export function around( given ) {
	const value = text( given );
	const at = value.indexOf( '%s' );
	return at === -1 ? { before: value, after: '' } : { before: value.slice( 0, at ), after: value.slice( at + 2 ) };
}

/** The class token of a notice's type: one class token, `info` when it is not one. Pure. */
export const noticeType = ( type ) => ( /^[a-z-]+$/.test( text( type ) ) ? text( type ) : 'info' );
