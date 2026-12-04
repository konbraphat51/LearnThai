"""Optional Azure neural TTS synthesis (REST API, no SDK) for lexemes and texts."""

import os
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from xml.sax.saxutils import escape

from LearnThaiPipeline.SeedLoader import JsonObject


@dataclass(frozen=True)
class AzureVoice:
    """One Azure voice mapped to a pack speaker."""

    speaker_id: str
    voice: str
    split: str


def build_ssml(text: str, voice: str) -> str:
    """Builds SSML for a Thai utterance.

    Args:
        text: Thai text to speak.
        voice: Azure voice name, e.g. th-TH-PremwadeeNeural.
    """
    return f"<speak version='1.0' xml:lang='th-TH'><voice name='{voice}'>{escape(text)}</voice></speak>"


class AzureTtsSynthesizer:
    """Synthesizes MP3 clips with Azure; reads AZURE_SPEECH_KEY and AZURE_SPEECH_REGION from the environment."""

    def __init__(self) -> None:
        """Reads credentials; raises when they are missing."""
        key = os.environ.get("AZURE_SPEECH_KEY")
        if not key:
            raise RuntimeError("AZURE_SPEECH_KEY is not set (see .env.example)")
        self._key = key
        self._region = os.environ.get("AZURE_SPEECH_REGION", "southeastasia")

    def synthesize(self, text: str, voice: str, out_path: Path) -> None:
        """Writes one MP3 file unless it already exists.

        Args:
            text: Thai text.
            voice: Azure voice name.
            out_path: Destination file.
        """
        if out_path.exists():
            return
        request = urllib.request.Request(
            f"https://{self._region}.tts.speech.microsoft.com/cognitiveservices/v1",
            data=build_ssml(text, voice).encode("utf-8"),
            headers={
                "Ocp-Apim-Subscription-Key": self._key,
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
                "User-Agent": "learnthai-pipeline",
            },
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_bytes(response.read())


def synthesize_clips(lexemes: list[JsonObject], voices: list[AzureVoice], pack_dir: Path) -> list[JsonObject]:
    """Synthesizes every lexeme with every voice and returns AudioClip records (paths relative to the pack).

    Args:
        lexemes: Annotated or seed lexemes (needs id and thai).
        voices: Voices to use.
        pack_dir: Pack output directory.
    """
    synthesizer = AzureTtsSynthesizer()
    clips: list[JsonObject] = []
    for voice in voices:
        for lexeme in lexemes:
            relative = Path("Audio") / voice.speaker_id / f"{lexeme['id']}.mp3"
            synthesizer.synthesize(lexeme["thai"], voice.voice, pack_dir / relative)
            clips.append({"id": f"clip-{voice.speaker_id}-{lexeme['id']}", "targetId": lexeme["id"], "speakerId": voice.speaker_id, "source": "tts", "split": voice.split, "rateLabel": "normal", "path": relative.as_posix()})
    return clips
