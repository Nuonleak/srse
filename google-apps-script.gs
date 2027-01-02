/**
 * ====================================================================
 * Cambodian Sign Language (CSL) - Google Sheets API (Google Apps Script)
 * វចនានុក្រមភាសាសញ្ញាកម្ពុជា - កូដទាញយកទិន្នន័យពី Google Sheets
 * ====================================================================
 * 
 * របៀបដំឡើង (Deployment Steps):
 * 1. បង្កើត Google Sheets ថ្មី រួចដាក់ឈ្មោះសន្លឹកកិច្ចការថា "Signs" ឬ "Words" (ឬទុក Sheet1 ក៏បាន)
 * 2. ដាក់ឈ្មោះក្បាលតារាង (Headers) នៅជួរដេកទី ១ (Row 1):
 *    id | wordKh | wordEn | phonetic | category | consonant | youtubeUrl | drawingUrl | realImageUrl | description | handshape | location | movement | facialExpression | exampleKh | exampleEn | level | popular
 * 3. ចូលទៅ Extensions -> Apps Script
 * 4. ចម្លងកូដនេះទាំងស្រុងទៅបិទភ្ជាប់ (Paste) ជំនួសកូដចាស់
 * 5. ចុច Deploy -> New deployment -> ជ្រើសរើសប្រភេទ "Web app"
 *    - Description: CSL Dictionary API
 *    - Execute as: Me (អ៊ីមែលរបស់អ្នក)
 *    - Who has access: Anyone (អ្នកណាៗក៏អាចចូលមើលបាន)
 * 6. ចុច Deploy រួចចម្លង Web app URL យកទៅបិទភ្ជាប់ក្នុងគេហទំព័រ CSL!
 */

