# KSL Dictionary Data & API Schema Reference

## 1. Category IDs (`CSL_CATEGORIES` in `js/data.js`)

| ID | Khmer Name | English Name |
| :--- | :--- | :--- |
| `all` | ទាំងអស់ | All Categories |
| `daily` | សញ្ញាភាសាខ្មែរ | Khmer Language & Daily |
| `math` | សញ្ញាគណិតវិទ្យា | Mathematics |
| `chemistry` | សញ្ញាគីមីវិទ្យា | Chemistry |
| `physics` | សញ្ញារូបវិទ្យា | Physics |
| `biology` | សញ្ញាជីវវិទ្យា | Biology |
| `geohist` | សញ្ញាភូមិវិទ្យា និងប្រវត្តិវិទ្យា | Geography & History |
| `tech` | សញ្ញាបច្ចេកវិទ្យា | ICT & Technology |
| `country` | សញ្ញាប្រទេស | Countries |
| `province` | សញ្ញាខេត្ត ក្រុង | Provinces & Cities |

> Note: When adding a new category to `CSL_CATEGORIES`, also update:
> 1. `getCategorySvgIcon()` in `js/app.js`
> 2. `<select id="add-word-category">` in `index.html`
> 3. `normalizeCategory()` in `google-apps-script.gs`

---

## 2. Dictionary Entry Schema (`CSL_DICTIONARY` in `js/data.js`)

```json
{
  "id": "csl-unique-id",
  "wordKh": "ប្រទេសកម្ពុជា",
  "wordEn": "Cambodia / Kingdom of Cambodia",
  "phonetic": "Bro-thes Kam-pu-chea",
  "category": "country",
  "consonant": "ក",
  "level": "កម្រិតដំបូង (Beginner)",
  "popular": true,
  "tags": ["ប្រទេសកម្ពុជា", "cambodia", "country"],
  "handshape": "សំពះរួចលាតដៃចេញ",
  "location": "នៅពីមុខដើមទ្រូង",
  "movement": "សំពះរួចលាតដៃទាំងពីរ",
  "facialExpression": "ទឹកមុខញញឹម រាក់ទាក់",
  "description": "ការពន្យល់លម្អិតពីរបៀបធ្វើសញ្ញា...",
  "exampleKh": "ប្រយោគឧទាហរណ៍ជាភាសាខ្មែរ...",
  "exampleEn": "Example sentence in English...",
  "related": ["csl-angkor-wat"],
  "gestureType": "salute-wave",
  "youtubeUrl": "https://youtu.be/...",
  "videoUrl": "",
  "videoPlaceholder": "",
  "driveImageUrl": "https://lh3.googleusercontent.com/d/...",
  "realImageUrl": "https://lh3.googleusercontent.com/d/...",
  "image": "https://lh3.googleusercontent.com/d/...",
  "fromDrive": true
}
```

---

## 3. `localStorage` Keys Used by `js/app.js`

- `csl_custom_words` — Array of user-added, batch-imported, or Google Sheets synced word objects.
- `csl_modified_words` — Object map (`{ [wordId]: { ...updates } }`) storing inline modal edits.
- `csl_favorites` — Array of favorited word IDs.
- `csl_sheets_api_url` — Saved Google Apps Script Web App URL.

---

## 4. Google Sheets Column Headers (`google-apps-script.gs`)

Row 1 headers supported by `google-apps-script.gs` (case-insensitive, supports Khmer or English header aliases):

`id | wordKh | wordEn | phonetic | category | consonant | youtubeUrl | drawingUrl | realImageUrl | description | handshape | location | movement | facialExpression | exampleKh | exampleEn | level | popular`
