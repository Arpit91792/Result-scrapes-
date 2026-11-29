"""
PDF Processing Microservice
FastAPI service providing professional PDF operations.
Called by the Node.js backend via JSON + shared filesystem.
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import os
import traceback

from config import settings, print_capabilities

app = FastAPI(title="PDF Processing Service", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Service imports ──────────────────────────────────────────────
from services.organize import merge_pdfs, split_pdf
from services.optimize import compress_pdf
from services.convert import (
    pdf_to_word, pdf_to_pptx, pdf_to_excel,
    word_to_pdf, pptx_to_pdf, excel_to_pdf, images_to_pdf,
)
from services.edit import rotate_pdf, add_page_numbers, add_watermark
from services.security import protect_pdf, unlock_pdf, sign_pdf

TOOL_MAP = {
    "merge": merge_pdfs,
    "split": split_pdf,
    "compress": compress_pdf,
    "pdf-to-word": pdf_to_word,
    "pdf-to-powerpoint": pdf_to_pptx,
    "pdf-to-excel": pdf_to_excel,
    "word-to-pdf": word_to_pdf,
    "powerpoint-to-pdf": pptx_to_pdf,
    "excel-to-pdf": excel_to_pdf,
    "jpg-to-pdf": images_to_pdf,
    "rotate": rotate_pdf,
    "page-numbers": add_page_numbers,
    "watermark": add_watermark,
    "protect": protect_pdf,
    "unlock": unlock_pdf,
    "sign": sign_pdf,
}


class ProcessRequest(BaseModel):
    tool: str
    inputPaths: list[str]
    outputDir: str
    options: Optional[dict] = {}


@app.post("/process")
def process_pdf(req: ProcessRequest):
    handler = TOOL_MAP.get(req.tool)
    if not handler:
        raise HTTPException(400, f"Unsupported tool: {req.tool}")

    for p in req.inputPaths:
        if not os.path.isfile(p):
            raise HTTPException(400, f"Input file not found: {p}")

    os.makedirs(req.outputDir, exist_ok=True)

    try:
        result = handler(req.inputPaths, req.outputDir, req.options or {})

        # Validate that the output file exists and is non-empty
        out = result.get("outputPath", "")
        if out and os.path.isfile(out):
            sz = os.path.getsize(out)
            if sz == 0:
                raise Exception("Generated output file is empty (0 bytes)")
            result["fileSize"] = sz

        result["success"] = True
        return result
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(500, str(e))


@app.get("/health")
def health():
    import shutil
    return {
        "status": "ok",
        "service": "pdf-processing",
        "version": "2.0.0",
        "tools": {k: True for k in TOOL_MAP},
        "system": {
            "libreoffice": shutil.which("soffice") is not None,
            "ghostscript": shutil.which("gswin64c") is not None or shutil.which("gs") is not None,
            "tesseract": shutil.which("tesseract") is not None,
            "qpdf": shutil.which("qpdf") is not None,
        },
    }


@app.on_event("startup")
def on_startup():
    print_capabilities()
    print(f"PDF Processing Service ready on port {settings.PORT}")
