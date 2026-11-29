import os, sys, pymupdf
from pptx import Presentation
from pptx.util import Inches

pdf_path = r'D:\SIRT RESULT\backend\storage\uploads\upload-1795890940122-941655766.pdf'
out_path = r'D:\SIRT RESULT\backend\storage\pdf_outputs\test_pixel_perfect.pptx'

doc = pymupdf.open(pdf_path)
prs = Presentation()
blank_layout = prs.slide_layouts[6]

for page_idx, page in enumerate(doc):
    rect = page.rect
    prs.slide_width = Inches(rect.width / 72.0)
    prs.slide_height = Inches(rect.height / 72.0)
    slide = prs.slides.add_slide(blank_layout)
    
    # Render at 300 DPI for print/vector quality crispness
    pix = page.get_pixmap(dpi=300)
    img_path = f"temp_page_{page_idx}.png"
    pix.save(img_path)
    
    slide.shapes.add_picture(img_path, 0, 0, width=prs.slide_width, height=prs.slide_height)
    if os.path.exists(img_path):
        os.remove(img_path)

prs.save(out_path)
print("Saved PPTX with exact page preservation! Size:", os.path.getsize(out_path))
