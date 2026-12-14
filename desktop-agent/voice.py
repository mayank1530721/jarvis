"""Free local voice for Jarvis: Microsoft Edge voices (edge-tts) and word timings (faster-whisper).

Both are optional installs:  pip install edge-tts faster-whisper   (and ffmpeg on PATH).
Nothing here touches your files; temporary files live in a temp folder and are removed.
"""
import base64
import re
import shutil
import subprocess
import sys
import tempfile
import os

VOICE_RE = re.compile(r"^[A-Za-z]{2,3}-[A-Za-z]{2,4}(-[A-Za-z]+)?-[A-Za-z]+Neural$")
RATE_RE = re.compile(r"^[+-]\d{1,3}%$")
MODELS = ("tiny", "base", "small")
MAX_TEXT = 6000
MAX_WAV = 40 * 1024 * 1024


class VoiceError(Exception):
    pass


def _ffmpeg():
    p = shutil.which("ffmpeg")
    if not p:
        raise VoiceError("ffmpeg is not installed or not on PATH. Windows: winget install Gyan.FFmpeg, then reopen the agent window.")
    return p


def tts(text, voice="en-GB-RyanNeural", rate="+0%"):
    """Return WAV bytes (24 kHz mono 16-bit) of the text spoken by an Edge voice."""
    text = (text or "").strip()
    if not text:
        raise VoiceError("No text to speak.")
    if len(text) > MAX_TEXT:
        raise VoiceError("Text too long (max %d characters)." % MAX_TEXT)
    if not VOICE_RE.match(voice or ""):
        raise VoiceError("Voice name looks wrong, e.g. en-GB-RyanNeural.")
    if not RATE_RE.match(rate or ""):
        raise VoiceError("Rate must look like +10% or -5%.")
    ff = _ffmpeg()
    tmp = tempfile.mkdtemp(prefix="jarvis-voice-")
    try:
        txt, mp3, wav = (os.path.join(tmp, n) for n in ("t.txt", "v.mp3", "v.wav"))
        with open(txt, "w", encoding="utf-8") as f:
            f.write(text)
        r = subprocess.run([sys.executable, "-m", "edge_tts", "--voice", voice, "--rate=" + rate, "--file", txt, "--write-media", mp3],
                           capture_output=True, text=True, timeout=120)
        if r.returncode != 0 or not os.path.exists(mp3):
            msg = (r.stderr or r.stdout or "").strip().splitlines()[-1:] or ["unknown error"]
            if "No module named" in (r.stderr or ""):
                raise VoiceError("edge-tts is not installed. Run: pip install edge-tts")
            raise VoiceError("edge-tts failed (needs internet): " + msg[0][:200])
        c = subprocess.run([ff, "-y", "-v", "error", "-i", mp3, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", wav],
                           capture_output=True, text=True, timeout=120)
        if c.returncode != 0 or not os.path.exists(wav):
            raise VoiceError("ffmpeg could not convert the voice: " + (c.stderr or "")[:200])
        with open(wav, "rb") as f:
            return f.read()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def words(wav_bytes, model="tiny"):
    """Return [{"w": word, "start": s, "end": s}] for the speech in a WAV file."""
    if model not in MODELS:
        raise VoiceError("Model must be one of: " + ", ".join(MODELS))
    if not wav_bytes or len(wav_bytes) > MAX_WAV:
        raise VoiceError("Audio missing or too large.")
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        raise VoiceError("faster-whisper is not installed. Run: pip install faster-whisper")
    tmp = tempfile.mkdtemp(prefix="jarvis-stt-")
    try:
        path = os.path.join(tmp, "a.wav")
        with open(path, "wb") as f:
            f.write(wav_bytes)
        m = WhisperModel(model, device="cpu", compute_type="int8")
        segs, _ = m.transcribe(path, word_timestamps=True, language="en")
        out = []
        for s in segs:
            for w in (s.words or []):
                t = (w.word or "").strip()
                if t:
                    out.append({"w": t, "start": round(float(w.start), 3), "end": round(float(w.end), 3)})
        return out
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def b64(b):
    return base64.b64encode(b).decode("ascii")
