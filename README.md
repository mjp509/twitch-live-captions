# Live Captions for Twitch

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
