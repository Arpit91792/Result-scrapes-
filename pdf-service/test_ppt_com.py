import os, sys, win32com.client, pythoncom

pythoncom.CoInitialize()
ppt_file = r'D:\SIRT RESULT\backend\storage\uploads\upload-1795891434841-637738946.pptx'
out_file = r'D:\SIRT RESULT\backend\storage\pdf_outputs\test_office_ppt.pdf'

print('PPT exists:', os.path.exists(ppt_file))
try:
    ppt_app = win32com.client.DispatchEx('PowerPoint.Application')
    deck = ppt_app.Presentations.Open(ppt_file, WithWindow=False)
    deck.SaveAs(out_file, 32)
    deck.Close()
    ppt_app.Quit()
    print('Converted successfully with native PowerPoint! Size:', os.path.getsize(out_file))
except Exception as e:
    import traceback
    traceback.print_exc()
finally:
    pythoncom.CoUninitialize()
