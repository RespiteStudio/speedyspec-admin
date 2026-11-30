/**
 * The Permalink Settings form as data: which fields there are, the controls that take
 * focus, and which plugin rows and sections carry the note that this screen does not save
 * them. No Vue, no document.
 *
 * Every core field is in the endpoint's `unshown`, so that a save posts them all, as the
 * classic form does (saving only the changed ones would skip set_permalink_structure() and
 * a plugin's comparison with the previous value). `selection`, the checked radio button's
 * value (or `custom`), is posted at every save beside them, as the classic form posts it;
 * the endpoint decides what is stored from both.
 *
 * The functions are the shared settings form's (see ../settings-form/state.js), bound to
 * Permalink's fields.
 */
import { createFormState } from '../settings-form/state.js';

/** Editable fields of the screen, in screen order. `wp_random_base` only when random content redirect is enabled. */
export const FIELDS = [
	'selection',
	'permalink_structure',
	'category_base',
	'tag_base',
	'wp_random_base',
];

/** Fields whose input is kept when saving it fails: the text inputs. */
export const KEEP_INPUT = [ 'permalink_structure', 'category_base', 'tag_base', 'wp_random_base' ];

/** The control that takes focus for a field whose control id is not the field name. */
export const CONTROL_IDS = { selection: 'custom_selection' };

export const { valuesOf, changedFields, errorsOf, valuesAfterPartialSave, firstInvalid, describedBy, controlId } = createFormState( { fields: FIELDS, keepInput: KEEP_INPUT, controlIds: CONTROL_IDS } );

/**
 * Whether a plugin row or section shows the note that this screen does not save it: unless
 * the endpoint says it saves natively (`saves: true`). Before the endpoint sends `saves`,
 * every one does. A section also has it when one of its fields does not save.
 *
 * @param {{saves?: boolean, fields?: Array<{saves?: boolean}>}} item Field or section of `legacySections`.
 * @return {boolean} Whether the note is shown.
 */
export function needsNote( item ) {
	if ( item?.saves !== true ) {
		return true;
	}
	return Array.isArray( item.fields ) && item.fields.some( ( field ) => field?.saves !== true );
}
