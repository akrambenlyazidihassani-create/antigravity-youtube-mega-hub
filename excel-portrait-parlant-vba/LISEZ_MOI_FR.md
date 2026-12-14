# Studio Portrait Parlant — Excel VBA (Français)

Faites parler **La Joconde** (ou n'importe quelle photo JPG / PNG / BMP) directement dans Microsoft Excel avec la voix française Windows (**Microsoft Hortense**) et une animation labiale synchronisée lettre par lettre !

## Fichiers inclus
1. **`Portrait_Parlant_MonaLisa_FR.xlsm`** — Classeur Excel déjà peint avec La Joconde (`6 912` cellules), son cadre doré et ses 2 boutons interactifs.
2. **`modPortraitParlant.bas`** — Module VBA complet (synthèse vocale SAPI, visèmes / animation de la bouche, chargement de n'importe quelle photo via Windows WIA natif).
3. **`frmPortraitParlant_Code.vba`** — Code complet du formulaire VBA français (`UserForm`) qui crée automatiquement tous les champs, listes et boutons à l'ouverture (aucun placement manuel à faire !).

---

## Installation rapide dans Excel (20 secondes)

1. Ouvrez **`Portrait_Parlant_MonaLisa_FR.xlsm`** dans Excel.
2. Appuyez sur **`Alt + F11`** pour ouvrir l'éditeur VBA.
3. **Importer le module principal :**
   - Menu **`Fichier`** > **`Importer un fichier...`** (ou `Ctrl + M`)
   - Sélectionnez **`modPortraitParlant.bas`**.
4. **Ajouter le Formulaire VBA (`frmPortraitParlant`) :**
   - Menu **`Insertion`** > **`UserForm`**
   - Dans la fenêtre **Propriétés** (`F4`), changez **`(Name)`** en : `frmPortraitParlant`
   - Double-cliquez sur le formulaire vide, ouvrez **`frmPortraitParlant_Code.vba`**, copiez tout et collez-le dans la fenêtre de code.
5. Appuyez sur **`Ctrl + S`** pour enregistrer, puis fermez l'éditeur VBA (`Alt + Q`).

---

## Utilisation

- Cliquez sur le bouton vert **`Parler / Ouvrir le Formulaire`** directement sur la feuille Excel :
  - Tapez **`Akram`** (ou n'importe quelle phrase en français).
  - La voix **`Microsoft Hortense Desktop - French`** est présélectionnée automatiquement.
  - Cliquez sur **`Parler et Animer la Bouche`** : La Joconde prononce le mot à voix haute tout en animant sa bouche (`A` grand ouvert, `K/R` mi-ouvert, `M` lèvres fermées), puis retrouve son sourire d'origine !
- Pour utiliser **votre propre photo** :
  - Cliquez sur **`Charger une photo...`** (JPG, PNG ou BMP).
  - Utilisez les champs **`Ligne`** et **`Colonne`** + le bouton **`Tester la bouche`** pour centrer l'animation exactement sur la bouche de votre photo.