function doGet(e) {
  try {
    // Allow the web app to trigger a Drive folder scan (new image files -> new words)
    if (e && e.parameter && e.parameter.syncDrive === 'true') {
      setupTriggers();
      cleanDuplicateRows();
      syncDriveFolder();
    }
    const sheet = getTargetSheet();
    const data = sheet.getDataRange().getValues();
    
    // Check if sheet is empty or only has headers
    if (!data || data.length <= 1) {
      return jsonResponse({
        success: true,
        total: 0,
        updatedAt: new Date().toISOString(),
        data: []
      });
    }

    const headers = data[0].map(h => String(h).trim());
    const headerMap = mapHeaders(headers);
    const rows = data.slice(1);
    
    // Parse query params for optional filtering
    const categoryFilter = e && e.parameter && e.parameter.category ? e.parameter.category.toLowerCase().trim() : null;
    const searchQuery = e && e.parameter && e.parameter.search ? e.parameter.search.toLowerCase().trim() : null;
    const limit = e && e.parameter && e.parameter.limit ? parseInt(e.parameter.limit, 10) : null;

    const signs = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const wordKh = getVal(row, headerMap, ['wordkh', 'word_kh', 'ពាក្យខ្មែរ', 'ខ្មែរ', 'khmer']);
      const wordEn = getVal(row, headerMap, ['worden', 'word_en', 'ពាក្យអង់គ្លេស', 'អង់គ្លេស', 'english']);
      
      // Skip empty rows
      if (!wordKh && !wordEn) continue;

      const rawYoutube = getVal(row, headerMap, ['youtubeurl', 'youtube', 'yt', 'វីដេអូyoutube', 'តំណyoutube', 'videourl', 'video']);
      const youtubeInfo = parseYouTubeUrl(rawYoutube);
      
      const rawDrawing = getVal(row, headerMap, ['drawingurl', 'drawing', 'driveimageurl', 'imageurl', 'រូបគំនូរ', 'គំនូរសញ្ញា', 'រូបភាពសញ្ញា']);
      const normalizedDrawing = normalizeDriveImageUrl(rawDrawing);

      const rawRealImage = getVal(row, headerMap, ['realimageurl', 'pictureurl', 'image', 'រូបភាពជាក់ស្ដែង', 'រូបភាពពិត']);
      const normalizedRealImage = normalizeDriveImageUrl(rawRealImage) || normalizedDrawing;

      const category = normalizeCategory(getVal(row, headerMap, ['category', 'ជំពូក', 'ប្រភេទ', 'cat']));
      const phonetic = getVal(row, headerMap, ['phonetic', 'សូរសព្ទ', 'អានថា']) || wordEn;
      const consonant = getVal(row, headerMap, ['consonant', 'ព្យញ្ជនៈ', 'ព្យញ្ជនៈដើម']) || (wordKh ? wordKh.charAt(0) : 'ក');
      const id = getVal(row, headerMap, ['id', 'លេខកូដ', 'កូដ']) || `csl-sheet-${i + 1}`;

      const description = getVal(row, headerMap, ['description', 'ការពិពណ៌នា', 'របៀបធ្វើសញ្ញា', 'instructions']) || `សញ្ញាសម្រាប់ពាក្យ "${wordKh}" (${wordEn})។`;
      const handshape = getVal(row, headerMap, ['handshape', 'រូបរាងដៃ', 'ទម្រង់ដៃ']) || 'បាតដៃលាតរាបស្មើ';
      const location = getVal(row, headerMap, ['location', 'ទីតាំងដៃ', 'ទីតាំង']) || 'នៅពីមុខដើមទ្រូង';
      const movement = getVal(row, headerMap, ['movement', 'ចលនាដៃ', 'ចលនា']) || 'រំកិលរលាស់ដៃទៅមុខ';
      const facialExpression = getVal(row, headerMap, ['facialexpression', 'facial', 'ទឹកមុខ']) || 'ទឹកមុខធម្មតា រាក់ទាក់';

      const exampleKh = getVal(row, headerMap, ['examplekh', 'example_kh', 'ឧទាហរណ៍ខ្មែរ', 'ឧទាហរណ៍']) || `ឧទាហរណ៍៖ ${wordKh}`;
      const exampleEn = getVal(row, headerMap, ['exampleen', 'example_en', 'ឧទាហរណ៍អង់គ្លេស']) || `Example: ${wordEn}`;
      const level = getVal(row, headerMap, ['level', 'កម្រិត']) || 'កម្រិតដំបូង (Beginner)';
      const popularRaw = getVal(row, headerMap, ['popular', 'ពេញនិយម']);
      const popular = popularRaw === true || String(popularRaw).toLowerCase() === 'true' || popularRaw === 1;

      // Filter by category if requested
      if (categoryFilter && categoryFilter !== 'all' && category !== categoryFilter) {
        continue;
      }

      // Filter by search query if requested
      if (searchQuery) {
        const matchKh = wordKh && wordKh.toLowerCase().includes(searchQuery);
        const matchEn = wordEn && wordEn.toLowerCase().includes(searchQuery);
        const matchPhonetic = phonetic && phonetic.toLowerCase().includes(searchQuery);
        if (!matchKh && !matchEn && !matchPhonetic) continue;
      }

      signs.push({
        id: id,
        wordKh: wordKh,
        wordEn: wordEn,
        phonetic: phonetic,
        category: category,
        consonant: consonant,
        level: level,
        popular: popular,
        tags: [wordKh, wordEn.toLowerCase(), phonetic.toLowerCase()].filter(Boolean),
        handshape: handshape,
        location: location,
        movement: movement,
        facialExpression: facialExpression,
        description: description,
        exampleKh: exampleKh,
        exampleEn: exampleEn,
        // YouTube & Video Properties
        youtubeUrl: rawYoutube,
        youtubeId: youtubeInfo.id,
        youtubeEmbedUrl: youtubeInfo.embedUrl,
        youtubeThumbnail: youtubeInfo.thumbnail,
        videoUrl: youtubeInfo.embedUrl || rawYoutube,
        videoPlaceholder: youtubeInfo.embedUrl || rawYoutube,
        // Image & Drawing Properties
        driveImageUrl: normalizedDrawing,
        drawingUrl: normalizedDrawing,
        realImageUrl: normalizedRealImage,
        image: normalizedRealImage,
        fromDrive: !!normalizedDrawing,
        fromSheets: true,
        gestureType: 'salute-wave'
      });

      if (limit && signs.length >= limit) break;
    }

    return jsonResponse({
      success: true,
      total: signs.length,
      updatedAt: new Date().toISOString(),
      data: signs
    });

  } catch (error) {
    return jsonResponse({
      success: false,
      error: error.message || String(error)
    });
  }
}

