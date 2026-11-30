import { computed } from 'vue';
import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';

/**
 * The rewrite rules the site should have, after the Permalink Settings form
 * (wp-admin/options-permalink.php, the `.htaccess` block): the classic description and the
 * rules in a read-only textarea, when the endpoint sends them (`rules`: `{ kind: 'htaccess',
 * rules }`, only on a single site whose Apache `.htaccess` is not writable and needs the
 * update; null otherwise). The endpoint decides; the block shows what it says, the rules
 * byte for byte. The classic screen's IIS block is unreachable after a normal save and is
 * never sent.
 */
export default {
	name: 'OptionsPermalinkRules',
	components: { Interpolate },
	props: {
		rules: { type: Object, default: null },
	},
	setup( props ) {
		const shown = computed( () => props.rules?.kind === 'htaccess' && typeof props.rules.rules === 'string' );
		const text = {
			/* translators: 1: .htaccess, 2: Documentation URL, 3: Ctrl + A, 4: ⌘ + A */
			description: computed( () => __( '<strong>Error:</strong> Your %1$s file is not <a href="%2$s">writable</a>, so updating it automatically was not possible. These are the mod_rewrite rules you should have in your %1$s file. Click in the field and press %3$s (or %4$s on Mac) to select all.', 'default' ) ),
			permissionsUrl: computed( () => __( 'https://developer.wordpress.org/advanced-administration/server/file-permissions/', 'default' ) ),
		};
		const args = computed( () => [
			{ tag: 'code', text: '.htaccess' },
			text.permissionsUrl.value,
			{ tag: 'kbd', text: 'Ctrl + A' },
			{ tag: 'kbd', text: '⌘ + A' },
		] );
		const tags = { strong: {}, a: ( [ url ] ) => ( { href: url } ) };
		return { shown, text, args, tags };
	},
	template: `
		<template v-if="shown">
			<p id="htaccess-description"><Interpolate :text="text.description.value" :args="args" :tags="tags" /></p>
			<p>
				<label for="rules">{{ $__( 'Rewrite rules:', 'default' ) }}</label><br>
				<textarea rows="8" class="large-text readonly" name="rules" id="rules" readonly aria-describedby="htaccess-description" :value="rules.rules"></textarea>
			</p>
		</template>
	`,
};
