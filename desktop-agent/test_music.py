"""Run: python test_music.py  (checks the media/open whitelists; sends no keys on non-Windows)."""
import agent


def expect_error(fn, arg):
    try:
        fn(arg)
    except agent.ApiError:
        return
    raise AssertionError("expected ApiError for %r" % (arg,))


for bad in ["file:///c:/windows/system32/calc.exe", "https://evil.com/x", "spotify:search:a b", "javascript:alert(1)", "", "spotify:" + "a" * 400]:
    expect_error(agent.do_open_music, bad)
for bad in ["format", "", None]:
    expect_error(agent.do_media, bad)
assert agent.SPOTIFY_RE.match("spotify:search:arijit%20singh")
assert agent.SPOTIFY_RE.match("https://open.spotify.com/search/lofi%20beats")
print("music whitelist checks passed")
