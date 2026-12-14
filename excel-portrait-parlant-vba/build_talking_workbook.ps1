$ErrorActionPreference = "Stop"

$srcXlsx = "c:\Users\Legion\Downloads\youtube\excel-monalisa-vba\MonaLisa_Artistic_Excel.xlsx"
$outDir  = "c:\Users\Legion\Downloads\youtube\excel-portrait-parlant-vba"
$basPath = Join-Path $outDir "modPortraitParlant.bas"
$outXlsm = Join-Path $outDir "Portrait_Parlant_MonaLisa_FR.xlsm"
$stub    = Join-Path $outDir "frmPortraitParlant_stub.txt"

if (Test-Path $stub) { Remove-Item $stub -Force }
if (Test-Path $outXlsm) { Remove-Item $outXlsm -Force }

# Convert modPortraitParlant.bas to Windows-1252 so Excel VBA IDE displays all French accents perfectly!
$basText = [System.IO.File]::ReadAllText($basPath, [System.Text.Encoding]::UTF8)
[System.IO.File]::WriteAllText($basPath, $basText, [System.Text.Encoding]::GetEncoding(1252))

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false
$xl.DisplayAlerts = $false

try {
    $wb = $xl.Workbooks.Open($srcXlsx)
    $ws = $wb.Worksheets.Item(1)

    # Button 1: Open Talking Form / Quick Dialog
    $btnLeft = $ws.Cells.Item(18, 88).Left
    $btnTop  = $ws.Cells.Item(18, 88).Top
    $shp1 = $ws.Shapes.AddShape(5, $btnLeft, $btnTop, 260, 48)
    $shp1.Name = "BtnStudioVocal"
    $shp1.Fill.ForeColor.RGB = (16 + (124 * 256) + (65 * 65536))
    $shp1.Line.ForeColor.RGB = (212 + (175 * 256) + (55 * 65536))
    $shp1.Line.Weight = 2
    $shp1.TextFrame2.TextRange.Text = "Parler / Ouvrir le Formulaire"
    $shp1.TextFrame2.TextRange.Font.Name = "Segoe UI"
    $shp1.TextFrame2.TextRange.Font.Size = 13
    $shp1.TextFrame2.TextRange.Font.Bold = -1
    $shp1.TextFrame2.TextRange.Font.Fill.ForeColor.RGB = (255 + (255 * 256) + (255 * 65536))
    $shp1.TextFrame2.VerticalAnchor = 3
    $shp1.TextFrame2.TextRange.ParagraphFormat.Alignment = 2
    $shp1.OnAction = "OuvrirFormulaireParlant"

    # Button 2: Load Custom Photo
    $btnTop2 = $ws.Cells.Item(32, 88).Top
    $shp2 = $ws.Shapes.AddShape(5, $btnLeft, $btnTop2, 260, 44)
    $shp2.Name = "BtnChargerPhoto"
    $shp2.Fill.ForeColor.RGB = (184 + (134 * 256) + (11 * 65536))
    $shp2.Line.ForeColor.RGB = (246 + (226 * 256) + (122 * 65536))
    $shp2.Line.Weight = 1.5
    $shp2.TextFrame2.TextRange.Text = "Charger une autre photo..."
    $shp2.TextFrame2.TextRange.Font.Name = "Segoe UI"
    $shp2.TextFrame2.TextRange.Font.Size = 12
    $shp2.TextFrame2.TextRange.Font.Bold = -1
    $shp2.TextFrame2.TextRange.Font.Fill.ForeColor.RGB = (255 + (255 * 256) + (255 * 65536))
    $shp2.TextFrame2.VerticalAnchor = 3
    $shp2.TextFrame2.TextRange.ParagraphFormat.Alignment = 2
    $shp2.OnAction = "ChargerPhotoDialogue"

    $wb.SaveAs($outXlsm, 52)
    Write-Output ("Saved macro-enabled workbook: " + $outXlsm)
    $wb.Close($false)
} finally {
    $xl.Quit()
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($xl) | Out-Null
}
