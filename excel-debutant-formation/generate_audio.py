import asyncio
import json
import os
import subprocess
import imageio_ffmpeg
import edge_tts

VOICE = "fr-FR-DeniseNeural"
RATE = "-3%"  # Slightly measured, clear training pace

SCENES = [
    {
        "id": "01_intro",
        "title": "Introduction",
        "short_title": "1. Bienvenue",
        "text": (
            "Bonjour et bienvenue dans cette formation Excel pour débutants. "
            "En quelques minutes, vous allez apprendre l'essentiel pour être autonome : "
            "comprendre l'interface, saisir et mettre en forme un tableau, "
            "utiliser les formules clés comme Somme, Moyenne et Si, "
            "créer un graphique clair, et enregistrer votre travail proprement."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "02_interface",
        "title": "Découvrir l'interface",
        "short_title": "2. Interface",
        "text": (
            "Commençons par l'interface d'Excel. "
            "En haut, le Ruban regroupe tous vos outils par onglets : Accueil, Insertion, Formules ou Données. "
            "Juste en dessous se trouvent la Zone Nom, qui affiche l'adresse de la cellule active, "
            "et la Barre de formule, où l'on voit et modifie son contenu. "
            "La feuille de calcul est une grille composée de colonnes en lettres, A, B, C, "
            "et de lignes en chiffres, 1, 2, 3. "
            "Leur intersection forme une cellule : ici, la cellule B2."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "03_saisie",
        "title": "Saisir des données",
        "short_title": "3. Saisie",
        "text": (
            "Créons maintenant un tableau de suivi des ventes. "
            "Sur la première ligne, nous saisissons nos en-têtes : Produit, Quantité, Prix unitaire et Total. "
            "Ensuite, nous ajoutons nos articles ligne par ligne : "
            "Ordinateur, Souris, Clavier et Écran, avec leurs quantités et leurs prix. "
            "Pour valider une cellule, appuyez simplement sur Entrée pour descendre, "
            "ou sur la touche Tabulation pour passer à la colonne suivante."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "04_mise_en_forme",
        "title": "Mettre en forme le tableau",
        "short_title": "4. Mise en forme",
        "text": (
            "Un tableau bien présenté est beaucoup plus lisible. "
            "Sélectionnons la ligne d'en-tête pour la mettre en gras avec un fond vert Excel et un texte blanc. "
            "Ajoutons ensuite des bordures légères autour de nos données, "
            "et appliquons le format Monétaire en euros sur la colonne Prix unitaire. "
            "Enfin, ajustons la largeur des colonnes pour qu'aucun texte ne soit coupé."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "05_formules_somme",
        "title": "Calculs & Fonction SOMME",
        "short_title": "5. Formule SOMME",
        "text": (
            "Passons à la vraie puissance d'Excel : les formules. "
            "Règle d'or : une formule commence toujours par le signe égal. "
            "En cellule D2, nous tapons égal B2 étoile C2 pour multiplier la quantité par le prix unitaire. "
            "Plutôt que de retaper la formule, saisissons le petit carré vert en bas à droite, "
            "appelé poignée de recopie, et glissons-le vers le bas : Excel adapte automatiquement chaque ligne ! "
            "Enfin, en D6, la formule égal SOMME de D2 deux-points D5 additionne toute la colonne en un instant."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "06_moyenne_si",
        "title": "Fonctions MOYENNE & SI",
        "short_title": "6. MOYENNE & SI",
        "text": (
            "Découvrons deux autres fonctions indispensables. "
            "En cellule D7, égal MOYENNE de D2 deux-points D5 calcule la vente moyenne par produit. "
            "Maintenant, ajoutons une colonne Statut pour analyser automatiquement nos résultats avec la fonction SI. "
            "En E2, nous écrivons : égal SI parenthèse D2 supérieur ou égal à 1000, point-virgule, "
            "Objectif atteint, point-virgule, À améliorer. "
            "En recopiant vers le bas, Excel évalue chaque produit automatiquement."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "07_graphique",
        "title": "Créer un graphique",
        "short_title": "7. Graphique",
        "text": (
            "Pour présenter vos chiffres de façon visuelle, créons un graphique. "
            "Sélectionnez les noms des produits et leurs totaux, "
            "ouvrez l'onglet Insertion dans le Ruban, puis cliquez sur Graphique en histogramme. "
            "Votre graphique apparaît instantanément ! "
            "On voit en un coup d'œil que l'Ordinateur génère le plus gros chiffre d'affaires. "
            "Et si un chiffre change dans le tableau, le graphique se met à jour automatiquement."
        ),
        "pause_after": 0.8,
    },
    {
        "id": "08_sauvegarde_outro",
        "title": "Enregistrer & Récapitulatif",
        "short_title": "8. Enregistrer",
        "text": (
            "Dernière étape essentielle : enregistrer votre classeur. "
            "Utilisez le raccourci Contrôle S, ou cliquez sur l'icône disquette en haut à gauche, "
            "et choisissez le format standard point X L S X. "
            "Félicitations ! Vous maîtrisez maintenant les bases d'Excel : "
            "l'interface, la saisie, la mise en forme, les fonctions Somme, Moyenne et Si, et les graphiques. "
            "Bonne pratique et à bientôt pour la suite de votre formation !"
        ),
        "pause_after": 1.2,
    },
]


def get_duration(mp3_path: str) -> float:
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    res = subprocess.run(
        [ffmpeg, "-i", mp3_path],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    for line in res.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0


async def generate_all():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    audio_dir = os.path.join(base_dir, "audio")
    os.makedirs(audio_dir, exist_ok=True)

    manifest = {
        "voice": VOICE,
        "language": "fr-FR",
        "title": "Formation Excel pour Débutants",
        "scenes": [],
        "total_duration": 0.0,
    }

    current_time = 0.0
    for scene in SCENES:
        mp3_path = os.path.join(audio_dir, f"{scene['id']}.mp3")
        print(f"Generating {scene['id']}...")
        communicate = edge_tts.Communicate(scene["text"], VOICE, rate=RATE)
        subtitles = []
        with open(mp3_path, "wb") as f:
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "SentenceBoundary":
                    subtitles.append({
                        "offset": round(chunk["offset"] / 1e7, 3),
                        "duration": round(chunk["duration"] / 1e7, 3),
                        "text": chunk["text"],
                    })

        dur = round(get_duration(mp3_path), 3)
        # Fallback if SentenceBoundary wasn't emitted: split sentences proportionally
        if not subtitles:
            raw_sents = [s.strip() for s in scene["text"].replace("!", ".").replace("?", ".").split(".") if s.strip()]
            total_chars = sum(len(s) for s in raw_sents) or 1
            cursor = 0.0
            for s in raw_sents:
                sd = round(dur * (len(s) / total_chars), 3)
                subtitles.append({"offset": round(cursor, 3), "duration": sd, "text": s + "."})
                cursor += sd

        scene_dur = round(dur + scene["pause_after"], 3)
        manifest["scenes"].append({
            "id": scene["id"],
            "title": scene["title"],
            "short_title": scene["short_title"],
            "text": scene["text"],
            "audio_file": f"audio/{scene['id']}.mp3",
            "audio_duration": dur,
            "pause_after": scene["pause_after"],
            "duration": scene_dur,
            "start_time": round(current_time, 3),
            "end_time": round(current_time + scene_dur, 3),
            "subtitles": subtitles,
        })
        current_time += scene_dur
        print(f"  -> {dur:.2f}s (+{scene['pause_after']}s pause)")

    manifest["total_duration"] = round(current_time, 3)

    manifest_path = os.path.join(base_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    # Also write manifest as JS so index.html works directly via file:// without CORS issues!
    manifest_js_path = os.path.join(base_dir, "manifest.js")
    with open(manifest_js_path, "w", encoding="utf-8") as f:
        f.write("window.TRAINING_MANIFEST = ")
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write(";\n")

    # Assemble single full narration MP3/WAV with exact pauses between scenes
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    filter_parts = []
    inputs = []
    for idx, sc in enumerate(manifest["scenes"]):
        inputs.extend(["-i", os.path.join(base_dir, sc["audio_file"])])
        pad_ms = int(round(sc["pause_after"] * 1000))
        filter_parts.append(f"[{idx}:a]aresample=44100,apad=pad_dur={sc['pause_after']}[a{idx}]")

    concat_inputs = "".join(f"[a{i}]" for i in range(len(manifest["scenes"])))
    filter_complex = ";".join(filter_parts) + f";{concat_inputs}concat=n={len(manifest['scenes'])}:v=0:a=1[outa]"

    full_audio_path = os.path.join(audio_dir, "full_narration.m4a")
    cmd = [
        ffmpeg, "-y",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[outa]",
        "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "44100",
        full_audio_path,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    full_dur = get_duration(full_audio_path)
    print(f"Full narration assembled: {full_audio_path} ({full_dur:.2f}s vs manifest {manifest['total_duration']:.2f}s)")


if __name__ == "__main__":
    asyncio.run(generate_all())
