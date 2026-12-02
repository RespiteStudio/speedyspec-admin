const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** The options of the Default Language select WordPress gives, each with a string value. Pure. */
export const optionsOf = ( language ) => list( object( language )?.options ).filter( ( option ) => typeof option?.value === 'string' );

/** The optgroup labels of the select (installed, available), when WordPress groups it. Pure. */
export function groupsOf( language ) {
	const given = object( object( language )?.groups );
	return given && typeof given.installed === 'string' && typeof given.available === 'string' ? given : null;
}

/**
 * Whether a save with `value` chosen downloads a language, as network_settings_add_js() decides on
 * submit: the chosen option is not installed (no `data-installed`). Pure.
 *
 * @param {object|null} language The data's `language` (null: no Language section).
 * @param {string}      value    The chosen locale.
 * @return {boolean} Whether the spinner shows while the save runs.
 */
export function installs( language, value ) {
	const option = optionsOf( language ).find( ( given ) => given.value === String( value ?? '' ) );
	return Boolean( option ) && option.installed !== true;
}

/**
 * Network Settings' Default Language select (`#WPLANG`, name `WPLANG`), as wp_dropdown_languages()
 * prints it: the options WordPress gives, in its two groups (Installed, Available) when it groups
 * them, an installed option marked `data-installed`. Labels are text.
 */
export default {
	name: 'NetworkSettingsLanguage',
	props: {
		language: { type: Object, required: true },
		modelValue: { type: String, default: '' },
		describedBy: { type: String, default: null },
	},
	emits: [ 'update:modelValue' ],
	setup( props ) {
		return {
			options: () => optionsOf( props.language ),
			groups: () => groupsOf( props.language ),
			grouped: ( installed ) => optionsOf( props.language ).filter( ( option ) => ( option.installed === true ) === installed ),
		};
	},
	template: `
		<select name="WPLANG" id="WPLANG" :value="modelValue" :aria-describedby="describedBy" @change="$emit( 'update:modelValue', $event.target.value )">
			<template v-if="groups()">
				<optgroup :label="groups().installed">
					<option v-for="option in grouped( true )" :key="option.value" :value="option.value" data-installed="1" :selected="option.value === modelValue">{{ option.label }}</option>
				</optgroup>
				<optgroup :label="groups().available">
					<option v-for="option in grouped( false )" :key="option.value" :value="option.value" :selected="option.value === modelValue">{{ option.label }}</option>
				</optgroup>
			</template>
			<template v-else>
				<option v-for="option in options()" :key="option.value" :value="option.value" :data-installed="option.installed === true ? '1' : null" :selected="option.value === modelValue">{{ option.label }}</option>
			</template>
		</select>
	`,
};
