"""
Intel & MobileODT Cervical Cancer Screening Dataset Loader.

Dataset: https://www.kaggle.com/c/intel-mobileodt-cervical-cancer-screening
Classes:
    Type 1 → normal      (transformation zone fully visible)
    Type 2 → intermediary (transformation zone partially visible)
    Type 3 → high        (transformation zone not visible)

Distribution (approximate):
    Type 1: 1440 images
    Type 2: 4346 images
    Type 3: 2426 images

Setup:
    1. Install kaggle CLI: pip install kaggle
    2. Place kaggle.json in ~/.kaggle/
    3. Run: kaggle competitions download -c intel-mobileodt-cervical-cancer-screening
    4. Unzip to ./data/intel-mobileodt/
"""
import os
from pathlib import Path
from typing import Tuple

import numpy as np
import tensorflow as tf


DATASET_ROOT = Path(os.environ.get("DATASET_PATH", "./data/intel-mobileodt"))
IMAGE_SIZE = (224, 224)
BATCH_SIZE = 32
SEED = 42

CLASS_MAP = {
    "Type_1": 0,  # normal
    "Type_2": 1,  # intermediary
    "Type_3": 2,  # high
}


def compute_class_weights(labels: np.ndarray) -> dict:
    """
    Compute balanced class weights to handle dataset imbalance.
    Intel MobileODT: Type1=1440, Type2=4346, Type3=2426.
    """
    from sklearn.utils.class_weight import compute_class_weight  # type: ignore
    classes = np.unique(labels)
    weights = compute_class_weight("balanced", classes=classes, y=labels)
    return dict(zip(classes.tolist(), weights.tolist()))


def build_datasets(
    data_dir: Path = DATASET_ROOT / "train",
    val_split: float = 0.2,
) -> Tuple[tf.data.Dataset, tf.data.Dataset, dict]:
    """
    Build train and validation tf.data.Dataset from directory structure.

    Expected directory structure:
        data_dir/
            Type_1/
                *.jpg
            Type_2/
                *.jpg
            Type_3/
                *.jpg

    Returns:
        (train_dataset, val_dataset, class_weights)
    """
    train_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        labels="inferred",
        label_mode="categorical",
        class_names=["Type_1", "Type_2", "Type_3"],
        image_size=IMAGE_SIZE,
        batch_size=None,    # We'll batch manually after augmentation
        shuffle=True,
        seed=SEED,
        validation_split=val_split,
        subset="training",
    )
    val_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        labels="inferred",
        label_mode="categorical",
        class_names=["Type_1", "Type_2", "Type_3"],
        image_size=IMAGE_SIZE,
        batch_size=None,
        shuffle=False,
        seed=SEED,
        validation_split=val_split,
        subset="validation",
    )

    # Compute class weights from training labels
    train_labels = np.array([label.numpy() for _, label in train_ds])
    train_label_indices = np.argmax(train_labels, axis=1)
    class_weights = compute_class_weights(train_label_indices)

    # ── Data augmentation (training only) ──────────────────────
    augment = tf.keras.Sequential([
        tf.keras.layers.RandomFlip("horizontal_and_vertical"),
        tf.keras.layers.RandomRotation(0.2),
        tf.keras.layers.RandomZoom(0.15),
        tf.keras.layers.RandomBrightness(0.1),
        tf.keras.layers.RandomContrast(0.1),
    ])

    def apply_efficientnet_preprocess(image, label):
        image = tf.keras.applications.efficientnet.preprocess_input(
            tf.cast(image, tf.float32)
        )
        return image, label

    train_ds = (
        train_ds
        .map(lambda img, lbl: (augment(img, training=True), lbl), num_parallel_calls=tf.data.AUTOTUNE)
        .map(apply_efficientnet_preprocess, num_parallel_calls=tf.data.AUTOTUNE)
        .batch(BATCH_SIZE)
        .prefetch(tf.data.AUTOTUNE)
    )
    val_ds = (
        val_ds
        .map(apply_efficientnet_preprocess, num_parallel_calls=tf.data.AUTOTUNE)
        .batch(BATCH_SIZE)
        .prefetch(tf.data.AUTOTUNE)
    )

    return train_ds, val_ds, class_weights
