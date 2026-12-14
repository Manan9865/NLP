# NLP in Healthcare — Interactive Topic Globe

An interactive learning site for **Introduction to Natural Language Processing in Healthcare**, written for learners from the medical domain.

**Syllabus covered**
- **Basics of NLP:** text preprocessing, tokenization, stemming, lemmatization
- **Key challenges in healthcare text:** medical jargon, abbreviations and acronyms, unstructured data
- **Types of healthcare data:** EHRs, clinical notes, medical literature, patient-generated data

## Features

- **3D topic globe.** Drag it in any direction, flip it upside down (⟲), tilt it with the arrow buttons, or let it auto-spin. The topic facing you is explained in the panel.
- **Zoom = depth.** Zoomed out shows a one-line summary for every topic, the middle level shows a brief explanation, and zoomed in shows in-depth academic notes with clinical examples, tables and key points.
- **Pipeline Lab.** Edit a clinical note and watch each step run live: sentence segmentation, tokenization, abbreviation expansion (with ambiguity warnings), stop-word removal, Porter stemming vs lemmatization, and NegEx/ConText-style negation and context detection.
- **Works on phones, tablets and desktops.**
  - Phones and tablets in portrait: the globe is on top and the explanations sit in a bottom sheet. Drag or tap its handle to resize it.
  - Tablets in landscape and desktops: the globe and panel sit side by side.
  - Touch: drag to rotate, pinch to zoom, tap a topic.
  - Keyboard (desktop): arrow keys rotate, `F` flips, `+`/`−` zoom, `S` spins, `R` resets.
- Needs no build tools, frameworks or external libraries. It is plain HTML, CSS and JavaScript.

## Folder structure

```
index.html          Page layout
css/style.css       Styles, including the phone and tablet layouts
js/app.js           Globe, zoom levels, panel and data loading
js/lab.js           Pipeline Lab logic (Porter stemmer, lemmatizer, NegEx-style rules)
data/topics.json    ALL topic content: titles, one-liners, brief and in-depth text
data/lab.json       Pipeline Lab dictionaries: abbreviations, stop-words, concepts, sample notes
assets/icon.svg     App icon
manifest.json       Lets learners "Add to Home Screen" on phones
.nojekyll           Tells GitHub Pages to serve the files exactly as they are
```

## Publish on GitHub Pages (no command line needed)

1. Sign in to GitHub and click **New repository**. Name it, e.g. `nlp-healthcare-globe`, and set it to **Public**. Free GitHub Pages hosting needs a public repository.
2. On the new repository page, click **uploading an existing file**.
3. Unzip the download on your computer. Open the `nlp-healthcare-globe` folder and drag **everything inside it** (the files and the `css`, `js`, `data` and `assets` folders) into the upload area. Don't upload the zip itself, because GitHub will not unzip it.
   *Tip:* the `.nojekyll` file is hidden on most computers. If it doesn't upload, the site still works. You can add it later with **Add file → Create new file**, name it `.nojekyll`, and commit it empty.
4. Click **Commit changes**.
5. Go to **Settings → Pages**. Under *Build and deployment*, choose **Source: Deploy from a branch**, **Branch: `main`**, folder **`/ (root)`**, then click **Save**.
6. After about a minute, the page shows your link:
   `https://<your-username>.github.io/nlp-healthcare-globe/`
   Share that link with learners.

Check that `index.html` sits at the top level of the repository, not inside a subfolder.

## Editing the content

All teaching text lives in **`data/topics.json`**, so you never need to touch the code. On GitHub, open the file, click the ✏️ pencil icon, edit it and commit. The live site updates within a minute or two; learners may need to refresh.

Each topic looks like this:

```json
{
  "id": "tok",
  "cluster": "basics",
  "title": "Tokenization",
  "lat": 48, "lon": -100,
  "one": "One-line summary shown when zoomed out",
  "brief": "<p>Short HTML explanation shown at the middle zoom level</p>",
  "deep": "<h4>Definition</h4><p>Full in-depth HTML notes…</p>",
  "related": ["pre", "stem", "lem"],
  "lab": true
}
```

- `cluster` must be one of the keys in `clusters`: `core`, `basics`, `chal` or `data`.
- `lat` (−90 to 90) and `lon` (−180 to 180) set where the topic sits on the globe.
- `related` lists other topic `id`s, shown as clickable chips.
- `lab: true` adds a "Try it in the Pipeline Lab" button.
- In `brief` and `deep` you can use these styled boxes: `<div class="ex"><b class="t">Example</b>…</div>`, `<div class="key"><b class="t">Key point</b>…</div>`, `<div class="warn"><b class="t">Caution</b>…</div>`, and tables with `<table class="t">`.

To add a topic, copy an existing one, give it a new `id` and position, and save. It appears on the globe automatically.

**Check your JSON before committing.** A missing comma or quote stops the site from loading. Paste the file into any online JSON validator if you're unsure.

## Previewing on your own computer

For security reasons, browsers don't let a page opened by double-clicking load its data files. To preview locally, open a terminal in this folder and run:

```
python -m http.server 8000
```

Then visit `http://localhost:8000`. On GitHub Pages this isn't needed.

## Notes for instructors

- The Pipeline Lab is a deliberately small and transparent teaching pipeline, not a clinical tool. Its abbreviation, concept and lemma dictionaries are in `data/lab.json`, and you can extend them with examples from your own teaching.
- Key resources referred to in the notes: UMLS, SNOMED CT, MeSH, ICD-10/11, LOINC, RxNorm, HL7 FHIR, NegEx (Chapman et al., 2001), ConText (Harkema et al., 2009), Porter stemmer (Porter, 1980), BioBERT, ClinicalBERT, PubMedBERT, MIMIC-III/IV, India's ABDM and EHR Standards (2016), and the DPDP Act 2023.
