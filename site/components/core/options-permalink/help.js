import { computed, inject } from 'vue';
import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';

/*
 * The help of Permalink Settings: the classic screen's tabs and sidebar
 * (wp-admin/options-permalink.php, its add_help_tab() and set_help_sidebar() calls), with
 * core's strings byte for byte so that WordPress's translations apply. The sidebar's Nginx
 * documentation line shows when the endpoint says the server is Nginx (the page data's
 * `nginxHelp`, read from the frame's page).
 */

/** The target of the link in a translated string (translations may point to a localized page), else `fallback`. */
function linkTarget( text, fallback ) {
	const match = /<a\s[^>]*href="([^"]*)"/i.exec( text );
	return match ? match[ 1 ] : fallback;
}

const Overview = {
	name: 'OptionsPermalinkHelpOverview',
	components: { Interpolate },
	setup() {
		const text = {
			permalinks: computed( () => __( 'Permalinks are the permanent URLs to your individual pages and blog posts, as well as your category and tag archives. A permalink is the web address used to link to your content. The URL to each post should be permanent, and never change &#8212; hence the name permalink.', 'default' ) ),
		};
		return { text };
	},
	template: `
		<p><Interpolate :text="text.permalinks.value" /></p>
		<p>{{ $__( 'This screen allows you to choose your permalink structure. You can choose from common settings or create custom URL structures.', 'default' ) }}</p>
		<p>{{ $__( 'You must click the Save Changes button at the bottom of the screen for new settings to take effect.', 'default' ) }}</p>
	`,
};

const PermalinkSettings = {
	name: 'OptionsPermalinkHelpSettings',
	components: { Interpolate },
	setup() {
		const text = {
			/* translators: %s: Percent sign (%). */
			pick: computed( () => __( 'If you pick an option other than Plain, your general URL path with structure tags (terms surrounded by %s) will also appear in the custom structure field and your path can be further modified there.', 'default' ) ),
			/* translators: 1: %category%, 2: %tag% */
			multiple: computed( () => __( 'When you assign multiple categories or tags to a post, only one can show up in the permalink: the lowest numbered category. This applies if your custom structure includes %1$s or %2$s.', 'default' ) ),
		};
		const percent = [ { tag: 'code', text: '%' } ];
		const categoryTag = [ { tag: 'code', text: '%category%' }, { tag: 'code', text: '%tag%' } ];
		return { text, percent, categoryTag };
	},
	template: `
		<p>{{ $__( 'Permalinks can contain useful information, such as the post date, title, or other elements. You can choose from any of the suggested permalink formats, or you can craft your own if you select Custom Structure.', 'default' ) }}</p>
		<p><Interpolate :text="text.pick.value" :args="percent" /></p>
		<p><Interpolate :text="text.multiple.value" :args="categoryTag" /></p>
		<p>{{ $__( 'You must click the Save Changes button at the bottom of the screen for new settings to take effect.', 'default' ) }}</p>
	`,
};

const CustomStructures = {
	name: 'OptionsPermalinkHelpCustomStructures',
	components: { Interpolate },
	setup() {
		const text = {
			optional: computed( () => __( 'The Optional fields let you customize the &#8220;category&#8221; and &#8220;tag&#8221; base names that will appear in archive URLs. For example, the page listing all posts in the &#8220;Uncategorized&#8221; category could be <code>/topics/uncategorized</code> instead of <code>/category/uncategorized</code>.', 'default' ) ),
		};
		return { text };
	},
	template: `
		<p><Interpolate :text="text.optional.value" :tags="{ code: {} }" /></p>
		<p>{{ $__( 'You must click the Save Changes button at the bottom of the screen for new settings to take effect.', 'default' ) }}</p>
	`,
};

const Sidebar = {
	name: 'OptionsPermalinkHelpSidebar',
	components: { Interpolate },
	setup() {
		const page = inject( 'framePage', null );
		const nginx = computed( () => page?.value?.data?.nginxHelp === true );
		const text = {
			documentation: computed( () => __( '<a href="https://wordpress.org/documentation/article/settings-permalinks-screen/">Documentation on Permalinks Settings</a>', 'default' ) ),
			using: computed( () => __( '<a href="https://wordpress.org/documentation/article/customize-permalinks/">Documentation on Using Permalinks</a>', 'default' ) ),
			nginx: computed( () => __( '<a href="https://developer.wordpress.org/advanced-administration/server/web-server/nginx/">Documentation on Nginx configuration</a>.', 'default' ) ),
			forums: computed( () => __( '<a href="https://wordpress.org/support/forums/">Support forums</a>', 'default' ) ),
		};
		const links = {
			documentation: computed( () => linkTarget( text.documentation.value, 'https://wordpress.org/documentation/article/settings-permalinks-screen/' ) ),
			using: computed( () => linkTarget( text.using.value, 'https://wordpress.org/documentation/article/customize-permalinks/' ) ),
			nginx: computed( () => linkTarget( text.nginx.value, 'https://developer.wordpress.org/advanced-administration/server/web-server/nginx/' ) ),
			forums: computed( () => linkTarget( text.forums.value, 'https://wordpress.org/support/forums/' ) ),
		};
		return { nginx, text, links };
	},
	template: `
		<p><strong>{{ $__( 'For more information:', 'default' ) }}</strong></p>
		<p><Interpolate :text="text.documentation.value" :tags="{ a: { href: links.documentation.value } }" /></p>
		<p><Interpolate :text="text.using.value" :tags="{ a: { href: links.using.value } }" /></p>
		<p v-if="nginx"><Interpolate :text="text.nginx.value" :tags="{ a: { href: links.nginx.value } }" /></p>
		<p><Interpolate :text="text.forums.value" :tags="{ a: { href: links.forums.value } }" /></p>
	`,
};

/** The page's help, as core/frame reads it from the page module (see components/core/help-tabs.js). */
export const help = {
	tabs: [
		{ id: 'overview', title: () => __( 'Overview', 'default' ), component: Overview },
		{ id: 'permalink-settings', title: () => __( 'Permalink Settings', 'default' ), component: PermalinkSettings },
		{ id: 'custom-structures', title: () => __( 'Custom Structures', 'default' ), component: CustomStructures },
	],
	sidebar: Sidebar,
};
