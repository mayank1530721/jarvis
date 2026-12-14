# JARVIS Desktop Agent

The local "hands" for ULTRON. It uses only Python's standard library.

## Requirements
- Windows 10/11 (also works on macOS and Linux)
- Python 3.10+ (no extra packages)

## Run
1. Open PowerShell.
2. Enter the `desktop-agent` folder.
3. Run `py agent.py`. To pick the folder ULTRON may work in, run `py agent.py --workspace C:\path\to\folder`.
   With no option it uses a folder called `jarvis-workspace` in your home folder (created for you).
4. Copy the temporary token it prints, open Jarvis, Settings, and paste it into "Desktop agent token". Save.
5. Keep the window open while ULTRON works. The token changes every time the agent restarts.

To let ULTRON work on Jarvis itself, make the workspace a copy (clone) of your jarvis repository. Commit before
big tasks so you can undo anything.

## What ULTRON can do through it
- List and read files inside the workspace folder.
- Write files inside the workspace folder (you approve each one and see what changes).
- Run shell commands, starting in the workspace (you approve each one). Output is returned to ULTRON so he can
  fix errors and run again. Commands cannot take keyboard input and are stopped after their timeout (60 seconds
  by default, 10 minutes at most).

## Free voice and caption timing (optional)
Install once: `pip install edge-tts faster-whisper` and `winget install Gyan.FFmpeg`.
- **Edge voices:** in the Shorts studio pick a voice starting with "Edge" (free Microsoft voices; needs internet).
- **Word timing:** when the agent is running, Jarvis asks Whisper (`tiny` model, runs on your CPU) for the time of each word, so scene cuts land on the real words. Without it, cuts are estimated as before.
- First Whisper use downloads the small model (about 75 MB).

## Music (free Spotify)
Jarvis can say "play Arijit Singh" (opens Spotify's search for it on this computer; on a free account you tap play once)
and "pause", "next", "previous", "volume up/down", "mute" (Windows media keys, so they control whatever is playing).
Only `spotify:` and `open.spotify.com` links can be opened, and only the fixed media keys can be pressed. Windows only.

## Safety boundary
- It listens only on this computer (127.0.0.1), needs the token for everything except `/health`, and only accepts
  calls from the Jarvis page address it was started with. Add another address with `--origin https://example.com`.
- **File calls are confined to the workspace folder**, including through shortcuts (symbolic links). There is no
  delete call.
- **Commands are not confined.** A command runs with your own permissions and can read or change anything you can.
  That is why Jarvis asks you to approve every command, and why "Allow for this task" should only be used when you
  trust what you asked for. A short blocklist refuses a few machine-wide disasters (formatting a drive,
  `rm -rf /`, shutdown). It is a speed bump, not a sandbox.
- A model can make mistakes or be steered by text it reads in files. Read the command before approving it.
- Python bytecode caching is switched off for commands it runs, so an edited file is always the version that runs.

## Clip Desk (VISION / ULTRON)

The desktop agent also exposes the Clip Desk endpoints used by Jarvis: YouTube search, source download with captions, and FFmpeg clip cutting. Install `yt-dlp` and `ffmpeg` (Windows: `winget install yt-dlp.yt-dlp` and `winget install Gyan.FFmpeg`). Keep yt-dlp current: for pip installs use `py -m pip install -U "yt-dlp[default]"`; for the standalone executable use `yt-dlp -U`.

The downloader uses yt-dlp's maintained default YouTube client selection first, then retries with `mweb` if the first attempt fails. This is a recovery path for SABR-only client responses such as yt-dlp issue [#12482](https://github.com/yt-dlp/yt-dlp/issues/12482). It does not pin `tv` or `ios`, because YouTube's client experiments change.

If the error mentions a missing GVS PO Token or HTTP 403, install and configure a supported PO Token provider. The [official yt-dlp PO Token guide](https://github.com/yt-dlp/yt-dlp/wiki/PO-Token-Guide) recommends a provider plugin such as [bgutil-ytdlp-pot-provider](https://github.com/Brainicism/bgutil-ytdlp-pot-provider). The plugin is free/open source, but may require its own local provider setup. Captions are saved when available; the video is capped at 1080p by default and FFmpeg merges the streams into MP4.

Run the Clip Desk regression checks with `python desktop-agent/test_clipper.py` from the repository root.

## Tests
`python3 tests/test_agent.py` from the repository root.
