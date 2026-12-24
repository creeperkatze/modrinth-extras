# <img src=".github/assets/logo.svg" alt="Modrinth Extras" height="100">

Extra features for Modrinth players and creators, on the website and beyond.

![GitHub Branch Check Runs](https://img.shields.io/github/check-runs/creeperkatze/modrinth-extras/main)
![GitHub Issues](https://img.shields.io/github/issues/creeperkatze/modrinth-extras)
![GitHub Pull Requests](https://img.shields.io/github/issues-pr/creeperkatze/modrinth-extras)
[![Crowdin](https://badges.crowdin.net/modrinth-extras/localized.svg)](https://crowdin.com/project/modrinth-extras)
![GitHub Repo stars](https://img.shields.io/github/stars/creeperkatze/modrinth-extras?style=flat)

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/creeperkatze)

> [!NOTE]
> The extension is not associated with or endorsed by Modrinth.

## 🎬 Video

<a href="https://youtu.be/4S6x7NiooM4"><img src="https://img.youtube.com/vi/4S6x7NiooM4/maxresdefault.jpg" alt="Watch &quot;Make Modrinth BETTER With Extras&quot; on YouTube" width="600"></a>

[Make Modrinth BETTER With Extras](https://youtu.be/4S6x7NiooM4) by [KasaiSora](https://www.youtube.com/@KasaiSora)

## 🚀 Installation

Install from your browser's extension store:

- **[Chrome Web Store](https://chromewebstore.google.com/detail/modrinth-extras/ajmkilipadfpaefpcjfgnkejalmhdlcj)** ![Chrome Web Store Version](https://img.shields.io/chrome-web-store/v/ajmkilipadfpaefpcjfgnkejalmhdlcj?label=)![Chrome Web Store Users](https://img.shields.io/chrome-web-store/users/ajmkilipadfpaefpcjfgnkejalmhdlcj?style=flat&color=yellow)
- **[Firefox Add-Ons](https://addons.mozilla.org/firefox/addon/modrinth-extras/)** ![Mozilla Add-on Version](https://img.shields.io/amo/v/modrinth-extras?label=)![Mozilla Add-on Users](https://img.shields.io/amo/users/modrinth-extras?style=flat&color=yellow)
- **[Edge Add-Ons](https://microsoftedge.microsoft.com/addons/detail/modrinth-extras/jkfgnimibfpoohbmaibjdjdmfnjmbjcj)** ![Edge Addon Version](https://img.shields.io/badge/dynamic/json?label=&prefix=v&query=%24.version&url=https%3A%2F%2Fmicrosoftedge.microsoft.com%2Faddons%2Fgetproductdetailsbycrxid%2Fjkfgnimibfpoohbmaibjdjdmfnjmbjcj)![Edge Addon Users](https://img.shields.io/badge/dynamic/json?label=users&query=%24.activeInstallCount&url=https%3A%2F%2Fmicrosoftedge.microsoft.com%2Faddons%2Fgetproductdetailsbycrxid%2Fjkfgnimibfpoohbmaibjdjdmfnjmbjcj?style=flat&color=yellow)

Prefer to build from source? See [🔒 Building from source](#-building-from-source) below.

## ✨ Features

<!-- features:start -->
<table>
<tr>
<td width="50%"><img src="website/public/screenshots/project.png"></td>
<td width="50%"><h3>A page that matches the project</h3>Display a project's featured gallery image as a full banner background, so shaders and resource packs look the part.</td>
</tr>
<tr>
<td width="50%"><h3>Straight from the search results</h3>Download, follow, and save projects right from their cards. Save your game version and loaders as profiles, and switch between them from the popup.</td>
<td width="50%"><img src="website/public/screenshots/quick-actions.png"></td>
</tr>
<tr>
<td width="50%"><img src="website/public/screenshots/reviews.png"></td>
<td width="50%"><h3>Know what others think</h3>A new Reviews tab on project pages brings together ratings and reviews from ModDex and SpigotMC with comments from CurseForge, so you can read real opinions before you download.</td>
</tr>
<tr>
<td width="50%"><h3>Explore the full dependency tree</h3>An interactive graph lets you dig through a project's required, optional, and embedded dependencies, as deep as you want to go.</td>
<td width="50%"><img src="website/public/screenshots/dependency-explorer.png"></td>
</tr>
<tr>
<td width="50%"><img src="website/public/screenshots/popup-creator.png"></td>
<td width="50%"><h3>Modrinth, from any tab</h3>Search for projects and servers, read your notifications, accept invites, and check your creator revenue and stats, all from the extension popup.</td>
</tr>
<tr>
<td width="50%"><h3>Your year as a creator</h3>Every December and January, Wrapped looks back on your downloads, your top projects, and where your players come from. Find out what kind of creator you were, and share it all on a card.</td>
<td width="50%"><img src="website/public/screenshots/wrapped.png"></td>
</tr>
<tr>
<td width="50%"><img src="website/public/screenshots/collection-download.png"></td>
<td width="50%"><h3>A whole collection in one download</h3>Turn any collection into a modpack or zip file with every project that supports your game version and loader, required dependencies included.</td>
</tr>
<tr>
<td width="50%"><h3>Notifications, right in the header</h3>View, manage, and clear unread notifications without leaving the page you're on, with optional browser notifications and an unread badge on the extension icon.</td>
<td width="50%"><img src="website/public/screenshots/notifications.png"></td>
</tr>
<tr>
<td width="50%"><img src="website/public/screenshots/quick-search.png"></td>
<td width="50%"><h3>Find anything in seconds</h3>Press Ctrl+K or / to open a command palette style search, with faceted tags for loaders, versions, categories, and types built right into your query.</td>
</tr>
</table>
<!-- features:end -->

## 🔒 Building from source

You can build any release yourself and compare it with the published one. You need [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).

```bash
git clone --branch v2.6.4 --recurse-submodules https://github.com/creeperkatze/modrinth-extras.git
cd modrinth-extras
pnpm install
pnpm zip          # Chrome, Edge
pnpm zip:firefox  # Firefox
```

Compare the zips in `.output/` with the ones on the [releases page](https://github.com/creeperkatze/modrinth-extras/releases).

To install your build, enable **Developer mode** on `chrome://extensions` and drop the zip onto the page. In Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select the zip.

## 👨‍💻 Development

```bash
git clone --recurse-submodules https://github.com/creeperkatze/modrinth-extras.git
cd modrinth-extras
pnpm install
```

Build the extension, then load it in your browser:

| Browser      | Build                | Load                                                                                                                       |
| ------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Chrome, Edge | `pnpm build`         | On `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select `.output/chrome-mv3`               |
| Firefox      | `pnpm build:firefox` | On `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json` |

After rebuilding, reload the extension on the same page. Firefox removes temporary add-ons when it restarts.

## 🌐 Translating

Translations are managed on [Crowdin](https://crowdin.com/project/modrinth-extras). You can contribute without any technical knowledge, just pick your language and start translating.

New translations are automatically pulled every Monday.

<details>
<summary>Translators ❤️</summary>

| Language               | Translators                                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Italian                | [EmanuelPlaysDev](https://github.com/EmanuelPlays), [heytittino](https://crowdin.com/profile/heytittino)                                                                                                                              |
| French                 | [maDU59_](https://github.com/maDU59), [Sertra](https://crowdin.com/profile/sertrafurr), [Crazy10061](https://crowdin.com/profile/crazy10061)                                                                                          |
| Chinese Simplified     | [xinyihl](https://crowdin.com/profile/xinyihl), [AlexYang](https://crowdin.com/profile/A012pyshjs210), [Ethan Caldwell](https://crowdin.com/profile/ethan-caldwell)                                                                   |
| Korean                 | [젠고](https://crowdin.com/profile/minejango2)                                                                                                                                                                                        |
| Vietnamese             | [Lê](https://crowdin.com/profile/suri-cutie), [hntin](https://crowdin.com/profile/hntin)                                                                                                                                              |
| Japanese               | [Finity 2010](https://crowdin.com/profile/finity2010)                                                                                                                                                                                 |
| Russian                | [vanapro1](https://crowdin.com/profile/vanapro1), [IceBan](https://crowdin.com/profile/iceban), [knowtion](https://crowdin.com/profile/knowtion), [wixewsky](https://crowdin.com/profile/wixewsky)                                    |
| Ukrainian              | [Tenwoc](https://crowdin.com/profile/tenwoc), [CreativeTragern](https://crowdin.com/profile/creativetragern)                                                                                                                          |
| Turkish                | [penfflewithadot](https://crowdin.com/profile/penfflewithadot), [ErenTr4210](https://crowdin.com/profile/erentr4210), [Serkan Aynacı](https://crowdin.com/profile/serkanaynaci2007), [Elif PERİ](https://crowdin.com/profile/elif44p) |
| Spanish, Latin America | [Dante Li Tao](https://crowdin.com/profile/heroxp), [Peridot R.](https://crowdin.com/profile/jalea1998)                                                                                                                               |
| Arabic                 | [Hamad Alsayed](https://crowdin.com/profile/hamad_sayed)                                                                                                                                                                              |
| Spanish                | [eh eh](https://crowdin.com/profile/ehuh), [skypide](https://crowdin.com/profile/skypide), [NoctiX](https://crowdin.com/profile/noctix)                                                                                               |
| Polish                 | [lumiscosity](https://crowdin.com/profile/lumiscosity), [mai](https://crowdin.com/profile/chanjustin67), [Unndee](https://crowdin.com/profile/unndee), [PlomienIgnacy](https://crowdin.com/profile/plomienignacy)                     |
| German                 | [Johan](https://crowdin.com/profile/myxoraptor), [An Otte](https://crowdin.com/profile/a_otte), [shuck.](https://crowdin.com/profile/shuck.)                                                                                          |
| Dutch                  | [Jethro](https://crowdin.com/profile/jethromeow)                                                                                                                                                                                      |
| Thai                   | [Cathrinth](https://crowdin.com/profile/fryrvo)                                                                                                                                                                                       |
| Portuguese, Brazilian  | [GMalvestiti](https://crowdin.com/profile/gmalvestiti), [Júnior](https://crowdin.com/profile/juniu5535)                                                                                                                               |
| Hungarian              | [dani](https://crowdin.com/profile/daniyt_th)                                                                                                                                                                                         |
| Chinese Traditional    | [Shawn Andrew Chang](https://crowdin.com/profile/thesupereevee)                                                                                                                                                                       |
| Finnish                | [randomusert](https://crowdin.com/profile/randomusert)                                                                                                                                                                                |

</details>

## 🤝 Contributing

Contributions are always welcome!

Please ensure you run `pnpm lint:fix` and `pnpm fmt` before opening a pull request.

## 📜 License

AGPL-3.0