/**
 * Handle POST request for appending new words into Google Sheets directly
 */
function doPost(e) {
  try {
    const contents = JSON.parse(e.postData.contents);
    saveContentsToSheet(contents);
    return jsonResponse({
      success: true,
      message: 'បានបញ្ចូលពាក្យថ្មីទៅក្នុង Google Sheets ជោគជ័យ!',
      wordKh: contents.wordKh,
      wordEn: contents.wordEn
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      error: err.message || String(err)
    });
  }
}

// Build a sheet row from a contents object (fields come from the POST body)
function buildWordRow(contents, headerMap, colCount) {
  const newRow = new Array(colCount).fill('');
  
  setRowVal(newRow, headerMap, ['id', 'លេខកូដ'], contents.id || `csl-sheet-${Date.now()}`);
    setRowVal(newRow, headerMap, ['wordkh', 'word_kh', 'ពាក្យខ្មែរ'], contents.wordKh || '');
    setRowVal(newRow, headerMap, ['worden', 'word_en', 'ពាក្យអង់គ្លេស'], contents.wordEn || '');
    setRowVal(newRow, headerMap, ['phonetic', 'សូរសព្ទ'], contents.phonetic || '');
    setRowVal(newRow, headerMap, ['category', 'ជំពូក'], contents.category || 'daily');
    setRowVal(newRow, headerMap, ['consonant', 'ព្យញ្ជនៈ'], contents.consonant || (contents.wordKh ? contents.wordKh.charAt(0) : 'ក'));
    setRowVal(newRow, headerMap, ['youtubeurl', 'youtube', 'videourl', 'វីដេអូ'], contents.youtubeUrl || contents.videoUrl || '');
    setRowVal(newRow, headerMap, ['drawingurl', 'driveimageurl', 'រូបគំនូរ'], contents.drawingUrl || contents.driveImageUrl || '');
    setRowVal(newRow, headerMap, ['realimageurl', 'រូបភាពជាក់ស្ដែង'], contents.realImageUrl || '');
    setRowVal(newRow, headerMap, ['description', 'ការពិពណ៌នា'], contents.description || '');
    setRowVal(newRow, headerMap, ['handshape', 'រូបរាងដៃ'], contents.handshape || '');
    setRowVal(newRow, headerMap, ['location', 'ទីតាំងដៃ'], contents.location || '');
    setRowVal(newRow, headerMap, ['movement', 'ចលនាដៃ'], contents.movement || '');
    setRowVal(newRow, headerMap, ['facialexpression', 'ទឹកមុខ'], contents.facialExpression || '');
    setRowVal(newRow, headerMap, ['examplekh', 'ឧទាហរណ៍ខ្មែរ'], contents.exampleKh || '');
    setRowVal(newRow, headerMap, ['exampleen', 'ឧទាហរណ៍អង់គ្លេស'], contents.exampleEn || '');
    setRowVal(newRow, headerMap, ['level', 'កម្រិត'], contents.level || 'កម្រិតដំបូង (Beginner)');
    setRowVal(newRow, headerMap, ['popular', 'ពេញនិយម'], contents.popular ? 'TRUE' : 'FALSE');

  return newRow;
}

