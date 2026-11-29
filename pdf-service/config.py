"""Configuration for PDF Processing Microservice"""
import os
import shutil

class Settings:
    PORT = int(os.getenv("PDF_SERVICE_PORT", "8000"))
    UPLOAD_DIR = os.getenv("PDF_UPLOAD_DIR", "storage/uploads")
    OUTPUT_DIR = os.getenv("PDF_OUTPUT_DIR", "storage/outputs")

    # System tool detection
    HAS_LIBREOFFICE = shutil.which("soffice") is not None
    HAS_GHOSTSCRIPT = (
        shutil.which("gswin64c") is not None
        or shutil.which("gs") is not None
    )
    HAS_TESSERACT = shutil.which("tesseract") is not None
    HAS_QPDF = shutil.which("qpdf") is not None

settings = Settings()

def print_capabilities():
    print("=== PDF Service System Capabilities ===")
    print(f"  LibreOffice: {'YES' if settings.HAS_LIBREOFFICE else 'NO (using pure-Python fallbacks)'}")
    print(f"  Ghostscript: {'YES' if settings.HAS_GHOSTSCRIPT else 'NO (using pypdf compression)'}")
    print(f"  Tesseract:   {'YES' if settings.HAS_TESSERACT else 'NO (OCR unavailable)'}")
    print(f"  qpdf:        {'YES' if settings.HAS_QPDF else 'NO (using pypdf)'}")
