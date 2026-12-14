Attribute VB_Name = "modPortraitParlant1"
Option Explicit

' =============================================================================
' STUDIO PORTRAIT PARLANT EN EXCEL VBA (FRANÇAIS)
' - Charge n'importe quelle photo (JPG/PNG/BMP) en pixels Excel via WIA natif
' - Anime la bouche en synchronisation labiale (visèmes) avec la voix Windows SAPI
' - Pré-calibré sur La Joconde (Mona Lisa) : Ligne 37, Colonne 40
' =============================================================================

#If VBA7 Then
    Public Declare PtrSafe Sub Sleep Lib "kernel32" (ByVal dwMilliseconds As Long)
#Else
    Public Declare Sub Sleep Lib "kernel32" (ByVal dwMilliseconds As Long)
#End If

Public Const CANVAS_COLS As Long = 72
Public Const CANVAS_ROWS As Long = 96
Public Const OFFSET_COL As Long = 7
Public Const OFFSET_ROW As Long = 7

' Sauvegarde des pixels originaux autour de la bouche (patch 9x9)
Private mBoucheSauvee As Boolean
Private mCentreLig As Long
Private mCentreCol As Long
Private mPixelsOrig(-4 To 4, -4 To 4) As Long

' -----------------------------------------------------------------------------
' Ouvre le formulaire VBA (ou le dialogue rapide si frmPortraitParlant n'est pas encore créé)
' -----------------------------------------------------------------------------
Public Sub OuvrirFormulaireParlant()
    On Error GoTo ModeRapide
    VBA.UserForms.Add("frmPortraitParlant").Show vbModeless
    Exit Sub
ModeRapide:
    DialogueRapideParler
End Sub

' -----------------------------------------------------------------------------
' Dialogue rapide en français (fonctionne immédiatement avec ce seul module .bas)
' -----------------------------------------------------------------------------
Public Sub DialogueRapideParler()
    Dim txt As String
    Dim idxFr As Long
    txt = InputBox("Tapez le mot ou la phrase que le portrait doit prononcer :", _
                   "Studio Portrait Parlant (Excel VBA)", "Akram")
    If Len(Trim$(txt)) = 0 Then Exit Sub
    idxFr = TrouverVoixFrancaise()
    ParlerEtAnimer txt, idxFr, 0, 37, 40
End Sub

Public Sub ChargerPhotoDialogue()
    Dim fd As FileDialog
    Set fd = Application.FileDialog(msoFileDialogFilePicker)
    fd.Title = "Choisir une photo portrait (JPG, PNG, BMP)"
    fd.Filters.Clear
    fd.Filters.Add "Images", "*.jpg; *.jpeg; *.png; *.bmp"
    fd.AllowMultiSelect = False
    If fd.Show = -1 Then
        ChargerPhotoDansExcel fd.SelectedItems(1)
        MsgBox "Photo chargée dans les cellules Excel !" & vbCrLf & _
               "Cliquez maintenant sur 'Parler' pour l'animer.", vbInformation, "Studio Portrait Parlant"
    End If
End Sub

Public Function TrouverVoixFrancaise() As Long
    Dim voix As Object, i As Long, desc As String
    On Error Resume Next
    Set voix = CreateObject("SAPI.SpVoice")
    For i = 0 To voix.GetVoices.Count - 1
        desc = voix.GetVoices.Item(i).GetDescription
        If InStr(1, desc, "French", vbTextCompare) > 0 Or InStr(1, desc, "Hortense", vbTextCompare) > 0 Then
            TrouverVoixFrancaise = i
            Exit Function
        End If
    Next i
    TrouverVoixFrancaise = 0
End Function

' -----------------------------------------------------------------------------
' Sauvegarde les couleurs originales autour de la bouche avant l'animation
' -----------------------------------------------------------------------------
Public Sub SauvegarderZoneBouche(ByVal centreLig As Long, ByVal centreCol As Long)
    Dim ws As Worksheet
    Dim dr As Long, dc As Long
    Set ws = ActiveSheet

    mCentreLig = centreLig
    mCentreCol = centreCol

    For dr = -4 To 4
        For dc = -4 To 4
            If centreLig + dr >= 1 And centreCol + dc >= 1 Then
                mPixelsOrig(dr, dc) = ws.Cells(centreLig + dr, centreCol + dc).Interior.Color
            End If
        Next dc
    Next dr
    mBoucheSauvee = True
