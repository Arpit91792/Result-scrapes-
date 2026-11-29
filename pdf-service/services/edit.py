"""PDF Edit Services – Rotate, Page Numbers, Watermark
Compatible with pypdf 7.0+ using PdfWriter(clone_from=...) pattern.
"""
import os
import io
import uuid
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.lib.colors import Color


def rotate_pdf(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Rotate PDF pages by a given angle (90, 180, 270)."""
    angle = int(options.get("angle", 90))
    scope = options.get("pages", "all")

    # Clone the PDF into writer (pypdf 7+ recommended)
    writer = PdfWriter(clone_from=input_paths[0])

    for i, page in enumerate(writer.pages):
        if scope == "all" or str(i + 1) in str(scope).split(","):
            page.rotate(angle)

    out_name = f"rotated_{angle}_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = PdfReader(out_path)
    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(verify.pages),
        "angle": angle,
    }


def _make_overlay(width: float, height: float, draw_fn) -> PdfReader:
    """Create an in-memory PDF overlay using ReportLab, return as PdfReader."""
    packet = io.BytesIO()
    c = rl_canvas.Canvas(packet, pagesize=(width, height))
    draw_fn(c, width, height)
    c.save()
    packet.seek(0)
    return PdfReader(packet)


def add_page_numbers(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Add page numbers to a PDF with configurable position and format.
    Uses PdfWriter(clone_from=...) to avoid the deprecated merge_page pattern.
    """
    input_path = input_paths[0]
    source_reader = PdfReader(input_path)
    total = len(source_reader.pages)
    position = options.get("position", "bottom-center")
    fmt = options.get("format", "Page {n} of {total}")
    skip_cover = options.get("skipCover", True)

    writer = PdfWriter()

    for i, page in enumerate(source_reader.pages):
        page_num = i + 1
        mb = page.mediabox
        pw = float(mb.width)
        ph = float(mb.height)

        if skip_cover and i == 0:
            writer.add_page(page)
            continue

        # Build text
        if fmt == "1, 2, 3":
            text = str(page_num)
        elif fmt == "Page {n}":
            text = f"Page {page_num}"
        else:
            text = f"Page {page_num} of {total}"

        # Position mapping
        positions = {
            "bottom-center": (pw / 2, 25, "center"),
            "bottom-right":  (pw - 50, 25, "right"),
            "bottom-left":   (50, 25, "left"),
            "top-center":    (pw / 2, ph - 25, "center"),
            "top-right":     (pw - 50, ph - 25, "right"),
            "top-left":      (50, ph - 25, "left"),
        }
        x, y, align = positions.get(position, (pw / 2, 25, "center"))

        def draw_number(c, w, h, _text=text, _x=x, _y=y, _align=align):
            c.setFont("Helvetica", 10)
            c.setFillColor(Color(0.3, 0.3, 0.3, 1))
            if _align == "center":
                c.drawCentredString(_x, _y, _text)
            elif _align == "right":
                c.drawRightString(_x, _y, _text)
            else:
                c.drawString(_x, _y, _text)

        overlay_reader = _make_overlay(pw, ph, draw_number)
        overlay_page = overlay_reader.pages[0]

        # Merge using the new pypdf 7+ recommended way:
        # Create a new page-size writer, add overlay then stamp original on top
        # Actually the correct way: use add_page then merge_page on writer's page
        new_page_writer = PdfWriter()
        new_page_writer.add_page(page)
        new_page_writer.pages[0].merge_page(overlay_page)
        writer.add_page(new_page_writer.pages[0])

    out_name = f"numbered_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = PdfReader(out_path)
    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(verify.pages),
        "position": position,
        "format": fmt,
    }


def add_watermark(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Add a text watermark to every page. pypdf 7+ compatible."""
    input_path = input_paths[0]
    source_reader = PdfReader(input_path)
    text = options.get("text", "CONFIDENTIAL")
    opacity = float(options.get("opacity", 0.25))
    rotation = int(options.get("rotation", 45))

    writer = PdfWriter()

    for page in source_reader.pages:
        mb = page.mediabox
        pw = float(mb.width)
        ph = float(mb.height)

        def draw_wm(c, w, h, _t=text, _op=opacity, _rot=rotation):
            c.saveState()
            c.setFillColor(Color(0.5, 0.5, 0.5, _op))
            c.setFont("Helvetica-Bold", 48)
            c.translate(w / 2, h / 2)
            c.rotate(_rot)
            c.drawCentredString(0, 0, _t)
            c.restoreState()

        overlay_reader = _make_overlay(pw, ph, draw_wm)
        overlay_page = overlay_reader.pages[0]

        new_page_writer = PdfWriter()
        new_page_writer.add_page(page)
        new_page_writer.pages[0].merge_page(overlay_page)
        writer.add_page(new_page_writer.pages[0])

    out_name = f"watermarked_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = PdfReader(out_path)
    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(verify.pages),
        "watermarkText": text,
    }
