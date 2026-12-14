$ErrorActionPreference = "Continue"
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $true
$xl.DisplayAlerts = $false
$xl.WindowState = -4137  # xlMaximized

$wb = $xl.Workbooks.Add()
$ws = $wb.Worksheets.Item(1)
$ws.Name = "Mona Lisa (VBA)"
$xl.ActiveWindow.Zoom = 85

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinFocusML {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@
[WinFocusML]::SetForegroundWindow([IntPtr]$xl.Hwnd) | Out-Null

Write-Output ("READY:" + $xl.Hwnd)
[Console]::Out.Flush()

function RGB($r, $g, $b) {
    return ($r + ($g * 256) + ($b * 65536))
}

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    $parts = $line -split "\|"
    $cmd = $parts[0]

    try {
        switch ($cmd) {
            "SETUP_CANVAS" {
                $xl.ScreenUpdating = $false
                $xl.ActiveWindow.DisplayGridlines = $false
                $xl.ActiveWindow.Zoom = 85
                $ws.Range($ws.Columns.Item(1), $ws.Columns.Item(195)).ColumnWidth = 0.72
                $ws.Range($ws.Rows.Item(1), $ws.Rows.Item(130)).RowHeight = 5.15
                $ws.Range("A1:GM130").Interior.Color = RGB 14 16 22
                # Subtle dark canvas area inside the future frame
                $ws.Range($ws.Cells.Item(7, 7), $ws.Cells.Item(102, 78)).Interior.Color = RGB 24 22 18
                $ws.Range("A1").Select() | Out-Null
                $xl.ScreenUpdating = $true
            }
            "PAINT_BATCH" {
                # Payload is semicolon-separated r,c,xlColor triplets
                $xl.ScreenUpdating = $false
                $items = $parts[1] -split ";"
                foreach ($it in $items) {
                    if ($it.Length -eq 0) { continue }
                    $t = $it -split ","
                    $ws.Cells.Item([int]$t[0], [int]$t[1]).Interior.Color = [int]$t[2]
                }
                $xl.ScreenUpdating = $true
            }
            "ADD_PLAQUE" {
                $xl.ScreenUpdating = $false
                $plaque = $ws.Range($ws.Cells.Item(109, 14), $ws.Cells.Item(115, 71))
                $plaque.Merge()
                $plaque.Interior.Color = RGB 42 34 18
                $plaque.Font.Name = "Georgia"
                $plaque.Font.Size = 11
                $plaque.Font.Bold = $true
                $plaque.Font.Color = RGB 238 204 96
                $plaque.HorizontalAlignment = -4108
                $plaque.VerticalAlignment = -4108
                $plaque.Value2 = "LA JOCONDE (MONA LISA) — Leonardo da Vinci, c. 1503  •  6,912 Cells Painted Live in Excel VBA"
                $plaque.Borders.LineStyle = 1
                $plaque.Borders.Weight = 2
                $plaque.Borders.Color = RGB 212 175 55
                $ws.Range("A1").Select() | Out-Null
                $xl.ScreenUpdating = $true
            }
            "SAVE" {
                $savePath = $parts[1]
                if (Test-Path $savePath) { Remove-Item $savePath -Force }
                $wb.SaveAs($savePath, 51) | Out-Null
            }
            "QUIT" {
                $wb.Close($false)
                $xl.Quit()
                [System.Runtime.Interopservices.Marshal]::ReleaseComObject($xl) | Out-Null
                Write-Output "BYE"
                [Console]::Out.Flush()
                exit 0
            }
        }
    } catch {
        Write-Output ("ERR:" + $_.Exception.Message)
    }
    Write-Output "OK"
    [Console]::Out.Flush()
}
