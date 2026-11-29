"""Output validation utilities for PDF and document files"""
import os


def validate_pdf_output(output_path: str) -> dict:
    """Validate that a generated PDF is valid, readable and non-empty."""
    if not os.path.isfile(output_path):
        raise Exception(f"Output file does not exist: {output_path}")

    size = os.path.getsize(output_path)
    if size == 0:
        raise Exception("Output file is empty (0 bytes)")

    from pypdf import PdfReader
    try:
        reader = PdfReader(output_path)
        page_count = len(reader.pages)
        return {
            "valid": True,
            "pageCount": page_count,
            "fileSize": size,
            "isEncrypted": reader.is_encrypted,
        }
    except Exception as e:
        raise Exception(f"PDF validation failed: {e}")


def validate_file_output(output_path: str) -> dict:
    """Validate that a generated file exists and is non-empty."""
    if not os.path.isfile(output_path):
        raise Exception(f"Output file does not exist: {output_path}")

    size = os.path.getsize(output_path)
    if size == 0:
        raise Exception("Output file is empty (0 bytes)")
    return {"valid": True, "fileSize": size}
