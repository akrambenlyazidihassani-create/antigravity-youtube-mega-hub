$ErrorActionPreference = "Continue"
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $true
$xl.DisplayAlerts = $false
$xl.WindowState = -4137  # xlMaximized

$wb = $xl.Workbooks.Add()
$ws = $wb.Worksheets.Item(1)
$ws.Name = "Ventes 2026"
$xl.ActiveWindow.Zoom = 140
$ws.Range("A1").Select() | Out-Null

# Bring Excel to foreground
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinFocus {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@
[WinFocus]::SetForegroundWindow([IntPtr]$xl.Hwnd) | Out-Null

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
            "SELECT" {
                $ws.Range($parts[1]).Select() | Out-Null
            }
            "SELECT_CHART_DATA" {
                $ws.Range("A1:D5").Select() | Out-Null
            }
            "SET" {
                $rng = $ws.Range($parts[1])
                $rng.Select() | Out-Null
                $val = $parts[2]
                if ($val -match '^\d+(\.\d+)?$') {
                    $rng.Value2 = [double]$val
                } else {
                    $rng.Value2 = $val
                }
            }
            "FORMULA" {
                $rng = $ws.Range($parts[1])
                $rng.Select() | Out-Null
                $rng.Formula = $parts[2]
            }
            "FORMAT_HEADER" {
                $rng = $ws.Range($parts[1])
                $rng.Select() | Out-Null
                $rng.Font.Bold = $true
                $rng.Font.Color = RGB 255 255 255
                $rng.Interior.Color = RGB 16 124 65
                $rng.HorizontalAlignment = -4108 # xlCenter
                $rng.RowHeight = 26
            }
            "FORMAT_BORDERS" {
                $rng = $ws.Range($parts[1])
                $rng.Select() | Out-Null
                $rng.Borders.LineStyle = 1
                $rng.Borders.Color = RGB 148 163 184
                $ws.Range("A3:D3").Interior.Color = RGB 248 250 252
                $ws.Range("A5:D5").Interior.Color = RGB 248 250 252
            }
            "FORMAT_CURRENCY" {
                $rng = $ws.Range($parts[1])
                $rng.Select() | Out-Null
                $rng.NumberFormatLocal = "# ##0 ""€"""
            }
            "FORMAT_CURRENCY_DEC" {
                $rng = $ws.Range($parts[1])
                $rng.Select() | Out-Null
                $rng.NumberFormatLocal = "# ##0,00 ""€"""
            }
            "AUTOFIT" {
                $ws.Columns.Item($parts[1]).AutoFit() | Out-Null
                # Add a little breathing room
                foreach ($col in @("A","B","C","D","E")) {
                    $w = $ws.Columns.Item($col).ColumnWidth
                    if ($w -lt 12) { $ws.Columns.Item($col).ColumnWidth = 14 }
                    else { $ws.Columns.Item($col).ColumnWidth = $w + 3 }
                }
            }
            "AUTOFILL" {
                $src = $ws.Range($parts[1])
                $dst = $ws.Range($parts[2])
                $src.AutoFill($dst) | Out-Null
                $dst.Select() | Out-Null
            }
            "STYLE_TOTAL" {
                $rng = $ws.Range("A6:D6")
                $rng.Font.Bold = $true
                $rng.Font.Color = RGB 11 92 47
                $rng.Interior.Color = RGB 230 244 234
                $rng.Borders.Item(8).LineStyle = 1  # xlEdgeTop
                $rng.Borders.Item(8).Weight = 3
                $rng.Borders.Item(8).Color = RGB 16 124 65
                $rng.Borders.Item(9).LineStyle = -4119 # xlDouble bottom
                $rng.Borders.Item(9).Color = RGB 16 124 65
                $ws.Range("D6").Select() | Out-Null
            }
            "STYLE_AVG" {
                $rng = $ws.Range("A7:D7")
                $rng.Font.Bold = $true
                $rng.Font.Color = RGB 29 78 216
                $rng.Interior.Color = RGB 241 245 249
                $ws.Range("D7").Select() | Out-Null
            }
            "STYLE_STATUS" {
                $ws.Range("E2:E5").HorizontalAlignment = -4108
                $ws.Range("E2:E5").Font.Bold = $true
                $ws.Range("E2:E5").Borders.LineStyle = 1
                $ws.Range("E2:E5").Borders.Color = RGB 148 163 184
                foreach ($r in @(2, 5)) {
                    $ws.Range("E$r").Interior.Color = RGB 220 252 231
                    $ws.Range("E$r").Font.Color = RGB 22 101 52
                }
                foreach ($r in @(3, 4)) {
                    $ws.Range("E$r").Interior.Color = RGB 254 243 199
                    $ws.Range("E$r").Font.Color = RGB 146 64 14
                }
                $ws.Columns.Item("E").AutoFit() | Out-Null
                $ws.Columns.Item("E").ColumnWidth = $ws.Columns.Item("E").ColumnWidth + 3
            }
            "ADD_CHART" {
                $left = $ws.Range("F1").Left + 14
                $top = $ws.Range("F1").Top + 4
                $chartObj = $ws.ChartObjects().Add($left, $top, 430, 275)
                $chart = $chartObj.Chart
                $chart.ChartType = 51 # xlColumnClustered
                $series = $chart.SeriesCollection().NewSeries()
                $series.Name = "Chiffre d'affaires (€)"
                $series.XValues = $ws.Range("A2:A5")
                $series.Values = $ws.Range("D2:D5")
                $chart.HasTitle = $true
                $chart.ChartTitle.Text = "Chiffre d'affaires par produit (€)"
                $chart.HasLegend = $false
                try {
                    $series.Format.Fill.ForeColor.RGB = RGB 16 124 65
                    $series.ApplyDataLabels() | Out-Null
                } catch {}
            }
            "SAVE" {
                $savePath = $parts[1]
                if (Test-Path $savePath) { Remove-Item $savePath -Force }
                $wb.SaveAs($savePath, 51) | Out-Null  # 51 = xlOpenXMLWorkbook (.xlsx)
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
