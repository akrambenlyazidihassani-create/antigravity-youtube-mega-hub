' =============================================================================
' CODE DU FORMULAIRE VBA : frmPortraitParlant (100% AUTO-CONSTRUIT EN FRANÇAIS)
' =============================================================================
' Installation (10 secondes dans Excel -> Alt + F11) :
'   1. Menu Insertion > UserForm
'   2. Dans la fenêtre Propriétés (F4), renommez (Name) en : frmPortraitParlant
'   3. Double-cliquez sur le UserForm et collez TOUT ce code !
' Tous les champs, listes déroulantes et boutons se créent automatiquement.
' =============================================================================
Option Explicit

Private txtParole As MSForms.TextBox
Private cmbVoix As MSForms.ComboBox
Private cmbVitesse As MSForms.ComboBox
Private txtLigBouche As MSForms.TextBox
Private txtColBouche As MSForms.TextBox
Private lblStatut As MSForms.Label

Private WithEvents btnParler As MSForms.CommandButton
Private WithEvents btnChargerPhoto As MSForms.CommandButton
Private WithEvents btnTester As MSForms.CommandButton

Private Sub UserForm_Initialize()
    Dim lbl As MSForms.Label
    Dim voix As Object
    Dim i As Long, idxFr As Long

    Me.Caption = "Studio Portrait Parlant - Excel VBA (Français)"
    Me.Width = 376
    Me.Height = 310
    Me.BackColor = RGB(14, 16, 22)

    ' Titre
    Set lbl = Me.Controls.Add("Forms.Label.1", "lblTitre", True)
    With lbl
        .Left = 14: .Top = 10: .Width = 340: .Height = 22
        .Caption = "Faites parler La Joconde (ou votre photo) !"
        .ForeColor = RGB(246, 226, 122)
        .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 12: .Font.Bold = True
    End With

    ' Champ texte
    Set lbl = Me.Controls.Add("Forms.Label.1", "lblMot", True)
    With lbl
        .Left = 14: .Top = 38: .Width = 340: .Height = 16
        .Caption = "Mot ou phrase à prononcer (ex : Akram) :"
        .ForeColor = RGB(226, 232, 240)
        .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 9.5
    End With

    Set txtParole = Me.Controls.Add("Forms.TextBox.1", "txtParole", True)
    With txtParole
        .Left = 14: .Top = 56: .Width = 340: .Height = 44
        .MultiLine = True
        .Text = "Akram"
        .Font.Name = "Segoe UI": .Font.Size = 11
        .BackColor = RGB(24, 29, 44): .ForeColor = RGB(255, 255, 255)
    End With

    ' Liste des voix SAPI
    Set lbl = Me.Controls.Add("Forms.Label.1", "lblVoix", True)
    With lbl
        .Left = 14: .Top = 108: .Width = 220: .Height = 15
        .Caption = "Voix Windows (Français par défaut) :"
        .ForeColor = RGB(203, 213, 225)
        .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 9
    End With

    Set cmbVoix = Me.Controls.Add("Forms.ComboBox.1", "cmbVoix", True)
    With cmbVoix
        .Left = 14: .Top = 125: .Width = 226: .Height = 22
        .Style = fmStyleDropDownList
        .Font.Name = "Segoe UI": .Font.Size = 9
    End With

    ' Liste vitesse
    Set lbl = Me.Controls.Add("Forms.Label.1", "lblVitesse", True)
    With lbl
        .Left = 250: .Top = 108: .Width = 104: .Height = 15
        .Caption = "Vitesse :"
        .ForeColor = RGB(203, 213, 225)
        .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 9
    End With

    Set cmbVitesse = Me.Controls.Add("Forms.ComboBox.1", "cmbVitesse", True)
    With cmbVitesse
        .Left = 250: .Top = 125: .Width = 104: .Height = 22
        .Style = fmStyleDropDownList
        .Font.Name = "Segoe UI": .Font.Size = 9
        .AddItem "Lente (-2)"
        .AddItem "Normale (0)"
        .AddItem "Rapide (+2)"
        .ListIndex = 1
    End With

    ' Calibration bouche
    Set lbl = Me.Controls.Add("Forms.Label.1", "lblCalib", True)
    With lbl
        .Left = 14: .Top = 156: .Width = 340: .Height = 15
        .Caption = "Position bouche (Mona Lisa = Ligne 37, Colonne 40) :"
        .ForeColor = RGB(203, 213, 225)
        .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 8.5
    End With

    Set lbl = Me.Controls.Add("Forms.Label.1", "lblLig", True)
    With lbl
        .Left = 14: .Top = 177: .Width = 40: .Height = 16
        .Caption = "Ligne :"
        .ForeColor = RGB(255, 255, 255): .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 9
    End With

    Set txtLigBouche = Me.Controls.Add("Forms.TextBox.1", "txtLigBouche", True)
    With txtLigBouche
        .Left = 56: .Top = 174: .Width = 46: .Height = 20
        .Text = "37": .Font.Name = "Segoe UI": .Font.Size = 9.5
    End With

    Set lbl = Me.Controls.Add("Forms.Label.1", "lblCol", True)
    With lbl
        .Left = 114: .Top = 177: .Width = 52: .Height = 16
        .Caption = "Colonne :"
        .ForeColor = RGB(255, 255, 255): .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 9
    End With

    Set txtColBouche = Me.Controls.Add("Forms.TextBox.1", "txtColBouche", True)
    With txtColBouche
        .Left = 168: .Top = 174: .Width = 46: .Height = 20
        .Text = "40": .Font.Name = "Segoe UI": .Font.Size = 9.5
    End With

    Set btnTester = Me.Controls.Add("Forms.CommandButton.1", "btnTester", True)
    With btnTester
        .Left = 226: .Top = 172: .Width = 128: .Height = 24
        .Caption = "Tester la bouche"
        .Font.Name = "Segoe UI": .Font.Size = 9
        .BackColor = RGB(42, 34, 18): .ForeColor = RGB(246, 226, 122)
    End With

    ' Bouton principal Parler
    Set btnParler = Me.Controls.Add("Forms.CommandButton.1", "btnParler", True)
    With btnParler
        .Left = 14: .Top = 208: .Width = 198: .Height = 34
        .Caption = "Parler et Animer la Bouche"
        .Font.Name = "Segoe UI": .Font.Size = 10: .Font.Bold = True
        .BackColor = RGB(16, 124, 65): .ForeColor = RGB(255, 255, 255)
    End With

    ' Bouton Charger une photo
    Set btnChargerPhoto = Me.Controls.Add("Forms.CommandButton.1", "btnChargerPhoto", True)
    With btnChargerPhoto
        .Left = 220: .Top = 208: .Width = 134: .Height = 34
        .Caption = "Charger une photo..."
        .Font.Name = "Segoe UI": .Font.Size = 9.5: .Font.Bold = True
        .BackColor = RGB(184, 134, 11): .ForeColor = RGB(255, 255, 255)
    End With

    ' Barre de statut
    Set lblStatut = Me.Controls.Add("Forms.Label.1", "lblStatut", True)
    With lblStatut
        .Left = 14: .Top = 252: .Width = 340: .Height = 20
        .Caption = "Prêt - Tapez un mot (ex : Akram) puis cliquez sur Parler !"
        .ForeColor = RGB(134, 239, 172)
        .BackStyle = fmBackStyleTransparent
        .Font.Name = "Segoe UI": .Font.Size = 9
    End With

    ' Charger les voix SAPI Windows et présélectionner le français
    On Error Resume Next
    Set voix = CreateObject("SAPI.SpVoice")
    idxFr = 0
    For i = 0 To voix.GetVoices.Count - 1
        Dim desc As String
        desc = voix.GetVoices.Item(i).GetDescription
        cmbVoix.AddItem desc
        If InStr(1, desc, "French", vbTextCompare) > 0 Or InStr(1, desc, "Hortense", vbTextCompare) > 0 Then
            idxFr = i
        End If
    Next i
    If cmbVoix.ListCount > 0 Then cmbVoix.ListIndex = idxFr
    On Error GoTo 0
