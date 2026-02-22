"""
EfficientNetB0 Fine-tuning for Cervical Cancer Screening.

Two-phase strategy:
    Phase 1: Freeze base, train classifier head (Adam lr=1e-3, 30 epochs)
    Phase 2: Unfreeze last 30 layers, fine-tune (Adam lr=1e-5, 20 epochs)

Target: ~96% accuracy on Intel MobileODT dataset.

Usage:
    python training/train.py --data-dir ./data/intel-mobileodt/train --output-dir ./models
"""
import argparse
import os
from pathlib import Path

import tensorflow as tf

from data_loader import build_datasets

# ──────────────────────────────────────────────────────────────
# Model Architecture
# ──────────────────────────────────────────────────────────────
def build_model(num_classes: int = 3, dropout: float = 0.3) -> tf.keras.Model:
    """EfficientNetB0 with custom classification head."""
    base = tf.keras.applications.EfficientNetB0(
        include_top=False,
        weights="imagenet",
        input_shape=(224, 224, 3),
    )
    base.trainable = False  # Phase 1: frozen

    inputs = tf.keras.Input(shape=(224, 224, 3))
    x = base(inputs, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.BatchNormalization()(x)
    x = tf.keras.layers.Dense(256, activation="relu")(x)
    x = tf.keras.layers.Dropout(dropout)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)

    return tf.keras.Model(inputs, outputs, name="cervix_efficientnetb0")


# ──────────────────────────────────────────────────────────────
# Callbacks
# ──────────────────────────────────────────────────────────────
def get_callbacks(output_dir: Path, phase: int) -> list:
    return [
        tf.keras.callbacks.ModelCheckpoint(
            filepath=str(output_dir / f"efficientnet_phase{phase}_best.h5"),
            monitor="val_accuracy",
            save_best_only=True,
            verbose=1,
        ),
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy",
            patience=7,
            restore_best_weights=True,
            verbose=1,
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=0.5,
            patience=3,
            min_lr=1e-7,
            verbose=1,
        ),
        tf.keras.callbacks.TensorBoard(
            log_dir=str(output_dir / f"logs/phase{phase}"),
            histogram_freq=1,
        ),
    ]


# ──────────────────────────────────────────────────────────────
# Training
# ──────────────────────────────────────────────────────────────
def train(data_dir: str, output_dir: str, phase1_epochs: int, phase2_epochs: int) -> None:
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    print("⚙  Loading dataset...")
    train_ds, val_ds, class_weights = build_datasets(Path(data_dir))
    print(f"   Class weights: {class_weights}")

    # ── Phase 1: Train head only ──────────────────────────────
    print(f"\n🚀 Phase 1: Training classifier head ({phase1_epochs} epochs, lr=1e-3)")
    model = build_model(num_classes=3)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="categorical_crossentropy",
        metrics=["accuracy", tf.keras.metrics.AUC(name="auc")],
    )
    model.summary()

    model.fit(
        train_ds,
        epochs=phase1_epochs,
        validation_data=val_ds,
        class_weight=class_weights,
        callbacks=get_callbacks(out, phase=1),
    )

    # ── Phase 2: Fine-tune last 30 layers ────────────────────
    print(f"\n🔬 Phase 2: Fine-tuning last 30 layers ({phase2_epochs} epochs, lr=1e-5)")
    base_model = model.layers[1]  # EfficientNetB0 is the second layer
    base_model.trainable = True

    # Freeze all except last 30 layers
    for layer in base_model.layers[:-30]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-5),
        loss="categorical_crossentropy",
        metrics=["accuracy", tf.keras.metrics.AUC(name="auc")],
    )

    model.fit(
        train_ds,
        epochs=phase2_epochs,
        validation_data=val_ds,
        class_weight=class_weights,
        callbacks=get_callbacks(out, phase=2),
    )

    # ── Save final model ──────────────────────────────────────
    final_path = out / "efficientnet_cervix_best.h5"
    model.save(str(final_path))
    print(f"\n✅ Model saved to {final_path}")

    # Evaluate
    print("\n📊 Final evaluation on validation set:")
    results = model.evaluate(val_ds)
    for name, val in zip(model.metrics_names, results):
        print(f"   {name}: {val:.4f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train EfficientNetB0 for cervical cancer screening")
    parser.add_argument("--data-dir", default="./data/intel-mobileodt/train", help="Path to training data")
    parser.add_argument("--output-dir", default="./models", help="Output directory for model files")
    parser.add_argument("--phase1-epochs", type=int, default=30)
    parser.add_argument("--phase2-epochs", type=int, default=20)
    args = parser.parse_args()

    # GPU memory growth (prevents OOM)
    gpus = tf.config.list_physical_devices("GPU")
    for gpu in gpus:
        tf.config.experimental.set_memory_growth(gpu, True)

    train(
        data_dir=args.data_dir,
        output_dir=args.output_dir,
        phase1_epochs=args.phase1_epochs,
        phase2_epochs=args.phase2_epochs,
    )