End Sub

' -----------------------------------------------------------------------------
' Restaure exactement le sourire / la bouche d'origine
' -----------------------------------------------------------------------------
Public Sub RestaurerZoneBouche()
    If Not mBoucheSauvee Then Exit Sub
    Dim ws As Worksheet
    Dim dr As Long, dc As Long
    Set ws = ActiveSheet

    Application.ScreenUpdating = False
    For dr = -4 To 4
        For dc = -4 To 4
            If mCentreLig + dr >= 1 And mCentreCol + dc >= 1 Then
                ws.Cells(mCentreLig + dr, mCentreCol + dc).Interior.Color = mPixelsOrig(dr, dc)
            End If
        Next dc
    Next dr
    Application.ScreenUpdating = True
End Sub

' -----------------------------------------------------------------------------
' Dessine une forme de bouche (visème) directement dans les cellules Excel
' -----------------------------------------------------------------------------
Public Sub DessinerViseme(ByVal centreLig As Long, ByVal centreCol As Long, ByVal viseme As String)
    Dim ws As Worksheet
    Dim dr As Long, dc As Long
    Dim colInterieur As Long, colDents As Long, colLevre As Long, colOmbre As Long

    Set ws = ActiveSheet
    colInterieur = RGB(36, 12, 14)   ' Cavité buccale sombre
    colDents = RGB(236, 224, 196)    ' Reflet subtil des dents
    colLevre = RGB(148, 72, 54)      ' Teinte lèvre chaude
    colOmbre = RGB(84, 46, 32)       ' Ombre douce du menton

    Application.ScreenUpdating = False

    ' On repart toujours des pixels originaux pour éviter toute trace
    If mBoucheSauvee Then
        For dr = -4 To 4
            For dc = -4 To 4
                If centreLig + dr >= 1 And centreCol + dc >= 1 Then
                    ws.Cells(centreLig + dr, centreCol + dc).Interior.Color = mPixelsOrig(dr, dc)
                End If
            Next dc
        Next dr
    End If

    Select Case viseme
        Case "FERME"
            ' Bouche fermée (M, B, P, silence) : fine ligne de lèvres pincées
            For dc = -2 To 2
                ws.Cells(centreLig, centreCol + dc).Interior.Color = colOmbre
            Next dc

        Case "OUVERT_LARGE"
            ' Voyelles ouvertes (A, Â, À) : bouche bien ouverte + dents + lèvre inférieure
            For dc = -2 To 2
                ws.Cells(centreLig - 1, centreCol + dc).Interior.Color = colLevre
                ws.Cells(centreLig + 2, centreCol + dc).Interior.Color = colLevre
            Next dc
            For dc = -1 To 1
                ws.Cells(centreLig, centreCol + dc).Interior.Color = colDents
                ws.Cells(centreLig + 1, centreCol + dc).Interior.Color = colInterieur
            Next dc
            ws.Cells(centreLig, centreCol - 2).Interior.Color = colInterieur
            ws.Cells(centreLig, centreCol + 2).Interior.Color = colInterieur
            ws.Cells(centreLig + 1, centreCol - 2).Interior.Color = colOmbre
            ws.Cells(centreLig + 1, centreCol + 2).Interior.Color = colOmbre

        Case "ROND"
            ' Voyelles arrondies (O, Ô, U, Û, W) : forme en "O"
            For dc = -1 To 1
                ws.Cells(centreLig - 1, centreCol + dc).Interior.Color = colLevre
                ws.Cells(centreLig + 2, centreCol + dc).Interior.Color = colLevre
                ws.Cells(centreLig, centreCol + dc).Interior.Color = colInterieur
                ws.Cells(centreLig + 1, centreCol + dc).Interior.Color = colInterieur
            Next dc
            ws.Cells(centreLig, centreCol - 2).Interior.Color = colLevre
            ws.Cells(centreLig, centreCol + 2).Interior.Color = colLevre
            ws.Cells(centreLig + 1, centreCol - 2).Interior.Color = colLevre
            ws.Cells(centreLig + 1, centreCol + 2).Interior.Color = colLevre

        Case "SOURIRE"
            ' Voyelles étirées (E, É, È, I, Y) : ouverture large et peu haute
            For dc = -3 To 3
                ws.Cells(centreLig - 1, centreCol + dc).Interior.Color = colLevre
                ws.Cells(centreLig + 1, centreCol + dc).Interior.Color = colLevre
            Next dc
            For dc = -2 To 2
                ws.Cells(centreLig, centreCol + dc).Interior.Color = colDents
            Next dc
            ws.Cells(centreLig, centreCol - 3).Interior.Color = colOmbre
            ws.Cells(centreLig, centreCol + 3).Interior.Color = colOmbre

        Case "DENT_LEVRE"
            ' Consonnes F, V
            For dc = -2 To 2
                ws.Cells(centreLig, centreCol + dc).Interior.Color = colDents
                ws.Cells(centreLig + 1, centreCol + dc).Interior.Color = colLevre
            Next dc

        Case "MOYEN"
            ' Consonnes courantes (K, R, L, N, S, T, D, C, G...)
            For dc = -2 To 2
                ws.Cells(centreLig - 1, centreCol + dc).Interior.Color = colLevre
                ws.Cells(centreLig + 1, centreCol + dc).Interior.Color = colLevre
            Next dc
            For dc = -1 To 1
                ws.Cells(centreLig, centreCol + dc).Interior.Color = colInterieur
            Next dc
            ws.Cells(centreLig, centreCol - 2).Interior.Color = colOmbre
            ws.Cells(centreLig, centreCol + 2).Interior.Color = colOmbre
    End Select

    Application.ScreenUpdating = True
    DoEvents
