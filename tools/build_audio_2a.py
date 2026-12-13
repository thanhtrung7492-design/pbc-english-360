"""Build all 75 Gemini Expressive TTS (2A) en-GB audio assets for edu-portal.

Usage:
    python tools/build_audio_2a.py --preflight
    python tools/build_audio_2a.py --all --workers 1
    python tools/build_audio_2a.py --verify-only
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import math
import os
import random
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path
from typing import Any

import numpy as np

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

ROOT = Path(__file__).resolve().parents[1]
MANIFEST_PATH = ROOT / "nghiem_thu/v65-asus/audio-manifest.json"
CACHE_DIR = ROOT.parent / "backups/v65_audio_2a_cache"
REPORT_PATH = CACHE_DIR / "build_report.json"

DEFAULT_MODEL_TTS = "gemini-3.8-flash-tts"
INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
TARGET_LUFS = -16.0
MP3_BITRATE = "128k"
SAMPLE_RATE_TTS = 24000
HTTP_TIMEOUT_S = 35.0

MALE_SPEAKERS = {"Nam 1", "Nam 2", "Nam 3", "Waiter", "Seller", "You", "B"}
VOICE_MALE = "Puck"
VOICE_FEMALE = "Leda"

STYLE_BASE = (
    "Speak in a warm, natural British English (en-GB) accent at a slow, "
    "unhurried A2 secondary-school learner pace (about 0.85x normal speed). "
    "Enunciate every word clearly with gentle, natural pauses between sentences "
    "and do not rush."
)

HTML_RECIPE_FILES = {
    "Lemonade": ROOT / "assets/models_3d_lab/Lemonade_3D_Interactive/Lemonade_V1_1.html",
    "OrangeJuice": ROOT / "assets/models_3d_lab/OrangeJuice_3D_Interactive/OrangeJuice_V1_1.html",
    "SpringRolls": ROOT / "assets/models_3d_lab/SpringRolls_3D_Interactive/SpringRolls_V1_1.html",
}
POTTERY_HTML = ROOT / "assets/models_3d_lab/ThanhHaPottery_3D_Interactive/ThanhHaPottery_V1.html"
PHOBO_HTMLS = [
    ROOT / "assets/models_3d_lab/PhoBo_3D_V2_Interactive/PhoBo_V2.html",
    ROOT / "assets/models_3d_lab/PhoBo_3D_V2_Interactive/PhoBo_V2_1.html",
]
VOICES_JS = ROOT / "assets/v6_2/voices.js"
G9_SUBS_JS = ROOT / "assets/videos/unit5_g9_subtitles.js"
G7_SCENARIO_JS = ROOT / "courtyard_360/unit5_grade7_food_and_drink_360/data/scenario.js"
G7_INDEX_HTML = ROOT / "courtyard_360/unit5_grade7_food_and_drink_360/index.html"
RESTAURANT_WAVE_JS = ROOT / "courtyard_360/restaurant-waveform.js"


class DailyQuotaExhaustedError(RuntimeError):
    """Raised immediately when Gemini API returns a daily (RPD) rate limit."""


def log(msg: str) -> None:
    print(msg, flush=True)


def load_api_key() -> str:
    for env_name in ("GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = os.environ.get(env_name, "").strip()
        if val and val != "YOUR_API_KEY":
            return val
    candidates = [
        Path(r"D:\AI\Hermes\.env"),
        ROOT.parent / ".env",
        Path(r"C:\Users\ASUS\tich_hop_nang_luc_ai\.env"),
    ]
    for fp in candidates:
        if not fp.exists():
            continue
        for line in fp.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if s and not s.startswith("#") and "=" in s:
                k, _, v = s.partition("=")
                if k.strip() in ("GOOGLE_API_KEY", "GEMINI_API_KEY"):
                    val = v.strip().strip("\"'")
                    if val:
                        return val
    raise RuntimeError("No valid GEMINI_API_KEY / GOOGLE_API_KEY found.")


def voice_for_speaker(speaker: str, role: str = "") -> str:
    if speaker in MALE_SPEAKERS or role in MALE_SPEAKERS:
        return VOICE_MALE
    return VOICE_FEMALE


def style_for_entry(voice: str, entry: dict[str, Any], role: str = "") -> str:
    persona = "teenage boy" if voice == VOICE_MALE else "teenage girl"
    if entry.get("storage") == "embedded_mp3" or entry["id"].startswith("pho-"):
        persona = "friendly young instructor"
    elif entry["id"].startswith("praise-"):
        return (
            f"Speak in a warm, encouraging British English (en-GB) {persona} voice "
            "at a clear, moderate A2 learner pace (~0.85x), smiling tone."
        )
    role_hint = f" playing the role of {role}" if role else ""
    return f"As a {persona}{role_hint}: {STYLE_BASE}"


def _extract_wav_from_interaction(payload: dict[str, Any]) -> bytes:
    # Check steps -> model_output -> content -> audio
    for step in payload.get("steps") or []:
        if step.get("type") == "model_output":
            for item in step.get("content") or []:
                if item.get("type") == "audio" and item.get("data"):
                    return base64.b64decode(item["data"])
    out_audio = payload.get("output_audio") or {}
    if out_audio.get("data"):
        return base64.b64decode(out_audio["data"])
    raise RuntimeError(f"Empty audio payload in response: status={payload.get('status')}")


def _is_daily_limit_error(body_text: str) -> bool:
    low = body_text.lower()
    return (
        "requests per day" in low
        or "perday" in low
        or "daily" in low
        or bool(re.search(r"retry in \d+h", low))
    )


def _extract_retry_seconds(body_text: str, default_wait: float) -> float:
    m = re.search(r"retry in (\d+(?:\.\d+)?)s", body_text.lower())
    if m:
        return min(65.0, max(2.0, float(m.group(1)) + 1.0))
    return default_wait


def tts_call(
    api_key: str,
    model_name: str,
    contents: list[dict[str, Any]],
    speech_config: list[dict[str, str]],
    label: str,
    max_retries: int = 5,
) -> bytes:
    body = json.dumps({
        "model": model_name,
        "input": [{"type": "user_input", "content": contents}],
        "response_format": {"type": "audio"},
        "generation_config": {"speech_config": speech_config},
    }).encode("utf-8")

    delay = 3.0
    last_err: Exception | None = None
    for attempt in range(1, max_retries + 1):
        req = urllib.request.Request(
            INTERACTIONS_URL,
            data=body,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT_S) as resp:
                raw = resp.read().decode("utf-8")
                payload = json.loads(raw)
                return _extract_wav_from_interaction(payload)
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")
            last_err = RuntimeError(f"HTTP {exc.code}: {err_body[:240]}")
            if exc.code == 429:
                if _is_daily_limit_error(err_body):
                    log(f"  ERROR RPD_LIMIT [{label}] {err_body[:260]}")
                    raise DailyQuotaExhaustedError(err_body[:260]) from exc
                wait_s = _extract_retry_seconds(err_body, delay)
                if attempt == max_retries:
                    break
                log(f"  429 retry sau {wait_s:.1f}s [{label}] (attempt {attempt}/{max_retries})")
                time.sleep(wait_s)
                delay = min(delay * 1.8, 30.0)
                continue
            if exc.code in (500, 502, 503, 504) and attempt < max_retries:
                wait_s = delay + random.uniform(0.2, 0.8)
                log(f"  ERROR HTTP {exc.code} [{label}] retry sau {wait_s:.1f}s")
                time.sleep(wait_s)
                delay = min(delay * 1.8, 25.0)
                continue
            log(f"  ERROR HTTP {exc.code} [{label}] {err_body[:220]}")
            raise last_err from exc
        except TimeoutError as exc:
            last_err = exc
            if attempt == max_retries:
                log(f"  TIMEOUT >{HTTP_TIMEOUT_S:.0f}s [{label}] (exhausted {max_retries} attempts)")
                break
            wait_s = delay + random.uniform(0.2, 0.8)
            log(f"  TIMEOUT >{HTTP_TIMEOUT_S:.0f}s [{label}] retry sau {wait_s:.1f}s ({attempt}/{max_retries})")
            time.sleep(wait_s)
            delay = min(delay * 1.6, 20.0)
        except (urllib.error.URLError, OSError, RuntimeError, ValueError, json.JSONDecodeError) as exc:
            last_err = exc
            if attempt == max_retries:
                log(f"  ERROR [{label}] {type(exc).__name__}: {str(exc)[:180]}")
                break
            wait_s = delay + random.uniform(0.2, 0.8)
            log(f"  ERROR [{label}] {type(exc).__name__} -> retry sau {wait_s:.1f}s ({attempt}/{max_retries})")
            time.sleep(wait_s)
            delay = min(delay * 1.6, 20.0)
    raise RuntimeError(f"TTS failed [{label}] after {max_retries} attempts: {last_err}")


def wav_bytes_to_f32(raw_wav: bytes) -> tuple[np.ndarray, int]:
    with wave.open(io.BytesIO(raw_wav), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        sw = w.getsampwidth()
        frames = w.readframes(w.getnframes())
    if sw != 2:
        raise ValueError(f"Unsupported sample width: {sw}")
    arr = np.frombuffer(frames, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)
    return arr, sr


def f32_to_wav_bytes(samples: np.ndarray, sr: int = SAMPLE_RATE_TTS) -> bytes:
    clipped = np.clip(samples, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype("<i2")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())
    return buf.getvalue()


def trim_silence_edges(
    samples: np.ndarray,
    sr: int = SAMPLE_RATE_TTS,
    lead_pad_s: float = 0.08,
    tail_pad_s: float = 0.14,
) -> np.ndarray:
    peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
    if peak < 1e-4:
        return samples
    thresh = max(0.0025, peak * 0.008)
    idx = np.flatnonzero(np.abs(samples) > thresh)
    if not len(idx):
        return samples
    start = max(0, int(idx[0]) - int(lead_pad_s * sr))
    end = min(len(samples), int(idx[-1]) + int(tail_pad_s * sr))
    out = samples[start:end].copy()
    fade = min(int(0.008 * sr), len(out) // 4)
    if fade > 1:
        out[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
        out[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return out


def measure_loudness_ebur128(audio_path: Path) -> dict[str, float]:
    cmd = [
        "ffmpeg", "-nostdin", "-hide_banner", "-i", str(audio_path),
        "-af", "ebur128=peak=true", "-f", "null", "-",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    stderr = proc.stderr or ""
    m_i = re.findall(r"^\s*I:\s*([-\d.]+)\s*LUFS", stderr, re.MULTILINE)
    m_tp = re.findall(r"^\s*Peak:\s*([-\d.]+)\s*dBFS", stderr, re.MULTILINE)
    return {
        "integrated_lufs": float(m_i[-1]) if m_i else -99.0,
        "true_peak_dbfs": float(m_tp[-1]) if m_tp else 0.0,
    }


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        text=True,
    ).strip()
    return float(out)


def normalize_wav_to_target(
    raw_f32: np.ndarray,
    sr: int,
    out_mp3: Path | None = None,
    out_wav: Path | None = None,
) -> dict[str, float]:
    tmp_wav = CACHE_DIR / f"_tmp_{os.getpid()}.wav"
    tmp_wav.parent.mkdir(parents=True, exist_ok=True)
    tmp_wav.write_bytes(f32_to_wav_bytes(raw_f32, sr))

    try:
        measured = measure_loudness_ebur128(tmp_wav)
        in_i = measured["integrated_lufs"]
        if in_i < -70.0:
            rms = float(np.sqrt(np.mean(raw_f32 ** 2))) if len(raw_f32) else 1e-4
            in_i = 20.0 * math.log10(max(rms, 1e-5)) - 3.0
        gain_db = max(-18.0, min(18.0, TARGET_LUFS - in_i))
        af = f"volume={gain_db:.4f}dB,alimiter=limit=0.79:level=disabled:attack=2:release=40"

        if out_wav is not None:
            out_wav.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(
                ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(tmp_wav), "-af", af, "-ar", str(sr), "-ac", "1", str(out_wav)],
                check=True,
            )

        if out_mp3 is not None:
            out_mp3.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(
                [
                    "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(tmp_wav),
                    "-af", af, "-c:a", "libmp3lame", "-b:a", MP3_BITRATE,
                    "-ar", str(sr), "-ac", "1", "-id3v2_version", "3",
                    "-metadata", "language=eng",
                    "-metadata", "comment=Gemini 3.8 TTS 2A en-GB",
                    str(out_mp3),
                ],
                check=True,
            )
    finally:
        tmp_wav.unlink(missing_ok=True)

    target_probe = out_mp3 if out_mp3 is not None else out_wav
    assert target_probe is not None
    info = measure_loudness_ebur128(target_probe)
    info["duration_s"] = round(probe_duration(target_probe), 3)
    return info


def transcribe_check(audio_path: Path) -> str:
    from faster_whisper import WhisperModel

    if not hasattr(transcribe_check, "_model"):
        transcribe_check._model = WhisperModel("base.en", device="cpu", compute_type="int8")
    pcm = subprocess.check_output(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", str(audio_path), "-f", "f32le", "-ar", "16000", "-ac", "1", "-"],
    )
    arr = np.frombuffer(pcm, dtype="<f4")
    segs, _ = transcribe_check._model.transcribe(arr, language="en", beam_size=3, vad_filter=False)
    return " ".join(s.text.strip() for s in segs).strip()


def transcribe_word_times(audio_path: Path) -> list[dict[str, Any]]:
    from faster_whisper import WhisperModel

    if not hasattr(transcribe_check, "_model"):
        transcribe_check._model = WhisperModel("base.en", device="cpu", compute_type="int8")
    pcm = subprocess.check_output(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", str(audio_path), "-f", "f32le", "-ar", "16000", "-ac", "1", "-"],
    )
    arr = np.frombuffer(pcm, dtype="<f4")
    segs, _ = transcribe_check._model.transcribe(arr, language="en", beam_size=3, word_timestamps=True, vad_filter=False)
    words = []
    for s in segs:
        for w in (s.words or []):
            words.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
    return words


def clean_text_for_tts(entry_id: str, text: str) -> str:
    txt = text.strip()
    if entry_id.startswith("pottery"):
        txt = txt.replace("Da Nang", "Hoi An")
    return txt


def synth_turn_f32(
    api_key: str,
    model_name: str,
    cache_key: str,
    text: str,
    voice: str,
    style: str,
    pace_delay_s: float,
) -> tuple[np.ndarray, int, bool]:
    wav_cache = CACHE_DIR / "raw_wav" / f"{cache_key}.wav"
    wav_cache.parent.mkdir(parents=True, exist_ok=True)
    if wav_cache.exists() and wav_cache.stat().st_size > 100:
        arr, sr = wav_bytes_to_f32(wav_cache.read_bytes())
        return trim_silence_edges(arr, sr), sr, True

    if pace_delay_s > 0:
        time.sleep(pace_delay_s)
    contents = [{
        "type": "text",
        "text": text,
        "annotations": [{"type": "speech_metadata", "style": style}],
    }]
    raw_wav = tts_call(api_key, model_name, contents, [{"language": "en-GB", "voice": voice}], cache_key)
    wav_cache.write_bytes(raw_wav)
    arr, sr = wav_bytes_to_f32(raw_wav)
    return trim_silence_edges(arr, sr), sr, False


def synth_multi_speaker_f32(
    api_key: str,
    model_name: str,
    cache_key: str,
    turns: list[dict[str, Any]],
    entry: dict[str, Any],
    pace_delay_s: float,
) -> tuple[np.ndarray, int, bool]:
    wav_cache = CACHE_DIR / "raw_wav" / f"{cache_key}.wav"
    wav_cache.parent.mkdir(parents=True, exist_ok=True)
    if wav_cache.exists() and wav_cache.stat().st_size > 100:
        arr, sr = wav_bytes_to_f32(wav_cache.read_bytes())
        return trim_silence_edges(arr, sr), sr, True

    if pace_delay_s > 0:
        time.sleep(pace_delay_s)
    contents = []
    speaker_voices: dict[str, str] = {}
    for idx, t in enumerate(turns, 1):
        role = t.get("role") or f"Speaker{idx}"
        spk = t.get("speaker") or role
        v = voice_for_speaker(spk, role)
        speaker_voices[role] = v
        contents.append({
            "type": "text",
            "text": clean_text_for_tts(entry["id"], t["text"]),
            "annotations": [{
                "type": "speech_metadata",
                "speaker": role,
                "style": style_for_entry(v, entry, role=role),
            }],
        })
    speech_cfg = [{"language": "en-GB", "speaker": role, "voice": v} for role, v in speaker_voices.items()]
    raw_wav = tts_call(api_key, model_name, contents, speech_cfg, cache_key)
    wav_cache.write_bytes(raw_wav)
    arr, sr = wav_bytes_to_f32(raw_wav)
    return trim_silence_edges(arr, sr), sr, False


def build_timed_sequence_f32(
    turns_audio: list[tuple[np.ndarray, dict[str, Any]]],
    sr: int,
    min_gap_s: float = 0.28,
    preferred_starts: list[float] | None = None,
    total_duration_s: float | None = None,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    placements: list[tuple[float, np.ndarray, dict[str, Any]]] = []
    cursor = 0.0
    for idx, (arr, meta) in enumerate(turns_audio):
        dur = len(arr) / sr
        pref = preferred_starts[idx] if preferred_starts and idx < len(preferred_starts) else cursor
        start = max(cursor, pref)
        placements.append((start, arr, meta))
        cursor = start + dur + min_gap_s

    if total_duration_s is not None and placements:
        last_end = placements[-1][0] + len(placements[-1][1]) / sr
        if last_end > total_duration_s - 0.08:
            cursor = 0.12
            tight: list[tuple[float, np.ndarray, dict[str, Any]]] = []
            for _, arr, meta in placements:
                dur = len(arr) / sr
                tight.append((cursor, arr, meta))
                cursor += dur + 0.18
            placements = tight

    final_end = max((s + len(arr) / sr for s, arr, _ in placements), default=0.0)
    total_len = math.ceil(max(total_duration_s or 0.0, final_end + 0.12) * sr)
    mix = np.zeros(total_len, dtype=np.float32)
    cues_out = []
    for s, arr, meta in placements:
        st_idx = round(s * sr)
        ed_idx = st_idx + len(arr)
        if ed_idx > len(mix):
            mix = np.pad(mix, (0, ed_idx - len(mix)))
        mix[st_idx:ed_idx] += arr
        cues_out.append({
            **meta,
            "start": round(s, 3),
            "end": round(s + len(arr) / sr, 3),
        })
    return mix, cues_out


def mux_video_audio(video_path: Path, wav_path: Path, target_video_dur: float, audio_dur: float) -> None:
    tmp_mp4 = CACHE_DIR / f"_mux_{video_path.name}"
    if audio_dur > target_video_dur + 0.05:
        pad_s = round(audio_dur - target_video_dur + 0.15, 3)
        cmd = [
            "ffmpeg", "-nostdin", "-v", "error", "-y",
            "-i", str(video_path), "-i", str(wav_path),
            "-filter:v", f"tpad=stop_mode=clone:stop_duration={pad_s}",
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "1",
            "-movflags", "+faststart", str(tmp_mp4),
        ]
    else:
        cmd = [
            "ffmpeg", "-nostdin", "-v", "error", "-y",
            "-i", str(video_path), "-i", str(wav_path),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "copy",
            "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "1",
            "-shortest", "-movflags", "+faststart", str(tmp_mp4),
        ]
    subprocess.run(cmd, check=True)
    tmp_mp4.replace(video_path)


def compute_rms_50ms(mp3_path: Path) -> list[int]:
    pcm = subprocess.check_output(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", str(mp3_path), "-f", "f32le", "-ar", "24000", "-ac", "1", "-"]
    )
    arr = np.frombuffer(pcm, dtype="<f4")
    step = int(0.05 * 24000)
    vals = []
    for i in range(0, len(arr), step):
        chunk = arr[i:i + step]
        if len(chunk):
            vals.append(float(np.sqrt(np.mean(chunk ** 2))))
    peak = max(vals) if vals else 1.0
    if peak <= 0:
        return [0] * len(vals)
    return [round(min(100.0, (v / peak) * 100.0)) for v in vals]


def process_entry(
    api_key: str,
    model_name: str,
    entry: dict[str, Any],
    cue_updates: dict[str, Any],
    pace_delay_s: float,
) -> dict[str, Any]:
    eid = entry["id"]
    storage = entry["storage"]
    turns = entry.get("turns") or []

    if storage == "file":
        target_mp3 = ROOT / entry["path"]
        out_mp3 = CACHE_DIR / "mp3" / f"{eid}.mp3"

        if eid == "restaurant":
            turns_audio = []
            from_cache = True
            for idx, t in enumerate(turns, 1):
                spk = t.get("speaker") or "Nam 2"
                role = t.get("role") or ""
                v = voice_for_speaker(spk, role)
                arr, sr, hit = synth_turn_f32(
                    api_key,
                    model_name,
                    f"{eid}_t{idx}",
                    clean_text_for_tts(eid, t["text"]),
                    v,
                    style_for_entry(v, entry, role=role),
                    pace_delay_s,
                )
                from_cache = from_cache and hit
                turns_audio.append((arr, {"cue": t["cue"], "role": role, "voice": v, "text": t["text"]}))
            mix, cues = build_timed_sequence_f32(turns_audio, SAMPLE_RATE_TTS, min_gap_s=0.28)
            info = normalize_wav_to_target(mix, SAMPLE_RATE_TTS, out_mp3=out_mp3)
            target_mp3.write_bytes(out_mp3.read_bytes())
            cue_updates["restaurant"] = cues
            cue_updates["restaurant_wave"] = compute_rms_50ms(target_mp3)
            used_voice = "Puck+Leda"
        elif len(turns) > 1 and len({voice_for_speaker(t.get("speaker", ""), t.get("role", "")) for t in turns}) > 1:
            arr, sr, from_cache = synth_multi_speaker_f32(api_key, model_name, eid, turns, entry, pace_delay_s)
            info = normalize_wav_to_target(arr, sr, out_mp3=out_mp3)
            target_mp3.write_bytes(out_mp3.read_bytes())
            used_voice = "Puck+Leda"
        else:
            spk = (entry.get("speakers") or [""])[0]
            role = (entry.get("roles") or [""])[0]
            v = voice_for_speaker(spk, role)
            arr, sr, from_cache = synth_turn_f32(
                api_key, model_name, eid, clean_text_for_tts(eid, entry["english"]), v, style_for_entry(v, entry, role=role), pace_delay_s
            )
            info = normalize_wav_to_target(arr, sr, out_mp3=out_mp3)
            target_mp3.write_bytes(out_mp3.read_bytes())
            used_voice = v

        return {
            "id": eid,
            "storage": storage,
            "path": entry["path"],
            "voice": used_voice,
            "cached": from_cache,
            "size_bytes": target_mp3.stat().st_size,
            **info,
        }

    if storage == "embedded_mp3":
        out_mp3 = CACHE_DIR / "mp3" / f"{eid}.mp3"
        spk = (entry.get("speakers") or [""])[0]
        role = (entry.get("roles") or [""])[0]
        v = voice_for_speaker(spk, role)
        arr, sr, from_cache = synth_turn_f32(
            api_key, model_name, eid, clean_text_for_tts(eid, entry["english"]), v, style_for_entry(v, entry, role=role), pace_delay_s
        )
        info = normalize_wav_to_target(arr, sr, out_mp3=out_mp3)
        return {
            "id": eid,
            "storage": storage,
            "path": entry["path"],
            "voice": v,
            "cached": from_cache,
            "size_bytes": out_mp3.stat().st_size,
            **info,
        }

    if storage == "video_audio":
        video_path = ROOT / entry["path"]
        bak_video = ROOT.parent / "backups/v65_before_audio_2a" / entry["path"]
        source_video = bak_video if bak_video.exists() else video_path
        orig_dur = probe_duration(source_video)
        out_wav = CACHE_DIR / "wav" / f"{eid}.wav"

        if eid == "pottery":
            full_text = "Visiting Thanh Ha Pottery Village in Hoi An was an unforgettable hands-on experience for our class!"
            v = VOICE_FEMALE
            arr, sr, from_cache = synth_turn_f32(
                api_key, model_name, eid, full_text, v, style_for_entry(v, entry, role="Narrator"), pace_delay_s
            )
            lead_pad = np.zeros(int(0.15 * sr), dtype=np.float32)
            audio_mix = np.concatenate([lead_pad, arr])
            total_len = math.ceil(max(orig_dur, len(audio_mix) / sr + 0.1) * sr)
            if len(audio_mix) < total_len:
                audio_mix = np.pad(audio_mix, (0, total_len - len(audio_mix)))
            info = normalize_wav_to_target(audio_mix, sr, out_wav=out_wav)
            words = transcribe_word_times(out_wav)
            split_t = None
            for idx, w in enumerate(words):
                low = re.sub(r"[^a-z]", "", w["word"].lower())
                if low == "was" and idx > 0:
                    split_t = round((words[idx - 1]["end"] + w["start"]) / 2.0, 3)
                    break
            if split_t is None:
                split_t = round(0.15 + (len(arr) / sr) * 0.48, 3)
            speech_end = round(0.15 + len(arr) / sr, 3)
            cue_updates[eid] = [
                {"cue": "pottery-1", "start": 0.15, "end": round(split_t - 0.02, 3)},
                {"cue": "pottery-2", "start": split_t, "end": speech_end},
            ]
            used_voice = v
        else:
            turns_audio = []
            from_cache = True
            for idx, t in enumerate(turns, 1):
                spk = t.get("speaker") or "Nữ 3"
                role = t.get("role") or ""
                v = voice_for_speaker(spk, role)
                arr, sr, hit = synth_turn_f32(
                    api_key,
                    model_name,
                    f"{eid}_t{idx}",
                    clean_text_for_tts(eid, t["text"]),
                    v,
                    style_for_entry(v, entry, role=role),
                    pace_delay_s,
                )
                from_cache = from_cache and hit
                turns_audio.append((arr, {"cue": t["cue"], "role": role, "voice": v, "text": t["text"]}))

            if eid == "presentation":
                fits_blocks = all(len(a) / SAMPLE_RATE_TTS <= 4.75 for a, _ in turns_audio)
                pref = [0.15, 5.15, 10.15] if fits_blocks else None
                mix, cues = build_timed_sequence_f32(
                    turns_audio, SAMPLE_RATE_TTS, min_gap_s=0.30, preferred_starts=pref, total_duration_s=orig_dur
                )
            elif eid == "food-fair":
                mix, cues = build_timed_sequence_f32(
                    turns_audio, SAMPLE_RATE_TTS, min_gap_s=0.26, preferred_starts=[0.22, 2.85, 5.55], total_duration_s=orig_dur
                )
            elif eid == "ecotour":
                mix, cues = build_timed_sequence_f32(
                    turns_audio, SAMPLE_RATE_TTS, min_gap_s=0.30, preferred_starts=[1.0, 4.1], total_duration_s=orig_dur
                )
            else:
                mix, cues = build_timed_sequence_f32(
                    turns_audio, SAMPLE_RATE_TTS, min_gap_s=0.35, preferred_starts=[0.6, 4.6], total_duration_s=orig_dur
                )

            info = normalize_wav_to_target(mix, SAMPLE_RATE_TTS, out_wav=out_wav)
            cue_updates[eid] = cues
            used_voice = "+".join(sorted({c["voice"] for c in cues}))

        if bak_video.exists():
            video_path.write_bytes(bak_video.read_bytes())
        mux_video_audio(video_path, out_wav, orig_dur, info["duration_s"])
        final_info = measure_loudness_ebur128(video_path)
        return {
            "id": eid,
            "storage": storage,
            "path": entry["path"],
            "voice": used_voice,
            "cached": from_cache,
            "duration_s": round(probe_duration(video_path), 3),
            "size_bytes": video_path.stat().st_size,
            **final_info,
        }

    raise ValueError(f"Unknown storage type: {storage}")


def apply_html_and_timing_updates(
    entries: list[dict[str, Any]],
    cache_mp3_by_id: dict[str, Path],
    cue_updates: dict[str, Any],
) -> dict[str, int]:
    counts = {"html_files_updated": 0, "embedded_slots_updated": 0, "timing_files_updated": 0}

    pho_entries = [e for e in entries if e["id"].startswith("pho-") and e["id"] in cache_mp3_by_id]
    if len(pho_entries) == 6:
        for html_path in PHOBO_HTMLS:
            txt = html_path.read_text(encoding="utf-8")
            m = re.search(r"(const embeddedVoice=)(\{.*?\})(;)", txt)
            if not m:
                raise RuntimeError(f"embeddedVoice block not found in {html_path}")
            ev = json.loads(m.group(2))
            for e in pho_entries:
                key = e["id"].removeprefix("pho-")
                b64 = base64.b64encode(cache_mp3_by_id[e["id"]].read_bytes()).decode("ascii")
                ev[key] = "data:audio/mpeg;base64," + b64
                counts["embedded_slots_updated"] += 1
            new_txt = txt[:m.start(2)] + json.dumps(ev, ensure_ascii=False, separators=(",", ":")) + txt[m.end(2):]
            html_path.write_text(new_txt, encoding="utf-8")
            counts["html_files_updated"] += 1

    for prefix, html_path in HTML_RECIPE_FILES.items():
        group = [e for e in entries if e["id"].startswith(prefix + "-") and e["id"] in cache_mp3_by_id]
        if len(group) != 6:
            continue
        txt = html_path.read_text(encoding="utf-8")
        m = re.search(r'(<script id="recipe-data" type="application/json">)(.*?)(</script>)', txt, re.DOTALL)
        if not m:
            raise RuntimeError(f"recipe-data block not found in {html_path}")
        data = json.loads(m.group(2))
        for e in group:
            idx_m = re.search(r"voices\[(\d+)\]", e.get("locator", ""))
            if not idx_m:
                raise RuntimeError(f"Missing voices[idx] locator on {e['id']}")
            idx = int(idx_m.group(1))
            data["voices"][idx] = base64.b64encode(cache_mp3_by_id[e["id"]].read_bytes()).decode("ascii")
            counts["embedded_slots_updated"] += 1
        new_txt = txt[:m.start(2)] + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + txt[m.end(2):]
        html_path.write_text(new_txt, encoding="utf-8")
        counts["html_files_updated"] += 1

    pot_group = [e for e in entries if e["id"].startswith("pottery-") and e["storage"] == "embedded_mp3" and e["id"] in cache_mp3_by_id]
    if len(pot_group) == 7:
        txt = POTTERY_HTML.read_text(encoding="utf-8")
        m = re.search(r'(<script id="bundle" type="application/json">)(.*?)(</script>)', txt, re.DOTALL)
        if not m:
            raise RuntimeError(f"bundle block not found in {POTTERY_HTML}")
        bundle = json.loads(m.group(2))
        for e in pot_group:
            key = e.get("locator", "").split(".")[-1]
            b64 = base64.b64encode(cache_mp3_by_id[e["id"]].read_bytes()).decode("ascii")
            bundle["audio"][key] = "data:audio/mpeg;base64," + b64
            counts["embedded_slots_updated"] += 1
        new_txt = txt[:m.start(2)] + json.dumps(bundle, ensure_ascii=False, separators=(",", ":")) + txt[m.end(2):]
        POTTERY_HTML.write_text(new_txt, encoding="utf-8")
        counts["html_files_updated"] += 1

    if cue_updates:
        v_txt = VOICES_JS.read_text(encoding="utf-8")
        vm = re.search(r"(window\.PBCVoiceCast\s*=\s*Object\.freeze\()(\{.*\})(\);)", v_txt, re.DOTALL)
        if vm:
            cast = json.loads(vm.group(2))
            for key, item in cast.items():
                if key.startswith(("restaurant-", "presentation-", "food-fair-", "ecotour-", "coral_reef-", "pottery-")):
                    group_name = key.rsplit("-", 1)[0]
                    if group_name in cue_updates:
                        for c in cue_updates[group_name]:
                            if c["cue"] == key:
                                item["start"] = c["start"]
                                item["end"] = c["end"]
                                if "voice" in c:
                                    item["voice_id"] = "gemini_38_" + c["voice"].lower()
                else:
                    spk_gender = item.get("speaker_gender", "female")
                    item["voice_id"] = "gemini_38_" + (VOICE_MALE if spk_gender == "male" else VOICE_FEMALE).lower()
            new_v = v_txt[:vm.start(2)] + json.dumps(cast, indent=2, ensure_ascii=False) + v_txt[vm.end(2):]
            VOICES_JS.write_text(new_v, encoding="utf-8")
            counts["timing_files_updated"] += 1

    if "restaurant_wave" in cue_updates:
        wave_js = "// RMS envelope of the Gemini 3.8 TTS 2A en-GB audio, one value per 50 ms.\n"
        wave_js += f"window.RestaurantWaveform = {json.dumps(cue_updates['restaurant_wave'])};\n"
        RESTAURANT_WAVE_JS.write_text(wave_js, encoding="utf-8")
        counts["timing_files_updated"] += 1

    if "restaurant" in cue_updates and G7_SCENARIO_JS.exists():
        stxt = G7_SCENARIO_JS.read_text(encoding="utf-8")
        for c in cue_updates["restaurant"]:
            en_esc = re.escape(c["text"])
            pat = re.compile(
                r'("start":\s*)[\d.]+(\s*,\s*"end":\s*)[\d.]+(\s*,\s*"who":\s*"[^"]+"\s*,\s*"en":\s*"' + en_esc + r'")'
            )
            stxt = pat.sub(
                lambda m, cue=c: f"{m.group(1)}{cue['start']}{m.group(2)}{cue['end']}{m.group(3)}",
                stxt,
                count=1,
            )
        G7_SCENARIO_JS.write_text(stxt, encoding="utf-8")
        counts["timing_files_updated"] += 1

    g9_map = {
        "ecotour": "unit5_g9_exp_ecotour.mp4",
        "coral_reef": "unit5_g9_exp_coral_reef.mp4",
        "pottery": "unit5_g9_exp_pottery.mp4",
    }
    if any(k in cue_updates for k in g9_map):
        g9_txt = G9_SUBS_JS.read_text(encoding="utf-8")
        gm = re.search(r"(globalThis\.UNIT5_G9_SUBTITLES\s*=\s*)(\{.*\})(;?)\s*$", g9_txt, re.DOTALL)
        if gm:
            subs = json.loads(gm.group(2))
            for k, vid_name in g9_map.items():
                if k in cue_updates and vid_name in subs:
                    for idx, c in enumerate(cue_updates[k]):
                        if idx < len(subs[vid_name]["cues"]):
                            subs[vid_name]["cues"][idx]["start"] = c["start"]
                            subs[vid_name]["cues"][idx]["end"] = c["end"]
            header = g9_txt[:gm.start(2)]
            G9_SUBS_JS.write_text(header + json.dumps(subs, indent=2, ensure_ascii=False) + ";\n", encoding="utf-8")
            counts["timing_files_updated"] += 1

    if "food-fair" in cue_updates and G7_INDEX_HTML.exists():
        itxt = G7_INDEX_HTML.read_text(encoding="utf-8")
        rm = re.search(r'(<script id="role52-cues" type="application/json">)(.*?)(</script>)', itxt, re.DOTALL)
        if rm:
            rc = json.loads(rm.group(2))
            for idx, c in enumerate(cue_updates["food-fair"]):
                if idx < len(rc["cues"]):
                    old_cue = rc["cues"][idx]
                    old_s, old_e = old_cue["start"], old_cue["end"]
                    new_s, new_e = c["start"], c["end"]
                    if old_e > old_s:
                        old_cue["beats"] = [
                            [
                                round(new_s + (b0 - old_s) * (new_e - new_s) / (old_e - old_s), 3),
                                round(new_s + (b1 - old_s) * (new_e - new_s) / (old_e - old_s), 3),
                            ]
                            for b0, b1 in old_cue["beats"]
                        ]
                    old_cue["start"] = new_s
                    old_cue["end"] = new_e
            itxt = itxt[:rm.start(2)] + json.dumps(rc, ensure_ascii=False, separators=(",", ":")) + itxt[rm.end(2):]
            G7_INDEX_HTML.write_text(itxt, encoding="utf-8")
            counts["timing_files_updated"] += 1

    return counts


def run_verify_only(entries: list[dict[str, Any]]) -> int:
    log("Running Whisper + LUFS audit across all 75 outputs...")
    failures = []
    for idx, e in enumerate(entries, 1):
        eid = e["id"]
        if e["storage"] == "video_audio":
            p = CACHE_DIR / "wav" / f"{eid}.wav"
            lufs_target = ROOT / e["path"]
        else:
            p = CACHE_DIR / "mp3" / f"{eid}.mp3"
            lufs_target = p
        if not p.exists() or not lufs_target.exists():
            failures.append((eid, "missing"))
            continue
        info = measure_loudness_ebur128(lufs_target)
        asr = transcribe_check(p)
        log(f"[{idx:2d}/75] {eid:30s} | I={info['integrated_lufs']:6.2f} LUFS | asr={asr}")
        if not asr or info["integrated_lufs"] < -19.0 or info["integrated_lufs"] > -13.0:
            failures.append((eid, f"LUFS={info['integrated_lufs']}, asr={asr!r}"))
    log(f"AUDIT COMPLETE. Flagged items: {len(failures)}")
    for item in failures:
        log(f"  FLAG: {item}")
    return 1 if failures else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preflight", action="store_true", help="Run 3 diverse pre-flight items first.")
    parser.add_argument("--all", action="store_true", help="Run all 75 manifest items (resume-safe).")
    parser.add_argument("--ids", nargs="+", help="Run specific entry IDs.")
    parser.add_argument("--workers", type=int, default=1, help="Worker count (default 1 for RPM safety).")
    parser.add_argument("--delay", type=float, default=1.2, help="Pause between live API calls (seconds).")
    parser.add_argument("--model", default=DEFAULT_MODEL_TTS, help="Gemini TTS model ID.")
    parser.add_argument("--verify-asr", action="store_true", help="Run faster-whisper check inline.")
    parser.add_argument("--verify-only", action="store_true", help="Audit all generated outputs with LUFS + Whisper.")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    entries: list[dict[str, Any]] = manifest["entries"]

    if args.verify_only:
        return run_verify_only(entries)

    if args.preflight:
        selected = [e for e in entries if e["id"] in {"7-1", "lab-g7-q4", "pottery"}]
    elif args.ids:
        id_set = set(args.ids)
        selected = [e for e in entries if e["id"] in id_set]
    elif args.all:
        selected = entries
    else:
        parser.print_help()
        return 2

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    api_key = load_api_key()
    cue_updates: dict[str, Any] = {}
    results: list[dict[str, Any]] = []

    primary = [e for e in selected if not (e.get("same_payload_as") and e["id"].startswith("OrangeJuice-"))]
    peers = [e for e in selected if e not in primary]

    total = len(selected)
    rpd_hit = False

    for idx, entry in enumerate(primary, 1):
        eid = entry["id"]
        log(f"START [{idx}/{total}] {eid} ({entry['storage']})")
        try:
            res = process_entry(api_key, args.model, entry, cue_updates, args.delay)
            if args.verify_asr:
                probe_target = (CACHE_DIR / "wav" / f"{eid}.wav") if entry["storage"] == "video_audio" else (CACHE_DIR / "mp3" / f"{eid}.mp3")
                res["asr"] = transcribe_check(probe_target)
            results.append(res)
            tag = "CACHE" if res.get("cached") else "OK"
            log(f"  {tag} [{idx}/{total}] {eid} -> {res['voice']} dur={res['duration_s']}s I={res['integrated_lufs']:.2f} LUFS")
        except DailyQuotaExhaustedError as exc:
            log(f"STOP_RPD: Cham han muc ngay (RPD) tai {eid}: {exc}")
            rpd_hit = True
            break

    if not rpd_hit:
        for entry in peers:
            eid = entry["id"]
            peer_id = next((p for p in (entry.get("same_payload_as") or []) if (CACHE_DIR / "mp3" / f"{p}.mp3").exists()), None)
            if peer_id:
                src_mp3 = CACHE_DIR / "mp3" / f"{peer_id}.mp3"
                dst_mp3 = CACHE_DIR / "mp3" / f"{eid}.mp3"
                dst_mp3.write_bytes(src_mp3.read_bytes())
                info = measure_loudness_ebur128(dst_mp3)
                res = {
                    "id": eid,
                    "storage": entry["storage"],
                    "path": entry["path"],
                    "voice": VOICE_FEMALE,
                    "reused_from": peer_id,
                    "duration_s": round(probe_duration(dst_mp3), 3),
                    "size_bytes": dst_mp3.stat().st_size,
                    **info,
                }
                results.append(res)
                log(f"  OK [{len(results)}/{total}] {eid} (peer->{peer_id}) -> I={res['integrated_lufs']:.2f} LUFS")

    cache_mp3_by_id = {e["id"]: CACHE_DIR / "mp3" / f"{e['id']}.mp3" for e in entries if (CACHE_DIR / "mp3" / f"{e['id']}.mp3").exists()}
    updates = apply_html_and_timing_updates(entries, cache_mp3_by_id, cue_updates)
    if any(updates.values()):
        log(f"Applied HTML & timing updates: {json.dumps(updates)}")

    REPORT_PATH.write_text(json.dumps({"results": results, "cue_updates": cue_updates, "rpd_exhausted": rpd_hit}, indent=2, ensure_ascii=False), encoding="utf-8")
    log(f"SUMMARY: completed={len(results)}/{total}, cached_mp3={len(cache_mp3_by_id)}, rpd_exhausted={rpd_hit}")
    return 42 if rpd_hit else 0


if __name__ == "__main__":
    raise SystemExit(main())
