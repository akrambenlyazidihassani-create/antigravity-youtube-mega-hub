import ctypes
import subprocess
import time
from ctypes import wintypes
from PIL import Image

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32
user32.SetProcessDPIAware()

ps = """
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $true
$xl.DisplayAlerts = $false
$xl.WindowState = -4137
$wb = $xl.Workbooks.Add()
$ws = $wb.Worksheets.Item(1)
$ws.Cells.Item(1,1).Value2 = 'Produit'
$ws.Cells.Item(1,2).Value2 = 'Quantité'
$ws.Cells.Item(1,3).Value2 = 'Prix unitaire'
$ws.Cells.Item(1,4).Value2 = 'Total'
Write-Output $xl.Hwnd
[Console]::Out.Flush()
Start-Sleep -Seconds 4
$wb.Close($false)
$xl.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($xl) | Out-Null
"""

p = subprocess.Popen(["powershell", "-NoProfile", "-Command", ps], stdout=subprocess.PIPE, text=True)
hwnd_str = p.stdout.readline().strip()
print("Excel HWND:", hwnd_str)
hwnd = int(hwnd_str)
time.sleep(1.5)

rect = wintypes.RECT()
user32.GetWindowRect(hwnd, ctypes.byref(rect))
w, h = rect.right - rect.left, rect.bottom - rect.top
print("Window rect:", rect.left, rect.top, w, h)

hdc_win = user32.GetWindowDC(hwnd)
hdc_mem = gdi32.CreateCompatibleDC(hdc_win)
hbmp = gdi32.CreateCompatibleBitmap(hdc_win, w, h)
gdi32.SelectObject(hdc_mem, hbmp)
res = user32.PrintWindow(hwnd, hdc_mem, 2)  # PW_RENDERFULLCONTENT
print("PrintWindow res:", res)

class BITMAPINFOHEADER(ctypes.Structure):
    _fields_ = [
        ("biSize", wintypes.DWORD), ("biWidth", wintypes.LONG), ("biHeight", wintypes.LONG),
        ("biPlanes", wintypes.WORD), ("biBitCount", wintypes.WORD), ("biCompression", wintypes.DWORD),
        ("biSizeImage", wintypes.DWORD), ("biXPelsPerMeter", wintypes.LONG), ("biYPelsPerMeter", wintypes.LONG),
        ("biClrUsed", wintypes.DWORD), ("biClrImportant", wintypes.DWORD),
    ]

bmi = BITMAPINFOHEADER()
bmi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
bmi.biWidth = w
bmi.biHeight = -h
bmi.biPlanes = 1
bmi.biBitCount = 32
bmi.biCompression = 0

buf = ctypes.create_string_buffer(w * h * 4)
gdi32.GetDIBits(hdc_mem, hbmp, 0, h, buf, ctypes.byref(bmi), 0)
im = Image.frombuffer("RGB", (w, h), buf, "raw", "BGRX", 0, 1)
out_path = r"c:\Users\Legion\Downloads\youtube\excel-debutant-formation\previews\real_excel_test.png"
im.save(out_path)
print("Saved:", out_path, im.size)

gdi32.DeleteObject(hbmp)
gdi32.DeleteDC(hdc_mem)
user32.ReleaseDC(hwnd, hdc_win)
p.wait()
