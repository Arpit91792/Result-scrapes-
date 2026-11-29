"""
Comprehensive test suite for the PDF Processing Microservice.
Tests all 16 tools with real files.
"""
import os, sys, json, shutil, tempfile, subprocess, io
from pathlib import Path

# ── Build test assets ────────────────────────────────────────────
def make_test_pdf(path: str, pages: int = 3, text: str = None):
    from reportlab.pdfgen import canvas
    from reportlab.lib.pagesizes import A4
    c = canvas.Canvas(path, pagesize=A4)
    for i in range(pages):
        if i > 0:
            c.showPage()
        c.setFont("Helvetica-Bold", 20)
        c.drawString(72, 750, f"Test Document - Page {i+1}")
        c.setFont("Helvetica", 12)
        body = text or f"This is paragraph content on page {i+1}.\nSome more text for testing.\nTESTING HEADING\nAnother line of content."
        y = 700
        for line in body.split("\n"):
            c.drawString(72, y, line)
            y -= 20
    c.save()

def make_test_docx(path: str):
    from docx import Document
    doc = Document()
    doc.add_heading("Test Word Document", 0)
    doc.add_paragraph("This is a test paragraph with normal text content.")
    doc.add_heading("Section One", level=1)
    doc.add_paragraph("Content for section one goes here with multiple words.")
    doc.add_heading("Section Two", level=2)
    doc.add_paragraph("Final paragraph with some content for testing conversion.")
    doc.save(path)

def make_test_pptx(path: str):
    from pptx import Presentation
    from pptx.util import Inches, Pt
    prs = Presentation()
    for i, (title, body) in enumerate([
        ("Introduction", "Welcome to this test presentation\nCreated for validation purposes"),
        ("Main Content", "Key point one about the topic\nKey point two with details\nKey point three for completeness"),
        ("Conclusion", "Summary of all key points\nThank you for your attention"),
    ]):
        slide = prs.slides.add_slide(prs.slide_layouts[1])
        slide.shapes.title.text = title
        slide.placeholders[1].text = body
    prs.save(path)

def make_test_xlsx(path: str):
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Sales Data"
    ws.append(["Product", "Q1", "Q2", "Q3", "Q4", "Total"])
    for row in [
        ["Widget A", 100, 120, 115, 130, 465],
        ["Widget B", 85, 95, 110, 125, 415],
        ["Widget C", 200, 180, 220, 250, 850],
        ["Widget D", 50, 60, 55, 70, 235],
    ]:
        ws.append(row)
    wb.save(path)

