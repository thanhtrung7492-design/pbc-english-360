"""Batch synthesizer & Whisper-aligned slicer for Gemini 3.8 Expressive TTS (2A).

Completes all remaining manifest items within Free Tier limits using 7 voice-separated
batches on gemini-3.8-flash-lite-tts, then slices with faster-whisper word timestamps +
RMS silence valley refinement, normalizes to -16 LUFS, muxes videos, and updates HTMLs.

Usage:
    python tools/build_audio_2a_batch.py --batches Puck-1
    python tools/build_audio_2a_batch.py --all --delay 2.0
    python tools/build_audio_2a_batch.py --reslice-only
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import wave
from pathlib import Path
from typing import Any

import numpy as np

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import build_audio_2a as base

BATCH_MODEL = "gemini-3.8-flash-lite-tts"
BATCH_HTTP_TIMEOUT_S = 60.0
BATCH_CACHE_DIR = base.CACHE_DIR / "batches"
MANIFEST_PATH = base.MANIFEST_PATH

NUMBER_WORDS = [
    "one", "two", "three", "four", "five", "six",
    "seven", "eight", "nine", "ten", "eleven", "twelve",
]

DIGIT_TO_WORDS = {
    "10": ("ten",),
    "15": ("fifteen",),
    "20": ("twenty",),
    "25": ("twenty", "five"),
    "30": ("thirty",),
    "35": ("thirty", "five"),
    "40": ("forty",),
    "000": ("thousand",),
}

BATCH_GROUPS: list[tuple[str, str, list[str]]] = [
    ("Puck-1", base.VOICE_MALE, [
        "9-2", "food-0", "food-1", "food-2", "food-3", "food-4",
        "food-5", "food-6", "tour7-q1", "tour7-q2",
    ]),
    ("Puck-2", base.VOICE_MALE, [
        "restaurant_t1", "restaurant_t3", "restaurant_t5",
        "presentation_t2", "food-fair_t2", "food-fair_t3",
        "apologise", "offer-a-solution", "lab-g9-q5_t2",
    ]),
    ("Leda-1", base.VOICE_FEMALE, [
        "9-board", "tour9-q1", "tour9-q2",
        "praise-0", "praise-1", "praise-2", "praise-3",
        "restaurant_t2", "restaurant_t4", "restaurant_t6",
        "presentation_t1", "presentation_t3",
    ]),
    ("Leda-2", base.VOICE_FEMALE, [
        "food-fair_t1", "ecotour_t1", "ecotour_t2",
        "coral_reef_t1", "coral_reef_t2", "respond",
        "lab-g7-q1", "lab-g7-q2", "lab-g7-q3", "lab-g7-q5", "lab-g9-q1",
    ]),
    ("Leda-3", base.VOICE_FEMALE, [
        "lab-g9-q2", "lab-g9-q3", "lab-g9-q4", "lab-g9-q5_t1",
        "pho-step1_rice_noodles", "pho-step2_beef", "pho-step3_hot_broth",
        "pho-step4_spring_onions", "pho-step5_herbs", "pho-step6_lime_chilli",
    ]),
    ("Leda-4", base.VOICE_FEMALE, [
        "Lemonade-1-tall_glass", "Lemonade-2-ice_cubes", "Lemonade-3-lime_slices_juice",
        "Lemonade-4-sugar", "Lemonade-5-cold_water", "Lemonade-6-mint_straw",
        "OrangeJuice-3-orange_juice", "OrangeJuice-4-orange_pulp_slice", "OrangeJuice-5-honey",
        "SpringRolls-1-ceramic_plate", "SpringRolls-2-lettuce",
    ]),
    ("Leda-5", base.VOICE_FEMALE, [
        "SpringRolls-3-herbs", "SpringRolls-4-spring_rolls",
        "SpringRolls-5-dipping_sauce", "SpringRolls-6-pickles",
        "pottery-step1_preparing_the_clay", "pottery-step2_kneading_the_clay",
        "pottery-step3_shaping_the_vase", "pottery-step4_trimming_the_rim",
        "pottery-step5_sun_drying_the_vase", "pottery-step6_firing_the_vase",
        "pottery-reflection",
    ]),
]


def norm_word(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower())


def expand_asr_tokens(text: str) -> set[str]:
    out: set[str] = set()
    for raw in text.replace(",", " ").replace("$", " ").split():
        nw = norm_word(raw)
        if not nw:
            continue
        if nw in DIGIT_TO_WORDS:
            out.update(DIGIT_TO_WORDS[nw])
        else:
            out.add(nw)
    return out


def build_utterance_lookup(manifest: dict[str, Any]) -> dict[str, dict[str, Any]]:
    lookup: dict[str, dict[str, Any]] = {}
    for e in manifest["entries"]:
        eid = e["id"]
        turns = e.get("turns") or []
        if eid in ("restaurant", "presentation", "food-fair", "ecotour", "coral_reef", "lab-g9-q5") and turns:
            for idx, t in enumerate(turns, 1):
                t_key = f"{eid}_t{idx}"
                lookup[t_key] = {
                    "id": t_key,
                    "parent_id": eid,
                    "text": base.clean_text_for_tts(eid, t["text"]),
                    "entry": e,
                    "role": t.get("role") or "",
                }
        else:
            lookup[eid] = {
                "id": eid,
                "parent_id": eid,
                "text": base.clean_text_for_tts(eid, e["english"]),
                "entry": e,
                "role": (e.get("roles") or [""])[0],
            }
    return lookup


def build_batch_request(items: list[dict[str, Any]], voice: str) -> list[dict[str, Any]]:
    contents: list[dict[str, Any]] = []
    persona = "teenage boy" if voice == base.VOICE_MALE else "teenage girl"
    item_style = (
        f"Warm, clear British English (en-GB) {persona} voice at a slow, unhurried A2 "
        "learner pace (~0.85x normal speed). Articulate every word distinctly and leave a clear silent pause after finishing."
    )
    sep_style = "Neutral clear announcer cue, crisp and brief, followed by a clear silent one-second pause."
    for idx, item in enumerate(items):
        num_w = NUMBER_WORDS[idx]
        contents.append({
            "type": "text",
            "text": f"Marker {num_w}.",
            "annotations": [{"type": "speech_metadata", "style": sep_style}],
        })
        contents.append({
            "type": "text",
            "text": item["text"],
            "annotations": [{"type": "speech_metadata", "style": item_style}],
        })
    return contents


def _find_markers_tolerant(
    words: list[dict[str, Any]], count: int
) -> list[tuple[int, int] | None]:
    """Locate Marker 1..N in order; returns None for any marker skipped by ASR/TTS."""
    raw_hits: dict[int, tuple[int, int]] = {}
    cursor = 0
    for idx in range(count):
        num_w = NUMBER_WORDS[idx]
        num_d = str(idx + 1)
        valid_nums = {num_w, num_d}
        for i in range(cursor, len(words)):
            w0 = norm_word(words[i]["word"])
            w1 = norm_word(words[i + 1]["word"]) if i + 1 < len(words) else ""
            w2 = norm_word(words[i + 2]["word"]) if i + 2 < len(words) else ""
            if w0 in ("marker", "mark", "marco", "maka", "marcus", "markers") and w1 in valid_nums:
                raw_hits[idx] = (i, i + 1)
                cursor = i + 2
                break
            if w0 == "mark" and w1 == "a" and w2 in valid_nums:
                raw_hits[idx] = (i, i + 2)
                cursor = i + 3
                break
            if w0 in (f"marker{num_w}", f"marker{num_d}"):
                raw_hits[idx] = (i, i)
                cursor = i + 1
                break
            if w0 in valid_nums and i > 0 and norm_word(words[i - 1]["word"]).startswith("mark"):
                raw_hits[idx] = (i - 1, i)
                cursor = i + 1
                break
    return [raw_hits.get(idx) for idx in range(count)]


def _strip_accidental_pause_words(item_words: list[dict[str, Any]], expected_text: str) -> list[dict[str, Any]]:
    """Drop accidental trailing 'short pause' words if TTS vocalized <short pause>."""
    if "pause" in expected_text.lower():
        return item_words
    out = list(item_words)
    while len(out) >= 2 and norm_word(out[-2]["word"]) == "short" and norm_word(out[-1]["word"]) == "pause":
        out = out[:-2]
    while out and norm_word(out[-1]["word"]) == "pause":
        out = out[:-1]
    return out


def _find_silence_gaps(
    samples: np.ndarray,
    sr: int,
    t_from: float,
    t_to: float,
    min_gap_ms: int = 160,
    rms_thresh: float = 0.0035,
) -> list[tuple[int, int]]:
    """Return sample intervals [s0, s1] of sustained low-energy silence inside [t_from, t_to]."""
    i0 = max(0, int(t_from * sr))
    i1 = min(len(samples), int(t_to * sr))
    step = int(0.01 * sr)  # 10ms hops
    min_steps = max(2, int(min_gap_ms / 10))
    gaps: list[tuple[int, int]] = []
    run_start: int | None = None
    for pos in range(i0, i1 - step + 1, step):
        rms = float(np.sqrt(np.mean(samples[pos:pos + step] ** 2)))
        if rms <= rms_thresh:
            if run_start is None:
                run_start = pos
        else:
            if run_start is not None:
                if (pos - run_start) // step >= min_steps:
                    gaps.append((run_start, pos))
                run_start = None
    if run_start is not None and (i1 - run_start) // step >= min_steps:
        gaps.append((run_start, i1))
    return gaps


def _refine_segment_bounds(
    samples: np.ndarray,
    sr: int,
    marker_end_s: float,
    marker_num_start_s: float,
    item_first_end_s: float,
    item_last_end_s: float,
    next_marker_start_s: float,
    next_marker_end_s: float,
    next_marker_present: bool = True,
) -> tuple[int, int]:
    """Use silence gaps adjacent to Marker K and Marker K+1 to cut cleanly with 135ms pads."""
    pad = int(0.135 * sr)
    # 1. Left gap: find the silence gap right after Marker K
    left_gaps = _find_silence_gaps(
        samples,
        sr,
        max(0.0, marker_num_start_s),
        min(len(samples) / sr, max(item_first_end_s + 0.1, marker_end_s + 2.2)),
        min_gap_ms=140,
        rms_thresh=0.004,
    )
    if left_gaps:
        g0, g1 = max(left_gaps, key=lambda g: g[1] - g[0])
        safe_floor = g0 + int(0.03 * sr)
        speech_on = g1
        final_s = max(safe_floor, speech_on - pad)
    else:
        final_s = max(0, int((marker_end_s + 0.05) * sr))

    # 2. Right gap: search STRICTLY after item_last_end_s - 0.12 so internal pauses never clip the last word
    if not next_marker_present:
        final_e = min(len(samples), int((item_last_end_s + 0.12) * sr))
    elif next_marker_start_s < len(samples) / sr - 0.1:
        right_gaps = _find_silence_gaps(
            samples,
            sr,
            max(final_s / sr + 0.1, item_last_end_s - 0.12),
            min(len(samples) / sr, next_marker_start_s + 0.15),
            min_gap_ms=120,
            rms_thresh=0.004,
        )
        if right_gaps:
            g0, g1 = right_gaps[0]
            safe_ceil = g1 - int(0.03 * sr)
            speech_off = g0
            final_e = min(safe_ceil, speech_off + pad)
        else:
            final_e = min(len(samples), int((next_marker_start_s - 0.02) * sr))
    else:
        tail_seg = samples[final_s:]
        peak = float(np.max(np.abs(tail_seg))) if len(tail_seg) else 0.0
        active = np.flatnonzero(np.abs(tail_seg) > max(0.0025, peak * 0.01))
        final_e = min(len(samples), final_s + int(active[-1]) + pad) if len(active) else len(samples)

    if final_e <= final_s + int(0.15 * sr):
        raise RuntimeError(f"Degenerate cut [{final_s/sr:.2f}..{final_e/sr:.2f}]")
    return final_s, final_e


def write_pcm_wav(path: Path, samples: np.ndarray, sr: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fade = min(int(0.015 * sr), len(samples) // 4)
    out = samples.copy()
    if fade > 1:
        out[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
        out[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    clipped = np.clip(out, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def word_overlap_ratio(expected: str, got: str) -> float:
    exp_words = [norm_word(w) for w in expected.replace("-", " ").split() if norm_word(w)]
    got_tokens = expand_asr_tokens(got)
    if not exp_words:
        return 1.0
    matched = sum(1 for w in exp_words if w in got_tokens)
    return matched / len(exp_words)


def _split_span_without_marker(
    words: list[dict[str, Any]],
    span_start: int,
    span_end: int,
    next_item_text: str,
) -> int:
    """Locate start word index of `next_item_text` inside `words[span_start:span_end]`."""
    target_tokens = [norm_word(w) for w in next_item_text.replace("-", " ").split() if norm_word(w)]
    if len(target_tokens) >= 2:
        t0, t1 = target_tokens[0], target_tokens[1]
        for i in range(span_start + 1, span_end - 1):
            if norm_word(words[i]["word"]) == t0 and norm_word(words[i + 1]["word"]) == t1:
                return i
    if target_tokens:
        t0 = target_tokens[0]
        for i in range(span_start + 1, span_end):
            if norm_word(words[i]["word"]) == t0:
                return i
    raise RuntimeError(f"Cannot locate split for {next_item_text!r} in span {span_start}..{span_end}")


def slice_batch(
    batch_name: str,
    batch_wav_path: Path,
    items: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    raw_bytes = batch_wav_path.read_bytes()
    samples, sr = base.wav_bytes_to_f32(raw_bytes)
    words = base.transcribe_word_times(batch_wav_path)
    total_dur = len(samples) / sr
    anchors = _find_markers_tolerant(words, len(items))

    # Resolve any missing anchor by finding next item's opening words inside the enclosing span
    item_word_bounds: list[tuple[int, int, float, float, float, float, bool]] = []
    # Build word-index ranges per item
    prev_end_word_idx = -1
    for idx, item in enumerate(items):
        anc = anchors[idx]
        if anc is not None:
            w_start = anc[1] + 1
            marker_num_start_s = words[anc[1]]["start"]
            marker_end_s = words[anc[1]]["end"]
        else:
            # Find start of this item after prev_end_word_idx
            next_bound = next((anchors[j][0] for j in range(idx + 1, len(items)) if anchors[j] is not None), len(words))
            w_start = _split_span_without_marker(words, prev_end_word_idx, next_bound, item["text"])
            prev_w = words[max(0, w_start - 1)]
            marker_num_start_s = prev_w["end"]
            marker_end_s = prev_w["end"]

        if idx + 1 < len(items):
            next_anc = anchors[idx + 1]
            if next_anc is not None:
                w_end = next_anc[0]
                next_start_s = words[next_anc[0]]["start"]
                next_end_s = words[next_anc[1]]["end"]
                next_marker_present = True
            else:
                fwd_bound = next((anchors[j][0] for j in range(idx + 2, len(items)) if anchors[j] is not None), len(words))
                w_end = _split_span_without_marker(words, w_start, fwd_bound, items[idx + 1]["text"])
                next_start_s = words[w_end]["start"]
                next_end_s = next_start_s
                next_marker_present = False
        else:
            w_end = len(words)
            next_start_s = total_dur
            next_end_s = total_dur
            next_marker_present = True

        prev_end_word_idx = w_end - 1
        item_word_bounds.append((w_start, w_end, marker_num_start_s, marker_end_s, next_start_s, next_end_s, next_marker_present))

    sliced_meta: list[dict[str, Any]] = []
    for idx, item in enumerate(items):
        w_start, w_end, marker_num_start_s, marker_end_s, next_start_s, next_end_s, next_marker_present = item_word_bounds[idx]
        item_words = _strip_accidental_pause_words(words[w_start:w_end], item["text"])
        if not item_words:
            raise RuntimeError(f"[{batch_name}] Empty ASR word slice for {item['id']}")

        s_idx, e_idx = _refine_segment_bounds(
            samples,
            sr,
            marker_end_s,
            marker_num_start_s,
            item_words[0]["end"],
            item_words[-1]["end"],
            next_start_s,
            next_end_s,
            next_marker_present=next_marker_present,
        )
        chunk = samples[s_idx:e_idx]

        out_raw_wav = base.CACHE_DIR / "raw_wav" / f"{item['id']}.wav"
        write_pcm_wav(out_raw_wav, chunk, sr)
        asr_check = base.transcribe_check(out_raw_wav)
        score = word_overlap_ratio(item["text"], asr_check)
        dur_s = round(len(chunk) / sr, 3)
        base.log(
            f"    SLICE {item['id']:32s} | [{s_idx/sr:6.2f}..{e_idx/sr:6.2f}] dur={dur_s:5.2f}s | overlap={score*100:5.1f}% | asr={asr_check}"
        )
        sliced_meta.append({
            "id": item["id"],
            "batch": batch_name,
            "start_s": round(s_idx / sr, 3),
            "end_s": round(e_idx / sr, 3),
            "dur_s": dur_s,
            "overlap": round(score, 3),
            "asr": asr_check,
        })
    return sliced_meta


def rebalance_exact_lufs(audio_path: Path, is_mp3: bool) -> dict[str, float]:
    info = base.measure_loudness_ebur128(audio_path)
    if -16.8 <= info["integrated_lufs"] <= -15.2:
        return info
    if not is_mp3:
        return info
    delta_db = max(-6.0, min(6.0, base.TARGET_LUFS - info["integrated_lufs"]))
    tmp_mp3 = audio_path.with_suffix(".tmp.mp3")
    base.subprocess.run(
        [
            "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(audio_path),
            "-af", f"volume={delta_db:.4f}dB,alimiter=limit=0.79:level=disabled:attack=2:release=40",
            "-c:a", "libmp3lame", "-b:a", base.MP3_BITRATE,
            "-ar", str(base.SAMPLE_RATE_TTS), "-ac", "1",
            str(tmp_mp3),
        ],
        check=True,
    )
    tmp_mp3.replace(audio_path)
    return base.measure_loudness_ebur128(audio_path)


def finalize_all_entries(manifest: dict[str, Any], api_key: str) -> dict[str, Any]:
    entries = manifest["entries"]
    cue_updates: dict[str, Any] = {}
    results: list[dict[str, Any]] = []

    primary = [e for e in entries if not (e.get("same_payload_as") and e["id"].startswith("OrangeJuice-"))]
    peers = [e for e in entries if e not in primary]

    for idx, entry in enumerate(primary, 1):
        eid = entry["id"]
        res = base.process_entry(api_key, BATCH_MODEL, entry, cue_updates, 0.0)
        if entry["storage"] in ("file", "embedded_mp3"):
            target_p = (base.ROOT / entry["path"]) if entry["storage"] == "file" else (base.CACHE_DIR / "mp3" / f"{eid}.mp3")
            lufs2 = rebalance_exact_lufs(target_p, is_mp3=True)
            res.update(lufs2)
            if entry["storage"] == "file":
                (base.CACHE_DIR / "mp3" / f"{eid}.mp3").write_bytes(target_p.read_bytes())
        results.append(res)
        base.log(f"  FINAL [{idx}/{len(entries)}] {eid:32s} | {res['voice']:9s} | dur={res['duration_s']}s | I={res['integrated_lufs']:.2f} LUFS")

    for entry in peers:
        eid = entry["id"]
        peer_id = next((p for p in (entry.get("same_payload_as") or []) if (base.CACHE_DIR / "mp3" / f"{p}.mp3").exists()), None)
        if not peer_id:
            raise RuntimeError(f"Missing peer MP3 for {eid}")
        src_mp3 = base.CACHE_DIR / "mp3" / f"{peer_id}.mp3"
        dst_mp3 = base.CACHE_DIR / "mp3" / f"{eid}.mp3"
        dst_mp3.write_bytes(src_mp3.read_bytes())
        info = base.measure_loudness_ebur128(dst_mp3)
        res = {
            "id": eid,
            "storage": entry["storage"],
            "path": entry["path"],
            "voice": base.VOICE_FEMALE,
            "reused_from": peer_id,
            "duration_s": round(base.probe_duration(dst_mp3), 3),
            "size_bytes": dst_mp3.stat().st_size,
            **info,
        }
        results.append(res)
        base.log(f"  FINAL [{len(results)}/{len(entries)}] {eid:32s} | peer->{peer_id} | I={res['integrated_lufs']:.2f} LUFS")

    cache_mp3_by_id = {e["id"]: base.CACHE_DIR / "mp3" / f"{e['id']}.mp3" for e in entries}
    updates = base.apply_html_and_timing_updates(entries, cache_mp3_by_id, cue_updates)
    base.log(f"Applied HTML & timing updates: {json.dumps(updates)}")
    out_report = {
        "results": results,
        "cue_updates": cue_updates,
        "updates": updates,
        "model": BATCH_MODEL,
    }
    base.REPORT_PATH.write_text(json.dumps(out_report, indent=2, ensure_ascii=False), encoding="utf-8")
    return out_report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--batches", nargs="+", help="Run specific batch names (e.g. Puck-1).")
    parser.add_argument("--all", action="store_true", help="Synthesize all missing batches + slice + finalize 75/75.")
    parser.add_argument("--reslice-only", action="store_true", help="Re-slice cached batch WAVs & finalize without API calls.")
    parser.add_argument("--finalize-only", action="store_true", help="Skip batch synth/slicing and finalize 75/75 from raw_wav cache.")
    parser.add_argument("--delay", type=float, default=2.0, help="Delay between batch API calls (seconds).")
    args = parser.parse_args()

    base.HTTP_TIMEOUT_S = BATCH_HTTP_TIMEOUT_S
    BATCH_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    lookup = build_utterance_lookup(manifest)
    api_key = base.load_api_key()

    if args.finalize_only:
        finalize_all_entries(manifest, api_key)
        return 0

    if args.batches:
        selected = [b for b in BATCH_GROUPS if b[0] in set(args.batches)]
    elif args.all or args.reslice_only:
        selected = BATCH_GROUPS
    else:
        parser.print_help()
        return 2

    slice_log: list[dict[str, Any]] = []
    for b_idx, (b_name, voice, keys) in enumerate(selected, 1):
        items = [lookup[k] for k in keys]
        batch_wav = BATCH_CACHE_DIR / f"{b_name}.wav"
        if batch_wav.exists() and batch_wav.stat().st_size > 1000:
            base.log(f"CACHE BATCH [{b_idx}/{len(selected)}] {b_name} ({voice}, {len(items)} items)")
        elif args.reslice_only:
            raise RuntimeError(f"Missing cached batch WAV: {batch_wav}")
        else:
            if b_idx > 1 and args.delay > 0:
                time.sleep(args.delay)
            base.log(f"START BATCH [{b_idx}/{len(selected)}] {b_name} ({voice}, {len(items)} items)")
            contents = build_batch_request(items, voice)
            try:
                raw_wav = base.tts_call(
                    api_key,
                    BATCH_MODEL,
                    contents,
                    [{"language": "en-GB", "voice": voice}],
                    b_name,
                )
            except base.DailyQuotaExhaustedError as exc:
                base.log(f"STOP_RPD at batch {b_name}: {exc}")
                return 42
            batch_wav.write_bytes(raw_wav)
            base.log(f"  OK BATCH {b_name} saved {len(raw_wav)} bytes")

        slice_log.extend(slice_batch(b_name, batch_wav, items))

    (BATCH_CACHE_DIR / "slice_log.json").write_text(json.dumps(slice_log, indent=2, ensure_ascii=False), encoding="utf-8")
    low_overlap = [s for s in slice_log if s["overlap"] < 0.75]
    base.log(f"SLICED {len(slice_log)} items. Low-overlap (<75%) count: {len(low_overlap)}")
    for item in low_overlap:
        base.log(f"  WARN low overlap: {item}")

    if args.all or args.reslice_only:
        finalize_all_entries(manifest, api_key)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
