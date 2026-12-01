import { ref } from 'vue';
import LegacyHtml from '../../../kit/LegacyHtml.js';

/*
 * The upload of Add Plugins: install_plugins_upload()'s form (`.upload-plugin`, `form.wp-upload-form`,
 * `#pluginzip` and `#install-plugin-submit`), what plugins print after it (`install_plugins_upload`,
 * kit/LegacyHtml). Once a package is sent, the page shows the result in its place, as `update.php`'s
 * `upload-plugin` step prints it with Plugin_Installer_Skin: UploadResult, in
 * package-parts/upload-result.js, which `update.php`'s native page shows too.
 *
 * Everything WordPress decides is data: the texts, the log, the actions and where they lead, the
 * comparison's rows, which values differ, whether the overwrite is blocked and its reasons. What
 * plugins filtered (the comparison table, the overwrite actions, the complete actions) is plugin
 * output, shown through kit/LegacyHtml.
 *
 * As common.js does for `form.wp-upload-form`, Install Now is disabled until a file is chosen.
 */

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/**
 * The upload form. Props: `upload` (the data's `upload`), `busy`. Emits `submit( file )`. What
 * plugins print after the form is plugin output; its admin links open through the router.
 */
export const UploadForm = {
	name: 'PluginUploadForm',
	components: { LegacyHtml },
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
			const file = input.value?.files?.[ 0 ] ?? null;
			if ( props.busy ) {
				return;
			}
			emit( 'submit', file );
		}

		return { input, chosen, onChange, onSubmit };
	},
	template: `
		<div class="upload-plugin">
			<p class="install-help">{{ upload.help }}</p>
			<form method="post" enctype="multipart/form-data" class="wp-upload-form" @submit="onSubmit">
				<label class="screen-reader-text" for="pluginzip">{{ upload.fileLabel }}</label>
				<input ref="input" type="file" id="pluginzip" name="pluginzip" accept=".zip" @change="onChange" />
				{{ ' ' }}<input type="submit" name="install-plugin-submit" id="install-plugin-submit" class="button" :value="upload.submitLabel" :disabled="! chosen || busy" />
			</form>
		</div>
		<LegacyHtml v-if="typeof upload.hooksHtml === 'string'" :html="upload.hooksHtml" />
	`,
};
