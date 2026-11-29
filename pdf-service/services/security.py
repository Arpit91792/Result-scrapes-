"""PDF Security Services – Protect, Unlock, Sign
Compatible with pypdf 7.0+ using PdfWriter(clone_from=...) pattern.
"""
import os
import io
import uuid
import base64
import datetime
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.lib.colors import Color
from PIL import Image


def protect_pdf(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Encrypt a PDF with AES-256 user password."""
    password = options.get("password", "")
    if not password:
        raise ValueError("Password is required to protect PDF.")

    writer = PdfWriter(clone_from=input_paths[0])
    writer.encrypt(user_password=password, algorithm="AES-256")

    out_name = f"protected_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = PdfReader(out_path)
    if not verify.is_encrypted:
        raise Exception("Protection failed – output PDF is not encrypted")

    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(PdfReader(input_paths[0]).pages),
        "encrypted": True,
    }


def unlock_pdf(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Remove password protection from a PDF."""
    password = options.get("password", "")
    reader = PdfReader(input_paths[0])

    if not reader.is_encrypted:
        raise ValueError("This PDF is not encrypted. No password needed.")

    if not reader.decrypt(password):
        raise ValueError("Incorrect password – could not decrypt the PDF.")

    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)

    try:
        if reader.metadata:
            writer.add_metadata(reader.metadata)
    except Exception:
        pass

    out_name = f"unlocked_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = PdfReader(out_path)
    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(verify.pages),
        "encrypted": False,
    }


def sign_pdf(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Add a visual signature stamp to a PDF page. pypdf 7+ compatible."""
    signer_name = options.get("signerName", "Signer")
    initials = options.get("initials", "")
    page_num = int(options.get("pageNum", 1))
    sig_image_b64 = options.get("signatureImage", "")

    source_reader = PdfReader(input_paths[0])
    total = len(source_reader.pages)
    if page_num < 1 or page_num > total:
        page_num = 1

    writer = PdfWriter()

    for i, page in enumerate(source_reader.pages):
        if i == page_num - 1:
            mb = page.mediabox
            pw = float(mb.width)
            ph = float(mb.height)

            # Signature box dimensions
            box_x = pw - 230
            box_y = 40
            box_w = 200
            box_h = 80

            # Build signature image bytes if provided
            sig_pil = None
            if sig_image_b64 and sig_image_b64.startswith("data:image"):
                try:
                    b64_data = sig_image_b64.split(",", 1)[1]
                    img_bytes = base64.b64decode(b64_data)
                    sig_pil = Image.open(io.BytesIO(img_bytes)).convert("RGBA")
                    # Remove white bg
                    datas = sig_pil.getdata()
                    new_data = [
                        (255, 255, 255, 0) if (d[0] > 240 and d[1] > 240 and d[2] > 240) else d
                        for d in datas
                    ]
                    sig_pil.putdata(new_data)
                except Exception:
                    sig_pil = None

            now = datetime.datetime.now().strftime("%d %b %Y, %H:%M")

            def draw_sig(c, w, h, _bx=box_x, _by=box_y, _bw=box_w, _bh=box_h,
                         _name=signer_name, _ini=initials, _now=now, _sig=sig_pil):
                # Box
                c.setStrokeColor(Color(0.1, 0.2, 0.5, 0.6))
                c.setFillColor(Color(0.95, 0.97, 1.0, 0.85))
                c.roundRect(_bx, _by, _bw, _bh, 5, fill=1, stroke=1)

                if _sig is not None:
                    try:
                        from reportlab.lib.utils import ImageReader
                        img_io = io.BytesIO()
                        _sig.save(img_io, format="PNG")
                        img_io.seek(0)
                        c.drawImage(
                            ImageReader(img_io),
                            _bx + 10, _by + 25,
                            width=_bw - 20, height=35,
                            mask="auto",
                        )
                    except Exception:
                        c.setFont("Helvetica-Oblique", 16)
                        c.setFillColor(Color(0.1, 0.2, 0.5, 0.9))
                        c.drawString(_bx + 15, _by + 45, _name)
                else:
                    c.setFont("Helvetica-Oblique", 16)
                    c.setFillColor(Color(0.1, 0.2, 0.5, 0.9))
                    c.drawString(_bx + 15, _by + 45, _name)
                    if _ini:
                        c.setFont("Helvetica-Bold", 11)
                        c.drawString(_bx + 15, _by + 28, f"({_ini})")

                # Divider + date
                c.setStrokeColor(Color(0.7, 0.7, 0.7, 0.5))
                c.line(_bx + 10, _by + 22, _bx + _bw - 10, _by + 22)
                c.setFont("Helvetica", 7)
                c.setFillColor(Color(0.4, 0.4, 0.4, 1))
                c.drawString(_bx + 10, _by + 8, f"Digitally signed: {_now}")

            # Build overlay
            packet = io.BytesIO()
            c = rl_canvas.Canvas(packet, pagesize=(pw, ph))
            draw_sig(c, pw, ph)
            c.save()
            packet.seek(0)
            overlay_reader = PdfReader(packet)
            overlay_page = overlay_reader.pages[0]

            # Merge using writer-owned page
            new_page_writer = PdfWriter()
            new_page_writer.add_page(page)
            new_page_writer.pages[0].merge_page(overlay_page)
            writer.add_page(new_page_writer.pages[0])
        else:
            writer.add_page(page)

    out_name = f"signed_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    verify = PdfReader(out_path)
    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": len(verify.pages),
        "signerName": signer_name,
        "signedPage": page_num,
    }
