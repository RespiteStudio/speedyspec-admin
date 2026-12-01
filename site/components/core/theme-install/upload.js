import { ref } from 'vue';

/*
 * The upload of Add Themes: install_themes_upload()'s form (`p.install-help`, `form.wp-upload-form`,
 * `#themezip` and `#install-theme-submit`). Once a package is sent, the page shows the result in
 * its place, as `update.php`'s `upload-theme` step prints it with Theme_Installer_Skin:
 * ThemeUploadResult, in package-parts/upload-result.js, which `update.php`'s native page shows
 * too. The page runs them through package-parts/upload-flow.js.
 *
 * Everything WordPress decides is data: the texts, the log, the actions and where they lead, the
 * comparison's rows, which values differ, whether the overwrite is blocked and its reasons. What
 * plugins filtered (the comparison table, the overwrite actions, the complete actions) is plugin
 * output, shown through kit/LegacyHtml.
 *
 * As common.js does for `form.wp-upload-form`, Install Now is disabled until a file is chosen.
 */

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The upload form. Props: `upload` (the data's `upload`), `busy`. Emits `submit( file )`. */
export const ThemeUploadForm = {
	name: 'ThemeUploadForm',
	props: {
		upload: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'submit' ],
	setup( props, { emit } ) {
		const input = ref( null );
		const chosen = ref( false );

		function onChange() {
			chosen.value = ( input.value?.files?.length ?? 0 ) > 0 || text( input.value?.value ) !== '';
		}

		function onSubmit( event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'submit', input.value?.files?.[ 0 ] ?? null );
			}
		}

		return { input, chosen, onChange, onSubmit };
	},
	template: `
		<p class="install-help">{{ upload.help }}</p>
		<form method="post" enctype="multipart/form-data" class="wp-upload-form" @submit="onSubmit">
			<label class="screen-reader-text" for="themezip">{{ upload.fileLabel }}</label>
			<input ref="input" type="file" id="themezip" name="themezip" accept=".zip" @change="onChange" />
			{{ ' ' }}<input type="submit" name="install-theme-submit" id="install-theme-submit" class="button" :value="upload.submitLabel" :disabled="! chosen || busy" />
		</form>
	`,
};
