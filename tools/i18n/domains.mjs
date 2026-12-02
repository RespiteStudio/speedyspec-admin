/**
 * Where each text domain may be used.
 *
 * `default` is WordPress core's own domain. The screens converted from core (General, Media,
 * Writing, Reading, Discussion, Privacy and Permalink Settings, the Dashboard, Comments, Edit Comment, Posts, Media, Terms, Links, Users, Add User, Profile, Edit User, Authorize Application, the Connection Information and plugin information dialogs, Plugins, Themes, Add Themes, the Theme and Plugin File Editors, WordPress Updates and the update.php actions, the About pages, Menus, Widgets, Press This, Upload New Media, Compare Revisions, My Sites, Site Health, Available Tools, Import, Export, Export and Erase Personal Data, the Privacy Policy Guide, and the network admin's All Sites, Add Site, Edit Site, Users, Add User, Themes, Network Settings, Upgrade Network and Network Setup, with a site's Delete Site, so far) use core's source strings byte for byte under that domain, so
 * that the language packs WordPress already has apply to them. Everything else the admin
 * site owns is `wp-admin-site`. A converted core page is added to this list (one place)
 * when it is converted. So are the shared parts converted from core's screen chrome (Screen
 * Options, meta boxes), whose strings come from class-wp-screen.php, template.php and
 * postbox.js, and the shared list table layer (core/list-table and its parts), whose strings
 * come from class-wp-list-table.php.
 */
