"""
Watermark service — embeds patient name + timestamp into the image pixels.
Uses Pillow's built-in font (no system fonts required).
"""
from __future__ import annotations

from datetime import datetime
from io import BytesIO

from PIL import Image, ImageDraw, ImageFont


def apply_exam_watermark(
    image_bytes: bytes,
    patient_name: str,
    captured_at: datetime,
) -> bytes:
    """
    Adds a dark header band at the top of the image containing:
      CervixAI  |  <patient_name>  |  DD/MM/YYYY  HH:MM:SS

    Returns the watermarked image as JPEG bytes.
    """
    img = Image.open(BytesIO(image_bytes)).convert("RGB")
    w, h = img.size

    # Header height: 5% of image height, minimum 36px
    header_h = max(36, int(h * 0.05))
    font_size = max(14, header_h // 2)

    # Build label text
    date_str = captured_at.strftime("%d/%m/%Y  %H:%M:%S")
    label = f"CervixAI  |  {patient_name}  |  {date_str}"

    # Create new image: header band + original below
    canvas = Image.new("RGB", (w, h + header_h), color=(30, 58, 95))  # #1e3a5f
    canvas.paste(img, (0, header_h))

    draw = ImageDraw.Draw(canvas)

    # Pillow 10+ supports load_default(size=N) — no external fonts needed
    try:
        font = ImageFont.load_default(size=font_size)
    except TypeError:
        # Pillow < 10 fallback
        font = ImageFont.load_default()

    # Measure and centre the text in the header band
    bbox = draw.textbbox((0, 0), label, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]
    x = max(8, (w - text_w) // 2)
    y = (header_h - text_h) // 2

    # White text with a subtle shadow for readability
    draw.text((x + 1, y + 1), label, fill=(0, 0, 0, 180), font=font)
    draw.text((x, y), label, fill=(255, 255, 255), font=font)

    output = BytesIO()
    canvas.save(output, format="JPEG", quality=92, optimize=True)
    return output.getvalue()
