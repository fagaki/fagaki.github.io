---
name: transcribe-recipes
description: Turn scans or photos of handwritten recipes (PDF or images, usually Greek notebook pages) into recipe files for this site and translate them into every site language. Use when the user gives handwritten recipe scans, asks to add recipes from a notebook, or asks to "transcribe" or "digitize" recipes.
---

# Transcribe handwritten recipes

Input: a PDF or images of handwritten recipe pages. Output: one `_recipes/<code>/<name>.md` per recipe and per site language. Read `CLAUDE.md` (translation rules), `TEMPLATE.md` (file format) and two existing recipes in the source language before writing anything.

## 1. Read the scans

- Go through every page. A recipe normally starts with a title, then an ingredients heading (Υλικά) and a method heading (Εκτέλεση).
- A page with no title or no ingredients heading continues the recipe of the previous page. Faint mirrored writing is ink showing through from the other side of the sheet: ignore it.
- Insertions written above a line belong where the caret or the sentence flow puts them.
- List the recipes found (title, pages) before writing.

## 2. Duplicates

- Compare with `_recipes/<source code>/`. For a recipe that is already on the site, or that appears twice in the scans, keep the latest version. If it is not clear which one is latest, ask.
- When an existing recipe changes, update all its translations too.

## 3. Ask before guessing

Collect every doubtful reading and ask the user once, with a recommended answer for each (AskUserQuestion). Typical cases:

- quantities or times that are illegible or do not make sense as written (e.g. "1 ή ½ ώρα")
- a word that is probably a slip (e.g. "φύλλο κανέλας" for "ξύλο κανέλας")
- an ingredient used in the steps but missing from the list, or listed but never used
- who the author is, if the notebook is not from an author already on the site
- how many people the recipe serves, if the scan does not say (propose an estimated range such as "4-6" from the quantities and the type of dish)

Do not ask about plain spelling or punctuation.

## 4. Write the source-language recipe

File: `_recipes/<source code>/<name>.md`, where `<name>` is a lowercase ASCII transliteration of the title with hyphens (`gigantes-sto-fourno`).

- `title`: as written, with spelling corrected.
- `author`: the notebook's author as on the site (Ανθούλα for the Greek notebook scans so far).
- `tags`: 2 or 3 short words. Reuse tags that already exist on the site (`grep -h '^tags:' _recipes/<code>/*.md | sort | uniq -c`) before inventing new ones. Each tag must be translatable as one tag.
- `servings`: the number of people, as the scan states it or as answered in step 3. Translations do not get this field.
- `ingredients`: one list item per handwritten line, in the same order. Capitalise the first word, use the nominative, replace dashes between items with commas.
- Steps: split the running text into a numbered list, one action group per step, in the original order.
- Keep the closing wish (Καλή όρεξη! · Καλή επιτυχία!) as a last line after the steps.

Editing level: keep the cook's voice (first person plural, her words, her asides and jokes). Fix spelling, accents, articles, agreement and punctuation, and repair a sentence only where it does not read. Apply the user's answers from step 3. Do not add quantities, tips or steps that are not in the scan.

## 5. Translate

For every other language in `_data/languages.yml`, create `_recipes/<code>/<name>.md` following the rules in `CLAUDE.md`. In addition:

- Translate from the source file, never from another translation.
- Here the handwritten style is dropped: write clean, idiomatic recipe language of the target language, in the form the existing recipes of that language use.
- Translate each tag the same way in every file of a language, reusing that language's existing tag words.
- With many recipes, run one subagent per language in parallel. Give each one: the path of the source folder, the target code, the pointer to `CLAUDE.md`, the existing recipes of that language as style examples, and a glossary of the kitchen words that are easy to get wrong (χύτρα = pressure cooker, μάτι = burner, μούλτι = food processor, πελτές = tomato paste, αυγοκόβω = finish with egg-lemon sauce, "να σωθεί το νερό" = until the water has cooked off).

## 6. Check

```sh
python3 .claude/skills/transcribe-recipes/check.py
```

It checks, for every recipe and language: the file exists, the ingredient, tag and step counts match the original, `translated_from` is set, and Farsi text has no ASCII digits. Then build the site once (README, "Preview locally") and open one new recipe in two languages.

## 7. Report

Tell the user: the recipes added and updated, every correction that went beyond spelling (per recipe), and anything that is still uncertain. Do not commit unless asked.
