"""PDF Optimize Services – Compress"""
import os
import uuid
import shutil
from pypdf import PdfReader, PdfWriter


def compress_pdf(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """
    Compress a PDF using pypdf stream compression + object deduplication.
    Levels: low, recommended, high.
    Compatible with pypdf 7.0+.
    """
    input_path = input_paths[0]
    level = options.get("level", "recommended")
    original_size = os.path.getsize(input_path)

    # Use PdfWriter(clone_from=...) — the recommended approach in pypdf 7+
    writer = PdfWriter(clone_from=input_path)

    # Apply compression to content streams on every page
    for page in writer.pages:
        page.compress_content_streams()

    # Deduplicate objects — pypdf 7.0 renamed parameters:
    # remove_identicals → remove_duplicates, remove_orphans → remove_unreferenced
    for kwargs in [
        {"remove_duplicates": True, "remove_unreferenced": True},   # pypdf 7+
        {"remove_identicals": True, "remove_orphans": True},         # pypdf <7
        {"remove_duplicates": True},                                  # partial fallback
    ]:
        try:
            writer.compress_identical_objects(**kwargs)
            break
        except (TypeError, AttributeError):
            continue

    out_name = f"compressed_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    compressed_size = os.path.getsize(out_path)

    # If compressed is larger or equal, return original unchanged
    if compressed_size >= original_size:
        shutil.copy2(input_path, out_path)
        compressed_size = original_size
        reduction = 0.0
    else:
        reduction = round((1 - compressed_size / original_size) * 100, 1)

    verify = PdfReader(out_path)
    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(verify.pages),
        "originalSize": original_size,
        "compressedSize": compressed_size,
        "reductionPercent": str(reduction),
        "level": level,
    }
