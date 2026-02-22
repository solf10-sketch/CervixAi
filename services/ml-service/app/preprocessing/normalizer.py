"""
EfficientNetB0 input normalizer.

EfficientNet uses its own preprocess_input which scales pixel values
to [-1, 1] range. This module handles the resize + normalize pipeline.
"""
import cv2
import numpy as np
import tensorflow as tf


TARGET_SIZE = (224, 224)


def preprocess_for_efficientnet(image_bgr: np.ndarray) -> np.ndarray:
    """
    Resize to 224×224 and apply EfficientNetB0 normalization.

    Args:
        image_bgr: BGR image as numpy array (post-CLAHE).

    Returns:
        Preprocessed array of shape (1, 224, 224, 3) ready for inference.
    """
    # Resize
    resized = cv2.resize(image_bgr, TARGET_SIZE, interpolation=cv2.INTER_LANCZOS4)

    # BGR → RGB (TensorFlow/EfficientNet expects RGB)
    rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)

    # Add batch dimension
    arr = np.expand_dims(rgb.astype(np.float32), axis=0)

    # EfficientNet preprocess_input: scales to [-1, 1]
    arr = tf.keras.applications.efficientnet.preprocess_input(arr)

    return arr