End Sub

' -----------------------------------------------------------------------------
' Convertit une lettre française en visème (forme de bouche)
' -----------------------------------------------------------------------------
Private Function LettreVersViseme(ByVal ch As String) As String
    Dim c As String
    c = UCase$(ch)
    Select Case c
        Case "A", "À", "Â", "Ä"
            LettreVersViseme = "OUVERT_LARGE"
        Case "O", "Ô", "Ö", "U", "Ù", "Û", "Ü", "W"
            LettreVersViseme = "ROND"
        Case "E", "É", "È", "Ê", "Ë", "I", "Î", "Ï", "Y"
            LettreVersViseme = "SOURIRE"
        Case "M", "B", "P", " ", ",", ".", "!", "?", ";", ":"
            LettreVersViseme = "FERME"
        Case "F", "V"
            LettreVersViseme = "DENT_LEVRE"
        Case Else
            LettreVersViseme = "MOYEN"
    End Select
End Function

' -----------------------------------------------------------------------------
' Fait parler Excel (voix SAPI) tout en animant la bouche en temps réel !
' -----------------------------------------------------------------------------
Public Sub ParlerEtAnimer(ByVal texte As String, ByVal indexVoix As Long, ByVal vitesse As Long, _
                          ByVal centreLig As Long, ByVal centreCol As Long)
    Dim voix As Object
    Dim i As Long, n As Long
    Dim ch As String, vis As String
    Dim delaiMs As Long

    texte = Trim$(texte)
    If Len(texte) = 0 Then Exit Sub

    Set voix = CreateObject("SAPI.SpVoice")
    On Error Resume Next
    If indexVoix >= 0 And indexVoix < voix.GetVoices.Count Then
        Set voix.Voice = voix.GetVoices.Item(indexVoix)
    End If
    voix.Rate = vitesse
    voix.Volume = 100
    On Error GoTo 0

    ' Sauvegarder la bouche d'origine
    SauvegarderZoneBouche centreLig, centreCol

    ' Délai par lettre ajusté selon la vitesse de parole
    delaiMs = 82 - (vitesse * 12)
    If delaiMs < 40 Then delaiMs = 40
    If delaiMs > 140 Then delaiMs = 140

    ' Lancer la synthèse vocale en mode asynchrone (1 = SVSFlagsAsync)
    voix.Speak texte, 1

    ' Animer la bouche lettre par lettre pendant que la voix parle
    n = Len(texte)
    For i = 1 To n
        ch = Mid$(texte, i, 1)
        vis = LettreVersViseme(ch)
        DessinerViseme centreLig, centreCol, vis

        If ch = " " Or ch = "," Or ch = "." Then
            Sleep delaiMs + 35
        Else
            Sleep delaiMs
        End If
        DoEvents
    Next i

    ' Si la voix continue encore un court instant, petites oscillations naturelles
    Dim guard As Long
    guard = 0
    Do While voix.Status.RunningState <> 1 And guard < 40
        If (guard Mod 2) = 0 Then
            DessinerViseme centreLig, centreCol, "MOYEN"
        Else
            DessinerViseme centreLig, centreCol, "FERME"
        End If
        Sleep 75
        DoEvents
        guard = guard + 1
    Loop

    ' Restaurer exactement le sourire / portrait d'origine
    RestaurerZoneBouche
