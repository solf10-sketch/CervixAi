"""
EfficientNetB0 predictor for cervical cancer risk classification.

Classes:
    0 → normal      (Type 1 — transformation zone fully visible)
    1 → intermediary (Type 2 — transformation zone partially visible)
    2 → high        (Type 3 — transformation zone not visible)
"""
import os
import time
from pathlib import Path

import numpy as np
import structlog
import tensorflow as tf

from app.preprocessing.clahe import apply_clahe, decode_image_bytes
from app.preprocessing.normalizer import preprocess_for_efficientnet

log = structlog.get_logger(__name__)

CLASS_NAMES = ["normal", "intermediary", "high"]
MODEL_VERSION = "1.0.0"

# Confidence threshold below which result is inconclusive
INCONCLUSIVE_THRESHOLD = 0.50


class CervixPredictor:
    """Singleton-style predictor that loads model once at startup."""

    def __init__(self, model_path: str):
        self.model_path = model_path
        self._model: tf.keras.Model | None = None
        self._model_version = MODEL_VERSION
        self._is_trained = False  # True only when loaded from a trained .h5 file

    def load(self) -> None:
        """Load model from disk. Called at application startup."""
        if not Path(self.model_path).exists():
            log.warning(
                "model_file_not_found",
                path=self.model_path,
                message="UNTRAINED MODEL — results are random. Run training/train.py first.",
            )
            self._model = self._build_base_model()
            self._is_trained = False
            return

        log.info("loading_model", path=self.model_path)
        self._model = tf.keras.models.load_model(self.model_path)
        self._is_trained = True
        log.info("model_loaded", path=self.model_path)

    def _build_base_model(self) -> tf.keras.Model:
        """Build untrained model for development/testing."""
        base = tf.keras.applications.EfficientNetB0(
            include_top=False,
            weights=None,
            input_shape=(224, 224, 3),
        )
        x = tf.keras.layers.GlobalAveragePooling2D()(base.output)
        x = tf.keras.layers.Dense(256, activation="relu")(x)
        x = tf.keras.layers.Dropout(0.3)(x)
        output = tf.keras.layers.Dense(3, activation="softmax")(x)
        return tf.keras.Model(inputs=base.input, outputs=output)

    def predict(self, image_bytes: bytes, content_type: str = "image/jpeg") -> dict:
        """
        Full inference pipeline:
          1. Decode image bytes → numpy BGR array
          2. Apply CLAHE (L channel in LAB space)
          3. Resize to 224×224 + EfficientNet normalize
          4. Run model.predict()
          5. Map class index → risk_level

        Returns:
            {
                "risk_level": str,
                "confidence_score": float,
                "class_probabilities": dict,
                "model_version": str,
                "inference_time_ms": int,
            }
        """
        if self._model is None:
            raise RuntimeError("Model not loaded — call predictor.load() first")

        start = time.perf_counter()

        # Step 1: Decode
        image_bgr = decode_image_bytes(image_bytes)

        # Step 2: CLAHE enhancement
        image_enhanced = apply_clahe(image_bgr, clip_limit=3.0, tile_grid_size=(8, 8))

        # Step 3: Normalize for EfficientNet
        input_tensor = preprocess_for_efficientnet(image_enhanced)

        # Step 4: Inference
        probabilities = self._model.predict(input_tensor, verbose=0)[0]

        elapsed_ms = int((time.perf_counter() - start) * 1000)

        # Step 5: Map to risk level
        class_idx = int(np.argmax(probabilities))
        confidence = float(probabilities[class_idx])

        if confidence < INCONCLUSIVE_THRESHOLD:
            risk_level = "inconclusive"
        else:
            risk_level = CLASS_NAMES[class_idx]

        class_probs = {
            name: round(float(p), 4)
            for name, p in zip(CLASS_NAMES, probabilities)
        }

        log.info(
            "inference_result",
            risk_level=risk_level,
            confidence=confidence,
            elapsed_ms=elapsed_ms,
        )

        result = {
            "risk_level": risk_level,
            "confidence_score": round(confidence, 4),
            "class_probabilities": class_probs,
            "model_version": self._model_version,
            "inference_time_ms": elapsed_ms,
        }

        if not self._is_trained:
            result["warning"] = "UNTRAINED_MODEL: results are random and must not be used clinically."

        return result


# Global predictor instance
predictor = CervixPredictor(
    model_path=os.environ.get("MODEL_PATH", "/models/efficientnet_cervix_best.h5")
)
