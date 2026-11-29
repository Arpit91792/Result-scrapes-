"""PDF Organize Services – Merge and Split"""
import os
import uuid
import zipfile
from pypdf import PdfReader, PdfWriter


def merge_pdfs(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Merge multiple PDF files in the given order."""
    if len(input_paths) < 2:
        raise ValueError("Merge requires at least two PDF files.")

    writer = PdfWriter()
    total_pages = 0

    for pdf_path in input_paths:
        reader = PdfReader(pdf_path)
        if reader.is_encrypted:
            pwd = options.get("password", "")
            if not reader.decrypt(pwd):
                raise ValueError(f"Cannot decrypt: {os.path.basename(pdf_path)}")
        for page in reader.pages:
            writer.add_page(page)
            total_pages += 1

    out_name = f"merged_{uuid.uuid4().hex[:8]}.pdf"
    out_path = os.path.join(output_dir, out_name)
    with open(out_path, "wb") as f:
        writer.write(f)

    # Validate
    verify = PdfReader(out_path)
    if len(verify.pages) != total_pages:
        raise Exception(
            f"Merge validation failed: expected {total_pages} pages, got {len(verify.pages)}"
        )

    return {
        "outputPath": out_path,
        "outputFileName": out_name,
        "pageCount": total_pages,
        "mergedFiles": len(input_paths),
    }


# ── Split helpers ───────────────────────────────────────────────
def _parse_ranges(text: str, total: int):
    """Parse '1-3, 5-7' → [(1,3),(5,7)]"""
    if not text.strip():
        raise ValueError("Page ranges cannot be empty")
    ranges = []
    for part in text.split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-", 1)
            a, b = int(a), int(b)
        else:
            a = b = int(part)
        if a < 1 or b < 1 or a > total or b > total:
            raise ValueError(f"Range {a}-{b} is out of bounds (document has {total} pages)")
        if a > b:
            raise ValueError(f"Invalid range: {a}-{b}")
        ranges.append((a, b))
    return ranges


def _parse_page_list(text: str, total: int):
    pages = set()
    for part in text.split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-", 1)
            for p in range(int(a), int(b) + 1):
                pages.add(p)
        else:
            pages.add(int(part))
    for p in pages:
        if p < 1 or p > total:
            raise ValueError(f"Page {p} out of bounds (document has {total} pages)")
    return sorted(pages)


def split_pdf(input_paths: list[str], output_dir: str, options: dict) -> dict:
    """Split a PDF by ranges / all / everyN / selected."""
    reader = PdfReader(input_paths[0])
    total = len(reader.pages)
    mode = options.get("mode", "all")
    merge_output = options.get("mergeOutput", False)
    base = os.path.splitext(os.path.basename(input_paths[0]))[0]
    files: list[str] = []

    if mode == "all":
        for i in range(total):
            w = PdfWriter()
            w.add_page(reader.pages[i])
            p = os.path.join(output_dir, f"{base}_page_{i+1}.pdf")
            with open(p, "wb") as f:
                w.write(f)
            files.append(p)

    elif mode == "ranges":
        ranges = _parse_ranges(options.get("pageRanges", ""), total)
        if merge_output:
            w = PdfWriter()
            for a, b in ranges:
                for i in range(a - 1, b):
                    w.add_page(reader.pages[i])
            p = os.path.join(output_dir, f"{base}_extracted.pdf")
            with open(p, "wb") as f:
                w.write(f)
            files.append(p)
        else:
            for a, b in ranges:
                w = PdfWriter()
                for i in range(a - 1, b):
                    w.add_page(reader.pages[i])
                p = os.path.join(output_dir, f"{base}_range_{a}-{b}.pdf")
                with open(p, "wb") as f:
                    w.write(f)
                files.append(p)

    elif mode == "everyN":
        n = max(1, int(options.get("nPages", 1)))
        for start in range(0, total, n):
            end = min(start + n, total)
            w = PdfWriter()
            for i in range(start, end):
                w.add_page(reader.pages[i])
            p = os.path.join(output_dir, f"{base}_pages_{start+1}-{end}.pdf")
            with open(p, "wb") as f:
                w.write(f)
            files.append(p)

    elif mode == "selected":
        pages = _parse_page_list(options.get("pageRanges", ""), total)
        w = PdfWriter()
        for pg in pages:
            w.add_page(reader.pages[pg - 1])
        p = os.path.join(output_dir, f"{base}_selected.pdf")
        with open(p, "wb") as f:
            w.write(f)
        files.append(p)

    if not files:
        raise Exception("No output files generated")

    # Multiple files → zip
    if len(files) > 1:
        zip_name = f"{base}_split.zip"
        zip_path = os.path.join(output_dir, zip_name)
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for fp in files:
                zf.write(fp, os.path.basename(fp))
        return {
            "outputPath": zip_path,
            "outputFileName": zip_name,
            "pageCount": total,
            "splitFiles": len(files),
            "isZip": True,
        }

    return {
        "outputPath": files[0],
        "outputFileName": os.path.basename(files[0]),
        "pageCount": total,
        "splitFiles": 1,
        "isZip": False,
    }