End Sub

' -----------------------------------------------------------------------------
' Teste visuellement la position (Ligne, Colonne) de la bouche sur la photo
' -----------------------------------------------------------------------------
Public Sub TesterPositionBouche(ByVal centreLig As Long, ByVal centreCol As Long)
    SauvegarderZoneBouche centreLig, centreCol
    DessinerViseme centreLig, centreCol, "OUVERT_LARGE"
    Sleep 450
    DessinerViseme centreLig, centreCol, "ROND"
    Sleep 350
    RestaurerZoneBouche
End Sub

' -----------------------------------------------------------------------------
' Charge N'IMPORTE QUELLE PHOTO (JPG/PNG/BMP) du PC dans la grille Excel via WIA
' -----------------------------------------------------------------------------
Public Sub ChargerPhotoDansExcel(ByVal cheminFichier As String)
    Dim ws As Worksheet
    Dim img As Object, ip As Object, vec As Object
    Dim r As Long, c As Long, w As Long, h As Long
    Dim idx As Long, argb As Long
    Dim red As Long, green As Long, blue As Long
    Dim m As Long, r1 As Long, r2 As Long, c1 As Long, c2 As Long
    Dim colCadre(1 To 4) As Long

    Set ws = ActiveSheet

    On Error GoTo ErrHandler
    Set img = CreateObject("WIA.ImageFile")
    img.LoadFile cheminFichier

    ' Redimensionner proprement à 72 x 96 pixels avec WIA natif Windows
    Set ip = CreateObject("WIA.ImageProcess")
    ip.Filters.Add ip.FilterInfos("Scale").FilterID
    ip.Filters(1).Properties("MaximumWidth") = CANVAS_COLS
    ip.Filters(1).Properties("MaximumHeight") = CANVAS_ROWS
    ip.Filters(1).Properties("PreserveAspectRatio") = False
    Set img = ip.Apply(img)

    w = img.Width
    h = img.Height
    Set vec = img.ARGBData

    Application.ScreenUpdating = False
    ActiveWindow.DisplayGridlines = False
    ActiveWindow.Zoom = 85

    ws.Range(ws.Columns(1), ws.Columns(140)).ColumnWidth = 0.72
    ws.Range(ws.Rows(1), ws.Rows(125)).RowHeight = 5.15
    ws.Range("A1:EJ125").Interior.Color = RGB(14, 16, 22)

    ' Peindre chaque pixel RGB dans la cellule Excel correspondante
    For r = 1 To h
        For c = 1 To w
            idx = (r - 1) * w + c
            argb = vec.Item(idx)
            blue = argb And &HFF&
            green = (argb \ &H100&) And &HFF&
            red = (argb \ &H10000) And &HFF&
            ws.Cells(OFFSET_ROW + r - 1, OFFSET_COL + c - 1).Interior.Color = RGB(red, green, blue)
        Next c
    Next r

    ' Cadre doré baroque 4 couches autour du portrait
    colCadre(4) = RGB(110, 78, 22)
    colCadre(3) = RGB(184, 134, 11)
    colCadre(2) = RGB(238, 204, 96)
    colCadre(1) = RGB(132, 94, 24)
    For m = 4 To 1 Step -1
        r1 = OFFSET_ROW - m: r2 = OFFSET_ROW + h - 1 + m
        c1 = OFFSET_COL - m: c2 = OFFSET_COL + w - 1 + m
        ws.Range(ws.Cells(r1, c1), ws.Cells(r1, c2)).Interior.Color = colCadre(m)
        ws.Range(ws.Cells(r2, c1), ws.Cells(r2, c2)).Interior.Color = colCadre(m)
        ws.Range(ws.Cells(r1, c1), ws.Cells(r2, c1)).Interior.Color = colCadre(m)
        ws.Range(ws.Cells(r1, c2), ws.Cells(r2, c2)).Interior.Color = colCadre(m)
    Next m

    mBoucheSauvee = False
    Application.ScreenUpdating = True
    Exit Sub

ErrHandler:
    Application.ScreenUpdating = True
    MsgBox "Impossible de charger l'image : " & Err.Description, vbExclamation, "Studio Portrait Parlant"
End Sub