// Insert or update a row for the given contents (upsert by id)
function saveContentsToSheet(contents) {
  const sheet = getTargetSheet();
  const data = sheet.getDataRange().getValues();
  if (!data || data.length === 0) return false;
  const headers = data[0].map(h => String(h).trim());
  const headerMap = mapHeaders(headers);
  const newRow = buildWordRow(contents, headerMap, headers.length);
  // Upsert: if a row with this id already exists, update it instead of appending
  let existingIdx = -1;
  for (let i = 1; i < data.length; i++) {
    const idVal = data[i][headerMap['id']];
    if (idVal !== undefined && idVal !== null && String(idVal) === String(contents.id)) {
      existingIdx = i;
      break;
    }
  }
  if (existingIdx !== -1) {
    // Update the existing row in place
    sheet.getRange(existingIdx + 1, 1, 1, headers.length).setValues([newRow]);
  } else {
    sheet.appendRow(newRow);
  }
  return true;
}

// Create a time-driven trigger (every 5 minutes) so the Drive folder
// is scanned automatically even if the web is not open.
function setupTriggers() {
  const existing = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'syncDriveFolder') return;
  }
  ScriptApp.newTrigger('syncDriveFolder').timeBased().everyMinutes(5).create();
}

// Google Drive folder ID (folder containing sign images)
const DRIVE_FOLDER_ID = '16xtkURzY-9rL22af01Rzj1dJW_gWKdag';

/**
 * Scan the Drive folder and add new image files as word entries
 * (wordEn = filename without extension, image = the file).
 * Triggered via doGet when ?syncDrive=true, or manually.
 */
/**
 * Recursively collect image files from a folder and all its subfolders.
 */
function collectDriveImageFiles(folder, out) {
  try {
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (!file || !file.getId()) continue;
      // Only handle image files
      if (file.getMimeType && !file.getMimeType().toLowerCase().startsWith('image/')) continue;
      out.push(file);
    }
    const subFolders = folder.getFolders();
    while (subFolders.hasNext()) {
      const sub = subFolders.next();
      collectDriveImageFiles(sub, out);
    }
  } catch (err) {
    Logger.log('collectDriveImageFiles error: ' + err.message);
  }
}

function syncDriveFolder() {
  try {
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    if (!folder) return;

    // Collect existing image URLs from the sheet to avoid duplicates
    const existingUrls = {};
    const sheet = getTargetSheet();
    const data = sheet.getDataRange().getValues();
    if (data && data.length > 1) {
      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        for (let c = 0; c < row.length; c++) {
          const v = row[c];
          if (v && String(v).indexOf('googleusercontent.com/d/') !== -1) {
            existingUrls[String(v)] = true;
          }
        }
      }
    }

    // Collect all image files recursively (files in subfolders included)
    const files = [];
    collectDriveImageFiles(folder, files);
    let added = 0;
    for (let fi = 0; fi < files.length; fi++) {
      const file = files[fi];
      if (!file.getId()) continue;
      const url = normalizeDriveImageUrl(file.getUrl());
      if (!url || existingUrls[url]) continue;
      const name = file.getName();
      const wordEn = name.replace(/\.[^.]+$/, '');
      if (!wordEn) continue;
      const contents = {
        id: 'csl-drive-' + file.getId(),
        wordKh: '',
        wordEn: wordEn,
        phonetic: '',
        category: 'daily',
        consonant: wordEn.charAt(0) || 'ក',
        realImageUrl: url,
        drawingUrl: url,
        image: url,
        description: `សញ្ញាសម្រាប់ពាក្យ "${wordEn}" (Drive file: ${name})`,
        level: 'កម្រិតដំបូង (Beginner)'
      };
      saveContentsToSheet(contents);
      existingUrls[url] = true;
      added++;
    }
    Logger.log('syncDriveFolder: added ' + added + ' new word(s) from Drive folder');
  } catch (err) {
    Logger.log('syncDriveFolder error: ' + err.message);
  }
}

// ----------------- HELPER FUNCTIONS -----------------

/**
 * Remove duplicate rows (same id) from the target sheet, keeping the first occurrence.
 * Run from the Apps Script editor (bound to the spreadsheet) to clean existing duplicates.
 */