End Sub

Private Function LireVitesse() As Long
    Select Case cmbVitesse.ListIndex
        Case 0: LireVitesse = -2
        Case 2: LireVitesse = 2
        Case Else: LireVitesse = 0
    End Select
End Function

Private Sub btnParler_Click()
    Dim txt As String
    Dim lig As Long, col As Long

    txt = Trim$(txtParole.Text)
    If Len(txt) = 0 Then
        MsgBox "Veuillez saisir un mot ou une phrase à prononcer !", vbInformation, "Studio Portrait Parlant"
        Exit Sub
    End If

    lig = Val(txtLigBouche.Text)
    col = Val(txtColBouche.Text)
    If lig < 5 Or col < 5 Then
        MsgBox "Indiquez une ligne et une colonne valides (ex : 37 et 40).", vbExclamation
        Exit Sub
    End If

    lblStatut.Caption = "En train de parler : « " & txt & " »..."
    btnParler.Enabled = False
    DoEvents

    ParlerEtAnimer txt, cmbVoix.ListIndex, LireVitesse(), lig, col

    btnParler.Enabled = True
    lblStatut.Caption = "Terminé ! Modifiez le texte et recommencez."
End Sub

Private Sub btnTester_Click()
    Dim lig As Long, col As Long
    lig = Val(txtLigBouche.Text)
    col = Val(txtColBouche.Text)
    If lig < 5 Or col < 5 Then Exit Sub
    lblStatut.Caption = "Test de la position bouche (L" & lig & ", C" & col & ")..."
    DoEvents
    TesterPositionBouche lig, col
    lblStatut.Caption = "Test terminé. Ajustez Ligne / Colonne si besoin."
End Sub

Private Sub btnChargerPhoto_Click()
    Dim fd As FileDialog
    Dim chemin As String

    Set fd = Application.FileDialog(msoFileDialogFilePicker)
    fd.Title = "Choisir une photo portrait (JPG, PNG, BMP)"
    fd.Filters.Clear
    fd.Filters.Add "Images", "*.jpg; *.jpeg; *.png; *.bmp"
    fd.AllowMultiSelect = False

    If fd.Show = -1 Then
        chemin = fd.SelectedItems(1)
        lblStatut.Caption = "Chargement de la photo dans les cellules Excel..."
        DoEvents
        ChargerPhotoDansExcel chemin
        lblStatut.Caption = "Photo chargée ! Cliquez sur 'Tester la bouche' pour ajuster."
    End If
End Sub
