"""Leaf image validation and botanical feature extraction for AI disease models."""

import io
from typing import Any, Dict, Tuple

import numpy as np
from PIL import Image, ImageFilter, UnidentifiedImageError


MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
TARGET_SIZE = (224, 224)


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails format or sanity validation."""


def preprocess_leaf_image(image_bytes: bytes, filename: str = "") -> Tuple[np.ndarray, Dict[str, Any]]:
    """
    Validate and preprocess an uploaded leaf image into a normalized 224x224 RGB array
    plus an 8-dimensional botanical feature vector and human-readable summary.
    """
    if not image_bytes:
        raise ImageValidationError("Uploaded file is empty.")
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise ImageValidationError("Uploaded image exceeds 10 MB limit.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            orig_w, orig_h = img.size
            if orig_w < 16 or orig_h < 16:
                raise ImageValidationError("Image resolution is too small (minimum 16x16).")
            rgb_img = img.convert("RGB")
            resized = rgb_img.resize(TARGET_SIZE, Image.Resampling.BILINEAR)
            edges = resized.convert("L").filter(ImageFilter.FIND_EDGES)
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise ImageValidationError(f"Invalid or unsupported image file ({filename}): {exc}") from exc

    arr = np.asarray(resized, dtype=np.float32) / 255.0
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    # Excess Green Index (ExG = 2G - R - B): standard agronomic vegetation metric
    exg = 2.0 * g - r - b
    greenness_index = float(np.clip((np.mean(exg) + 0.5) / 1.5, 0.0, 1.0))

    # Yellowing / chlorosis mask: high R & G, low B
    chlorosis_mask = (r > 0.45) & (g > 0.40) & (b < 0.35) & ((r - b) > 0.18) & (r >= g * 0.85)
    chlorosis_ratio = float(np.mean(chlorosis_mask))

    # Dark necrotic lesion mask: low brightness, brownish/dark spots inside leaf region
    brightness = (r + g + b) / 3.0
    necrotic_mask = (brightness < 0.28) & (r >= b * 0.95)
    necrotic_spot_ratio = float(np.mean(necrotic_mask))

    # Rust / orange-brown pustule mask
    rust_mask = (r > 0.42) & (g > 0.18) & (g < 0.48) & (b < 0.25) & ((r - g) > 0.12)
    rust_hue_ratio = float(np.mean(rust_mask))

    # Powdery mildew white-gray coating mask
    mildew_mask = (brightness > 0.68) & (np.abs(r - g) < 0.08) & (np.abs(g - b) < 0.08)
    mildew_white_ratio = float(np.mean(mildew_mask))

    # Edge density (lesion texture / spot boundary richness)
    edge_arr = np.asarray(edges, dtype=np.float32) / 255.0
    edge_density = float(np.mean(edge_arr > 0.18))

    # Channel means for ML feature vector
    mean_r = float(np.mean(r))
    mean_g = float(np.mean(g))
    mean_b = float(np.mean(b))

    feature_vector = np.array(
        [
            greenness_index,
            chlorosis_ratio,
            necrotic_spot_ratio,
            rust_hue_ratio,
            mildew_white_ratio,
            edge_density,
            mean_r,
            mean_g,
            mean_b,
        ],
        dtype=np.float64,
    )

    summary = {
        "greenness_index": round(greenness_index, 4),
        "chlorosis_ratio": round(chlorosis_ratio, 4),
        "necrotic_spot_ratio": round(necrotic_spot_ratio, 4),
        "rust_hue_ratio": round(rust_hue_ratio, 4),
        "mildew_white_ratio": round(mildew_white_ratio, 4),
        "edge_density": round(edge_density, 4),
        "image_width": int(orig_w),
        "image_height": int(orig_h),
    }
    return feature_vector, summary