function cleanDuplicateRows() {
  try {
    const sheet = getTargetSheet();
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return;
    const headers = data[0].map(h => String(h).trim());
    const headerMap = mapHeaders(headers);
    const idIdx = headerMap['id'];
    if (idIdx === undefined || idIdx === null) return;

    const seen = {};
    const rowsToDelete = [];
    for (let i = 1; i < data.length; i++) {
      const key = data[i][idIdx];
      if (key === undefined || key === null || seen[key]) {
        rowsToDelete.push(i); // delete row i+1 (1-based)
      } else {
        seen[key] = true;
      }
    }
    // Delete from bottom up to preserve row numbers of earlier rows
    rowsToDelete.sort(function(a, b) { return b - a; });
    rowsToDelete.forEach(function(i) { sheet.deleteRow(i + 1); });
  } catch (err) {
    Logger.log('cleanDuplicateRows error: ' + err.message);
  }
}

function getTargetSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName('Signs') || 
         ss.getSheetByName('Words') || 
         ss.getSheetByName('Dictionary') || 
         ss.getSheetByName('សញ្ញា') || 
         ss.getActiveSheet();
}

function mapHeaders(headers) {
  const map = {};
  headers.forEach((h, idx) => {
    const clean = h.toLowerCase().replace(/[\s\-_()]/g, '');
    map[clean] = idx;
  });
  return map;
}

function getVal(row, headerMap, keys) {
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i].toLowerCase().replace(/[\s\-_()]/g, '');
    if (headerMap.hasOwnProperty(k)) {
      const val = row[headerMap[k]];
      return val !== undefined && val !== null ? String(val).trim() : '';
    }
  }
  return '';
}

function setRowVal(row, headerMap, keys, value) {
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i].toLowerCase().replace(/[\s\-_()]/g, '');
    if (headerMap.hasOwnProperty(k)) {
      row[headerMap[k]] = value;
      return;
    }
  }
}

/**
 * Parse YouTube URLs and extract Video ID, Embed URL, and High-Res Thumbnail
 */
function parseYouTubeUrl(url) {
  if (!url) return { id: '', embedUrl: '', thumbnail: '' };
  url = String(url).trim();
  
  // Match YouTube URL formats: watch?v=, youtu.be/, embed/, shorts/
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|watch\?.+&v=))([\w-]{11})/i);
  if (match && match[1]) {
    const id = match[1];
    return {
      id: id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&rel=0`,
      thumbnail: `https://img.youtube.com/vi/${id}/hqdefault.jpg`
    };
  }
  return { id: '', embedUrl: url, thumbnail: '' };
}

/**
 * Normalize Google Drive Sharing URLs to Direct Image Display Links
 */
function normalizeDriveImageUrl(url) {
  if (!url) return '';
  url = String(url).trim();
  const matchFile = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFile && matchFile[1]) return `https://lh3.googleusercontent.com/d/${matchFile[1]}`;
  const matchId = url.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([a-zA-Z0-9_-]+)/);
  if (matchId && matchId[1]) return `https://lh3.googleusercontent.com/d/${matchId[1]}`;
  return url;
}

/**
 * Normalize Category codes
 */
function normalizeCategory(cat) {
  if (!cat) return 'daily';
  const c = cat.toLowerCase();
  if (c.includes('daily') || c.includes('ភាសា') || c.includes('ទូទៅ')) return 'daily';
  if (c.includes('math') || c.includes('គណិត')) return 'math';
  if (c.includes('chem') || c.includes('គីមី')) return 'chemistry';
  if (c.includes('physic') || c.includes('រូបវិទ្យា')) return 'physics';
  if (c.includes('bio') || c.includes('ជីវវិទ្យា')) return 'biology';
  if (c.includes('geo') || c.includes('hist') || c.includes('ភូមិ') || c.includes('ប្រវត្តិ')) return 'geohist';
  if (c.includes('tech') || c.includes('ict') || c.includes('កុំព្យូទ័រ') || c.includes('បច្ចេកវិទ្យា')) return 'tech';
  if (c.includes('country') || c.includes('nation') || c.includes('ប្រទេស')) return 'country';
  if (c.includes('province') || c.includes('city') || c.includes('ខេត្ត') || c.includes('ក្រុង') || c.includes('រាជធានី')) return 'province';
  return 'daily';
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
