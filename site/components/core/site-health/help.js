import { computed } from 'vue';
import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';

/*
 * The help of Site Health: the classic screen's Overview tab and sidebar
 * (wp-admin/site-health.php, its add_help_tab() and set_help_sidebar() calls), with core's strings
 * byte for byte so that WordPress's translations apply. WordPress registers the same help for the
 * page, and the router's takes the place of this one (core/help-tabs mergeHelp()); this one is
 * shown when the router sends none.
 */

/** The target of the link in a translated string (translations may point to a localized page), else `fallback`. */
function linkTarget( text, fallback ) {
	const match = /<a\s[^>]*href="([^"]*)"/i.exec( text );
	return match ? match[ 1 ] : fallback;
}

const Overview = {
	name: 'SiteHealthHelpOverview',
	template: `
		<p>{{ $__( 'This screen allows you to obtain a health diagnosis of your site, and displays an overall rating of the status of your installation.', 'default' ) }}</p>
		<p>{{ $__( 'In the Status tab, you can see critical information about your WordPress configuration, along with anything else that requires your attention.', 'default' ) }}</p>
		<p>{{ $__( 'In the Info tab, you will find all the details about the configuration of your WordPress site, server, and database. There is also an export feature that allows you to copy all of the information about your site to the clipboard, to help solve problems on your site when obtaining support.', 'default' ) }}</p>
	`,
};

const Sidebar = {
	name: 'SiteHealthHelpSidebar',
	components: { Interpolate },
	setup() {
		const documentation = computed( () => __( '<a href="https://wordpress.org/documentation/article/site-health-screen/">Documentation on Site Health tool</a>', 'default' ) );
		const link = computed( () => linkTarget( documentation.value, 'https://wordpress.org/documentation/article/site-health-screen/' ) );
		return { documentation, link };
	},
	template: `
		<p><strong>{{ $__( 'For more information:', 'default' ) }}</strong></p>
		<p><Interpolate :text="documentation" :tags="{ a: { href: link } }" /></p>
	`,
};

/** The page's help, as core/frame reads it from the page module (see components/core/help-tabs.js). */
export const help = {
	tabs: [
		{ id: 'overview', title: () => __( 'Overview', 'default' ), component: Overview },
	],
	sidebar: Sidebar,
};