def make_test_image(path: str):
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new("RGB", (800, 600), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([50, 50, 750, 550], outline=(0, 100, 200), width=3)
    draw.text((200, 200), "Test Image for PDF", fill=(30, 30, 30))
    draw.text((200, 240), "JPG to PDF Conversion Test", fill=(100, 100, 100))
    img.save(path, "JPEG", quality=90)

# ── Import service functions directly ────────────────────────────
sys.path.insert(0, str(Path(__file__).parent))
from services.organize import merge_pdfs, split_pdf
from services.optimize import compress_pdf
from services.convert import pdf_to_word, pdf_to_pptx, pdf_to_excel
from services.convert import word_to_pdf, pptx_to_pdf, excel_to_pdf, images_to_pdf
from services.edit import rotate_pdf, add_page_numbers, add_watermark
from services.security import protect_pdf, unlock_pdf, sign_pdf

PASS = "✅ PASS"
FAIL = "❌ FAIL"
results = []

def run_test(name, fn):
    try:
        result = fn()
        out = result.get("outputPath", "")
        if out and os.path.isfile(out) and os.path.getsize(out) > 0:
            size_kb = os.path.getsize(out) / 1024
            pg = result.get("pageCount", result.get("slideCount", "?"))
            results.append((PASS, name, f"{size_kb:.1f} KB | pages/slides: {pg}"))
            print(f"  {PASS} {name}: {size_kb:.1f} KB | pages: {pg}")
        else:
            results.append((FAIL, name, f"Output missing: {out}"))
            print(f"  {FAIL} {name}: output file missing or empty")
    except Exception as e:
        results.append((FAIL, name, str(e)))
        print(f"  {FAIL} {name}: {e}")

def main():
    tmp = tempfile.mkdtemp(prefix="pdf_test_")
    out = os.path.join(tmp, "out")
    os.makedirs(out, exist_ok=True)

    print(f"\n📁 Test workspace: {tmp}\n")

    # Build test assets
    pdf1 = os.path.join(tmp, "doc1.pdf")
    pdf2 = os.path.join(tmp, "doc2.pdf")
    docx_path = os.path.join(tmp, "test.docx")
    pptx_path = os.path.join(tmp, "test.pptx")
    xlsx_path = os.path.join(tmp, "test.xlsx")
    img_path = os.path.join(tmp, "test.jpg")

    print("Building test assets...")
    make_test_pdf(pdf1, pages=4)
    make_test_pdf(pdf2, pages=2, text="DOCUMENT TWO\nSecond document content.\nMore paragraphs here.\nFinal line.")
    make_test_docx(docx_path)
    make_test_pptx(pptx_path)
    make_test_xlsx(xlsx_path)
    make_test_image(img_path)
    print("Assets ready.\n")

    print("=" * 55)
    print("TOOL TESTS")
    print("=" * 55)

    # 1. Merge PDF
    run_test("Merge PDF (2 files)", lambda: merge_pdfs([pdf1, pdf2], out, {}))

    # 2. Split PDF – every page
    run_test("Split PDF – every page", lambda: split_pdf([pdf1], out, {"mode": "all"}))

    # 2b. Split PDF – range
    run_test("Split PDF – range 1-2", lambda: split_pdf([pdf1], out, {"mode": "ranges", "pageRanges": "1-2"}))

    # 3. Compress PDF
    run_test("Compress PDF – recommended", lambda: compress_pdf([pdf1], out, {"level": "recommended"}))
    run_test("Compress PDF – high", lambda: compress_pdf([pdf1], out, {"level": "high"}))

    # 4. PDF to Word
    run_test("PDF → Word (DOCX)", lambda: pdf_to_word([pdf1], out, {}))

    # 5. PDF to PowerPoint
    run_test("PDF → PowerPoint (PPTX)", lambda: pdf_to_pptx([pdf1], out, {}))

    # 6. PDF to Excel
    run_test("PDF → Excel (XLSX)", lambda: pdf_to_excel([pdf1], out, {}))

    # 7. Word to PDF
    run_test("Word → PDF", lambda: word_to_pdf([docx_path], out, {}))

    # 8. PowerPoint to PDF
    run_test("PowerPoint → PDF", lambda: pptx_to_pdf([pptx_path], out, {}))

    # 9. Excel to PDF
    run_test("Excel → PDF", lambda: excel_to_pdf([xlsx_path], out, {"orientation": "landscape"}))

    # 10. JPG to PDF
    run_test("JPG → PDF", lambda: images_to_pdf([img_path], out, {"orientation": "portrait", "margin": 20}))

    # 11. Rotate PDF
    run_test("Rotate PDF – 90°", lambda: rotate_pdf([pdf1], out, {"angle": 90, "pages": "all"}))

    # 12. Page Numbers
    run_test("Add Page Numbers", lambda: add_page_numbers([pdf1], out, {"position": "bottom-center", "format": "Page {n} of {total}", "skipCover": True}))

    # 13. Watermark
    run_test("Add Watermark", lambda: add_watermark([pdf1], out, {"text": "CONFIDENTIAL", "opacity": 0.25, "rotation": 45}))

    # 14. Protect PDF
    run_test("Protect PDF", lambda: protect_pdf([pdf1], out, {"password": "Test@123"}))

    # 15. Unlock PDF
    def test_unlock():
        protected = protect_pdf([pdf1], out, {"password": "Test@123"})
        return unlock_pdf([protected["outputPath"]], out, {"password": "Test@123"})
    run_test("Unlock PDF", test_unlock)

    # 16. Sign PDF
    run_test("Sign PDF", lambda: sign_pdf([pdf1], out, {"signerName": "Arpit Tripathi", "initials": "AT", "pageNum": 1}))

    # ── Summary ──────────────────────────────────────────────────
    print("\n" + "=" * 55)
    print("SUMMARY")
    print("=" * 55)
    passed = sum(1 for r in results if r[0] == PASS)
    failed = sum(1 for r in results if r[0] == FAIL)
    print(f"  Passed: {passed}/{len(results)}")
    print(f"  Failed: {failed}/{len(results)}")
    if failed > 0:
        print("\nFailed tests:")
        for status, name, detail in results:
            if status == FAIL:
                print(f"  • {name}: {detail}")
    print("=" * 55)
    print(f"\nOutput files in: {out}\n")

    # Keep outputs for inspection
    return failed == 0

if __name__ == "__main__":
    ok = main()
    sys.exit(0 if ok else 1)
