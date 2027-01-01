# Live Captions for Twitch

<p>
<img src="https://img.shields.io/github/stars/mjp509/twitch-live-captions?style=for-the-badge&label=stars&color=f47ee4&labelColor=1d181d&logo=github" alt="stars">
<img src="https://img.shields.io/github/forks/mjp509/twitch-live-captions?style=for-the-badge&label=forks&color=f47ee4&labelColor=1d181d&logo=github" alt="forks">
<img src="https://img.shields.io/github/last-commit/mjp509/twitch-live-captions?style=for-the-badge&label=last%20commit&color=f47ee4&labelColor=1d181d" alt="last commit">
<img src="https://img.shields.io/github/license/mjp509/twitch-live-captions?style=for-the-badge&label=license&color=f47ee4&labelColor=1d181d" alt="license">
<img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmjp509%2Fmjp509%2Fmain%2Fprofile%2Fbadges%2Ftwitch-live-captions-views.json&style=for-the-badge&cacheSeconds=3600" alt="views">
</p>
<p>
<img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5">
<img src="https://img.shields.io/badge/CSS-663399?style=for-the-badge&logo=css&logoColor=white" alt="CSS">
<img src="https://img.shields.io/badge/WebAssembly-654FF0?style=for-the-badge&logo=webassembly&logoColor=white" alt="WebAssembly">
<img src="https://img.shields.io/badge/Moonshine-1d181d?style=for-the-badge" alt="Moonshine">
<img src="https://img.shields.io/badge/OBS%20WebSocket-302E31?style=for-the-badge&logo=obsstudio&logoColor=white" alt="OBS WebSocket">
<img src="https://img.shields.io/badge/Twitch-9146FF?style=for-the-badge&logo=twitch&logoColor=white" alt="Twitch">
</p>

Types what you say on your stream, so deaf and hard of hearing viewers can follow along. Free, no account, no limits.

**[Open the captions page](https://mjp509.github.io/twitch-live-captions/)**

![The captions page, connected to OBS, with a preview of the captions](screenshot.png)

## Set it up

1. Open the [captions page](https://mjp509.github.io/twitch-live-captions/) in Chrome or Edge, on the PC you stream from.
2. In OBS, open **Tools → WebSocket Server Settings**, tick **Enable WebSocket server**, click **Show Connect Info** and copy the **Server Password**.
3. Paste it on the page and click **Connect**. If the browser asks to access other apps and services on this device, click **Allow**: that's OBS.
4. Click **Add captions to this scene**. Do it again in every scene that needs captions.
5. Click **Start captions** and allow the microphone. The first time, it downloads the speech to text (166 MB).

When you stream, open the page and keep the tab open. It's fine in the background, and it connects and starts by itself next time.

## What it does

- **On-screen captions** in OBS. You choose the size, place, colors and number of lines.
- **A CC button** in the video player, for viewers who prefer to turn captions on themselves.
- **Pauses when you mute.** If your mic is muted in OBS, or isn't in the current scene, nothing is typed.
- **Your names, spelled right.** Add your channel name, friends and games under Extras.
- **Hides slurs**, plus any words you add.

## Good to know

- **It makes mistakes.** In a test with 2½ minutes of clear reading, 94 of 100 words were right. With loud game sound in the mic it was 86. A headset and a mic close to your mouth help.
- Words appear about 1.5 seconds after you say them.
- English only.
- It uses some of your processor. If the page says your PC can't keep up, pick **Lighter**.
- Your voice stays on your PC. The page only downloads the speech to text. Your settings and the OBS password are saved in your browser, on your PC.
- If you'd rather have a plugin inside OBS, look at [LocalVocal](https://obsproject.com/forum/resources/localvocal-local-live-captions-translation-on-the-go.1769/). It's also free, and can translate.

## For developers

No build step and nothing to install. `npm start` runs the page on http://localhost:4001 and `npm test` runs the tests (Node 20 or newer).

The page listens to the mic, a worker turns it into text with [Moonshine](https://github.com/moonshine-ai/moonshine), and the text goes through OBS's WebSocket server to a browser source (`overlay.html`). OBS doesn't allow microphones inside browser sources, which is why the page runs in a normal browser.

Code is under the [MIT license](LICENSE). Moonshine is also MIT, see `vendor/moonshine/LICENSE`.

Not affiliated with or endorsed by Twitch or the OBS Project. Twitch is a trademark of Twitch Interactive, Inc.

Made by [itsmotch](https://twitch.tv/itsmotch). More stream tools at [itsmotch.com](https://itsmotch.com).
