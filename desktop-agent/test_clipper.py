"""Regression tests for the yt-dlp SABR fallback in Clip Desk.

Run from the repository root: python -m unittest desktop-agent.test_clipper
"""
import os
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(__file__))
import clipper


class FetchCommandTests(unittest.TestCase):
    def test_default_command_uses_maintained_client_selection(self):
        args = clipper._fetch_command("clips/source", "https://www.youtube.com/watch?v=abc")
        self.assertIn("bv*[height<=1080]+ba/b[height<=1080]/b", args)
        self.assertNotIn("--extractor-args", args)
        self.assertEqual(args[-1], "https://www.youtube.com/watch?v=abc")

    def test_mweb_fallback_is_explicit_and_can_use_installed_po_token_provider(self):
        args = clipper._fetch_command("clips/source", "https://youtu.be/abc", "mweb")
        i = args.index("--extractor-args")
        self.assertEqual(args[i + 1], "youtube:player_client=default,mweb")

    def test_fallback_retries_mweb_after_default_failure(self):
        with patch.object(clipper, "_run", side_effect=[
            clipper.ClipError("SABR formats unavailable"),
            "clips/source/abc.mp4\n",
        ]) as run:
            lines = clipper._download_with_fallback("clips/source", "https://youtu.be/abc")
        self.assertEqual(lines, ["clips/source/abc.mp4"])
        self.assertEqual(run.call_count, 2)
        self.assertNotIn("--extractor-args", run.call_args_list[0].args[0])
        self.assertIn("youtube:player_client=default,mweb", run.call_args_list[1].args[0])

    def test_failure_explains_po_token_provider(self):
        with patch.object(clipper, "_run", side_effect=clipper.ClipError("HTTP Error 403")):
            with self.assertRaises(clipper.ClipError) as ctx:
                clipper._download_with_fallback("clips/source", "https://youtu.be/abc")
        self.assertIn("PO Token provider", str(ctx.exception))
        self.assertIn("bgutil-ytdlp-pot-provider", str(ctx.exception))

    def test_fetch_saves_video_after_retry(self):
        with tempfile.TemporaryDirectory() as root:
            folder = os.path.join(root, "clips", "source")
            os.makedirs(folder)
            video = os.path.join(folder, "abc.mp4")
            def fake_run(args, timeout):
                if "--extractor-args" not in args:
                    raise clipper.ClipError("SABR-only response")
                with open(video, "wb") as f:
                    f.write(b"video")
                return video + "\n"
            with patch.object(clipper, "need"), patch.object(clipper, "_run", side_effect=fake_run):
                result = clipper.fetch(root, "https://youtu.be/abc")
            self.assertEqual(result["source"], "clips/source/abc.mp4")
            self.assertEqual(result["transcript"], "")


class ExistingClipLogicTests(unittest.TestCase):
    def test_vtt_parsing_keeps_timestamps_and_text(self):
        vtt = """WEBVTT

00:00:01.000 --> 00:00:03.000
Hello there.

00:00:25.000 --> 00:00:27.000
This is the next line.
"""
        result = clipper.parse_vtt(vtt, block=20)
        self.assertIn("[00:01] Hello there.", result)
        self.assertIn("[00:25] This is the next line.", result)

    def test_segments_still_enforce_duration_and_count(self):
        self.assertEqual(len(clipper.validate_segments([{"start": 0, "end": 10}])), 1)
        with self.assertRaises(clipper.ClipError):
            clipper.validate_segments([{"start": 0, "end": 4}])
        with self.assertRaises(clipper.ClipError):
            clipper.validate_segments([{"start": 0, "end": 10}] * 9)


if __name__ == "__main__":
    unittest.main()
