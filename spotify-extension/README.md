# JARVIS Spotify Companion (free Chrome extension)

This is a free Manifest V3 companion for Spotify Web. It does not use Spotify's Web API, OAuth, Premium features, passwords, or client secrets.

## Install (unpacked)
1. Download or clone this repository and open the `spotify-extension` folder.
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select the `spotify-extension` folder.
5. Pin **JARVIS Spotify Companion** from Chrome's Extensions menu.
6. Open and sign in to https://open.spotify.com, then reload that tab once.
7. Click the extension icon and press Refresh. Choose a playlist to open it; the extension then attempts to press Spotify's Play control. Use the transport buttons for previous, play/pause and next.

## Notes and limitations
- Spotify Web's page structure and labels can change. Playlist discovery and play-button automation are best-effort and may need selector updates.
- This extension interacts with the Spotify Web page in the user's browser. It does not bypass Spotify account restrictions, ads, or plan limitations.
- Playback control requires Spotify Web to be open and available in a tab. Keep the Spotify tab open.
- Track metadata is best-effort; Spotify may change the page's accessible labels.
- This initial version is a companion popup, not yet embedded into the JARVIS dashboard. It requests access only to Spotify Web tabs.