export const CORE_PAGE_PATHS = [
	'site/components/core/options-general.js',
	'site/components/core/options-general/',
	'site/components/core/options-media.js',
	'site/components/core/options-media/',
	'site/components/core/options-writing.js',
	'site/components/core/options-writing/',
	'site/components/core/options-reading.js',
	'site/components/core/options-reading/',
	'site/components/core/options-discussion.js',
	'site/components/core/options-discussion/',
	'site/components/core/options-privacy.js',
	'site/components/core/options-privacy/',
	'site/components/core/options-permalink.js',
	'site/components/core/options-permalink/',
	'site/components/core/options-all.js',
	'site/components/core/options-all/',
	'site/components/core/screen-options.js',
	'site/components/core/meta-box.js',
	'site/components/core/meta-box-holder.js',
	'site/components/core/dashboard.js',
	'site/components/core/dashboard/',
	'site/components/core/dashboard-parts/',
	'site/components/core/dashboard-welcome.js',
	'site/components/core/dashboard-browser-nag.js',
	'site/components/core/dashboard-php-nag.js',
	'site/components/core/dashboard-site-health.js',
	'site/components/core/dashboard-at-a-glance.js',
	'site/components/core/dashboard-network-right-now.js',
	'site/components/core/dashboard-activity.js',
	'site/components/core/dashboard-recent-comments.js',
	'site/components/core/dashboard-quick-draft.js',
	'site/components/core/dashboard-events-news.js',
	'site/components/core/list-table.js',
	'site/components/core/list-table-views.js',
	'site/components/core/list-table-search.js',
	'site/components/core/list-table-nav.js',
	'site/components/core/list-table-parts/',
	'site/components/core/inline-edit.js',
	'site/components/core/terms-checklist.js',
	'site/components/core/tags-suggest.js',
	// The password rows of the user forms (user-profile.js) and core's strength meter labels (pwsL10n).
	'site/components/core/user-password.js',
	'site/runtime/password-strength.js',
	'site/components/core/edit-comments.js',
	'site/components/core/edit-comments/',
	'site/components/core/edit-posts.js',
	'site/components/core/edit-posts/',
	'site/components/core/edit-tags.js',
	'site/components/core/edit-tags/',
	'site/components/core/term-edit.js',
	'site/components/core/link-manager.js',
	'site/components/core/link-manager/',
	'site/components/core/link-edit.js',
	'site/components/core/link-edit/',
	'site/components/core/upload.js',
	'site/components/core/upload/',
	'site/components/core/comment-edit.js',
	'site/components/core/comment-edit/',
	'site/components/core/comment-moderate.js',
	'site/components/core/users.js',
	'site/components/core/users/',
	'site/components/core/users-delete.js',
	'site/components/core/user-new.js',
	'site/components/core/user-new/',
	'site/components/core/user-edit.js',
	'site/components/core/user-edit/',
	'site/components/core/authorize-application.js',
	// The About pages (about.php, credits.php, freedoms.php, privacy.php, contribute.php).
	'site/components/core/about.js',
	'site/components/core/about/',
	// The Connection Information dialog (request_filesystem_credentials()) and the plugin information
	// dialog (install_plugin_information()), shared by the Plugins pages.
	'site/components/core/filesystem-credentials.js',
	'site/components/core/plugin-information.js',
	// The Plugins list (plugins.php, WP_Plugins_List_Table, updates.js).
	'site/components/core/plugins.js',
	'site/components/core/plugins/',
	// Add Plugins (plugin-install.php, WP_Plugin_Install_List_Table, plugin-install.js, updates.js).
	'site/components/core/plugin-install.js',
	'site/components/core/plugin-install/',
	// The package layer both Plugins pages share (updates.js's texts, as its leave warning).
	'site/components/core/package-parts/',
	// Themes (themes.php, its tmpl-theme and tmpl-theme-single templates, theme.js, updates.js).
	'site/components/core/themes.js',
	'site/components/core/themes/',
	// Add Themes (theme-install.php, its tmpl-theme and tmpl-theme-preview templates, theme.js, updates.js).
	'site/components/core/theme-install.js',
	'site/components/core/theme-install/',
	// The Theme and Plugin File Editors (theme-editor.php, plugin-editor.php, wp_print_file_editor_templates(), theme-plugin-editor.js).
	'site/components/core/file-editor.js',
	'site/components/core/file-editor/',
	// WordPress Updates (update-core.php, updates.js's leave warning).
	'site/components/core/update-core.js',
	'site/components/core/update-core/',
	// The update.php actions (update.php, the upgrader skins' texts).
	'site/components/core/update-package.js',
	// Available Tools (tools.php).
	'site/components/core/tools.js',
	// Import (import.php, updates.js's importer install).
	'site/components/core/import.js',
	'site/components/core/import/',
	// Export (export.php, export_add_js()).
	'site/components/core/export.js',
	'site/components/core/export/',
	// Export and Erase Personal Data (export-personal-data.php, erase-personal-data.php, the request list tables, privacy-tools.js).
	'site/components/core/privacy-requests.js',
	'site/components/core/privacy-requests/',
	// The Privacy Policy Guide (privacy-policy-guide.php, privacy-tools.js's accordion and copy).
	'site/components/core/privacy-policy-guide.js',
	'site/components/core/privacy-policy-guide/',
	// All Sites and its confirmations (network/sites.php, WP_MS_Sites_List_Table).
	'site/components/core/sites.js',
	'site/components/core/sites/',
	'site/components/core/sites-confirm.js',
	// Add Site (network/site-new.php).
	'site/components/core/site-new.js',
	'site/components/core/site-new/',
	// Edit Site's Info and Settings (network/site-info.php, network/site-settings.php) and their shared tab strip (network_edit_site_nav()).
	'site/components/core/site-edit-nav.js',
	'site/components/core/site-info.js',
	'site/components/core/site-settings.js',
	'site/components/core/site-settings/',
	// Edit Site's Users (network/site-users.php).
	'site/components/core/site-users.js',
	'site/components/core/site-users/',
	// Edit Site's Themes (network/site-themes.php, WP_MS_Themes_List_Table in site-themes-network).
	'site/components/core/site-themes.js',
	// A site admin's Delete Site (ms-delete-site.php).
	'site/components/core/site-delete.js',
	// The network admin's Users list and its delete confirmation (network/users.php, WP_MS_Users_List_Table, confirm_delete_users()).
	'site/components/core/network-users.js',
	'site/components/core/network-users/',
	'site/components/core/network-users-delete.js',
	'site/components/core/network-users-delete/',
	// The network admin's Add User (network/user-new.php).
	'site/components/core/network-user-new.js',
	// The network admin's Themes list (network/themes.php, WP_MS_Themes_List_Table, updates.js on themes-network).
	'site/components/core/network-themes.js',
	'site/components/core/network-themes/',
	// The table and rows the network Themes list shares with Edit Site's Themes tab (WP_MS_Themes_List_Table).
	'site/components/core/ms-themes-parts/',
	// The network admin's Network Settings (network/settings.php, network_settings_add_js()).
	'site/components/core/network-settings.js',
	'site/components/core/network-settings/',
	// The network admin's Upgrade Network (network/upgrade.php) and its batch loop.
	'site/components/core/network-upgrade.js',
	'site/components/core/network-upgrade/',
	// Network Setup (network.php in a site's admin, network/setup.php in the network admin): its two steps.
	'site/components/core/network-setup.js',
	'site/components/core/network-setup/',
	// Menus (nav-menus.php, Walker_Nav_Menu_Edit, nav-menu.js).
	'site/components/core/nav-menus.js',
	'site/components/core/nav-menus/',
	// Widgets (widgets-form.php, wp_widget_control(), widgets.js).
	'site/components/core/widgets.js',
	'site/components/core/widgets/',
	// Press This (press-this.php's prompt, updates.js's install texts).
	'site/components/core/press-this.js',
	// Upload New Media (media-new.php, media_upload_form(), handlers.js, async-upload.php).
	'site/components/core/media-new.js',
	'site/components/core/media-new/',
	// Compare Revisions (revision.php, revisions.js and its templates).
	'site/components/core/revisions.js',
	'site/components/core/revisions/',
	// My Sites (my-sites.php, choose_primary_blog()).
	'site/components/core/my-sites.js',
	// Site Health (site-health.php, its tmpl-health-check-issue template, site-health.js).
	'site/components/core/site-health.js',
	'site/components/core/site-health/',
];

/** Whether `path` (site-relative, with `/`) belongs to a converted core page. */
export const isCorePage = ( path ) => CORE_PAGE_PATHS.some( ( entry ) => ( entry.endsWith( '/' ) ? path.startsWith( entry ) : path === entry ) );
