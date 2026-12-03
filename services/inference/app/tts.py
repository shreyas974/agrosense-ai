"""Bilingual Kannada / English neural TTS synthesis with safe offline fallback.

Uses Microsoft Edge neural voices via `edge-tts` when network is available
(no API key or cloud billing required) and raises TTSUnavailableError cleanly
when offline so clients fall back to browser Web Speech API + visible transcript.
"""

from __future__ import annotations

import asyncio
from collections import OrderedDict
from typing import Literal

from .kanmani import to_tts_plain_text

VOICE_MAP: dict[tuple[Literal["en", "kn"], Literal["FEMALE", "MALE"]], str] = {
    ("en", "FEMALE"): "en-IN-NeerjaNeural",
    ("en", "MALE"): "en-IN-PrabhatNeural",
    ("kn", "FEMALE"): "kn-IN-SapnaNeural",
    ("kn", "MALE"): "kn-IN-GaganNeural",
}

MAX_TTS_CHARS = 900
MAX_CACHE_ITEMS = 64


class TTSUnavailableError(RuntimeError):
    """Raised when server-side neural TTS cannot synthesize audio (e.g. offline)."""


class BilingualTTSEngine:
    def __init__(self) -> None:
        self._cache: OrderedDict[tuple[str, str], bytes] = OrderedDict()

    def voice_id_for(self, lang: str, voice: str) -> tuple[str, Literal["en", "kn"]]:
        effective_lang: Literal["en", "kn"] = "kn" if lang in ("kn", "both") else "en"
        effective_voice: Literal["FEMALE", "MALE"] = "MALE" if voice == "MALE" else "FEMALE"
        return VOICE_MAP[(effective_lang, effective_voice)], effective_lang

    async def synthesize_mp3(
        self,
        text: str,
        *,
        lang: str = "en",
        voice: str = "FEMALE",
        timeout_s: float = 8.0,
    ) -> tuple[bytes, str, str]:
        clean = to_tts_plain_text(text)[:MAX_TTS_CHARS].strip()
        if not clean:
            raise ValueError("Cannot synthesize empty speech text.")

        voice_id, effective_lang = self.voice_id_for(lang, voice)
        cache_key = (voice_id, clean)
        if cache_key in self._cache:
            self._cache.move_to_end(cache_key)
            return self._cache[cache_key], voice_id, effective_lang

        try:
            import edge_tts  # type: ignore[import-untyped]
        except ImportError as exc:
            raise TTSUnavailableError("edge-tts package not installed.") from exc

        async def _collect() -> bytes:
            communicate = edge_tts.Communicate(clean, voice_id)
            chunks: list[bytes] = []
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio" and chunk.get("data"):
                    chunks.append(bytes(chunk["data"]))
            return b"".join(chunks)

        last_exc: Exception | None = None
        audio_bytes = b""
        for attempt in range(2):
            try:
                audio_bytes = await asyncio.wait_for(_collect(), timeout=timeout_s)
                if audio_bytes:
                    break
            except Exception as exc:
                last_exc = exc
                if attempt == 0:
                    await asyncio.sleep(0.35)
        if not audio_bytes:
            if last_exc is not None:
                raise TTSUnavailableError(
                    f"Neural TTS unavailable ({type(last_exc).__name__}): {last_exc}"
                ) from last_exc
            raise TTSUnavailableError("Neural TTS returned empty audio stream.")

        self._cache[cache_key] = audio_bytes
        if len(self._cache) > MAX_CACHE_ITEMS:
            self._cache.popitem(last=False)
        return audio_bytes, voice_id, effective_lang

