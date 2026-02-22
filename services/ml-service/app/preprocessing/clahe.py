"""
CLAHE (Contrast Limited Adaptive Histogram Equalization) preprocessing.

Applied in LAB color space on the L channel only, which enhances local
contrast without affecting color information — critical for colposcopy images
where subtle color differences indicate tissue abnormalities.
"""
import cv2
import numpy as np


def apply_clahe(
    image_bgr: np.ndarray,
    clip_limit: float = 3.0,
    tile_grid_size: tuple[int, int] = (8, 8),
) -> np.ndarray:
    """
    Apply CLAHE to the L channel of a BGR image in LAB color space.

    Args:
        image_bgr: Input image as BGR numpy array (uint8).
        clip_limit: Contrast limiting threshold (higher = more contrast).
        tile_grid_size: Size of the grid for histogram equalization.

    Returns:
        Enhanced BGR image (uint8).
    """
    # Convert BGR → LAB
    lab = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2LAB)
    l_channel, a_channel, b_channel = cv2.split(lab)

    # Apply CLAHE to L channel only
    clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=tile_grid_size)
    l_enhanced = clahe.apply(l_channel)

    # Merge channels back and convert to BGR
    lab_enhanced = cv2.merge([l_enhanced, a_channel, b_channel])
    return cv2.cvtColor(lab_enhanced, cv2.COLOR_LAB2BGR)


def decode_image_bytes(image_bytes: bytes) -> np.ndarray:
    """Decode JPEG/PNG bytes into a BGR numpy array."""
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Cannot decode image bytes — invalid or corrupted image")
    return img
