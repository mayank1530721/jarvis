"""Tests for the allowlisted Spotify/Windows media-key mapping. Run with python desktop-agent/test_media_controls.py."""
import importlib.util
import os
import unittest

HERE = os.path.dirname(__file__)
SPEC = importlib.util.spec_from_file_location("jarvis_agent", os.path.join(HERE, "agent.py"))
AGENT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(AGENT)


class MediaKeyTests(unittest.TestCase):
    def test_supported_actions_map_to_windows_virtual_keys(self):
        self.assertEqual(AGENT.media_key_for_action("play_pause"), 0xB3)
        self.assertEqual(AGENT.media_key_for_action("next"), 0xB0)
        self.assertEqual(AGENT.media_key_for_action("previous"), 0xB1)
        self.assertEqual(AGENT.media_key_for_action("volume_up"), 0xAF)
        self.assertEqual(AGENT.media_key_for_action("volume_down"), 0xAE)
        self.assertEqual(AGENT.media_key_for_action("mute"), 0xAD)

    def test_arbitrary_keys_are_not_accepted(self):
        self.assertIsNone(AGENT.media_key_for_action("launch_powershell"))
        self.assertIsNone(AGENT.media_key_for_action(""))

    def test_only_fixed_action_names_are_allowed(self):
        self.assertEqual(len(AGENT.MEDIA_KEYS), 6)


if __name__ == "__main__":
    unittest.main()
