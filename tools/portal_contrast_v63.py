"""Measure contrast behind visible ink in paired Chromium frames. Reads and writes JSON lines on local stdio."""
import base64
import io
import json
import sys

import numpy as np
from PIL import Image

LUT = np.arange(256, dtype=np.float64) / 255
LUT = np.where(LUT <= .04045, LUT / 12.92, ((LUT + .055) / 1.055) ** 2.4)
WEIGHTS = np.array([.2126, .7152, .0722])


def image(encoded):
    with Image.open(io.BytesIO(base64.b64decode(encoded))) as im:
        return np.asarray(im.convert("RGB"))


def luma(pixels):
    return LUT[pixels] @ WEIGHTS


def contrast(a, b):
    return (np.maximum(a, b) + .05) / (np.minimum(a, b) + .05)


def region(rect, scale, shape):
    x, y, w, h = np.array(rect) * scale
    return (slice(max(0, int(np.floor(y))), min(shape[0], int(np.ceil(y+h)))),
            slice(max(0, int(np.floor(x))), min(shape[1], int(np.ceil(x+w)))))


def measure(request):
    ink, clear = image(request["ink"]), image(request["clear"])
    assert ink.shape == clear.shape
    assert abs(ink.shape[1] - request["width"] * request["dpr"]) <= 1
    scale = ink.shape[1] / request["width"]
    result = []
    for run in request["runs"]:
        area = region(run["rect"], scale, ink.shape)
        fg, bg = ink[area], clear[area]
        if not bg.size:
            continue
        if run.get("imageText"):
            # The question preview is a single bitmap. Sample solid strokes and paper inside
            # the original text boxes; anti-aliased stroke edges do not define its ink colour.
            values = luma(fg).ravel()
            paper = np.median(values)
            dark = values[values < paper * .70]
            if dark.size < 4:
                if run["visible"] < .9:
                    continue
                result.append({"key": run["key"], "gap": True, "threshold": 4.5})
                continue
            ratio = float(contrast(np.percentile(dark, 10), paper))
            deviation = float(np.std(values[values >= paper * .85]))
            count = dark.size
        else:
            change = np.max(np.abs(fg.astype(np.int16) - bg), axis=2) >= 3
            if not change.any():
                if run["visible"] < .85:
                    continue
                # A missing, fully visible run may itself be near-invisible ink.
                result.append({"key": run["key"], "gap": True, "threshold": run["threshold"]})
                continue
            backdrop = bg[change]
            alpha = run["rgba"][3] * run["opacity"]
            colour = np.array(run["rgba"][:3])
            paint = np.clip(np.rint(alpha * colour + (1-alpha) * backdrop), 0, 255).astype(np.uint8)
            bg_luma = luma(backdrop)
            ratio = float(contrast(luma(paint), bg_luma).min())
            deviation = float(max(bg_luma.std(), luma(bg).std()))
            count = int(change.sum())
        result.append({
            "key": run["key"],
            "threshold": run["threshold"],
            "ratio": round(ratio, 6),
            "bgStd": round(deviation, 6),
            "pixels": int(count),
            "low": ratio < run["threshold"],
            "variable": deviation > .20,
        })
    return result


for line in sys.stdin:
    try:
        print(json.dumps({"rows": measure(json.loads(line))}), flush=True)
    # Reject malformed rows without dropping the next request on the JSONL stream.
    except (
        ArithmeticError,
        AssertionError,
        AttributeError,
        Image.DecompressionBombError,
        LookupError,
        OSError,
        SyntaxError,
        TypeError,
        ValueError,
    ) as exc:
        print(json.dumps({"error": str(exc)}), flush=True)
