/**
 * Cambodian Sign Language (CSL) Dictionary - Main Application Engine
 * វចនានុក្រមភាសាសញ្ញាកម្ពុជា - ប្រព័ន្ធគ្រប់គ្រងកម្មវិធី
 */

(function () {
  'use strict';

  // Word grid pagination
  const WORD_GRID_PAGE_SIZE = 20;

  // Application State
  const state = {
    searchQuery: '',
    selectedCategory: 'all',
    selectedConsonant: 'all',
    activeLevel: 'all',
    currentWord: null,
    favorites: JSON.parse(localStorage.getItem('csl_favorites') || '[]'),
    slowMotion: false,
    playbackSpeed: 1.0,
    isLooping: true,
    isPlaying: true,
    animationFrameId: null,
    practiceCameraStream: null,
    isCameraActive: false,
    highContrast: localStorage.getItem('csl_high_contrast') === 'true',
    fontSize: localStorage.getItem('csl_font_size') || 'base',
    headingFont: localStorage.getItem('csl_heading_font') || 'koulen',
    filterPopularOnly: false,
    filterFavoritesOnly: false,
    showWordGrid: false,
    wordGridPage: 1,
    isModalEditing: false,
    toastTimer: null,
    isAuthenticated: false,
    isAdmin: false,
    lastPollTime: null,
    pollingIntervalId: null
  };

  // Ids of words already known to exist in the Google Sheet (prevents duplicate appends)
  const cslSheetWordIds = new Set();

  // Returns true if the current user is admin; shows a toast otherwise
  function requireAdmin() {
    if (!state.isAdmin) {
      showToast('Admin only', 'Only admin can add or edit words');
      return false;
    }
    return true;
  }

  // --- API HELPER FUNCTIONS ---
  async function apiGet(endpoint) {
    try {
      const res = await fetch(`${CSL_CONFIG.API_BASE_URL}${endpoint}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('API GET error:', endpoint, err);
      return { success: false, error: err.message };
    }
  }

  async function apiPost(endpoint, payload) {
    try {
      const res = await fetch(`${CSL_CONFIG.API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('API POST error:', endpoint, err);
      return { success: false, error: err.message };
    }
  }

  // --- REAL-TIME POLLING ---
  function startRealTimePolling() {
    if (state.pollingIntervalId) clearInterval(state.pollingIntervalId);
    state.pollingIntervalId = setInterval(async () => {
      const result = await apiGet('/api/signs/changes?since=' + (state.lastPollTime || ''));
      if (result.success && result.hasChanges) {
        state.lastPollTime = result.lastUpdated;
        const signsResult = await apiGet('/api/signs');
        if (signsResult.success && signsResult.signs) {
          applyRemoteSigns(signsResult.signs);
          showToast('បាននិយាយទំនាក់ទំនងថ្មី!', `មាន ${signsResult.total} ពាក្យដែលត្រូវការបញ្ជាក់ថ្មី។`);
        }
      }
    }, CSL_CONFIG.POLL_INTERVAL);
  }

  function stopRealTimePolling() {
    if (state.pollingIntervalId) {
      clearInterval(state.pollingIntervalId);
      state.pollingIntervalId = null;
    }
  }

  function applyRemoteSigns(remoteSigns) {
    for (const remote of remoteSigns) {
      const idx = CSL_DICTIONARY.findIndex(w => w.id === remote.id);
      if (idx !== -1) {
        Object.assign(CSL_DICTIONARY[idx], remote);
      }
    }
    if (state.currentWord) {
      const updated = CSL_DICTIONARY.find(w => w.id === state.currentWord.id);
      if (updated) {
        state.currentWord = updated;
        if (typeof openDetailModal === 'function') openDetailModal(state.currentWord.id);
      }
    }
    if (typeof renderWordGrid === 'function') renderWordGrid();
  }

  // --- ADMIN AUTHENTICATION ---
  function adminLogin(username, password) {
    if (username === CSL_CONFIG.ADMIN_USERNAME && password === CSL_CONFIG.ADMIN_PASSWORD) {
      state.isAuthenticated = true;
      state.isAdmin = true;
      localStorage.setItem('csl_admin', 'true');
      localStorage.setItem('csl_admin_user', username);
      updateAdminUI();
      showToast('បានបញ្ជាក់ផ្ទាំងអាទិត្យ!', `សូមស្វាគមន៍ ${username}។`);
      return true;
    }
    return false;
  }

  function toggleHeaderMenu() {
    var el = document.getElementById('nav-utilities');
    if (!el) return;
    if (el.classList.contains('hidden')) {
      el.classList.remove('hidden');
      el.classList.add('flex');
    } else {
      el.classList.add('hidden');
      el.classList.remove('flex');
    }
  }

  function adminLogout() {
    state.isAuthenticated = false;
    state.isAdmin = false;
    stopRealTimePolling();
    localStorage.removeItem('csl_admin');
    localStorage.removeItem('csl_admin_user');
    updateAdminUI();
    showToast('បានចាកចេញផ្ទាំងអាទិត្យ', 'អ្នឞត្រូវការបញ្ជាក់ផ្ទាំងដើម្បីកែប្រែ។');
  }

  function checkAdminSession() {
    const isAdmin = localStorage.getItem('csl_admin') === 'true';
    if (isAdmin) {
      state.isAuthenticated = true;
      state.isAdmin = true;
      const user = localStorage.getItem('csl_admin_user') || 'admin';
      updateAdminUI();
      showToast('បានបញ្ជាកៈផ្ទាំងអាទិត្យដោយស្រុក!', `សូមស្វាគមន៍ ${user}។`);
    }
    updateAdminUI();
  }

  function updateAdminUI() {
    let adminBadge = document.getElementById('admin-badge');
    if (state.isAdmin) {
      if (!adminBadge) {
        adminBadge = document.createElement('span');
        adminBadge.id = 'admin-badge';
        adminBadge.className = 'px-3 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 animate-pulse';
        adminBadge.innerHTML = '<span>👑</span> <span id="admin-user-display">Admin</span>';
        const headerNav = document.querySelector('header .flex.items-center.justify-between');
        if (headerNav) headerNav.appendChild(adminBadge);
      }
      document.getElementById('admin-user-display').textContent = localStorage.getItem('csl_admin_user') || 'Admin';
    } else if (adminBadge) {
      adminBadge.remove();
    }

    // Edit / Save / Cancel-Edit action buttons in the detail modal:
    // edit button only for admins (save/cancel only shown in edit mode)
    if (DOM.modalEditBtn) {
      if (state.isAdmin) DOM.modalEditBtn.classList.remove('hidden');
      else DOM.modalEditBtn.classList.add('hidden');
    }
    if (DOM.modalSaveBtn) {
      DOM.modalSaveBtn.classList.add('hidden');
    }
    if (DOM.modalCancelEditBtn) {
      DOM.modalCancelEditBtn.classList.add('hidden');
    }

    let adminMenuItem = document.getElementById('nav-admin-panel');
    if (state.isAdmin) {
      if (!adminMenuItem) {
        adminMenuItem = document.createElement('a');
        adminMenuItem.id = 'nav-admin-panel';
        adminMenuItem.href = '#';
        adminMenuItem.className = 'px-3 py-2 rounded-xl text-slate-600 hover:text-amber-600 hover:bg-amber-50/80 transition-all whitespace-nowrap font-semibold';
        adminMenuItem.innerHTML = '<span>⚙️</span> <span>ផ្នែកគ្រប់គ្រង</span>';
        adminMenuItem.addEventListener('click', (e) => {
          e.preventDefault();
          openAdminPanel();
        });
        const navLinks = document.querySelector('nav.hidden.md\\:flex.items-center.gap-1.5');
        if (navLinks) {
          const addBtn = navLinks.querySelector('#btn-open-add-modal');
          if (addBtn) addBtn.parentNode.insertBefore(adminMenuItem, addBtn);
          else navLinks.appendChild(adminMenuItem);
        }
      }
    } else if (adminMenuItem) {
      adminMenuItem.remove();
    }
  }

  function openAdminPanel() {
    if (!state.isAdmin) return;
    let adminPanel = document.getElementById('admin-panel-modal');
    if (!adminPanel) {
      adminPanel = document.createElement('div');
      adminPanel.id = 'admin-panel-modal';
      adminPanel.className = 'hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/75 backdrop-blur-md items-center justify-center p-4';
      adminPanel.innerHTML = `
        <div class="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-y-auto border border-slate-200/90">
          <div class="px-6 py-4 bg-amber-600 text-white rounded-t-3xl flex items-center justify-between">
            <h2 class="text-xl font-bold flex items-center gap-2">⚙️ ផ្នែកគ្រប់គ្រង (Admin Panel)</h2>
            <button onclick="closeAdminPanel()" class="text-white hover:text-amber-100 font-bold text-xl">&times;</button>
          </div>
          <div class="p-6 overflow-y-auto max-h-[70vh]">
            <div class="mb-6">
              <h3 class="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2">📋 ឧបករណ៍កែប្រែ (Pending Edits)</h3>
              <div id="admin-pending-list" class="space-y-3"></div>
            </div>
            <div class="mb-6">
              <h3 class="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2">📜 ប្រវត្តិកែប្រែ (Edit History)</h3>
              <div id="admin-history-list" class="space-y-3"></div>
            </div>
          </div>
          <div class="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between">
            <button onclick="closeAdminPanel()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors">បិទ (Close)</button>
            <button onclick="refreshAdminPanel()" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors">🔄 Refresh</button>
          </div>
        </div>
      `;
      document.body.appendChild(adminPanel);
    }
    adminPanel.classList.remove('hidden');
    adminPanel.classList.add('flex');
    refreshAdminPanel();
  }

  function closeAdminPanel() {
    const panel = document.getElementById('admin-panel-modal');
    if (panel) {
      panel.classList.add('hidden');
      panel.classList.remove('flex');
    }
  }

  async function refreshAdminPanel() {
    if (!state.isAdmin) return;
    const pendingResult = await apiGet('/api/edits/pending');
    const historyResult = await apiGet('/api/edits/history');

    const pendingList = document.getElementById('admin-pending-list');
    const historyList = document.getElementById('admin-history-list');

    if (pendingList && pendingResult.success) {
      pendingList.innerHTML = '';
      if (pendingResult.pendingEdits && pendingResult.pendingEdits.length > 0) {
        pendingResult.pendingEdits.forEach(edit => {
          const item = document.createElement('div');
          item.className = 'p-4 rounded-2xl border border-slate-200 bg-white flex items-center justify-between';
          item.innerHTML = `
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-1">
                <span class="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">${edit.editType}</span>
                <span class="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded">Pending</span>
              </div>
              <p class="text-sm font-semibold text-slate-800 truncate">Sign ID: ${edit.signId}</p>
              <p class="text-xs text-slate-500 truncate">By: ${edit.submittedBy} at ${new Date(edit.submittedAt).toLocaleString()}</p>
              <div class="mt-2 text-xs text-slate-400 font-mono">${JSON.stringify(edit.changes).slice(0, 100)}...</div>
            </div>
            <div class="flex gap-2">
              <button onclick="approveEdit('${edit.id}')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors">✅ Approve</button>
              <button onclick="rejectEdit('${edit.id}')" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors">❌ Reject</button>
            </div>
          `;
          pendingList.appendChild(item);
        });
      } else {
        pendingList.innerHTML = '<p class="text-slate-500 text-sm italic">មិនមានឧបករណ៍កែប្រែដែលរอការការណ៍ទេ។</p>';
      }
    }

    if (historyList && historyResult.success) {
      historyList.innerHTML = '';
      if (historyResult.history && historyResult.history.length > 0) {
        historyResult.history.slice(0, 20).forEach(edit => {
          const statusColor = edit.status === 'approved' ? 'emerald-600' : 'rose-600';
          const statusBg = edit.status === 'approved' ? 'emerald-50' : 'rose-50';
          const item = document.createElement('div');
          item.className = 'p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-xs';
          item.innerHTML = `
            <div class="flex-1 min-w-0">
              <p class="text-sm font-semibold text-slate-800 truncate">${edit.signId}</p>
              <p class="text-xs text-slate-500 truncate">${edit.editType} by ${edit.submittedBy}</p>
              <p class="text-[10px] text-slate-400">${new Date(edit.submittedAt).toLocaleString()}</p>
            </div>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${statusColor} bg-${statusBg}">${edit.status}</span>
          `;
          historyList.appendChild(item);
        });
      } else {
        historyList.innerHTML = '<p class="text-slate-500 text-sm italic">មិនមានប្រវត្តិកែប្រែទេ។</p>';
      }
    }
  }

  window.approveEdit = async function(editId) {
    const result = await apiPost(`/api/edits/approve?id=${editId}`, { reviewedBy: localStorage.getItem('csl_admin_user') || 'admin' });
    if (result.success) {
      showToast('អាចខ្លាំង!', 'ឧបករណ៍កែប្រែត្រូវបានអាចខ្លាំងនឹងទៅកាន់អតិបរមា។');
      refreshAdminPanel();
      state.lastPollTime = null;
      startRealTimePolling();
    } else {
      showToast('មិនអាចខ្លាំង', result.error || 'Unknown error');
    }
  };

  window.rejectEdit = async function(editId) {
    const result = await apiPost(`/api/edits/reject?id=${editId}`, { reviewedBy: localStorage.getItem('csl_admin_user') || 'admin' });
    if (result.success) {
      showToast('បានយកចោល', 'ឧបករណ៍កែប្រែត្រូវបានយកចោលហើយ។');
      refreshAdminPanel();
    } else {
      showToast('មិនអាចយកចោល', result.error || 'Unknown error');
    }
  };

  // DOM Elements Cache
  const DOM = {};

  function initDOMElements() {
    DOM.searchInput = document.getElementById('search-input');
    DOM.searchSuggestions = document.getElementById('search-suggestions');
    DOM.clearSearchBtn = document.getElementById('clear-search-btn');
    DOM.alphabetContainer = document.getElementById('alphabet-filter-container');
    DOM.alphabetHeaderAction = document.getElementById('alphabet-header-action');
    DOM.categoryContainer = document.getElementById('category-filter-container');
    DOM.dictionaryContent = document.getElementById('dictionary-content');
    DOM.wordGrid = document.getElementById('word-grid');
    DOM.wordGridPagination = document.getElementById('word-grid-pagination');
    DOM.resultsCount = document.getElementById('results-count');
    DOM.activeFilterBadges = document.getElementById('active-filter-badges');
    DOM.emptyState = document.getElementById('empty-state');
    DOM.homeWelcomeState = document.getElementById('home-welcome-state');
    DOM.wordGridResultsHeader = document.getElementById('word-grid-results-header');
    DOM.btnShowWordsHome = document.getElementById('btn-show-words-home');
    
    // Modal Elements
    DOM.detailModal = document.getElementById('detail-modal');
    DOM.detailModalContent = document.getElementById('detail-modal-content');
    DOM.modalCloseBtn = document.getElementById('modal-close-btn');
    DOM.modalWordKh = document.getElementById('modal-word-kh');
    DOM.modalWordEn = document.getElementById('modal-word-en');
    DOM.modalPhonetic = document.getElementById('modal-phonetic');
    DOM.modalCategoryBadge = document.getElementById('modal-category-badge');
    DOM.modalLevelBadge = document.getElementById('modal-level-badge');
    DOM.modalFavoriteBtn = document.getElementById('modal-favorite-btn');
    DOM.modalSpeakBtn = document.getElementById('modal-speak-btn');
    DOM.modalShareBtn = document.getElementById('modal-share-btn');
    DOM.modalPrevBtn = document.getElementById('modal-prev-btn');
    DOM.modalNextBtn = document.getElementById('modal-next-btn');
    
    // Modal Edit, Save & Title Edit Elements
    DOM.modalEditBtn = document.getElementById('modal-edit-btn');
    DOM.modalSaveBtn = document.getElementById('modal-save-btn');
    DOM.modalCancelEditBtn = document.getElementById('modal-cancel-edit-btn');
    DOM.modalTitleViewBox = document.getElementById('modal-title-view-box');
    DOM.modalTitleEditBox = document.getElementById('modal-title-edit-box');
    DOM.editWordKh = document.getElementById('edit-word-kh');
    DOM.editWordEn = document.getElementById('edit-word-en');
    DOM.editPhonetic = document.getElementById('edit-phonetic');

    // Sign Gesture Components
    DOM.modalHandshape = document.getElementById('modal-handshape');
    DOM.modalLocation = document.getElementById('modal-location');
    DOM.modalMovement = document.getElementById('modal-movement');
    DOM.modalFacial = document.getElementById('modal-facial');
    DOM.modalDescription = document.getElementById('modal-description');
    DOM.modalExampleKh = document.getElementById('modal-example-kh');
    DOM.modalExampleEn = document.getElementById('modal-example-en');
    DOM.modalRelatedSigns = document.getElementById('modal-related-signs');

    // 3-Column Visual Media Showcase Elements
    // Column 1: Drawing
    DOM.drawingVisualContainer = document.getElementById('drawing-visual-container');
    DOM.drawingMediaTarget = document.getElementById('drawing-media-target');
    DOM.modalDrawingImg = document.getElementById('modal-drawing-img');
    DOM.drawingCaption = document.getElementById('drawing-caption');
    DOM.btnZoomDrawing = document.getElementById('btn-zoom-drawing');
    DOM.btnQuickEditDrawing = document.getElementById('btn-quick-edit-drawing');
    DOM.editPanelDrawing = document.getElementById('edit-panel-drawing');
    DOM.inputDrawingUrl = document.getElementById('input-drawing-url');
    DOM.inputDrawingFile = document.getElementById('input-drawing-file');
    DOM.editHandshape = document.getElementById('edit-handshape');
    DOM.editLocation = document.getElementById('edit-location');
    DOM.editMovement = document.getElementById('edit-movement');
    DOM.editFacial = document.getElementById('edit-facial');

    // Column 2: Video & Animation
    DOM.gestureVisualContainer = document.getElementById('gesture-visual-container');
    DOM.toggleSlowMoBtn = document.getElementById('toggle-slow-mo-btn');
    DOM.slowMoBadge = document.getElementById('slow-mo-badge');
    DOM.replayLoopBtn = document.getElementById('replay-loop-btn');
    DOM.playPauseBtn = document.getElementById('play-pause-btn');
    DOM.speedSelect = document.getElementById('speed-select');
    DOM.toggleCameraBtn = document.getElementById('toggle-camera-btn');
    DOM.cameraContainer = document.getElementById('camera-container');
    DOM.practiceVideo = document.getElementById('practice-video');
    DOM.btnQuickEditVideo = document.getElementById('btn-quick-edit-video');
    DOM.editPanelVideo = document.getElementById('edit-panel-video');
    DOM.inputVideoUrl = document.getElementById('input-video-url');
    DOM.inputVideoFile = document.getElementById('input-video-file');
    DOM.selectGestureType = document.getElementById('select-gesture-type');
    DOM.editDescription = document.getElementById('edit-description');

    // Column 3: Related Picture
    DOM.relatedPictureContainer = document.getElementById('related-picture-container');
    DOM.pictureMediaTarget = document.getElementById('picture-media-target');
    DOM.modalRelatedImg = document.getElementById('modal-related-img');
    DOM.relatedImgCaption = document.getElementById('related-img-caption');
    DOM.btnZoomPicture = document.getElementById('btn-zoom-picture');
    DOM.btnQuickEditPicture = document.getElementById('btn-quick-edit-picture');
    DOM.editPanelPicture = document.getElementById('edit-panel-picture');
    DOM.inputPictureUrl = document.getElementById('input-picture-url');
    DOM.inputPictureFile = document.getElementById('input-picture-file');
    DOM.exampleViewBox = document.getElementById('example-view-box');
    DOM.exampleEditBox = document.getElementById('example-edit-box');
    DOM.editExampleKh = document.getElementById('edit-example-kh');
    DOM.editExampleEn = document.getElementById('edit-example-en');

    // Toast Notification
    DOM.cslToast = document.getElementById('csl-toast');
    DOM.toastTitle = document.getElementById('toast-title');
    DOM.toastMessage = document.getElementById('toast-message');

    // Full-Screen Image Lightbox Modal
    DOM.imageLightboxModal = document.getElementById('image-lightbox-modal');
    DOM.lightboxImg = document.getElementById('lightbox-img');
    DOM.lightboxTitle = document.getElementById('lightbox-title');
    DOM.lightboxCaption = document.getElementById('lightbox-caption');
    DOM.lightboxIcon = document.getElementById('lightbox-icon');
    DOM.lightboxCloseBtn = document.getElementById('lightbox-close-btn');

    // Nav & Modals
    DOM.navLogo = document.getElementById('nav-logo');
    DOM.btnNavHome = document.getElementById('nav-home');
    DOM.btnNavAbout = document.getElementById('nav-about');
    DOM.btnNavPopular = document.getElementById('nav-popular');
    DOM.btnNavHelp = document.getElementById('nav-help');
    DOM.btnNavFavorites = document.getElementById('nav-favorites');
    DOM.favoritesCountBadge = document.getElementById('favorites-count-badge');
    DOM.toggleContrastBtn = document.getElementById('toggle-contrast-btn');
    DOM.btnFontDecrease = document.getElementById('font-size-dec');
    DOM.btnFontIncrease = document.getElementById('font-size-inc');
    DOM.fontFamilyToggle = document.getElementById('font-family-toggle');
    DOM.fontFamilyMenu = document.getElementById('font-family-menu');
    DOM.currentFontName = document.getElementById('current-font-name');

    // Extra Modals
    DOM.aboutModal = document.getElementById('about-modal');
    DOM.helpModal = document.getElementById('help-modal');

    // Add Word & Import Modal
    DOM.btnOpenAddModal = document.getElementById('btn-open-add-modal');
    DOM.addWordModal = document.getElementById('add-word-modal');
    DOM.closeAddModalBtn = document.getElementById('close-add-modal-btn');
    DOM.tabAddSingle = document.getElementById('tab-add-single');
    DOM.tabAddBatch = document.getElementById('tab-add-batch');
    DOM.formAddWord = document.getElementById('form-add-word');
    DOM.panelAddBatch = document.getElementById('panel-add-batch');
    DOM.batchImportTextarea = document.getElementById('batch-import-textarea');
    DOM.btnSubmitBatchImport = document.getElementById('btn-submit-batch-import');
    DOM.btnExportTemplate = document.getElementById('btn-export-template');
  }

  // --- SVG GESTURE GENERATOR ENGINE ---
  // Generates high quality, animated, vector sign illustrations with gesture motion paths
  function generateGestureIllustration(gestureType, wordKh, color = '#1E40AF', isLarge = false) {
    const size = isLarge ? 420 : 200;
    const strokeColor = color;

    // SVG templates by gesture type
    const templates = {
      'salute-wave': `
        <g class="animate-hand-wave" transform-origin="210 320">
          <!-- Body Silhouette -->
          <circle cx="210" cy="130" r="50" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
          <path d="M140 280 Q210 240 280 280 L290 380 L130 380 Z" fill="#CBD5E1"/>
          <!-- Raised Forehead Hand -->
          <path d="M260 120 C270 100 285 95 290 115 C295 130 290 145 270 155 Z" fill="${strokeColor}"/>
          <!-- Open Palm B-Shape -->
          <path d="M265 110 C275 80 300 70 310 90 C320 110 305 135 285 145 Z" fill="#93C5FD"/>
          <path d="M275 75 L285 45 C288 35 298 38 295 48 L285 75" stroke="${strokeColor}" stroke-width="5" stroke-linecap="round"/>
          <path d="M288 75 L302 42 C306 32 316 36 312 46 L298 75" stroke="${strokeColor}" stroke-width="5" stroke-linecap="round"/>
          <path d="M300 78 L318 48 C322 38 332 42 328 52 L310 80" stroke="${strokeColor}" stroke-width="5" stroke-linecap="round"/>
          <path d="M312 85 L330 60 C335 52 344 58 339 67 L320 92" stroke="${strokeColor}" stroke-width="5" stroke-linecap="round"/>
        </g>
        <!-- Motion Waves -->
        <path d="M330 30 Q360 60 340 95" stroke="#F59E0B" stroke-width="4" stroke-linecap="round" fill="none" class="animate-pulse"/>
        <path d="M345 20 Q385 60 360 110" stroke="#F59E0B" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 4" fill="none" class="animate-dash-flow"/>
        <!-- Gesture Direction Arrow -->
        <path d="M290 60 Q340 50 370 70" stroke="${strokeColor}" stroke-width="3" fill="none" marker-end="url(#arrowhead)"/>
      `,
      'chin-forward': `
        <!-- Head Profile -->
        <circle cx="200" cy="140" r="55" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <path d="M140 280 Q200 240 260 280 L270 380 L130 380 Z" fill="#CBD5E1"/>
        <!-- Hand at Chin moving forward -->
        <g class="animate-motion-float">
          <!-- Hand at chin -->
          <ellipse cx="235" cy="185" rx="30" ry="18" fill="#93C5FD" stroke="${strokeColor}" stroke-width="3"/>
          <path d="M245 175 L285 160 C295 156 300 166 290 172 L255 185" fill="${strokeColor}"/>
          <path d="M250 182 L295 172 C305 170 308 180 298 184 L255 192" fill="${strokeColor}"/>
          <path d="M248 190 L290 185 C300 184 302 194 292 197 L252 200" fill="${strokeColor}"/>
        </g>
        <!-- Outward Motion Arrow -->
        <path d="M260 185 Q320 185 360 195" stroke="#F59E0B" stroke-width="4" stroke-linecap="round" fill="none" class="animate-dash-flow"/>
        <polygon points="365,195 350,187 352,203" fill="#F59E0B"/>
        <!-- Heart / Gratitude warmth -->
        <path d="M210 90 C210 75 195 65 180 75 C165 65 150 75 150 90 C150 115 180 135 180 135 C180 135 210 115 210 90 Z" fill="#EF4444" opacity="0.75" class="animate-pulse"/>
      `,
      'sampeah': `
        <!-- Head with bow -->
        <circle cx="210" cy="120" r="48" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <path d="M140 270 Q210 230 280 270 L290 380 L130 380 Z" fill="#CBD5E1"/>
        <!-- Two joined hands (Sampeah) -->
        <g class="animate-pulse-glow" transform="translate(0, 5)">
          <!-- Left and right joined palms -->
          <path d="M190 230 L208 140 C210 132 212 132 214 140 L232 230 Z" fill="#FDE68A" stroke="#D97706" stroke-width="3"/>
          <line x1="211" y1="135" x2="211" y2="235" stroke="#B45309" stroke-width="2" stroke-dasharray="4 2"/>
          <!-- Fingers -->
          <path d="M205 145 L200 170" stroke="#B45309" stroke-width="2"/>
          <path d="M217 145 L222 170" stroke="#B45309" stroke-width="2"/>
        </g>
        <!-- Golden respectful aura -->
        <circle cx="211" cy="180" r="65" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 6" fill="none" class="animate-dash-flow"/>
        <!-- Bow down indicator -->
        <path d="M210 65 L210 40 M200 48 L210 40 L220 48" stroke="${strokeColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      `,
      'chest-circle': `
        <!-- Torso -->
        <circle cx="210" cy="120" r="48" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <path d="M140 260 Q210 230 280 260 L290 380 L130 380 Z" fill="#CBD5E1"/>
        <!-- Heart position -->
        <circle cx="185" cy="235" r="35" fill="#FEE2E2" stroke="#FCA5A5" stroke-width="2"/>
        <!-- Circular rubbing motion arrow -->
        <path d="M185 195 A40 40 0 1 1 155 245" fill="none" stroke="#F59E0B" stroke-width="4" stroke-linecap="round" class="animate-dash-flow"/>
        <polygon points="152,255 148,238 162,245" fill="#F59E0B"/>
        <!-- Fist over heart -->
        <g class="animate-motion-float">
          <circle cx="185" cy="235" r="28" fill="#93C5FD" stroke="${strokeColor}" stroke-width="3"/>
          <path d="M170 220 Q185 210 200 220 M168 232 Q185 222 202 232 M170 244 Q185 235 200 244" stroke="${strokeColor}" stroke-width="2"/>
        </g>
      `,
      'chest-cross': `
        <!-- Torso -->
        <circle cx="210" cy="120" r="48" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <path d="M130 260 Q210 220 290 260 L300 380 L120 380 Z" fill="#CBD5E1"/>
        <!-- Heart in background -->
        <path d="M210 180 C210 150 180 135 160 155 C140 135 110 150 110 180 C110 220 210 260 210 260 C210 260 310 220 310 180 C310 150 280 135 260 155 C240 135 210 150 210 180 Z" fill="#F43F5E" opacity="0.3" class="animate-pulse"/>
        <!-- Crossed Arms -->
        <g class="animate-pulse-glow">
          <path d="M130 290 Q170 240 260 210" stroke="${strokeColor}" stroke-width="28" stroke-linecap="round" fill="none"/>
          <path d="M290 290 Q250 240 160 210" stroke="#3B82F6" stroke-width="24" stroke-linecap="round" fill="none"/>
          <!-- Closed fists on shoulders -->
          <circle cx="260" cy="205" r="18" fill="#FBBF24" stroke="#D97706" stroke-width="3"/>
          <circle cx="160" cy="205" r="18" fill="#FBBF24" stroke="#D97706" stroke-width="3"/>
        </g>
      `,
      'palm-clap': `
        <circle cx="210" cy="110" r="45" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <!-- Left base palm (horizontal book) -->
        <ellipse cx="170" cy="260" rx="55" ry="16" fill="#93C5FD" stroke="${strokeColor}" stroke-width="3"/>
        <!-- Right clapping palm -->
        <g class="animate-motion-float">
          <ellipse cx="220" cy="210" rx="18" ry="48" transform="rotate(-35 220 210)" fill="#60A5FA" stroke="${strokeColor}" stroke-width="3"/>
          <!-- Clap impact bursts -->
          <path d="M170 230 L160 210 M190 230 L195 205 M210 245 L225 235" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
        </g>
        <path d="M250 170 Q210 190 190 235" stroke="#F59E0B" stroke-width="3" stroke-dasharray="4 4" fill="none" class="animate-dash-flow"/>
      `,
      'equals-sign': `
        <!-- Math Grid Background -->
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#F0FDFA" stroke="#99F6E4" stroke-width="2"/>
        <!-- Parallel Fingers Equal Sign -->
        <g class="animate-motion-float">
          <!-- Top Bar -->
          <rect x="110" y="150" width="200" height="24" rx="12" fill="#0D9488"/>
          <!-- Bottom Bar -->
          <rect x="110" y="210" width="200" height="24" rx="12" fill="#0D9488"/>
        </g>
        <!-- Dynamic Side-to-Side Balance Indicator -->
        <path d="M80 192 L340 192" stroke="#14B8A6" stroke-width="2" stroke-dasharray="6 4" class="animate-dash-flow"/>
        <circle cx="210" cy="192" r="8" fill="#F59E0B"/>
        <!-- Hand Gestures forming the bars -->
        <path d="M100 162 L120 162 M100 222 L120 222" stroke="#042F2E" stroke-width="4" stroke-linecap="round"/>
      `,
      'fraction-line': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#F0FDFA" stroke="#99F6E4" stroke-width="2"/>
        <!-- Numerator (Top) -->
        <g class="animate-pulse">
          <circle cx="210" cy="130" r="32" fill="#CCFBF1" stroke="#0D9488" stroke-width="3"/>
          <text x="210" y="142" font-size="34" font-weight="bold" fill="#0F766E" text-anchor="middle" font-family="Inter, sans-serif">1</text>
        </g>
        <!-- Fraction Horizontal Line -->
        <line x1="100" y1="200" x2="320" y2="200" stroke="#0F766E" stroke-width="8" stroke-linecap="round"/>
        <path d="M120 185 L300 185" stroke="#F59E0B" stroke-width="3" stroke-dasharray="6 4" class="animate-dash-flow"/>
        <!-- Denominator (Bottom) -->
        <g class="animate-pulse">
          <circle cx="210" cy="270" r="32" fill="#CCFBF1" stroke="#0D9488" stroke-width="3"/>
          <text x="210" y="282" font-size="34" font-weight="bold" fill="#0F766E" text-anchor="middle" font-family="Inter, sans-serif">2</text>
        </g>
      `,
      'angle-l': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#F0FDFA" stroke="#99F6E4" stroke-width="2"/>
        <!-- 90 Degree Angle Lines -->
        <line x1="120" y1="100" x2="120" y2="280" stroke="#0D9488" stroke-width="12" stroke-linecap="round"/>
        <line x1="120" y1="280" x2="300" y2="280" stroke="#0D9488" stroke-width="12" stroke-linecap="round"/>
        <!-- Right angle square marker -->
        <rect x="120" y="240" width="40" height="40" fill="none" stroke="#F59E0B" stroke-width="4"/>
        <circle cx="140" cy="260" r="4" fill="#F59E0B"/>
        <text x="180" y="220" font-size="28" font-weight="bold" fill="#0F766E" font-family="Inter, sans-serif">90°</text>
      `,
      'percent-slash': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#F0FDFA" stroke="#99F6E4" stroke-width="2"/>
        <!-- Slash -->
        <line x1="280" y1="100" x2="140" y2="300" stroke="#0D9488" stroke-width="12" stroke-linecap="round"/>
        <!-- Top Left Circle -->
        <circle cx="160" cy="140" r="28" fill="#CCFBF1" stroke="#0F766E" stroke-width="6"/>
        <!-- Bottom Right Circle -->
        <circle cx="260" cy="260" r="28" fill="#CCFBF1" stroke="#0F766E" stroke-width="6"/>
        <path d="M280 120 L150 290" stroke="#F59E0B" stroke-width="3" stroke-dasharray="6 4" class="animate-dash-flow"/>
      `,
      'molecule-bond': `
        <!-- Molecule Background -->
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FAF5FF" stroke="#E9D5FF" stroke-width="2"/>
        <!-- Connecting Bonds -->
        <line x1="140" y1="210" x2="210" y2="140" stroke="#A855F7" stroke-width="8" stroke-linecap="round"/>
        <line x1="280" y1="210" x2="210" y2="140" stroke="#A855F7" stroke-width="8" stroke-linecap="round"/>
        <!-- Oxygen (Center) -->
        <g class="animate-pulse">
          <circle cx="210" cy="140" r="38" fill="#7C3AED" stroke="#581C87" stroke-width="4"/>
          <text x="210" y="152" font-size="24" font-weight="bold" fill="#FFFFFF" text-anchor="middle" font-family="Inter">O</text>
        </g>
        <!-- Hydrogen 1 -->
        <g class="animate-motion-float">
          <circle cx="140" cy="220" r="26" fill="#A855F7" stroke="#6B21A8" stroke-width="3"/>
          <text x="140" y="228" font-size="20" font-weight="bold" fill="#FFFFFF" text-anchor="middle" font-family="Inter">H</text>
        </g>
        <!-- Hydrogen 2 -->
        <g class="animate-motion-float" style="animation-delay: -1.5s;">
          <circle cx="280" cy="220" r="26" fill="#A855F7" stroke="#6B21A8" stroke-width="3"/>
          <text x="280" y="228" font-size="20" font-weight="bold" fill="#FFFFFF" text-anchor="middle" font-family="Inter">H</text>
        </g>
        <path d="M120 180 Q210 270 300 180" stroke="#F59E0B" stroke-width="3" stroke-dasharray="4 4" fill="none" class="animate-dash-flow"/>
      `,
      'atom-orbit': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FAF5FF" stroke="#E9D5FF" stroke-width="2"/>
        <!-- Nucleus (Center) -->
        <circle cx="210" cy="210" r="28" fill="#7C3AED" stroke="#4C1D95" stroke-width="4" class="animate-pulse"/>
        <circle cx="204" cy="204" r="6" fill="#FDE047"/>
        <circle cx="216" cy="216" r="6" fill="#F43F5E"/>
        <!-- Orbit Ellipses -->
        <ellipse cx="210" cy="210" rx="90" ry="32" transform="rotate(-30 210 210)" fill="none" stroke="#C084FC" stroke-width="3"/>
        <ellipse cx="210" cy="210" rx="90" ry="32" transform="rotate(30 210 210)" fill="none" stroke="#C084FC" stroke-width="3"/>
        <ellipse cx="210" cy="210" rx="90" ry="32" transform="rotate(90 210 210)" fill="none" stroke="#C084FC" stroke-width="3"/>
        <!-- Moving Electrons -->
        <circle cx="135" cy="165" r="9" fill="#F59E0B" class="animate-ping"/>
        <circle cx="135" cy="165" r="7" fill="#F59E0B"/>
        <circle cx="285" cy="165" r="7" fill="#3B82F6"/>
        <circle cx="210" cy="300" r="7" fill="#10B981"/>
      `,
      'chemical-reaction': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FAF5FF" stroke="#E9D5FF" stroke-width="2"/>
        <!-- Beaker Flask -->
        <path d="M185 100 L185 140 L130 250 C120 270 135 290 160 290 L260 290 C285 290 300 270 290 250 L235 140 L235 100 Z" fill="#F3E8FF" stroke="#7C3AED" stroke-width="5"/>
        <!-- Liquid Level -->
        <path d="M142 240 Q210 230 278 240 L260 290 L160 290 Z" fill="#A855F7" opacity="0.8"/>
        <!-- Bubbles rising -->
        <circle cx="180" cy="220" r="8" fill="#FFFFFF" class="animate-ping"/>
        <circle cx="210" cy="200" r="12" fill="#FFFFFF" opacity="0.9"/>
        <circle cx="240" cy="210" r="9" fill="#FFFFFF" opacity="0.9"/>
        <!-- Reaction Sparkles -->
        <path d="M210 90 L210 65 M190 75 L230 75" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
      `,
      'grid-point': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FAF5FF" stroke="#E9D5FF" stroke-width="2"/>
        <!-- Periodic Grid -->
        <g stroke="#D8B4FE" stroke-width="2" fill="#FFFFFF">
          <rect x="100" y="110" width="45" height="45" rx="6"/>
          <rect x="155" y="110" width="45" height="45" rx="6"/>
          <rect x="210" y="110" width="45" height="45" rx="6" fill="#7C3AED"/>
          <rect x="265" y="110" width="45" height="45" rx="6"/>
          <rect x="100" y="165" width="45" height="45" rx="6"/>
          <rect x="155" y="165" width="45" height="45" rx="6"/>
          <rect x="210" y="165" width="45" height="45" rx="6"/>
          <rect x="265" y="165" width="45" height="45" rx="6"/>
          <rect x="100" y="220" width="45" height="45" rx="6"/>
          <rect x="155" y="220" width="45" height="45" rx="6"/>
          <rect x="210" y="220" width="45" height="45" rx="6"/>
          <rect x="265" y="220" width="45" height="45" rx="6"/>
        </g>
        <circle cx="232" cy="132" r="12" fill="#F59E0B" class="animate-ping"/>
      `,
      'force-push': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFFBEB" stroke="#FDE68A" stroke-width="2"/>
        <!-- Object Being Pushed -->
        <rect x="240" y="150" width="70" height="100" rx="12" fill="#D97706" stroke="#78350F" stroke-width="3"/>
        <!-- Pushing Palm / Force Vector -->
        <g class="animate-motion-float">
          <path d="M120 180 L180 180 C200 180 205 190 205 200 C205 210 200 220 180 220 L120 220 Z" fill="#F59E0B"/>
          <!-- Fingers pressing -->
          <rect x="195" y="160" width="16" height="80" rx="8" fill="#B45309"/>
        </g>
        <!-- Powerful Force Vectors -->
        <line x1="120" y1="200" x2="230" y2="200" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
        <polygon points="238,200 220,190 220,210" fill="#EF4444"/>
        <path d="M150 160 L230 160 M150 240 L230 240" stroke="#F59E0B" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 4" class="animate-dash-flow"/>
      `,
      'gravity-drop': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFFBEB" stroke="#FDE68A" stroke-width="2"/>
        <!-- Ground Level -->
        <line x1="80" y1="290" x2="340" y2="290" stroke="#78350F" stroke-width="6" stroke-linecap="round"/>
        <!-- Falling Apple / Mass -->
        <g class="animate-motion-float" style="animation-duration: 1.5s;">
          <circle cx="210" cy="150" r="34" fill="#EF4444" stroke="#991B1B" stroke-width="3"/>
          <path d="M210 116 Q220 106 216 96" stroke="#15803D" stroke-width="4" fill="none"/>
        </g>
        <!-- Gravity Arrows pointing DOWN -->
        <path d="M210 190 L210 270" stroke="#D97706" stroke-width="6" stroke-linecap="round"/>
        <polygon points="210,282 198,264 222,264" fill="#D97706"/>
        <path d="M160 180 L160 250 M260 180 L260 250" stroke="#F59E0B" stroke-width="3" stroke-dasharray="4 4" class="animate-dash-flow"/>
      `,
      'speed-dart': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFFBEB" stroke="#FDE68A" stroke-width="2"/>
        <!-- Speed Trails -->
        <line x1="80" y1="170" x2="250" y2="170" stroke="#F59E0B" stroke-width="6" stroke-dasharray="12 6" class="animate-dash-flow"/>
        <line x1="110" y1="210" x2="290" y2="210" stroke="#D97706" stroke-width="8" stroke-linecap="round"/>
        <polygon points="310,210 280,195 280,225" fill="#D97706"/>
        <line x1="90" y1="250" x2="260" y2="250" stroke="#F59E0B" stroke-width="5" stroke-dasharray="8 6" class="animate-dash-flow"/>
        <circle cx="210" cy="210" r="16" fill="#FBBF24"/>
      `,
      'energy-burst': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFFBEB" stroke="#FDE68A" stroke-width="2"/>
        <!-- Central Sun/Core -->
        <circle cx="210" cy="210" r="38" fill="#F59E0B" stroke="#B45309" stroke-width="4" class="animate-pulse"/>
        <!-- Energy Burst Spikes -->
        <g stroke="#D97706" stroke-width="5" stroke-linecap="round">
          <line x1="210" y1="150" x2="210" y2="110"/>
          <line x1="210" y1="270" x2="210" y2="310"/>
          <line x1="150" y1="210" x2="110" y2="210"/>
          <line x1="270" y1="210" x2="310" y2="210"/>
          <line x1="168" y1="168" x2="135" y2="135"/>
          <line x1="252" y1="252" x2="285" y2="285"/>
          <line x1="252" y1="168" x2="285" y2="135"/>
          <line x1="168" y1="252" x2="135" y2="285"/>
        </g>
        <circle cx="210" cy="210" r="70" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 4" fill="none" class="animate-dash-flow"/>
      `,
      'cell-split': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="2"/>
        <!-- Cell Division Shape -->
        <g class="animate-pulse">
          <!-- Left Daughter Cell -->
          <circle cx="170" cy="210" r="50" fill="#6EE7B7" stroke="#059669" stroke-width="4"/>
          <circle cx="170" cy="210" r="16" fill="#047857"/>
          <!-- Right Daughter Cell -->
          <circle cx="250" cy="210" r="50" fill="#6EE7B7" stroke="#059669" stroke-width="4"/>
          <circle cx="250" cy="210" r="16" fill="#047857"/>
        </g>
        <!-- Division Arrow -->
        <path d="M140 130 Q210 110 280 130" stroke="#F59E0B" stroke-width="3" stroke-dasharray="4 4" fill="none" class="animate-dash-flow"/>
        <line x1="210" y1="140" x2="210" y2="280" stroke="#047857" stroke-width="3" stroke-dasharray="4 2"/>
      `,
      'dna-helix': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="2"/>
        <!-- Double Helix Wave Lines -->
        <path d="M150 90 Q210 150 270 210 Q210 270 150 330" stroke="#059669" stroke-width="6" fill="none"/>
        <path d="M270 90 Q210 150 150 210 Q210 270 270 330" stroke="#10B981" stroke-width="6" fill="none"/>
        <!-- Base pair rungs -->
        <line x1="165" y1="110" x2="255" y2="110" stroke="#D97706" stroke-width="4"/>
        <line x1="190" y1="150" x2="230" y2="150" stroke="#F59E0B" stroke-width="4"/>
        <line x1="190" y1="210" x2="230" y2="210" stroke="#3B82F6" stroke-width="4"/>
        <line x1="165" y1="250" x2="255" y2="250" stroke="#EF4444" stroke-width="4"/>
        <line x1="180" y1="290" x2="240" y2="290" stroke="#10B981" stroke-width="4"/>
      `,
      'sun-absorb': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="2"/>
        <!-- Sun (Top Left) -->
        <circle cx="120" cy="120" r="28" fill="#F59E0B" stroke="#D97706" stroke-width="3"/>
        <!-- Sunlight Beams beaming to leaf -->
        <line x1="145" y1="140" x2="220" y2="210" stroke="#FBBF24" stroke-width="4" stroke-dasharray="6 4" class="animate-dash-flow"/>
        <line x1="130" y1="155" x2="190" y2="230" stroke="#FBBF24" stroke-width="3" stroke-dasharray="6 4" class="animate-dash-flow"/>
        <!-- Green Leaf absorbing light -->
        <path d="M170 260 C170 200 250 180 280 200 C300 260 220 290 170 260 Z" fill="#10B981" stroke="#047857" stroke-width="4" class="animate-pulse"/>
        <!-- Leaf Vein -->
        <path d="M175 260 Q225 240 280 200" stroke="#065F46" stroke-width="3" fill="none"/>
      `,
      'heart-beat': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FEF2F2" stroke="#FECACA" stroke-width="2"/>
        <!-- Beating Heart -->
        <path d="M210 160 C210 120 170 100 140 125 C110 100 70 120 70 160 C70 215 210 270 210 270 C210 270 350 215 350 160 C350 120 310 100 280 125 C250 100 210 120 210 160 Z" 
              fill="#EF4444" stroke="#B91C1C" stroke-width="4" class="animate-pulse" transform-origin="210 180"/>
        <!-- ECG Pulse Line -->
        <path d="M80 180 L140 180 L160 140 L180 220 L200 160 L220 200 L240 180 L340 180" 
              stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      `,
      'angkor-towers': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFF7ED" stroke="#FED7AA" stroke-width="2"/>
        <!-- Angkor Wat Lotus Towers -->
        <!-- Center Tall Tower -->
        <path d="M190 280 L190 180 Q210 90 210 90 Q210 90 230 180 L230 280 Z" fill="#EA580C" stroke="#9A3412" stroke-width="3"/>
        <circle cx="210" cy="90" r="5" fill="#FDE047"/>
        <!-- Left Tower -->
        <path d="M140 280 L140 200 Q160 120 160 120 Q160 120 180 200 L180 280 Z" fill="#FB923C" stroke="#9A3412" stroke-width="3"/>
        <circle cx="160" cy="120" r="4" fill="#FDE047"/>
        <!-- Right Tower -->
        <path d="M240 280 L240 200 Q260 120 260 120 Q260 120 280 200 L280 280 Z" fill="#FB923C" stroke="#9A3412" stroke-width="3"/>
        <circle cx="260" cy="120" r="4" fill="#FDE047"/>
        <!-- Base Platform -->
        <rect x="110" y="275" width="200" height="15" fill="#7C2D12"/>
        <path d="M120 290 L300 290" stroke="#F59E0B" stroke-width="4"/>
      `,
      'river-wave': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFF7ED" stroke="#FED7AA" stroke-width="2"/>
        <!-- Winding Mekong River -->
        <path d="M90 120 Q180 180 210 140 Q250 90 330 160 Q260 250 200 220 Q130 190 90 280" 
              stroke="#0284C7" stroke-width="26" fill="none" stroke-linecap="round"/>
        <path d="M90 120 Q180 180 210 140 Q250 90 330 160 Q260 250 200 220 Q130 190 90 280" 
              stroke="#38BDF8" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="16 8" class="animate-dash-flow"/>
      `,
      'unfold-map': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFF7ED" stroke="#FED7AA" stroke-width="2"/>
        <!-- Folded/Unfolded Map Sheets -->
        <polygon points="100,120 160,100 220,120 280,100 280,260 220,280 160,260 100,280" fill="#FFEDD5" stroke="#EA580C" stroke-width="4"/>
        <line x1="160" y1="100" x2="160" y2="260" stroke="#C2410C" stroke-width="2" stroke-dasharray="4 2"/>
        <line x1="220" y1="120" x2="220" y2="280" stroke="#C2410C" stroke-width="2" stroke-dasharray="4 2"/>
        <!-- Compass Star -->
        <circle cx="190" cy="180" r="24" fill="#FFFFFF" stroke="#EA580C" stroke-width="2"/>
        <path d="M190 162 L195 175 L208 180 L195 185 L190 198 L185 185 L172 180 L185 175 Z" fill="#EA580C"/>
      `,
      'bloom-up': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#FFF7ED" stroke="#FED7AA" stroke-width="2"/>
        <!-- Blooming Lotus / Culture -->
        <g class="animate-pulse-glow" transform="translate(0, 10)">
          <path d="M210 240 Q160 170 210 120 Q260 170 210 240 Z" fill="#FB923C"/>
          <path d="M210 240 Q130 200 150 140 Q190 180 210 240 Z" fill="#F97316"/>
          <path d="M210 240 Q290 200 270 140 Q230 180 210 240 Z" fill="#F97316"/>
        </g>
        <!-- Rising growth arrows -->
        <path d="M210 100 L210 60 M195 75 L210 60 L225 75" stroke="#EA580C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      `,
      'keyboard-type': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="2"/>
        <!-- Modern Laptop / Keyboard Base -->
        <rect x="100" y="190" width="220" height="90" rx="12" fill="#312E81" stroke="#1E1B4B" stroke-width="3"/>
        <!-- Keys Grid -->
        <g fill="#4338CA">
          <rect x="115" y="202" width="22" height="14" rx="3"/>
          <rect x="142" y="202" width="22" height="14" rx="3"/>
          <rect x="169" y="202" width="22" height="14" rx="3"/>
          <rect x="196" y="202" width="22" height="14" rx="3"/>
          <rect x="223" y="202" width="22" height="14" rx="3"/>
          <rect x="250" y="202" width="22" height="14" rx="3"/>
          <rect x="277" y="202" width="22" height="14" rx="3"/>

          <rect x="120" y="222" width="22" height="14" rx="3"/>
          <rect x="147" y="222" width="22" height="14" rx="3"/>
          <rect x="174" y="222" width="22" height="14" rx="3"/>
          <rect x="201" y="222" width="22" height="14" rx="3"/>
          <rect x="228" y="222" width="22" height="14" rx="3"/>
          <rect x="255" y="222" width="22" height="14" rx="3"/>
          
          <rect x="140" y="244" width="130" height="14" rx="4" fill="#6366F1"/>
        </g>
        <!-- Floating Active Typing Hands -->
        <g class="animate-motion-float">
          <!-- Left hand -->
          <ellipse cx="160" cy="170" rx="32" ry="14" fill="#93C5FD" stroke="#1E40AF" stroke-width="3"/>
          <!-- Right hand -->
          <ellipse cx="260" cy="170" rx="32" ry="14" fill="#93C5FD" stroke="#1E40AF" stroke-width="3"/>
        </g>
      `,
      'network-mesh': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="2"/>
        <!-- Interconnected Nodes -->
        <g stroke="#818CF8" stroke-width="3" stroke-dasharray="6 4" class="animate-dash-flow">
          <line x1="130" y1="130" x2="210" y2="210"/>
          <line x1="290" y1="130" x2="210" y2="210"/>
          <line x1="130" y1="280" x2="210" y2="210"/>
          <line x1="290" y1="280" x2="210" y2="210"/>
          <line x1="130" y1="130" x2="290" y2="130"/>
        </g>
        <!-- Center Hub Node -->
        <circle cx="210" cy="210" r="28" fill="#4F46E5" stroke="#312E81" stroke-width="4" class="animate-pulse"/>
        <!-- Outer Nodes -->
        <circle cx="130" cy="130" r="18" fill="#6366F1"/>
        <circle cx="290" cy="130" r="18" fill="#6366F1"/>
        <circle cx="130" cy="280" r="18" fill="#6366F1"/>
        <circle cx="290" cy="280" r="18" fill="#6366F1"/>
        <circle cx="210" cy="210" r="8" fill="#FDE047"/>
      `,
      'data-rows': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="2"/>
        <!-- Database Stack Cylinder -->
        <g fill="#C7D2FE" stroke="#4F46E5" stroke-width="3">
          <path d="M120 130 C120 110 300 110 300 130 L300 170 C300 190 120 190 120 170 Z"/>
          <path d="M120 180 C120 160 300 160 300 180 L300 220 C300 240 120 240 120 220 Z"/>
          <path d="M120 230 C120 210 300 210 300 230 L300 270 C300 290 120 290 120 270 Z"/>
          <ellipse cx="210" cy="130" rx="90" ry="20" fill="#E0E7FF"/>
        </g>
        <!-- Data stream light -->
        <circle cx="210" cy="180" r="6" fill="#F59E0B" class="animate-ping"/>
      `,
      'ai-brain-circuit': `
        <rect x="70" y="70" width="280" height="280" rx="24" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="2"/>
        <!-- Glowing Brain Core -->
        <path d="M210 130 C170 130 140 160 140 195 C140 230 165 255 190 260 L190 275 L230 275 L230 260 C255 255 280 230 280 195 C280 160 250 130 210 130 Z" 
              fill="#4338CA" stroke="#312E81" stroke-width="4" class="animate-pulse"/>
        <!-- Neural Synapses -->
        <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
          <line x1="170" y1="165" x2="195" y2="185"/>
          <line x1="250" y1="165" x2="225" y2="185"/>
          <line x1="175" y1="220" x2="210" y2="200"/>
          <line x1="245" y1="220" x2="210" y2="200"/>
        </g>
        <circle cx="170" cy="165" r="5" fill="#FDE047"/>
        <circle cx="250" cy="165" r="5" fill="#FDE047"/>
        <circle cx="210" cy="200" r="8" fill="#F43F5E"/>
        <!-- Digital Circuit Rays -->
        <path d="M140 195 L95 195 M280 195 L325 195 M210 130 L210 90" stroke="#06B6D4" stroke-width="3" stroke-dasharray="4 2" class="animate-dash-flow"/>
      `
    };

    const innerSvg = templates[gestureType] || templates['salute-wave'];

    return `
      <svg viewBox="0 0 420 420" width="100%" height="100%" class="w-full h-full object-contain select-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="${strokeColor}"/>
          </marker>
        </defs>
        ${innerSvg}
      </svg>
    `;
  }

  // --- RENDER FUNCTIONS ---

  // Modern High-Fidelity SVG Icons for KPI Categories (Clean, Bold, Simple & Easy to See)
  function getCategorySvgIcon(catId, cls = 'w-6 h-6') {
    switch (catId) {
      case 'all':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C12.4 7.2 16.8 11.6 22 12C16.8 12.4 12.4 16.8 12 22C11.6 16.8 7.2 12.4 2 12C7.2 11.6 11.6 7.2 12 2Z"/>
            <circle cx="19.5" cy="4.5" r="2"/>
            <circle cx="4.5" cy="19.5" r="1.5" opacity="0.8"/>
          </svg>
        `;
      case 'daily':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18 10.5V6a2 2 0 0 0-4 0v4h-1V3.5a2 2 0 0 0-4 0v6.5h-1V5.5a2 2 0 0 0-4 0V15c0 4.4 3.6 8 8 8h1.5c4.1 0 7.5-3.4 7.5-7.5V10.5h-1Z"/>
          </svg>
        `;
      case 'math':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="currentColor">
            <path d="M4 7a1.2 1.2 0 0 1 1.2-1.2h4.6a1.2 1.2 0 1 1 0 2.4H5.2A1.2 1.2 0 0 1 4 7Z"/>
            <path d="M7.5 3.5a1.2 1.2 0 0 1 1.2 1.2v4.6a1.2 1.2 0 1 1-2.4 0V4.7a1.2 1.2 0 0 1 1.2-1.2Z"/>
            <path d="M14 7a1.2 1.2 0 0 1 1.2-1.2h4.6a1.2 1.2 0 1 1 0 2.4h-4.6A1.2 1.2 0 0 1 14 7Z"/>
            <path d="M5.2 14.8a1.2 1.2 0 0 1 1.7 0L7.5 15.4l0.6-0.6a1.2 1.2 0 1 1 1.7 1.7L9.2 17.1l0.6 0.6a1.2 1.2 0 0 1-1.7 1.7L7.5 18.8l-0.6 0.6a1.2 1.2 0 0 1-1.7-1.7l0.6-0.6-0.6-0.6a1.2 1.2 0 0 1 0-1.7Z"/>
            <path d="M14 15.5a1.2 1.2 0 0 1 1.2-1.2h4.6a1.2 1.2 0 1 1 0 2.4h-4.6a1.2 1.2 0 0 1-1.2-1.2Z"/>
            <path d="M14 18.7a1.2 1.2 0 0 1 1.2-1.2h4.6a1.2 1.2 0 1 1 0 2.4h-4.6a1.2 1.2 0 0 1-1.2-1.2Z"/>
          </svg>
        `;
      case 'chemistry':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 2v6L4.5 18a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 8V2" fill="currentColor" fill-opacity="0.35"/>
            <line x1="8.5" y1="2" x2="15.5" y2="2" stroke-width="2.8"/>
            <circle cx="12" cy="16.5" r="1.5" fill="currentColor" stroke="none"/>
          </svg>
        `;
      case 'physics':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>
            <ellipse cx="12" cy="12" rx="4.5" ry="9.5" transform="rotate(45 12 12)"/>
            <ellipse cx="12" cy="12" rx="4.5" ry="9.5" transform="rotate(-45 12 12)"/>
            <circle cx="18.5" cy="5.5" r="1.5" fill="currentColor" stroke="none"/>
            <circle cx="5.5" cy="5.5" r="1.5" fill="currentColor" stroke="none"/>
          </svg>
        `;
      case 'biology':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 20A7 7 0 0 1 4 13a7 7 0 0 1 12-4.9l.6.6c3.8 3.8 3.4 9.3 3.4 9.3s-5.5.4-9.3-3.4l-.6-.6" fill="currentColor" fill-opacity="0.35"/>
            <path d="M2 21c0-3 1.85-5.36 5.08-6"/>
            <path d="M8 16l4-4"/>
          </svg>
        `;
      case 'geohist':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9.5" fill="currentColor" fill-opacity="0.3"/>
            <line x1="2.5" y1="12" x2="21.5" y2="12" stroke-width="2.5"/>
            <ellipse cx="12" cy="12" rx="4.8" ry="9.5" stroke-width="2.2"/>
          </svg>
        `;
      case 'tech':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="12" rx="2" fill="currentColor" fill-opacity="0.3"/>
            <path d="M8 9l-2 2 2 2" stroke-width="2.2"/>
            <path d="M16 9l2 2-2 2" stroke-width="2.2"/>
            <line x1="13" y1="8" x2="11" y2="14" stroke-width="2"/>
            <path d="M2 19h20" stroke-width="2.6"/>
          </svg>
        `;
      case 'country':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" fill="currentColor" fill-opacity="0.3"/>
            <line x1="4" y1="22" x2="4" y2="15" stroke-width="2.5"/>
          </svg>
        `;
      case 'province':
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" fill="currentColor" fill-opacity="0.3"/>
            <circle cx="12" cy="10" r="3" fill="currentColor" fill-opacity="0.6"/>
          </svg>
        `;
      default:
        return `
          <svg class="${cls}" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C12.4 7.2 16.8 11.6 22 12C16.8 12.4 12.4 16.8 12 22C11.6 16.8 7.2 12.4 2 12C7.2 11.6 11.6 7.2 12 2Z"/>
          </svg>
        `;
    }
  }

  // Modern Color Palettes & Background Gradients for KPI Cards
  const CATEGORY_STYLES = {
    all: {
      bgUnselected: 'bg-gradient-to-br from-indigo-50/90 via-white to-blue-50/70',
      borderUnselected: 'border-indigo-200/90 hover:border-indigo-400',
      hoverShadow: 'hover:shadow-indigo-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-indigo-500/30 shadow-md ring-2 ring-indigo-200/50',
      countBadgeUnselected: 'bg-indigo-100/90 text-indigo-700 border border-indigo-200/80',
      progressBar: 'bg-gradient-to-r from-indigo-500 to-blue-500',
      ambientGlow: 'bg-indigo-400/20 group-hover:bg-indigo-400/30',
      textCount: 'text-indigo-950 group-hover:text-indigo-600',
      actionText: 'text-indigo-600 group-hover:text-indigo-700',
      bgSelected: 'bg-gradient-to-br from-indigo-600 via-blue-600 to-blue-800 text-white shadow-xl shadow-indigo-600/30 ring-2 ring-indigo-400/50'
    },
    daily: {
      bgUnselected: 'bg-gradient-to-br from-blue-50/90 via-white to-sky-50/70',
      borderUnselected: 'border-blue-200/90 hover:border-blue-400',
      hoverShadow: 'hover:shadow-blue-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-blue-500/30 shadow-md ring-2 ring-blue-200/50',
      countBadgeUnselected: 'bg-blue-100/90 text-blue-700 border border-blue-200/80',
      progressBar: 'bg-gradient-to-r from-blue-600 to-sky-500',
      ambientGlow: 'bg-blue-400/20 group-hover:bg-blue-400/30',
      textCount: 'text-blue-950 group-hover:text-blue-600',
      actionText: 'text-blue-600 group-hover:text-blue-700',
      bgSelected: 'bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white shadow-xl shadow-blue-600/30 ring-2 ring-blue-400/50'
    },
    math: {
      bgUnselected: 'bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/70',
      borderUnselected: 'border-teal-200/90 hover:border-teal-400',
      hoverShadow: 'hover:shadow-teal-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-teal-500/30 shadow-md ring-2 ring-teal-200/50',
      countBadgeUnselected: 'bg-teal-100/90 text-teal-800 border border-teal-200/80',
      progressBar: 'bg-gradient-to-r from-teal-600 to-emerald-500',
      ambientGlow: 'bg-teal-400/20 group-hover:bg-teal-400/30',
      textCount: 'text-teal-950 group-hover:text-teal-600',
      actionText: 'text-teal-600 group-hover:text-teal-700',
      bgSelected: 'bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-700 text-white shadow-xl shadow-teal-600/30 ring-2 ring-teal-400/50'
    },
    chemistry: {
      bgUnselected: 'bg-gradient-to-br from-purple-50/90 via-white to-fuchsia-50/70',
      borderUnselected: 'border-purple-200/90 hover:border-purple-400',
      hoverShadow: 'hover:shadow-purple-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-purple-600 to-violet-500 text-white shadow-purple-500/30 shadow-md ring-2 ring-purple-200/50',
      countBadgeUnselected: 'bg-purple-100/90 text-purple-800 border border-purple-200/80',
      progressBar: 'bg-gradient-to-r from-purple-600 to-fuchsia-500',
      ambientGlow: 'bg-purple-400/20 group-hover:bg-purple-400/30',
      textCount: 'text-purple-950 group-hover:text-purple-600',
      actionText: 'text-purple-600 group-hover:text-purple-700',
      bgSelected: 'bg-gradient-to-br from-purple-600 via-purple-700 to-violet-800 text-white shadow-xl shadow-purple-600/30 ring-2 ring-purple-400/50'
    },
    physics: {
      bgUnselected: 'bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70',
      borderUnselected: 'border-amber-200/90 hover:border-amber-400',
      hoverShadow: 'hover:shadow-amber-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/30 shadow-md ring-2 ring-amber-200/50',
      countBadgeUnselected: 'bg-amber-100/90 text-amber-800 border border-amber-200/80',
      progressBar: 'bg-gradient-to-r from-amber-500 to-orange-500',
      ambientGlow: 'bg-amber-400/20 group-hover:bg-amber-400/30',
      textCount: 'text-amber-950 group-hover:text-amber-600',
      actionText: 'text-amber-600 group-hover:text-amber-700',
      bgSelected: 'bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white shadow-xl shadow-amber-500/30 ring-2 ring-amber-300/50'
    },
    biology: {
      bgUnselected: 'bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/70',
      borderUnselected: 'border-emerald-200/90 hover:border-emerald-400',
      hoverShadow: 'hover:shadow-emerald-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-emerald-500/30 shadow-md ring-2 ring-emerald-200/50',
      countBadgeUnselected: 'bg-emerald-100/90 text-emerald-800 border border-emerald-200/80',
      progressBar: 'bg-gradient-to-r from-emerald-600 to-teal-500',
      ambientGlow: 'bg-emerald-400/20 group-hover:bg-emerald-400/30',
      textCount: 'text-emerald-950 group-hover:text-emerald-600',
      actionText: 'text-emerald-600 group-hover:text-emerald-700',
      bgSelected: 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-green-700 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-400/50'
    },
    geohist: {
      bgUnselected: 'bg-gradient-to-br from-rose-50/90 via-white to-red-50/70',
      borderUnselected: 'border-rose-200/90 hover:border-rose-400',
      hoverShadow: 'hover:shadow-rose-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-rose-600 to-red-500 text-white shadow-rose-500/30 shadow-md ring-2 ring-rose-200/50',
      countBadgeUnselected: 'bg-rose-100/90 text-rose-800 border border-rose-200/80',
      progressBar: 'bg-gradient-to-r from-rose-600 to-red-500',
      ambientGlow: 'bg-rose-400/20 group-hover:bg-rose-400/30',
      textCount: 'text-rose-950 group-hover:text-rose-600',
      actionText: 'text-rose-600 group-hover:text-rose-700',
      bgSelected: 'bg-gradient-to-br from-rose-600 via-rose-700 to-red-700 text-white shadow-xl shadow-rose-600/30 ring-2 ring-rose-400/50'
    },
    tech: {
      bgUnselected: 'bg-gradient-to-br from-cyan-50/90 via-white to-blue-50/70',
      borderUnselected: 'border-cyan-200/90 hover:border-cyan-400',
      hoverShadow: 'hover:shadow-cyan-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-cyan-600 to-blue-600 text-white shadow-cyan-500/30 shadow-md ring-2 ring-cyan-200/50',
      countBadgeUnselected: 'bg-cyan-100/90 text-cyan-800 border border-cyan-200/80',
      progressBar: 'bg-gradient-to-r from-cyan-600 to-blue-600',
      ambientGlow: 'bg-cyan-400/20 group-hover:bg-cyan-400/30',
      textCount: 'text-cyan-950 group-hover:text-cyan-600',
      actionText: 'text-cyan-600 group-hover:text-cyan-700',
      bgSelected: 'bg-gradient-to-br from-cyan-600 via-sky-600 to-blue-700 text-white shadow-xl shadow-cyan-600/30 ring-2 ring-cyan-400/50'
    },
    country: {
      bgUnselected: 'bg-gradient-to-br from-sky-50/90 via-white to-blue-50/70',
      borderUnselected: 'border-sky-200/90 hover:border-sky-400',
      hoverShadow: 'hover:shadow-sky-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-sky-600 to-blue-600 text-white shadow-sky-500/30 shadow-md ring-2 ring-sky-200/50',
      countBadgeUnselected: 'bg-sky-100/90 text-sky-800 border border-sky-200/80',
      progressBar: 'bg-gradient-to-r from-sky-600 to-blue-600',
      ambientGlow: 'bg-sky-400/20 group-hover:bg-sky-400/30',
      textCount: 'text-sky-950 group-hover:text-sky-600',
      actionText: 'text-sky-600 group-hover:text-sky-700',
      bgSelected: 'bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-700 text-white shadow-xl shadow-sky-600/30 ring-2 ring-sky-400/50'
    },
    province: {
      bgUnselected: 'bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70',
      borderUnselected: 'border-amber-200/90 hover:border-amber-400',
      hoverShadow: 'hover:shadow-amber-500/15',
      iconBoxUnselected: 'bg-gradient-to-br from-amber-600 to-orange-600 text-white shadow-amber-500/30 shadow-md ring-2 ring-amber-200/50',
      countBadgeUnselected: 'bg-amber-100/90 text-amber-800 border border-amber-200/80',
      progressBar: 'bg-gradient-to-r from-amber-600 to-orange-600',
      ambientGlow: 'bg-amber-400/20 group-hover:bg-amber-400/30',
      textCount: 'text-amber-950 group-hover:text-amber-600',
      actionText: 'text-amber-600 group-hover:text-amber-700',
      bgSelected: 'bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 text-white shadow-xl shadow-amber-600/30 ring-2 ring-amber-400/50'
    }
  };

  // Render Category Filter Tabs/Cards with Beautiful Backgrounds & Modern Icons
  function renderCategories() {
    if (!DOM.categoryContainer) return;

    const totalWords = CSL_DICTIONARY.length;

    DOM.categoryContainer.innerHTML = CSL_CATEGORIES.map(cat => {
      const isSelected = state.selectedCategory === cat.id;
      const count = cat.id === 'all' 
        ? totalWords 
        : CSL_DICTIONARY.filter(w => w.category === cat.id).length;
      
      const pct = totalWords > 0 ? Math.round((count / totalWords) * 100) : 0;
      const style = CATEGORY_STYLES[cat.id] || CATEGORY_STYLES.all;
      const svgIcon = getCategorySvgIcon(cat.id, 'w-6.5 h-6.5 sm:w-7 sm:h-7 drop-shadow-xs');

      return `
        <button type="button" 
                data-category-id="${cat.id}"
                class="category-kpi-card group relative p-4 sm:p-5 rounded-3xl border transition-all duration-300 text-left flex flex-col justify-between overflow-hidden cursor-pointer select-none ${
                  isSelected 
                    ? style.bgSelected 
                    : `${style.bgUnselected} ${style.borderUnselected} ${style.hoverShadow} shadow-sm hover:-translate-y-1.5 hover:shadow-xl`
                }">

          <!-- Ambient Top-Right Glow -->
          <div class="absolute -top-8 -right-8 w-28 h-28 rounded-full ${isSelected ? 'bg-white/15' : style.ambientGlow} blur-2xl pointer-events-none transition-all duration-500"></div>

          <!-- Top Section: Icon Box + KPI Badge Pill -->
          <div class="flex items-center justify-between gap-2 mb-3.5 z-10 w-full">
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:rotate-2 shadow-md ${
              isSelected 
                ? 'bg-white/20 backdrop-blur-md text-white ring-2 ring-white/40 shadow-lg' 
                : `${style.iconBoxUnselected}`
            }">
              ${svgIcon}
            </div>

            <div class="flex items-center gap-1">
              ${isSelected ? `
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-white text-slate-900 shadow-md">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> សកម្ម
                </span>
              ` : `
                <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${style.countBadgeUnselected} shadow-2xs group-hover:scale-105 transition-all">
                  <span>${count}</span>
                  <span class="text-[10px] font-normal opacity-85">ពាក្យ</span>
                </span>
              `}
            </div>
          </div>

          <!-- Middle Section: Prominent KPI Count & Discipline Titles -->
          <div class="z-10 w-full mb-3.5">
            <div class="flex items-baseline gap-2">
              <span class="text-2xl sm:text-3xl font-black tracking-tight ${isSelected ? 'text-white' : style.textCount}">
                ${count}
              </span>
              <span class="text-[11px] font-semibold ${isSelected ? 'text-white/80' : 'text-slate-400'}">
                សញ្ញា
              </span>
              ${cat.id !== 'all' ? `
                <span class="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-white/80 text-slate-600 border border-slate-200/80 shadow-2xs'
                }">
                  ${pct}%
                </span>
              ` : ''}
            </div>

            <h4 class="font-bold text-sm sm:text-base leading-snug mt-1.5 line-clamp-1 ${isSelected ? 'text-white' : 'text-slate-800'}">
              ${cat.name}
            </h4>
            <p class="text-[11px] sm:text-xs mt-0.5 line-clamp-1 ${isSelected ? 'text-white/80' : 'text-slate-400'}">
              ${cat.nameEn}
            </p>
          </div>

          <!-- Bottom Section: Mini Progress & Educational Micro Tag -->
          <div class="z-10 w-full pt-2.5 border-t ${
            isSelected ? 'border-white/20' : 'border-slate-200/80'
          }">
            <!-- Progress Bar -->
            <div class="w-full h-1.5 rounded-full ${isSelected ? 'bg-white/25' : 'bg-slate-200/60'} overflow-hidden mb-2">
              <div class="h-full rounded-full transition-all duration-500 ${
                isSelected ? 'bg-white' : style.progressBar
              }" style="width: ${cat.id === 'all' ? '100%' : `${pct}%`}"></div>
            </div>

            <div class="flex items-center justify-between text-[10px] ${
              isSelected ? 'text-white/90' : 'text-slate-500'
            }">
              <span class="font-medium truncate mr-1">${cat.statSubtitle || 'វចនានុក្រម CSL'}</span>
              <span class="font-bold flex items-center gap-0.5 shrink-0 ${isSelected ? 'text-white' : style.actionText}">
                ${isSelected ? '✓ ជ្រើសរើស' : 'មើលពាក្យ →'}
              </span>
            </div>
          </div>

        </button>
      `;
    }).join('');

    // Attach click events
    DOM.categoryContainer.querySelectorAll('.category-kpi-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const catId = btn.getAttribute('data-category-id');
        setCategory(catId);
      });
    });
  }

  // Render Khmer Alphabet Filter Bar (ក - អ)
  function renderAlphabetBar() {
    if (!DOM.alphabetContainer) return;

    // Count words for each consonant
    const consonantCounts = {};
    CSL_KHMER_CONSONANTS.forEach(c => consonantCounts[c] = 0);
    CSL_DICTIONARY.forEach(w => {
      if (consonantCounts[w.consonant] !== undefined) {
        consonantCounts[w.consonant]++;
      }
    });

    const isAllSelected = state.selectedConsonant === 'all';
    const totalWords = CSL_DICTIONARY.length;

    // Helper to generate button HTML for a consonant
    const renderConsonantBtn = (c) => {
      const isSelected = state.selectedConsonant === c;
      const count = consonantCounts[c] || 0;
      const hasWords = count > 0;

      return `
        <button type="button" 
                data-consonant="${c}"
                class="consonant-btn group relative flex-1 min-w-[32px] sm:min-w-[38px] max-w-[56px] h-12 sm:h-13 rounded-xl sm:rounded-2xl transition-all duration-200 flex flex-col items-center justify-center cursor-pointer select-none ${
                  isSelected 
                    ? 'active bg-gradient-to-b from-blue-600 via-indigo-600 to-indigo-700 text-white shadow-md shadow-blue-500/30 ring-2 ring-blue-400 scale-105 z-10' 
                    : hasWords 
                      ? 'bg-white hover:bg-blue-50/90 text-slate-800 hover:text-blue-600 border border-slate-200/90 hover:border-blue-300 shadow-2xs hover:shadow-xs hover:-translate-y-0.5' 
                      : 'bg-slate-50/50 text-slate-300 border border-slate-100 hover:bg-slate-100/60 hover:text-slate-400'
                }"
                title="${c} (${count} ពាក្យ)">
          <span class="font-khmer font-bold text-sm sm:text-base leading-tight ${isSelected ? 'text-white' : hasWords ? 'text-slate-800 group-hover:text-blue-600' : 'text-slate-300'}">${c}</span>
          ${hasWords ? `
            <span class="text-[9px] sm:text-[10px] font-sans font-bold leading-none px-1.5 py-0.5 rounded-md mt-0.5 transition-colors ${
              isSelected 
                ? 'bg-amber-400 text-slate-900 shadow-xs' 
                : 'bg-blue-50 text-blue-600 group-hover:bg-blue-100 group-hover:text-blue-700'
            }">
              ${count}
            </span>
          ` : `
            <span class="text-[9px] text-slate-200 leading-none mt-0.5">-</span>
          `}
        </button>
      `;
    };

    // Row 1: 17 consonants (ក ដល់ ថ)
    const row1Consonants = CSL_KHMER_CONSONANTS.slice(0, 17);
    // Row 2: 16 consonants (ទ ដល់ អ)
    const row2Consonants = CSL_KHMER_CONSONANTS.slice(17);

    const row1Html = row1Consonants.map(renderConsonantBtn).join('');
    const row2Html = row2Consonants.map(renderConsonantBtn).join('');

    // Render Single-row Action / Active Filter Indicator in the Header
    if (DOM.alphabetHeaderAction) {
      DOM.alphabetHeaderAction.innerHTML = `
        <button type="button" 
                data-consonant="all"
                class="consonant-btn group relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer select-none ${
                  isAllSelected 
                    ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/80 hover:shadow-lg' 
                    : 'bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border border-slate-200/90 hover:border-blue-300 shadow-2xs hover:shadow-xs'
                }">
          <span class="w-2 h-2 rounded-full ${isAllSelected ? 'bg-amber-300 animate-pulse' : 'bg-blue-600'}"></span>
          <span>បង្ហាញសញ្ញាទាំងអស់ (${totalWords} ពាក្យ)</span>
        </button>
        ${!isAllSelected ? `
          <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold border border-blue-200/80 shadow-2xs text-xs">
            <span>កំពុងត្រង៖</span>
            <span class="text-sm font-black text-blue-900 bg-white px-2 py-0.5 rounded-lg border border-blue-200 shadow-2xs">${state.selectedConsonant}</span>
            <span class="text-[11px] font-sans font-semibold text-blue-600">(${consonantCounts[state.selectedConsonant] || 0} ពាក្យ)</span>
          </div>
        ` : ''}
      `;

      DOM.alphabetHeaderAction.querySelectorAll('.consonant-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          setConsonant('all');
        });
      });
    }

    let html = `
      <!-- Consonants in Exactly 2 Symmetrical Rows -->
      <div class="flex flex-col gap-2 w-full overflow-x-auto no-scrollbar pb-1">
        <!-- Row 1: 17 Consonants (ក - ថ) -->
        <div class="flex items-center justify-between sm:justify-center gap-1.5 sm:gap-2 w-full min-w-[580px]">
          ${row1Html}
        </div>
        <!-- Row 2: 16 Consonants (ទ - អ) -->
        <div class="flex items-center justify-between sm:justify-center gap-1.5 sm:gap-2 w-full min-w-[580px] max-w-[94.5%] mx-auto">
          ${row2Html}
        </div>
      </div>
    `;

    DOM.alphabetContainer.innerHTML = html;

    DOM.alphabetContainer.querySelectorAll('.consonant-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cons = btn.getAttribute('data-consonant');
        setConsonant(cons);
      });
    });
  }

  // Filter Dictionary Items based on current state
  function getFilteredWords() {
    return CSL_DICTIONARY.filter(item => {
      if (!item || !item.wordKh) return false;

      // Category filter
      if (state.selectedCategory !== 'all' && item.category !== state.selectedCategory) {
        return false;
      }

      // Consonant filter
      if (state.selectedConsonant !== 'all') {
        const itemCons = item.consonant || item.wordKh.charAt(0);
        if (itemCons !== state.selectedConsonant) {
          return false;
        }
      }

      // Popular only
      if (state.filterPopularOnly && !item.popular) {
        return false;
      }

      // Favorites only
      if (state.filterFavoritesOnly && !state.favorites.includes(item.id)) {
        return false;
      }

      // Search Query filter
      if (state.searchQuery && state.searchQuery.trim() !== '') {
        const q = state.searchQuery.toLowerCase().trim();
        const matchKh = String(item.wordKh || '').toLowerCase().includes(q);
        const matchEn = String(item.wordEn || '').toLowerCase().includes(q);
        const matchPhonetic = String(item.phonetic || '').toLowerCase().includes(q);
        const matchTags = Array.isArray(item.tags) && item.tags.some(tag => String(tag || '').toLowerCase().includes(q));
        const matchDesc = String(item.description || '').toLowerCase().includes(q);

        if (!matchKh && !matchEn && !matchPhonetic && !matchTags && !matchDesc) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * Build the pagination footer HTML for the word grid.
   * Shows prev/next buttons and one numbered button per page.
   */
  function buildWordGridPaginationHtml(totalPages, currentPage) {

    let html = '';

    // Prev button (disabled on first page)
    if (currentPage > 1) {
      html += `<button type="button" data-page="${currentPage - 1}" class="px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors">‹</button>`;
    } else {
      html += `<button type="button" disabled class="px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-300 bg-slate-50 cursor-default">‹</button>`;
    }

    // Numbered page buttons
    for (let p = 1; p <= totalPages; p++) {
      if (p === currentPage) {
        html += `<button type="button" data-page="${p}" class="px-3 py-1.5 rounded-xl text-sm font-semibold bg-amber-500 text-white">${p}</button>`;
      } else {
        html += `<button type="button" data-page="${p}" class="px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors">${p}</button>`;
      }
    }

    // Next button (disabled on last page)
    if (currentPage < totalPages) {
      html += `<button type="button" data-page="${currentPage + 1}" class="px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors">›</button>`;
    } else {
      html += `<button type="button" disabled class="px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-300 bg-slate-50 cursor-default">›</button>`;
    }

    return html;
  }

  // Render Word Cards Grid
  function renderWordGrid() {
    if (!DOM.wordGrid) return;

    if (!state.showWordGrid) {
      if (DOM.dictionaryContent) DOM.dictionaryContent.classList.add('hidden');
      if (DOM.wordGridResultsHeader) DOM.wordGridResultsHeader.classList.add('hidden');
      DOM.wordGrid.classList.add('hidden');
      if (DOM.wordGridPagination) DOM.wordGridPagination.classList.add('hidden');
      if (DOM.emptyState) DOM.emptyState.classList.add('hidden');
      return;
    }

    if (DOM.dictionaryContent) DOM.dictionaryContent.classList.remove('hidden');
    if (DOM.wordGridResultsHeader) DOM.wordGridResultsHeader.classList.remove('hidden');

    const filtered = getFilteredWords();

    // Reset pagination when the result set changes (new search/filter)
    const filteredKey = filtered.map(w => w.id).join(',');
    if (filteredKey !== state._wordGridFilteredKey) {
      state.wordGridPage = 1;
      state._wordGridFilteredKey = filteredKey;
    }

    // Update Result count and badge
    if (DOM.resultsCount) {
      DOM.resultsCount.textContent = `បានរកឃើញ ${filtered.length} ពាក្យ`;
    }

    // Active filters display
    renderActiveFilterBadges();

    if (filtered.length === 0) {
      DOM.wordGrid.classList.add('hidden');
      if (DOM.wordGridPagination) DOM.wordGridPagination.classList.add('hidden');
      if (DOM.emptyState) DOM.emptyState.classList.remove('hidden');
      return;
    }

    DOM.wordGrid.classList.remove('hidden');
    if (DOM.emptyState) DOM.emptyState.classList.add('hidden');

    // Current page (1-based); reset handled above when result set changes
    const totalPages = Math.ceil(filtered.length / WORD_GRID_PAGE_SIZE);
    const page = Math.min(Math.max(state.wordGridPage || 1, 1), totalPages || 1);
    const startIdx = (page - 1) * WORD_GRID_PAGE_SIZE;
    const endIdx = Math.min(startIdx + WORD_GRID_PAGE_SIZE, filtered.length);

    DOM.wordGrid.innerHTML = filtered.slice(startIdx, endIdx).map(word => {
      const cat = CSL_CATEGORIES.find(c => c.id === word.category) || {};
      const isFav = state.favorites.includes(word.id);
      const svgIllustration = generateGestureIllustration(word.gestureType, word.wordKh, cat.color || '#1E40AF', false);

      return `
        <article class="sign-card bg-white rounded-3xl border border-slate-200/80 p-5 flex flex-col justify-between shadow-sm relative group overflow-hidden">
          
          <!-- Top Row: Category Badge & Favorite Button -->
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${cat.bgLight || 'bg-slate-100 text-slate-700'}">
              <span>${cat.emoji || '📌'}</span>
              <span>${cat.badgeText || cat.name}</span>
            </span>

            <div class="flex items-center gap-1">
              <button type="button" 
                      data-speak-id="${word.id}"
                      class="card-speak-btn p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="ស្តាប់ការបញ្ចេញសំឡេង (Pronounce)">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/>
                </svg>
              </button>

              <button type="button" 
                      data-favorite-id="${word.id}"
                      class="card-favorite-btn p-2 rounded-xl transition-colors ${
                        isFav ? 'text-rose-500 bg-rose-50' : 'text-slate-300 hover:text-rose-500 hover:bg-rose-50'
                      }"
                      title="${isFav ? 'ដកចេញពីចំណូលចិត្ត' : 'រក្សាទុកជាពាក្យចំណូលចិត្ត'}">
                <svg class="w-4 h-4 ${isFav ? 'fill-current' : 'fill-none'}" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Gesture Thumbnail Visual -->
          <div class="relative w-full aspect-square rounded-2xl bg-gradient-to-b from-slate-50 to-slate-100/60 border border-slate-100 flex items-center justify-center p-3 mb-4 overflow-hidden group-hover:scale-[1.02] transition-transform duration-300 cursor-pointer"
               data-open-id="${word.id}">
            ${word.driveImageUrl ? `
              <img src="${word.driveImageUrl}" alt="${word.wordKh || ''}" loading="lazy" class="w-full h-full object-contain rounded-xl" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');">
              <div class="hidden w-full h-full flex items-center justify-center">${svgIllustration}</div>
            ` : svgIllustration}
            
            ${word.popular ? `
              <div class="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm flex items-center gap-1 badge-popular z-10">
                <span>🔥</span> ពេញនិយម
              </div>
            ` : ''}

            ${word.fromDrive ? `
              <div class="absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-600/90 text-white shadow-sm flex items-center gap-1 backdrop-blur-sm z-10">
                <span>☁️</span> Drive
              </div>
            ` : ''}

            <!-- Quick Play Hover Overlay -->
            <div class="absolute inset-0 bg-blue-900/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <span class="w-12 h-12 rounded-full bg-white/90 text-blue-600 flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
                <svg class="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
              </span>
            </div>
          </div>

          <!-- Word Information -->
          <div class="mb-4">
            <div class="flex items-baseline justify-between gap-2 mb-1">
              <h3 class="font-khmer text-2xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors tracking-normal">
                ${word.wordKh || ''}
              </h3>
              ${(word.consonant || (word.wordKh ? word.wordKh.charAt(0) : '')) ? `
                <span class="text-xs font-semibold text-slate-400 font-khmer">
                  អក្សរ "${word.consonant || word.wordKh.charAt(0)}"
                </span>
              ` : ''}
            </div>
            
            <div class="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <span>${word.wordEn || ''}</span>
              ${word.phonetic ? `<span class="text-xs text-slate-400 font-normal">• ${word.phonetic}</span>` : ''}
            </div>

            <p class="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
              ${word.description || ''}
            </p>
          </div>

          <!-- Action Button: មើលសញ្ញា (View Sign) -->
          <button type="button" 
                  data-open-id="${word.id}"
                  class="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-blue-600 text-slate-800 hover:text-white font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2 group/btn shadow-sm">
            <span>មើលសញ្ញា</span>
            <svg class="w-4 h-4 transform group-hover/btn:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
            </svg>
          </button>

        </article>
      `;
    }).join('');

    // Render pagination footer (page number buttons)
    if (DOM.wordGridPagination) {
      if (totalPages > 1) {
        DOM.wordGridPagination.classList.remove('hidden');
        DOM.wordGridPagination.innerHTML = buildWordGridPaginationHtml(totalPages, page);
      } else {
        DOM.wordGridPagination.classList.add('hidden');
      }
      DOM.wordGridPagination.querySelectorAll('[data-page]').forEach(btn => {
        btn.addEventListener('click', () => {
          const p = parseInt(btn.getAttribute('data-page'));
          if (!isNaN(p) && p >= 1 && p <= totalPages) {
            state.wordGridPage = p;
            renderWordGrid();
          }
        });
      });
    }

    // Attach card click handlers
    DOM.wordGrid.querySelectorAll('[data-open-id]').forEach(el => {
      el.addEventListener('click', () => {
        const wordId = el.getAttribute('data-open-id');
        openDetailModal(wordId);
      });
    });

    // Attach card favorite buttons
    DOM.wordGrid.querySelectorAll('[data-favorite-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wordId = btn.getAttribute('data-favorite-id');
        toggleFavorite(wordId);
      });
    });

    // Attach card speak buttons
    DOM.wordGrid.querySelectorAll('[data-speak-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wordId = btn.getAttribute('data-speak-id');
        const word = CSL_DICTIONARY.find(w => w.id === wordId);
        if (word) speakWord(word.wordKh, word.wordEn);
      });
    });
  }

  // Render active filter badges
  function renderActiveFilterBadges() {
    if (!DOM.activeFilterBadges) return;

    const badges = [];

    if (state.selectedCategory !== 'all') {
      const cat = CSL_CATEGORIES.find(c => c.id === state.selectedCategory);
      if (cat) {
        badges.push(`
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <span>${cat.name}</span>
            <button type="button" class="remove-filter-cat ml-1 text-blue-600 hover:text-blue-900" title="ដកចេញ">&times;</button>
          </span>
        `);
      }
    }

    if (state.selectedConsonant !== 'all') {
      badges.push(`
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-100 text-teal-800 border border-teal-200">
          <span>អក្សរ: ${state.selectedConsonant}</span>
          <button type="button" class="remove-filter-cons ml-1 text-teal-600 hover:text-teal-900" title="ដកចេញ">&times;</button>
        </span>
      `);
    }

    if (state.filterPopularOnly) {
      badges.push(`
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
          <span>🔥 ពាក្យពេញនិយម</span>
          <button type="button" class="remove-filter-popular ml-1 text-amber-600 hover:text-amber-900" title="ដកចេញ">&times;</button>
        </span>
      `);
    }

    if (state.filterFavoritesOnly) {
      badges.push(`
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
          <span>❤️ ពាក្យចំណូលចិត្ត</span>
          <button type="button" class="remove-filter-fav ml-1 text-rose-600 hover:text-rose-900" title="ដកចេញ">&times;</button>
        </span>
      `);
    }

    if (state.searchQuery.trim() !== '') {
      badges.push(`
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-800">
          <span>ស្វែងរក: "${state.searchQuery}"</span>
          <button type="button" class="remove-filter-search ml-1 text-slate-600 hover:text-slate-900" title="ដកចេញ">&times;</button>
        </span>
      `);
    }

    if (badges.length > 0) {
      badges.push(`
        <button type="button" id="reset-all-filters-btn" class="text-xs text-rose-600 hover:underline font-semibold ml-2">
          កំណត់ឡើងវិញទាំងអស់ (Clear All)
        </button>
      `);
    }

    DOM.activeFilterBadges.innerHTML = badges.join('');

    const checkResetToHome = () => {
      if (state.selectedCategory === 'all' && state.selectedConsonant === 'all' && !state.filterPopularOnly && !state.filterFavoritesOnly && state.searchQuery.trim() === '') {
        state.showWordGrid = false;
      }
    };

    // Attach removal listeners
    const btnRemoveCat = DOM.activeFilterBadges.querySelector('.remove-filter-cat');
    if (btnRemoveCat) {
      btnRemoveCat.addEventListener('click', () => {
        state.selectedCategory = 'all';
        checkResetToHome();
        renderCategories();
        renderWordGrid();
      });
    }

    const btnRemoveCons = DOM.activeFilterBadges.querySelector('.remove-filter-cons');
    if (btnRemoveCons) {
      btnRemoveCons.addEventListener('click', () => {
        state.selectedConsonant = 'all';
        checkResetToHome();
        renderAlphabetBar();
        renderWordGrid();
      });
    }

    const btnRemovePopular = DOM.activeFilterBadges.querySelector('.remove-filter-popular');
    if (btnRemovePopular) {
      btnRemovePopular.addEventListener('click', () => {
        state.filterPopularOnly = false;
        checkResetToHome();
        renderWordGrid();
      });
    }

    const btnRemoveFav = DOM.activeFilterBadges.querySelector('.remove-filter-fav');
    if (btnRemoveFav) {
      btnRemoveFav.addEventListener('click', () => {
        state.filterFavoritesOnly = false;
        checkResetToHome();
        renderWordGrid();
      });
    }

    const btnRemoveSearch = DOM.activeFilterBadges.querySelector('.remove-filter-search');
    if (btnRemoveSearch) {
      btnRemoveSearch.addEventListener('click', () => {
        state.searchQuery = '';
        if (DOM.searchInput) DOM.searchInput.value = '';
        if (DOM.clearSearchBtn) DOM.clearSearchBtn.classList.add('hidden');
        checkResetToHome();
        renderWordGrid();
      });
    }

    const btnResetAll = DOM.activeFilterBadges.querySelector('#reset-all-filters-btn');
    if (btnResetAll) {
      btnResetAll.addEventListener('click', resetAllFilters);
    }
  }

  // Safe Regex String Escaper
  function escapeRegExp(string) {
    return (string || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Normalize Google Drive Sharing URLs to Direct Image Display Links
  function normalizeDriveImageUrl(url) {
    if (!url) return '';
    url = url.trim();
    // Format: https://drive.google.com/file/d/FILE_ID/view?usp=sharing
    const matchFile = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (matchFile && matchFile[1]) return `https://lh3.googleusercontent.com/d/${matchFile[1]}`;
    // Format: https://drive.google.com/open?id=FILE_ID or uc?id=FILE_ID
    const matchId = url.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([a-zA-Z0-9_-]+)/);
    if (matchId && matchId[1]) return `https://lh3.googleusercontent.com/d/${matchId[1]}`;
    return url;
  }

  // Parse YouTube URL to direct Embed Player URL
  function getYouTubeEmbedUrl(url) {
    if (!url) return '';
    url = url.trim();
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|watch\?.+&v=))([\w-]{11})/i);
    return match ? `https://www.youtube-nocookie.com/embed/${match[1]}?autoplay=1&mute=1&loop=1&playlist=${match[1]}&rel=0` : '';
  }

  // Parse Google Drive Video URL to Embed Preview URL
  function getDriveVideoEmbedUrl(url) {
    if (!url) return '';
    url = url.trim();
    const match = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/i);
    return match ? `https://drive.google.com/file/d/${match[1]}/preview` : '';
  }

  // --- DETAIL MODAL LOGIC ---
  function openDetailModal(wordId) {
    const word = CSL_DICTIONARY.find(w => w.id === wordId);
    if (!word) return;

    try {
      // Reset edit mode when opening/navigating signs
      exitModalEditMode();

      state.currentWord = word;
      const cat = CSL_CATEGORIES.find(c => c.id === word.category) || {};
      const isFav = state.favorites.includes(word.id);

      // Update Text Content
      if (DOM.modalWordKh) DOM.modalWordKh.textContent = word.wordKh || '';
      if (DOM.modalWordEn) DOM.modalWordEn.textContent = word.wordEn || '';
      if (DOM.modalPhonetic) {
        if (word.phonetic && word.phonetic.trim() !== (word.wordKh || '').trim()) {
          DOM.modalPhonetic.textContent = `• ${word.phonetic}`;
        } else {
          DOM.modalPhonetic.textContent = '';
        }
      }
      
      // Category Badge
      if (DOM.modalCategoryBadge) {
        DOM.modalCategoryBadge.className = `inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${cat.bgLight || 'bg-slate-100 text-slate-700'}`;
        DOM.modalCategoryBadge.innerHTML = `<span class="w-4 h-4 inline-flex items-center justify-center shrink-0">${getCategorySvgIcon(cat.id, 'w-3.5 h-3.5')}</span><span>${cat.name || 'ទូទៅ'}</span>`;
      }

      // Level Badge
      if (DOM.modalLevelBadge) {
        DOM.modalLevelBadge.textContent = word.level || 'កម្រិតទូទៅ';
      }

      // Step-by-Step Gesture Breakdown
      if (DOM.modalHandshape) DOM.modalHandshape.textContent = word.handshape || 'មិនទាន់មានការបញ្ជាក់';
      if (DOM.modalLocation) DOM.modalLocation.textContent = word.location || 'នៅពីមុខដើមទ្រូង';
      if (DOM.modalMovement) DOM.modalMovement.textContent = word.movement || 'ធ្វើចលនាតាមសញ្ញាស្តង់ដារ';
      if (DOM.modalFacial) DOM.modalFacial.textContent = word.facialExpression || 'ធម្មតា ឬតាមអត្ថន័យពាក្យ';
      if (DOM.modalDescription) DOM.modalDescription.textContent = word.description || 'សញ្ញាភាសាសញ្ញាកម្ពុជា MoEYS CSL';

      // Example Sentence (Safe regex highlight without breaking on special chars)
      if (DOM.modalExampleKh) {
        if (word.exampleKh) {
          try {
            const safeWord = escapeRegExp(word.wordKh);
            const highlighted = word.exampleKh.replace(
              new RegExp(safeWord, 'g'),
              `<span class="bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded border border-amber-300">${word.wordKh}</span>`
            );
            DOM.modalExampleKh.innerHTML = highlighted;
          } catch (e) {
            DOM.modalExampleKh.textContent = word.exampleKh;
          }
        } else {
          DOM.modalExampleKh.textContent = 'មិនទាន់មានឧទាហរណ៍ជាក់លាក់';
        }
      }
      if (DOM.modalExampleEn) {
        DOM.modalExampleEn.textContent = word.exampleEn || '';
      }

      // Related signs
      if (DOM.modalRelatedSigns) {
        if (word.related && word.related.length > 0) {
          DOM.modalRelatedSigns.innerHTML = word.related.map(relId => {
            const relWord = CSL_DICTIONARY.find(w => w.id === relId);
            if (!relWord) return '';
            return `
              <button type="button" 
                      data-related-id="${relWord.id}"
                      class="related-sign-btn px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-bold text-xs border border-slate-200 transition-colors flex items-center gap-1.5">
                <span>${relWord.wordKh}</span>
                <span class="text-slate-400 font-normal text-[11px]">(${relWord.wordEn})</span>
              </button>
            `;
          }).join('');

          DOM.modalRelatedSigns.querySelectorAll('[data-related-id]').forEach(btn => {
            btn.addEventListener('click', () => {
              const relId = btn.getAttribute('data-related-id');
              openDetailModal(relId);
            });
          });
        } else {
          DOM.modalRelatedSigns.innerHTML = '<span class="text-xs text-slate-400">មិនមានពាក្យពាក់ព័ន្ធ</span>';
        }
      }

      // Update Favorite Button in modal
      updateModalFavoriteBtn(isFav);

      // Render Large Animated Visual Demonstration
      renderModalGestureVisual(word, cat);

    } catch (err) {
      console.error('Error opening detail modal:', err);
    }

    // Show Modal with animation (Guaranteed to show on screen)
    if (DOM.detailModal) {
      DOM.detailModal.classList.remove('hidden');
      DOM.detailModal.classList.add('flex');
      document.body.style.overflow = 'hidden';
    }

    // Focus close button for accessibility
    setTimeout(() => {
      if (DOM.modalCloseBtn) DOM.modalCloseBtn.focus();
    }, 100);
  }

  function closeModal() {
    if (!DOM.detailModal) return;
    exitModalEditMode();
    DOM.detailModal.classList.add('hidden');
    DOM.detailModal.classList.remove('flex');
    document.body.style.overflow = '';
    stopCamera();
  }

  // --- TOAST NOTIFICATION ENGINE ---
  function showToast(title, message) {
    if (!DOM.cslToast) return;
    if (DOM.toastTitle) DOM.toastTitle.textContent = title;
    if (DOM.toastMessage) DOM.toastMessage.textContent = message;

    if (state.toastTimer) clearTimeout(state.toastTimer);

    DOM.cslToast.classList.remove('hidden');
    requestAnimationFrame(() => {
      DOM.cslToast.classList.remove('opacity-0', 'translate-y-4');
      DOM.cslToast.classList.add('opacity-100', 'translate-y-0');
    });

    state.toastTimer = setTimeout(() => {
      DOM.cslToast.classList.remove('opacity-100', 'translate-y-0');
      DOM.cslToast.classList.add('opacity-0', 'translate-y-4');
      setTimeout(() => {
        DOM.cslToast.classList.add('hidden');
      }, 300);
    }, 3500);
  }

  // --- MODAL EDIT & SAVE ENGINE ---
  function enterModalEditMode() {
    if (!requireAdmin()) return;
    if (!state.currentWord) return;
    state.isModalEditing = true;
    const word = state.currentWord;

    // Toggle top action bar buttons
    if (DOM.modalEditBtn) DOM.modalEditBtn.classList.add('hidden');
    if (DOM.modalSaveBtn) DOM.modalSaveBtn.classList.remove('hidden');
    if (DOM.modalCancelEditBtn) DOM.modalCancelEditBtn.classList.remove('hidden');

    // Title View vs Edit
    if (DOM.modalTitleViewBox) DOM.modalTitleViewBox.classList.add('hidden');
    if (DOM.modalTitleEditBox) DOM.modalTitleEditBox.classList.remove('hidden');
    if (DOM.editWordKh) DOM.editWordKh.value = word.wordKh || '';
    if (DOM.editWordEn) DOM.editWordEn.value = word.wordEn || '';
    if (DOM.editPhonetic) DOM.editPhonetic.value = word.phonetic || '';

    // Column 1: Drawing Edit Panel & Inputs
    if (DOM.editPanelDrawing) DOM.editPanelDrawing.classList.remove('hidden');
    if (DOM.inputDrawingUrl) DOM.inputDrawingUrl.value = word.driveImageUrl || '';
    if (DOM.modalHandshape) DOM.modalHandshape.classList.add('hidden');
    if (DOM.editHandshape) {
      DOM.editHandshape.classList.remove('hidden');
      DOM.editHandshape.value = word.handshape || '';
    }
    if (DOM.modalLocation) DOM.modalLocation.classList.add('hidden');
    if (DOM.editLocation) {
      DOM.editLocation.classList.remove('hidden');
      DOM.editLocation.value = word.location || '';
    }
    if (DOM.modalMovement) DOM.modalMovement.classList.add('hidden');
    if (DOM.editMovement) {
      DOM.editMovement.classList.remove('hidden');
      DOM.editMovement.value = word.movement || '';
    }
    if (DOM.modalFacial) DOM.modalFacial.classList.add('hidden');
    if (DOM.editFacial) {
      DOM.editFacial.classList.remove('hidden');
      DOM.editFacial.value = word.facialExpression || '';
    }

    // Column 2: Video Edit Panel & Inputs
    if (DOM.editPanelVideo) DOM.editPanelVideo.classList.remove('hidden');
    if (DOM.inputVideoUrl) DOM.inputVideoUrl.value = word.videoPlaceholder || word.videoUrl || '';
    if (DOM.selectGestureType) DOM.selectGestureType.value = word.gestureType || 'salute-wave';
    if (DOM.modalDescription) DOM.modalDescription.classList.add('hidden');
    if (DOM.editDescription) {
      DOM.editDescription.classList.remove('hidden');
      DOM.editDescription.value = word.description || '';
    }

    // Column 3: Picture Edit Panel & Inputs
    if (DOM.editPanelPicture) DOM.editPanelPicture.classList.remove('hidden');
    if (DOM.inputPictureUrl) DOM.inputPictureUrl.value = word.realImageUrl || word.image || '';
    if (DOM.exampleViewBox) DOM.exampleViewBox.classList.add('hidden');
    if (DOM.exampleEditBox) {
      DOM.exampleEditBox.classList.remove('hidden');
      if (DOM.editExampleKh) DOM.editExampleKh.value = word.exampleKh || '';
      if (DOM.editExampleEn) DOM.editExampleEn.value = word.exampleEn || '';
    }
  }

  function exitModalEditMode() {
    state.isModalEditing = false;

    // Toggle top action bar buttons
    if (DOM.modalEditBtn) {
      if (state.isAdmin) DOM.modalEditBtn.classList.remove('hidden');
      else DOM.modalEditBtn.classList.add('hidden');
    }
    if (DOM.modalSaveBtn) DOM.modalSaveBtn.classList.add('hidden');
    if (DOM.modalCancelEditBtn) DOM.modalCancelEditBtn.classList.add('hidden');

    // Title View vs Edit
    if (DOM.modalTitleViewBox) DOM.modalTitleViewBox.classList.remove('hidden');
    if (DOM.modalTitleEditBox) DOM.modalTitleEditBox.classList.add('hidden');

    // Column 1: Drawing
    if (DOM.editPanelDrawing) DOM.editPanelDrawing.classList.add('hidden');
    if (DOM.modalHandshape) DOM.modalHandshape.classList.remove('hidden');
    if (DOM.editHandshape) DOM.editHandshape.classList.add('hidden');
    if (DOM.modalLocation) DOM.modalLocation.classList.remove('hidden');
    if (DOM.editLocation) DOM.editLocation.classList.add('hidden');
    if (DOM.modalMovement) DOM.modalMovement.classList.remove('hidden');
    if (DOM.editMovement) DOM.editMovement.classList.add('hidden');
    if (DOM.modalFacial) DOM.modalFacial.classList.remove('hidden');
    if (DOM.editFacial) DOM.editFacial.classList.add('hidden');

    // Column 2: Video
    if (DOM.editPanelVideo) DOM.editPanelVideo.classList.add('hidden');
    if (DOM.modalDescription) DOM.modalDescription.classList.remove('hidden');
    if (DOM.editDescription) DOM.editDescription.classList.add('hidden');

    // Column 3: Picture
    if (DOM.editPanelPicture) DOM.editPanelPicture.classList.add('hidden');
    if (DOM.exampleViewBox) DOM.exampleViewBox.classList.remove('hidden');
    if (DOM.exampleEditBox) DOM.exampleEditBox.classList.add('hidden');
  }

  function handleQuickEdit(panelName) {
    if (!requireAdmin()) return;
    if (!state.isModalEditing) {
      enterModalEditMode();
    }
    if (panelName === 'drawing') {
      if (DOM.editPanelDrawing) DOM.editPanelDrawing.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (DOM.inputDrawingUrl) DOM.inputDrawingUrl.focus();
    } else if (panelName === 'video') {
      if (DOM.editPanelVideo) DOM.editPanelVideo.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (DOM.inputVideoUrl) DOM.inputVideoUrl.focus();
    } else if (panelName === 'picture') {
      if (DOM.editPanelPicture) DOM.editPanelPicture.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (DOM.inputPictureUrl) DOM.inputPictureUrl.focus();
    }
  }

  function saveModalChanges() {
    if (!requireAdmin()) return;
    const word = state.currentWord;
    if (!word) return;

    const newWordKh = DOM.editWordKh && DOM.editWordKh.value.trim() ? DOM.editWordKh.value.trim() : word.wordKh;
    const newWordEn = DOM.editWordEn && DOM.editWordEn.value.trim() ? DOM.editWordEn.value.trim() : word.wordEn;
    const newPhonetic = DOM.editPhonetic ? DOM.editPhonetic.value.trim() : (word.phonetic || '');

    const rawDrawingUrl = DOM.inputDrawingUrl ? DOM.inputDrawingUrl.value.trim() : (word.driveImageUrl || '');
    const newDrawingUrl = normalizeDriveImageUrl(rawDrawingUrl);
    const newHandshape = DOM.editHandshape ? DOM.editHandshape.value.trim() : word.handshape;
    const newLocation = DOM.editLocation ? DOM.editLocation.value.trim() : word.location;
    const newMovement = DOM.editMovement ? DOM.editMovement.value.trim() : word.movement;
    const newFacial = DOM.editFacial ? DOM.editFacial.value.trim() : word.facialExpression;

    const newVideoUrl = DOM.inputVideoUrl ? DOM.inputVideoUrl.value.trim() : (word.videoUrl || word.videoPlaceholder || '');
    const newGestureType = DOM.selectGestureType ? DOM.selectGestureType.value : word.gestureType;
    const newDescription = DOM.editDescription ? DOM.editDescription.value.trim() : word.description;

    const rawPictureUrl = DOM.inputPictureUrl ? DOM.inputPictureUrl.value.trim() : (word.realImageUrl || word.image || '');
    const newPictureUrl = normalizeDriveImageUrl(rawPictureUrl);
    const newExampleKh = DOM.editExampleKh ? DOM.editExampleKh.value.trim() : word.exampleKh;
    const newExampleEn = DOM.editExampleEn ? DOM.editExampleEn.value.trim() : word.exampleEn;

    const newConsonant = newWordKh ? newWordKh.charAt(0) : (word.consonant || 'ក');
    const newTags = [newWordKh, (newWordEn || '').toLowerCase(), (newPhonetic || '').toLowerCase()].filter(Boolean);
    const ytUrl = getYouTubeEmbedUrl(newVideoUrl) ? newVideoUrl : (word.youtubeUrl || '');

    const updates = {
      wordKh: newWordKh,
      wordEn: newWordEn,
      phonetic: newPhonetic || word.phonetic || '',
      consonant: newConsonant,
      tags: newTags,
      driveImageUrl: newDrawingUrl,
      fromDrive: !!newDrawingUrl,
      handshape: newHandshape || word.handshape,
      location: newLocation || word.location,
      movement: newMovement || word.movement,
      facialExpression: newFacial || word.facialExpression,
      videoPlaceholder: newVideoUrl || (newDrawingUrl || 'assets/videos/custom.mp4'),
      videoUrl: newVideoUrl,
      youtubeUrl: ytUrl,
      gestureType: newGestureType || word.gestureType,
      description: newDescription || word.description,
      realImageUrl: newPictureUrl,
      image: newPictureUrl,
      exampleKh: newExampleKh || word.exampleKh,
      exampleEn: newExampleEn || word.exampleEn
    };

    // 1. Apply updates to current word object in memory
    Object.assign(word, updates);

    // 2. Also ensure CSL_DICTIONARY item is updated
    const dictIdx = CSL_DICTIONARY.findIndex(w => w.id === word.id);
    if (dictIdx !== -1) {
      Object.assign(CSL_DICTIONARY[dictIdx], updates);
    }

    // 3. Save modifications to localStorage (both csl_modified_words and csl_custom_words)
    saveWordModifications(word.id, updates);

    // 4. Submit to API (admin = publish immediately, visitor = pending approval)
    const isAdmin = state.isAdmin;
    const submittedBy = localStorage.getItem('csl_admin_user') || 'visitor';
    const now = new Date().toISOString();

    apiPost(`/api/signs/edit?id=${word.id}&isAdmin=${isAdmin}`, {
      signId: word.id,
      editType: 'update',
      changes: updates,
      isAdmin: isAdmin,
      submittedBy: submittedBy,
      submittedAt: now
    }).then(result => {
      if (result.success) {
        if (isAdmin) {
          showToast('បានបំពេញត្រូវបានលើកឡើងហើយ!', `ពាក្យ \"${word.wordKh}\" ត្រូវបានកែប្រែនឹងប្រើប្រាស់បានហើយ។`);
        } else {
          showToast('បានបញ្ជាក់ឧបករណ៍កែរោះ!', `ឧបករណ៍កែប្រែសម្រាប់ \"${word.wordKh}\" ត្រូវបានកែរោះដល់អធិបតីដើម្បីអាចខ្លាំង។`);
        }
      } else {
        showToast('មិនអាចរក្សាទុក', result.error || 'Unknown error');
      }
    }).catch(err => {
      showToast('មិនអាចអត់ទូទាតុង API', err.message || 'Network error');
    });

    // --- Sync edited word to Google Sheets (PC <-> phone cloud sync) ---
    const sheetsUrl = CSL_CONFIG.GOOGLE_SHEETS_API_URL || localStorage.getItem('csl_sheets_api_url');
    if (sheetsUrl && !cslSheetWordIds.has(word.id)) {
      fetch('/api/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: sheetsUrl,
          method: 'POST',
          body: {
            id: word.id,
            wordKh: word.wordKh,
            wordEn: word.wordEn,
            phonetic: word.phonetic,
            category: word.category,
            consonant: word.consonant,
            youtubeUrl: word.youtubeUrl || word.videoUrl || '',
            videoUrl: word.videoUrl || '',
            drawingUrl: word.drawingUrl || word.driveImageUrl || '',
            driveImageUrl: word.driveImageUrl || word.drawingUrl || '',
            realImageUrl: word.realImageUrl || word.image || '',
            image: word.image || word.realImageUrl || '',
            description: word.description,
            handshape: word.handshape,
            location: word.location,
            movement: word.movement,
            facialExpression: word.facialExpression,
            exampleKh: word.exampleKh,
            exampleEn: word.exampleEn,
            level: word.level,
            popular: !!word.popular
          }
        })
      }).catch(err => {
        console.warn('Google Sheets edit sync failed:', err);
      });
    }

    // 5. Exit edit mode
    exitModalEditMode();

    // 5. Ensure word grid is activated & visible
    state.showWordGrid = true;
    renderCategories();
    renderAlphabetBar();
    renderWordGrid();

    // 6. Re-render modal details with fresh updates
    openDetailModal(word.id);

    // 7. Trigger toast notification
    showToast('បានរក្សាទុកជោគជ័យ!', `បានកែប្រែព័ត៌មាន និងមេឌៀសម្រាប់ពាក្យ "${word.wordKh}" រួចរាល់។`);
  }

  // --- PERSISTENCE FOR MODIFIED WORDS ---
  function loadModifiedWords() {
    try {
      const modifiedMap = JSON.parse(localStorage.getItem('csl_modified_words') || '{}');
      for (const [id, updates] of Object.entries(modifiedMap)) {
        const target = CSL_DICTIONARY.find(w => w.id === id);
        if (target) {
          Object.assign(target, updates);
          if (target.wordKh && (!target.consonant || target.consonant === '')) {
            target.consonant = target.wordKh.charAt(0);
          }
          if (!target.tags || !Array.isArray(target.tags)) {
            target.tags = [target.wordKh, (target.wordEn || '').toLowerCase()].filter(Boolean);
          }
        }
      }
    } catch (err) {
      console.warn("Could not load modified words:", err);
    }
  }

  function saveWordModifications(wordId, updates) {
    // 1. Update csl_modified_words
    try {
      const modifiedMap = JSON.parse(localStorage.getItem('csl_modified_words') || '{}');
      modifiedMap[wordId] = { ...(modifiedMap[wordId] || {}), ...updates };
      try {
        localStorage.setItem('csl_modified_words', JSON.stringify(modifiedMap));
      } catch (quotaErr) {
        console.warn("Storage quota exceeded in modified_words, sanitizing:", quotaErr);
        const safeMap = {};
        for (const [k, v] of Object.entries(modifiedMap)) {
          safeMap[k] = { ...v };
          if (safeMap[k].videoUrl && safeMap[k].videoUrl.startsWith('data:video/')) {
            safeMap[k].videoUrl = '';
            safeMap[k].videoPlaceholder = '';
          }
          if (safeMap[k].realImageUrl && safeMap[k].realImageUrl.length > 500000) {
            safeMap[k].realImageUrl = '';
            safeMap[k].image = '';
          }
          if (safeMap[k].driveImageUrl && safeMap[k].driveImageUrl.length > 500000) {
            safeMap[k].driveImageUrl = '';
          }
        }
        try {
          localStorage.setItem('csl_modified_words', JSON.stringify(safeMap));
        } catch (e2) {
          console.error("Unable to write modified words to localStorage:", e2);
        }
      }
    } catch (err) {
      console.error("Error saving word modifications:", err);
    }

    // 2. Also update in csl_custom_words if it was originally a custom word
    try {
      const customWords = JSON.parse(localStorage.getItem('csl_custom_words') || '[]');
      if (Array.isArray(customWords)) {
        const cIdx = customWords.findIndex(w => w.id === wordId);
        if (cIdx !== -1) {
          customWords[cIdx] = { ...customWords[cIdx], ...updates };
          try {
            localStorage.setItem('csl_custom_words', JSON.stringify(customWords));
          } catch (e3) {
            console.warn("Storage quota in custom_words during edit sync:", e3);
          }
        }
      }
    } catch (e) {
      console.warn("Error updating custom words for edit:", e);
    }
  }

  function updateModalFavoriteBtn(isFav) {
    if (!DOM.modalFavoriteBtn) return;
    DOM.modalFavoriteBtn.className = `p-2.5 rounded-2xl border transition-all ${
      isFav 
        ? 'bg-rose-50 border-rose-200 text-rose-600' 
        : 'bg-white border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50'
    }`;
    DOM.modalFavoriteBtn.innerHTML = `
      <svg class="w-5 h-5 ${isFav ? 'fill-current' : 'fill-none'}" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
      </svg>
    `;
  }

  // --- REAL-WORLD CONTEXTUAL IMAGES FOR 3RD COLUMN ---
  const WORD_IMAGE_MAP = {
    // Environment & Nature
    'ក្រសួងបរិស្ថាន': 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=80',
    'បរិស្ថាន': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&auto=format&fit=crop&q=80',
    'ព្រៃឈើ': 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=800&auto=format&fit=crop&q=80',
    'ដើមឈើ': 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=800&auto=format&fit=crop&q=80',
    'ទឹក': 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&auto=format&fit=crop&q=80',
    'ភ្លើង': 'https://images.unsplash.com/photo-1517594422361-5eeb8ae275a9?w=800&auto=format&fit=crop&q=80',
    'ដី': 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80',
    'ខ្យល់': 'https://images.unsplash.com/photo-1505672678857-9f6671239c87?w=800&auto=format&fit=crop&q=80',
    'ផែនដី': 'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&auto=format&fit=crop&q=80',
    'ពពក': 'https://images.unsplash.com/photo-1534088568595-a066f410bcda?w=800&auto=format&fit=crop&q=80',
    'ភ្លៀង': 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?w=800&auto=format&fit=crop&q=80',

    // Animals & Living things
    'កង្កែប': 'https://images.unsplash.com/photo-1534361960057-19889db9621e?w=800&auto=format&fit=crop&q=80',
    'ត្រី': 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?w=800&auto=format&fit=crop&q=80',
    'សត្វ': 'https://images.unsplash.com/photo-1474511320723-9a56873867b5?w=800&auto=format&fit=crop&q=80',
    'បក្សី': 'https://images.unsplash.com/photo-1444464666168-49d633b86797?w=800&auto=format&fit=crop&q=80',

    // Objects, Tools, Daily
    'ផ្ទះការ': 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800&auto=format&fit=crop&q=80',
    'មង្គលការ': 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800&auto=format&fit=crop&q=80',
    'ពិធីមង្គលការ': 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800&auto=format&fit=crop&q=80',
    'ផ្ទះ': 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80',
    'កង់': 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&auto=format&fit=crop&q=80',
    'កុលាលភាជន៍': 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=800&auto=format&fit=crop&q=80',
    'ក្រមួន': 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=800&auto=format&fit=crop&q=80',
    'កម្ទេច': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&auto=format&fit=crop&q=80',
    'សួស្តី': 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=800&auto=format&fit=crop&q=80',
    'អរគុណ': 'https://images.unsplash.com/photo-1516726817505-f5ed825624d8?w=800&auto=format&fit=crop&q=80',
    'សាលារៀន': 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop&q=80',
    'សៀវភៅ': 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80',
    'ប៊ិច': 'https://images.unsplash.com/photo-1585336261026-778841753229?w=800&auto=format&fit=crop&q=80',
    'មិត្តភក្តិ': 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800&auto=format&fit=crop&q=80',
    'គ្រួសារ': 'https://images.unsplash.com/photo-1511895426328-dc8714191300?w=800&auto=format&fit=crop&q=80',
    'ម្ហូប': 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop&q=80',
    'បាយ': 'https://images.unsplash.com/photo-1516684732162-798a0062be99?w=800&auto=format&fit=crop&q=80',

    // Biology
    'កោសិកា': 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?w=800&auto=format&fit=crop&q=80',
    'ឈាម': 'https://images.unsplash.com/photo-1615461066841-6116e61058f4?w=800&auto=format&fit=crop&q=80',
    'បេះដូង': 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?w=800&auto=format&fit=crop&q=80',
    'សួត': 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80',
    'ឆ្អឹង': 'https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?w=800&auto=format&fit=crop&q=80',
    'ហ្សែន': 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?w=800&auto=format&fit=crop&q=80',

    // Chemistry
    'ម៉ូលេគុល': 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
    'ប្រតិកម្មគីមី': 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
    'អាស៊ីត': 'https://images.unsplash.com/photo-1603555501671-8f96b3fce8e4?w=800&auto=format&fit=crop&q=80',
    'ឧស្ម័ន': 'https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=800&auto=format&fit=crop&q=80',
    'ល្បាយ': 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',

    // Physics
    'អាតូម': 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop&q=80',
    'កម្លាំង': 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop&q=80',
    'ទំនាញផែនដី': 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80',
    'ថាមពល': 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=800&auto=format&fit=crop&q=80',
    'ចរន្តអគ្គិសនី': 'https://images.unsplash.com/photo-1558346490-a72e53ae2d4f?w=800&auto=format&fit=crop&q=80',
    'ពន្លឺ': 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=800&auto=format&fit=crop&q=80',
    'សំឡេង': 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',

    // Mathematics
    'សមីការ': 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop&q=80',
    'ប្រភាគ': 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=800&auto=format&fit=crop&q=80',
    'មុំ': 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop&q=80',
    'ត្រីកោណ': 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop&q=80',
    'រង្វង់': 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop&q=80',
    'ផ្ទៃក្រឡា': 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=800&auto=format&fit=crop&q=80',
    'មាឌ': 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=800&auto=format&fit=crop&q=80',
    'លេខ': 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=800&auto=format&fit=crop&q=80',

    // Technology / ICT
    'កុំព្យូទ័រ': 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80',
    'អ៊ីនធឺណិត': 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80',
    'ទូរស័ព្ទ': 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=80',
    'កម្មវិធី': 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80',
    'ទិន្នន័យ': 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=80',

    // Geography & History & Nations
    'ភូមិវិទ្យា': 'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=800&auto=format&fit=crop&q=80',
    'ប្រវត្តិវិទ្យា': 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=800&auto=format&fit=crop&q=80',
    'ផែនទី': 'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=800&auto=format&fit=crop&q=80',
    'ប្រាសាទ': 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=800&auto=format&fit=crop&q=80',
    'ភ្នំ': 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80',
    'ទន្លេ': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80',
    'សមុទ្រ': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80',
    'ប្រទេស': 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?w=800&auto=format&fit=crop&q=80',
    'កម្ពុជា': 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=800&auto=format&fit=crop&q=80',
    'ខេត្ត': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&auto=format&fit=crop&q=80',
    'ក្រុង': 'https://images.unsplash.com/photo-1477959858617-67f30bc75b82?w=800&auto=format&fit=crop&q=80',
    'ភ្នំពេញ': 'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=800&auto=format&fit=crop&q=80',
    'តាកែវ': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&auto=format&fit=crop&q=80'
  };

  const CATEGORY_DEFAULT_IMAGES = {
    daily: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=800&auto=format&fit=crop&q=80',
    math: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop&q=80',
    chemistry: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
    physics: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop&q=80',
    biology: 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?w=800&auto=format&fit=crop&q=80',
    geohist: 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=800&auto=format&fit=crop&q=80',
    tech: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80',
    country: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?w=800&auto=format&fit=crop&q=80',
    province: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&auto=format&fit=crop&q=80'
  };

  function getWordRelatedImage(word) {
    if (word.realImageUrl) return word.realImageUrl;
    if (word.image) return word.image;

    // Check direct word match
    if (WORD_IMAGE_MAP[word.wordKh]) return WORD_IMAGE_MAP[word.wordKh];

    // Check substring match in wordKh
    for (const [key, url] of Object.entries(WORD_IMAGE_MAP)) {
      if (word.wordKh.includes(key) || key.includes(word.wordKh)) {
        return url;
      }
    }

    // Check tags
    if (word.tags && Array.isArray(word.tags)) {
      for (const tag of word.tags) {
        if (WORD_IMAGE_MAP[tag]) return WORD_IMAGE_MAP[tag];
      }
    }

    // Fallback to category default
    return CATEGORY_DEFAULT_IMAGES[word.category] || CATEGORY_DEFAULT_IMAGES.daily;
  }

  // --- FULLSCREEN IMAGE LIGHTBOX MODAL ---
  function openLightbox(src, title, caption, icon = '🔍') {
    if (!DOM.imageLightboxModal) return;
    if (DOM.lightboxImg) DOM.lightboxImg.src = src;
    if (DOM.lightboxTitle) DOM.lightboxTitle.textContent = title;
    if (DOM.lightboxCaption) DOM.lightboxCaption.textContent = caption;
    if (DOM.lightboxIcon) DOM.lightboxIcon.textContent = icon;
    DOM.imageLightboxModal.classList.remove('hidden');
    DOM.imageLightboxModal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!DOM.imageLightboxModal) return;
    DOM.imageLightboxModal.classList.add('hidden');
    DOM.imageLightboxModal.classList.remove('flex');
    if (!DOM.detailModal || DOM.detailModal.classList.contains('hidden')) {
      document.body.style.overflow = '';
    }
  }

  // --- RENDER 3-COLUMN SHOWCASE IN MODAL ---
  // Column 1: Sign Language Drawing | Column 2: Sign Language Video | Column 3: Picture Related to Sign
  function renderModalGestureVisual(word, cat) {
    // 1. Column 1: Sign Language Drawing (រូបគំនូរសញ្ញា)
    const drawingImgUrl = word.driveImageUrl || '';
    if (DOM.drawingMediaTarget) {
      if (drawingImgUrl) {
        DOM.drawingMediaTarget.innerHTML = `
          <img id="modal-drawing-img" src="${drawingImgUrl}" alt="CSL Sign Drawing" class="w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105" onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\\'flex flex-col items-center justify-center p-4 text-slate-400\\'><span class=\\'text-2xl mb-1\\'>✍️</span><span class=\\'text-xs\\'>គំនូរសញ្ញា CSL</span></div>';">
        `;
      } else {
        // Fallback: render SVG line-drawing illustration
        const drawingSvg = generateGestureIllustration(word.gestureType, word.wordKh, '#1E40AF', false);
        DOM.drawingMediaTarget.innerHTML = `
          <div class="w-full h-full flex flex-col items-center justify-center p-3 bg-white text-slate-700">
            <div class="w-28 h-28 flex items-center justify-center">
              ${drawingSvg}
            </div>
            <span class="text-[11px] font-semibold text-slate-500 mt-1">គំនូរបង្ហាញចលនាដៃ CSL</span>
          </div>
        `;
      }
    }

    if (DOM.drawingCaption) {
      DOM.drawingCaption.textContent = word.fromDrive ? 'គំនូរសញ្ញាផ្លូវការ CSL (MoEYS)' : 'គំនូរបង្ហាញចលនាដៃ CSL';
    }

    // 2. Column 2: Sign Language Video / Live Animated Gesture (វីដេអូសញ្ញា)
    if (DOM.gestureVisualContainer) {
      const videoSrc = word.youtubeUrl || word.videoUrl || word.videoPlaceholder || '';
      const ytEmbed = getYouTubeEmbedUrl(videoSrc);
      const driveEmbed = getDriveVideoEmbedUrl(videoSrc);
      const isRealVideo = videoSrc && (
        videoSrc.startsWith('data:video') || 
        videoSrc.startsWith('blob:') || 
        /\.(mp4|webm|ogg|mov)(\?|$)/i.test(videoSrc)
      );

      if (ytEmbed) {
        DOM.gestureVisualContainer.innerHTML = `
          <div id="gesture-screen" class="relative w-full h-full flex items-center justify-center bg-black rounded-2xl overflow-hidden shadow-inner">
            <iframe id="csl-modal-video" src="${ytEmbed}" class="w-full h-full rounded-xl" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
          </div>
        `;
      } else if (driveEmbed) {
        DOM.gestureVisualContainer.innerHTML = `
          <div id="gesture-screen" class="relative w-full h-full flex items-center justify-center bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
            <iframe id="csl-modal-video" src="${driveEmbed}" class="w-full h-full rounded-xl" frameborder="0" allow="autoplay; fullscreen" allowfullscreen></iframe>
          </div>
        `;
      } else if (isRealVideo) {
        DOM.gestureVisualContainer.innerHTML = `
          <div id="gesture-screen" class="relative w-full h-full flex items-center justify-center p-2 bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
            <video id="csl-modal-video" src="${videoSrc}" class="w-full h-full object-contain rounded-xl" autoplay loop muted playsinline></video>
          </div>
        `;
      } else {
        const svgIllustration = generateGestureIllustration(word.gestureType, word.wordKh, cat.color || '#1E40AF', true);

        DOM.gestureVisualContainer.innerHTML = `
          <div id="gesture-screen" class="relative w-full h-full flex items-center justify-center p-3 bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
            <!-- Live Animated Vector Gesture Player -->
            <div class="relative w-full h-full flex items-center justify-center transform transition-transform duration-300" id="svg-player-target">
              ${svgIllustration}
            </div>
          </div>
        `;
      }

      applyPlaybackSpeed();
    }

    // 3. Column 3: Picture Related to Sign / Real Context (រូបភាពជាក់ស្ដែង)
    const relatedImgUrl = getWordRelatedImage(word);
    if (DOM.pictureMediaTarget) {
      DOM.pictureMediaTarget.innerHTML = `
        <img id="modal-related-img" src="${relatedImgUrl}" alt="រូបភាពជាក់ស្ដែង៖ ${word.wordKh}" class="w-full h-full object-cover rounded-xl transition-transform duration-500 group-hover:scale-105" onerror="this.onerror=null; this.src='${CATEGORY_DEFAULT_IMAGES[word.category] || CATEGORY_DEFAULT_IMAGES.daily}';">
      `;
    }
    if (DOM.relatedImgCaption) {
      DOM.relatedImgCaption.textContent = `រូបភាពជាក់ស្ដែង៖ ${word.wordKh} (${word.wordEn})`;
    }

    // Setup Zoom Lightbox Event Listeners for Drawing & Picture
    if (DOM.btnZoomDrawing) {
      DOM.btnZoomDrawing.onclick = (e) => {
        e.stopPropagation();
        const currentImg = DOM.drawingMediaTarget ? DOM.drawingMediaTarget.querySelector('img') : null;
        const src = (currentImg && currentImg.src) ? currentImg.src : (word.driveImageUrl || '');
        if (src) {
          openLightbox(src, `✍️ គំនូរសញ្ញាផ្លូវការ៖ ${word.wordKh} (${word.wordEn})`, "គំនូរបច្ចេកទេសក្រសួងអប់រំ បង្ហាញទម្រង់ដៃ ចលនាម្រាម និងទិសដៅព្រួញចលនា", "✍️");
        }
      };
    }

    if (DOM.btnZoomPicture) {
      DOM.btnZoomPicture.onclick = (e) => {
        e.stopPropagation();
        openLightbox(relatedImgUrl, `🖼️ រូបភាពជាក់ស្ដែង៖ ${word.wordKh} (${word.wordEn})`, `រូបភាពជាក់ស្ដែងតំណាងអត្ថន័យពាក្យក្នុងជីវិតពិត ("${word.wordKh}" - ${word.wordEn})`, "🖼️");
      };
    }
  }

  // Speed and Slow-Motion handling
  function applyPlaybackSpeed() {
    const target = document.getElementById('svg-player-target');
    const videoEl = document.getElementById('csl-modal-video');
    if (!target && !videoEl) return;

    const speed = state.playbackSpeed;
    const durationMultiplier = 1 / speed;

    if (videoEl && videoEl.tagName === 'VIDEO') {
      videoEl.playbackRate = speed;
    }

    if (target) {
      target.style.setProperty('--playback-rate', speed);
      // Scale animation speed of CSS keyframes
      target.querySelectorAll('.animate-hand-wave, .animate-motion-float, .animate-pulse-glow, .animate-dash-flow').forEach(el => {
        el.style.animationDuration = `${2 * durationMultiplier}s`;
      });
    }

    const indicator = document.getElementById('player-speed-indicator');
    if (indicator) indicator.textContent = `${speed}x`;

    if (DOM.slowMoBadge) {
      if (speed <= 0.5) {
        DOM.slowMoBadge.classList.remove('hidden');
        DOM.slowMoBadge.textContent = `Slow-Motion (${speed}x)`;
      } else {
        DOM.slowMoBadge.classList.add('hidden');
      }
    }

    if (DOM.toggleSlowMoBtn) {
      if (speed <= 0.5) {
        DOM.toggleSlowMoBtn.classList.add('bg-amber-500', 'text-slate-950', 'border-amber-400');
        DOM.toggleSlowMoBtn.classList.remove('bg-white', 'text-slate-700', 'border-slate-200', 'bg-slate-800', 'text-white');
      } else {
        DOM.toggleSlowMoBtn.classList.remove('bg-amber-500', 'text-slate-950', 'border-amber-400');
        DOM.toggleSlowMoBtn.classList.add('bg-white', 'text-slate-700', 'border-slate-200');
      }
    }
  }

  function toggleSlowMotion() {
    if (state.playbackSpeed === 0.5) {
      state.playbackSpeed = 1.0;
      state.slowMotion = false;
    } else {
      state.playbackSpeed = 0.5;
      state.slowMotion = true;
    }

    if (DOM.speedSelect) {
      DOM.speedSelect.value = state.playbackSpeed.toString();
    }
    applyPlaybackSpeed();
  }

  function setPlaybackSpeed(speed) {
    state.playbackSpeed = parseFloat(speed);
    state.slowMotion = state.playbackSpeed <= 0.5;
    applyPlaybackSpeed();
  }

  // Step between signs inside modal
  function navigateModalSign(direction) {
    if (!state.currentWord) return;
    const filtered = getFilteredWords();
    if (filtered.length <= 1) return;

    const currentIndex = filtered.findIndex(w => w.id === state.currentWord.id);
    let newIndex = currentIndex + direction;

    if (newIndex < 0) newIndex = filtered.length - 1;
    if (newIndex >= filtered.length) newIndex = 0;

    openDetailModal(filtered[newIndex].id);
  }

  // --- CAMERA PRACTICE MODE (MIRROR) ---
  async function toggleCameraPractice() {
    if (state.isCameraActive) {
      stopCamera();
    } else {
      await startCamera();
    }
  }

  async function startCamera() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("កម្មវិធីរុករករបស់អ្នកមិនគាំទ្រការបើកកាមេរ៉ាទេ។");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false
      });

      state.practiceCameraStream = stream;
      state.isCameraActive = true;

      if (DOM.practiceVideo) {
        DOM.practiceVideo.srcObject = stream;
        DOM.practiceVideo.play();
      }

      if (DOM.cameraContainer) DOM.cameraContainer.classList.remove('hidden');
      if (DOM.toggleCameraBtn) {
        DOM.toggleCameraBtn.classList.add('bg-emerald-600', 'text-white');
        DOM.toggleCameraBtn.classList.remove('bg-slate-800');
        DOM.toggleCameraBtn.innerHTML = `
          <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
          បិទកាមេរ៉ាអនុវត្ត (Close Camera)
        `;
      }
    } catch (err) {
      console.warn("Camera access error:", err);
      alert("មិនអាចភ្ជាប់ទៅកាមេរ៉ាបានទេ៖ សូមពិនិត្យមើលសិទ្ធិអនុញ្ញាត Camera របស់អ្នក។");
    }
  }

  function stopCamera() {
    if (state.practiceCameraStream) {
      state.practiceCameraStream.getTracks().forEach(track => track.stop());
      state.practiceCameraStream = null;
    }
    state.isCameraActive = false;

    if (DOM.practiceVideo) DOM.practiceVideo.srcObject = null;
    if (DOM.cameraContainer) DOM.cameraContainer.classList.add('hidden');
    if (DOM.toggleCameraBtn) {
      DOM.toggleCameraBtn.classList.remove('bg-emerald-600', 'text-white');
      DOM.toggleCameraBtn.classList.add('bg-slate-800');
      DOM.toggleCameraBtn.innerHTML = `
        <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
        អនុវត្តតាមកាមេរ៉ា (Practice Mirror)
      `;
    }
  }

  // --- AUDIO PRONUNCIATION (WEB SPEECH API) ---
  function speakWord(wordKh, wordEn) {
    if (!('speechSynthesis' in window)) {
      alert(`ការបញ្ចេញសំឡេង៖ ${wordKh} (${wordEn})`);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(wordKh);
    utterance.lang = 'km-KH';
    utterance.rate = 0.85;

    // Fallback if Khmer voice is not installed on system
    const voices = window.speechSynthesis.getVoices();
    const khmerVoice = voices.find(v => v.lang.includes('km') || v.lang.includes('kh'));
    if (khmerVoice) {
      utterance.voice = khmerVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  // --- FAVORITES MANAGEMENT ---
  function toggleFavorite(wordId) {
    const index = state.favorites.indexOf(wordId);
    if (index > -1) {
      state.favorites.splice(index, 1);
    } else {
      state.favorites.push(wordId);
    }

    localStorage.setItem('csl_favorites', JSON.stringify(state.favorites));
    updateFavoritesBadge();

    if (state.currentWord && state.currentWord.id === wordId) {
      updateModalFavoriteBtn(state.favorites.includes(wordId));
    }

    renderWordGrid();
  }

  function updateFavoritesBadge() {
    if (DOM.favoritesCountBadge) {
      const count = state.favorites.length;
      DOM.favoritesCountBadge.textContent = count;
      DOM.favoritesCountBadge.classList.toggle('hidden', count === 0);
    }
  }

  // --- SEARCH & AUTOCOMPLETE ---
  function handleSearchInput(e) {
    const val = e.target.value;
    state.searchQuery = val;

    if (DOM.clearSearchBtn) {
      DOM.clearSearchBtn.classList.toggle('hidden', val.length === 0);
    }

    if (val.trim().length > 0) {
      state.showWordGrid = true;
    } else if (state.selectedCategory === 'all' && state.selectedConsonant === 'all' && !state.filterPopularOnly && !state.filterFavoritesOnly) {
      state.showWordGrid = false;
    }

    renderAutocomplete(val);
    renderWordGrid();
  }

  function renderAutocomplete(query) {
    if (!DOM.searchSuggestions) return;

    const trimmed = query.trim().toLowerCase();
    if (trimmed.length < 1) {
      DOM.searchSuggestions.classList.add('hidden');
      DOM.searchSuggestions.innerHTML = '';
      return;
    }

    // Filter ALL matching words (no artificial limit)
    const matches = CSL_DICTIONARY.filter(w => {
      if (!w || !w.wordKh) return false;
      const kh = String(w.wordKh || '').toLowerCase();
      const en = String(w.wordEn || '').toLowerCase();
      const ph = String(w.phonetic || '').toLowerCase();
      const matchTags = Array.isArray(w.tags) && w.tags.some(t => String(t || '').toLowerCase().includes(trimmed));
      return kh.includes(trimmed) || en.includes(trimmed) || ph.includes(trimmed) || matchTags;
    });

    if (matches.length === 0) {
      DOM.searchSuggestions.classList.add('hidden');
      return;
    }

    // Sort: exact match & prefix matches first for best relevance
    matches.sort((a, b) => {
      const aKh = String(a.wordKh || '').toLowerCase();
      const bKh = String(b.wordKh || '').toLowerCase();
      const aExact = aKh === trimmed;
      const bExact = bKh === trimmed;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      const aStarts = aKh.startsWith(trimmed);
      const bStarts = bKh.startsWith(trimmed);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      return aKh.localeCompare(bKh, 'km');
    });

    const itemsHtml = matches.map(m => `
      <div class="suggestion-item px-4 py-2.5 sm:py-3 hover:bg-slate-800/90 cursor-pointer flex items-center justify-between border-b border-slate-800/80 last:border-0 transition-all duration-150 group"
           data-suggest-id="${m.id}">
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-500/25 text-blue-300 border border-blue-400/40 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center font-bold text-xs sm:text-sm transition-colors shadow-2xs shrink-0">
            ${m.consonant || (m.wordKh ? m.wordKh.charAt(0) : 'ក')}
          </span>
          <div class="truncate">
            <div class="font-bold text-white group-hover:text-amber-300 transition-colors text-xs sm:text-sm truncate">${m.wordKh}</div>
            <div class="text-[11px] sm:text-xs text-slate-300 font-latin truncate">${m.wordEn} • ${m.phonetic}</div>
          </div>
        </div>
        <span class="inline-flex items-center gap-1 text-[11px] sm:text-xs text-blue-400 group-hover:text-amber-300 font-semibold group-hover:translate-x-0.5 transition-transform shrink-0 ml-2">
          <span>មើលសញ្ញា</span>
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
        </span>
      </div>
    `).join('');

    DOM.searchSuggestions.innerHTML = `
      <div class="sticky top-0 z-20 px-4 py-2.5 bg-slate-950/98 backdrop-blur-md border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
        <span class="font-medium flex items-center gap-1.5 text-blue-300">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span class="font-bold text-white text-xs">លទ្ធផលទាំងអស់ (${matches.length} ពាក្យ)</span>
        </span>
        <span class="text-slate-400 text-[11px]">ចុចលើពាក្យដើម្បីបើកផ្ទាំងព័ត៌មានលម្អិត</span>
      </div>
      <div class="divide-y divide-slate-800/80">
        ${itemsHtml}
      </div>
      <div class="sticky bottom-0 z-20 px-4 py-2.5 bg-slate-950/98 backdrop-blur-md border-t border-slate-800 flex items-center justify-between gap-2">
        <span class="text-xs text-slate-300 font-medium">មាន ${matches.length} ពាក្យត្រូវគ្នានឹង "${trimmed}"</span>
        <button type="button" 
                id="btn-show-all-search-grid" 
                class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/30">
          <span>បង្ហាញទាំងអស់លើអេក្រង់</span>
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"/></svg>
        </button>
      </div>
    `;

    DOM.searchSuggestions.classList.remove('hidden');

    DOM.searchSuggestions.querySelectorAll('.suggestion-item').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const wordId = el.getAttribute('data-suggest-id');
        DOM.searchSuggestions.classList.add('hidden');
        openDetailModal(wordId);
      });
    });

    const btnShowAllGrid = DOM.searchSuggestions.querySelector('#btn-show-all-search-grid');
    if (btnShowAllGrid) {
      btnShowAllGrid.addEventListener('click', (e) => {
        e.stopPropagation();
        state.searchQuery = trimmed;
        state.showWordGrid = true;
        DOM.searchSuggestions.classList.add('hidden');
        renderWordGrid();
        if (DOM.wordGridResultsHeader) {
          DOM.wordGridResultsHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }

  // --- FILTER SETTERS ---
  function setCategory(catId) {
    state.selectedCategory = catId;
    state.showWordGrid = true;
    renderCategories();
    renderWordGrid();
    if (DOM.wordGridResultsHeader) {
      DOM.wordGridResultsHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setConsonant(cons) {
    state.selectedConsonant = cons;
    state.showWordGrid = true;
    renderAlphabetBar();
    renderWordGrid();
    if (DOM.wordGridResultsHeader) {
      DOM.wordGridResultsHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function resetAllFilters() {
    state.searchQuery = '';
    state.selectedCategory = 'all';
    state.selectedConsonant = 'all';
    state.filterPopularOnly = false;
    state.filterFavoritesOnly = false;
    state.showWordGrid = false;

    if (DOM.searchInput) DOM.searchInput.value = '';
    if (DOM.clearSearchBtn) DOM.clearSearchBtn.classList.add('hidden');
    if (DOM.searchSuggestions) DOM.searchSuggestions.classList.add('hidden');

    renderCategories();
    renderAlphabetBar();
    renderWordGrid();
  }

  // --- ACCESSIBILITY & CONTRAST ---
  function toggleHighContrast() {
    state.highContrast = !state.highContrast;
    localStorage.setItem('csl_high_contrast', state.highContrast);
    applyAccessibilitySettings();
  }

  function setFontSize(change) {
    const sizes = ['sm', 'base', 'lg', 'xl'];
    let idx = sizes.indexOf(state.fontSize);
    idx = Math.max(0, Math.min(sizes.length - 1, idx + change));
    state.fontSize = sizes[idx];
    localStorage.setItem('csl_font_size', state.fontSize);
    applyAccessibilitySettings();
  }

  function applyAccessibilitySettings() {
    document.body.classList.toggle('high-contrast', state.highContrast);
    
    // Remove all text-size classes then add current
    document.body.classList.remove('text-size-sm', 'text-size-base', 'text-size-lg', 'text-size-xl');
    document.body.classList.add(`text-size-${state.fontSize}`);

    if (DOM.toggleContrastBtn) {
      DOM.toggleContrastBtn.classList.toggle('bg-amber-400', state.highContrast);
      DOM.toggleContrastBtn.classList.toggle('text-slate-900', state.highContrast);
    }

    applyHeadingFont();
  }

  function applyHeadingFont() {
    document.body.classList.remove('font-theme-koulen', 'font-theme-kantumruy', 'font-theme-moul');
    document.body.classList.add(`font-theme-${state.headingFont}`);
    
    if (DOM.currentFontName) {
      if (state.headingFont === 'koulen') {
        DOM.currentFontName.textContent = 'គូលែន';
        DOM.currentFontName.className = 'font-koulen tracking-wide text-xs';
      } else if (state.headingFont === 'kantumruy') {
        DOM.currentFontName.textContent = 'កន្ទុំរុយ';
        DOM.currentFontName.className = 'font-khmer font-bold text-xs';
      } else if (state.headingFont === 'moul') {
        DOM.currentFontName.textContent = 'មូល';
        DOM.currentFontName.className = 'font-moul text-xs';
      }
    }
    
    ['koulen', 'kantumruy', 'moul'].forEach(f => {
      const check = document.querySelector(`.font-check-${f}`);
      if (check) check.classList.toggle('hidden', state.headingFont !== f);
    });
  }

  // --- KEYBOARD SHORTCUTS ---
  function setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      // Ignore if user is actively typing in search bar
      if (e.target === DOM.searchInput && e.key !== 'Escape') return;

      if (e.key === 'Escape') {
        if (DOM.imageLightboxModal && !DOM.imageLightboxModal.classList.contains('hidden')) {
          closeLightbox();
          return;
        }
        closeModal();
        if (DOM.aboutModal) DOM.aboutModal.classList.add('hidden');
        if (DOM.helpModal) DOM.helpModal.classList.add('hidden');
        if (DOM.searchSuggestions) DOM.searchSuggestions.classList.add('hidden');
      } else if (e.key === '/' && e.target !== DOM.searchInput) {
        e.preventDefault();
        if (DOM.searchInput) {
          DOM.searchInput.focus();
          DOM.searchInput.select();
        }
      } else if (e.key === ' ' && DOM.detailModal && !DOM.detailModal.classList.contains('hidden')) {
        // Space toggles slow-motion / play
        e.preventDefault();
        toggleSlowMotion();
      } else if (e.key === 'ArrowRight' && DOM.detailModal && !DOM.detailModal.classList.contains('hidden')) {
        navigateModalSign(1);
      } else if (e.key === 'ArrowLeft' && DOM.detailModal && !DOM.detailModal.classList.contains('hidden')) {
        navigateModalSign(-1);
      } else if (e.key.toLowerCase() === 's' && DOM.detailModal && !DOM.detailModal.classList.contains('hidden')) {
        toggleSlowMotion();
      }
    });
  }

  // --- COPY SHARE LINK ---
  function shareCurrentSign() {
    if (!state.currentWord) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}#sign=${state.currentWord.id}`;
    const shareText = `រៀនភាសាសញ្ញាកម្ពុជា៖ ពាក្យ "${state.currentWord.wordKh}" (${state.currentWord.wordEn}) ក្នុងវចនានុក្រមភាសាសញ្ញាកម្ពុជា (CSL Dictionary)\n${shareUrl}`;
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      alert(`បានចម្លងតំណភ្ជាប់ជោគជ័យ៖\n${shareText}`);
    } else {
      prompt("ចម្លងតំណភ្ជាប់៖", shareUrl);
    }
  }

  // Fetch all word items from the Google Sheets API (via the Vercel proxy)
  async function fetchSheetWords(sheetsUrl) {
    try {
      const proxyUrl = '/api/proxy?url=' + encodeURIComponent(sheetsUrl);
      const res = await fetch(proxyUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) return [];
      const json = await res.json();
      if (Array.isArray(json)) return json;
      if (json && Array.isArray(json.data)) return json.data;
      return [];
    } catch (e) {
      console.warn('Could not fetch sheet words:', e);
      return [];
    }
  }

  // Trigger the Apps Script to scan the Drive folder for new image files
  async function triggerDriveFolderSync(sheetsUrl) {
    try {
      await fetch('/api/proxy?url=' + encodeURIComponent(sheetsUrl + '?syncDrive=true'), { method: 'GET' });
    } catch (e) {
      console.warn('Drive folder sync trigger failed:', e);
    }
  }

  // --- INITIALIZATION ---
  // --- Load signs from Google Sheets (cloud sync for PC <-> phone) ---
  async function loadFromGoogleSheets(sheetsUrl) {
    try {
      const items = await fetchSheetWords(sheetsUrl);
      if (items.length === 0) return;

      const newSigns = [];
      items.forEach(item => {
        if (!item.wordKh && !item.wordEn) return;

        const sign = {
          id: item.id || `csl-sheet-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          wordKh: item.wordKh || '',
          wordEn: item.wordEn || '',
          phonetic: item.phonetic || item.wordEn || '',
          category: item.category || 'daily',
          consonant: item.consonant || (item.wordKh ? item.wordKh.charAt(0) : 'ក'),
          level: item.level || 'កម្រិតដំបូង (Beginner)',
          popular: !!item.popular,
          tags: item.tags || [item.wordKh, (item.wordEn || '').toLowerCase()].filter(Boolean),
          handshape: item.handshape || 'បាតដៃលាតរាបស្មើ',
          location: item.location || 'នៅពីមុខដើមទ្រូង',
          movement: item.movement || 'រំកិលរលាស់ដៃទៅមុខ',
          facialExpression: item.facialExpression || 'ទឹកមុខធម្មតា រាក់ទាក់',
          description: item.description || `សញ្ញាសម្រាប់ពាក្យ "${item.wordKh}"`,
          exampleKh: item.exampleKh || `ឧទាហរណ៍៖ ${item.wordKh}`,
          exampleEn: item.exampleEn || `Example: ${item.wordEn}`,
          related: item.related || [],
          gestureType: item.gestureType || 'salute-wave',
          youtubeUrl: item.youtubeUrl || '',
          videoUrl: item.videoUrl || item.youtubeUrl || '',
          videoPlaceholder: item.videoUrl || item.youtubeUrl || '',
          drawingUrl: item.drawingUrl || item.driveImageUrl || '',
          driveImageUrl: item.driveImageUrl || item.drawingUrl || '',
          realImageUrl: item.realImageUrl || item.image || item.drawingUrl || '',
          image: item.image || item.realImageUrl || item.drawingUrl || '',
          fromDrive: !!item.drawingUrl,
          fromSheets: true
        };
        newSigns.push(sign);
        cslSheetWordIds.add(sign.id);
      });

      if (newSigns.length > 0) {
        // Merge sheet signs into CSL_DICTIONARY (don't overwrite local custom words)
        newSigns.forEach(sign => {
          const existingIdx = CSL_DICTIONARY.findIndex(w => w.id === sign.id);
          if (existingIdx === -1) {
            CSL_DICTIONARY.unshift(sign);
          }
        });

        // Also persist to localStorage so they work offline
        try {
          let stored = JSON.parse(localStorage.getItem('csl_custom_words') || '[]');
          if (!Array.isArray(stored)) stored = [];
          newSigns.forEach(sign => {
            const idx = stored.findIndex(w => w.id === sign.id);
            if (idx === -1) stored.unshift(sign);
          });
          localStorage.setItem('csl_custom_words', JSON.stringify(stored));
        } catch (e) {
          console.warn('Could not cache sheet words to localStorage:', e);
        }

        renderCategories();
        renderAlphabetBar();
        renderWordGrid();
      }
    } catch (err) {
      console.warn('Could not load from Google Sheets:', err);
    }
  }

  function init() {
    initDOMElements();
    loadCustomWords();
    loadModifiedWords();

    // --- Auto-load from Google Sheets (cloud sync for PC <-> phone) ---
    const sheetsUrl = CSL_CONFIG.GOOGLE_SHEETS_API_URL || localStorage.getItem('csl_sheets_api_url');
    if (sheetsUrl) {
      loadFromGoogleSheets(sheetsUrl);
      // Trigger Drive folder scan (new image files -> new words in the sheet)
      triggerDriveFolderSync(sheetsUrl);
    }

    // --- Sync all existing words to Google Sheets (PC <-> phone cloud sync) ---
    if (sheetsUrl) {
      syncAllWordsToSheets();
    }

    applyAccessibilitySettings();
    updateFavoritesBadge();

    // Check for existing admin session
    checkAdminSession();

    // Render Initial UI
    renderCategories();
    renderAlphabetBar();
    renderWordGrid();

    // Event Listeners
    if (DOM.searchInput) {
      DOM.searchInput.addEventListener('input', handleSearchInput);
      DOM.searchInput.addEventListener('focus', () => {
        if (state.searchQuery.trim().length > 0) renderAutocomplete(state.searchQuery);
      });
      DOM.searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (DOM.searchSuggestions) DOM.searchSuggestions.classList.add('hidden');
          state.showWordGrid = true;
          renderWordGrid();
          if (DOM.wordGridResultsHeader) {
            DOM.wordGridResultsHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    }

    if (DOM.clearSearchBtn) {
      DOM.clearSearchBtn.addEventListener('click', () => {
        state.searchQuery = '';
        DOM.searchInput.value = '';
        DOM.clearSearchBtn.classList.add('hidden');
        if (DOM.searchSuggestions) DOM.searchSuggestions.classList.add('hidden');
        if (state.selectedCategory === 'all' && state.selectedConsonant === 'all' && !state.filterPopularOnly && !state.filterFavoritesOnly) {
          state.showWordGrid = false;
        }
        renderWordGrid();
        DOM.searchInput.focus();
      });
    }

    // Show words on Home button
    if (DOM.btnShowWordsHome) {
      DOM.btnShowWordsHome.addEventListener('click', () => {
        state.showWordGrid = true;
        renderWordGrid();
        if (DOM.wordGridResultsHeader) {
          DOM.wordGridResultsHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    // Close autocomplete on click outside
    document.addEventListener('click', (e) => {
      if (DOM.searchSuggestions && !e.target.closest('#search-container')) {
        DOM.searchSuggestions.classList.add('hidden');
      }
    });

    // Modal Events
    if (DOM.modalCloseBtn) DOM.modalCloseBtn.addEventListener('click', closeModal);
    if (DOM.detailModal) {
      DOM.detailModal.addEventListener('click', (e) => {
        if (e.target === DOM.detailModal) closeModal();
      });
    }

    // Lightbox Events
    if (DOM.lightboxCloseBtn) DOM.lightboxCloseBtn.addEventListener('click', closeLightbox);
    if (DOM.imageLightboxModal) {
      DOM.imageLightboxModal.addEventListener('click', (e) => {
        if (e.target === DOM.imageLightboxModal) closeLightbox();
      });
    }

    if (DOM.modalFavoriteBtn) {
      DOM.modalFavoriteBtn.addEventListener('click', () => {
        if (state.currentWord) toggleFavorite(state.currentWord.id);
      });
    }

    if (DOM.modalSpeakBtn) {
      DOM.modalSpeakBtn.addEventListener('click', () => {
        if (state.currentWord) speakWord(state.currentWord.wordKh, state.currentWord.wordEn);
      });
    }

    if (DOM.modalShareBtn) {
      DOM.modalShareBtn.addEventListener('click', shareCurrentSign);
    }

    if (DOM.modalPrevBtn) {
      DOM.modalPrevBtn.addEventListener('click', () => navigateModalSign(-1));
    }

    if (DOM.modalNextBtn) {
      DOM.modalNextBtn.addEventListener('click', () => navigateModalSign(1));
    }

    if (DOM.toggleSlowMoBtn) DOM.toggleSlowMoBtn.addEventListener('click', toggleSlowMotion);
    if (DOM.speedSelect) {
      DOM.speedSelect.addEventListener('change', (e) => setPlaybackSpeed(e.target.value));
    }
    if (DOM.replayLoopBtn) {
      DOM.replayLoopBtn.addEventListener('click', () => {
        applyPlaybackSpeed();
      });
    }
    if (DOM.toggleCameraBtn) {
      DOM.toggleCameraBtn.addEventListener('click', toggleCameraPractice);
    }

    // Top Nav Events
    if (DOM.navLogo) {
      DOM.navLogo.addEventListener('click', (e) => {
        e.preventDefault();
        resetAllFilters();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    if (DOM.btnNavHome) {
      DOM.btnNavHome.addEventListener('click', (e) => {
        e.preventDefault();
        resetAllFilters();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    if (DOM.btnNavPopular) {
      DOM.btnNavPopular.addEventListener('click', (e) => {
        e.preventDefault();
        state.filterPopularOnly = !state.filterPopularOnly;
        state.filterFavoritesOnly = false;
        if (state.filterPopularOnly) {
          state.showWordGrid = true;
        } else if (state.selectedCategory === 'all' && state.selectedConsonant === 'all' && state.searchQuery.trim() === '') {
          state.showWordGrid = false;
        }
        renderWordGrid();
        if (state.showWordGrid && DOM.dictionaryContent) {
          DOM.dictionaryContent.scrollIntoView({ behavior: 'smooth' });
        }
      });
    }

    if (DOM.btnNavFavorites) {
      DOM.btnNavFavorites.addEventListener('click', (e) => {
        e.preventDefault();
        state.filterFavoritesOnly = !state.filterFavoritesOnly;
        state.filterPopularOnly = false;
        if (state.filterFavoritesOnly) {
          state.showWordGrid = true;
        } else if (state.selectedCategory === 'all' && state.selectedConsonant === 'all' && state.searchQuery.trim() === '') {
          state.showWordGrid = false;
        }
        renderWordGrid();
        if (state.showWordGrid && DOM.dictionaryContent) {
          DOM.dictionaryContent.scrollIntoView({ behavior: 'smooth' });
        }
      });
    }

    if (DOM.btnNavAbout) {
      DOM.btnNavAbout.addEventListener('click', (e) => {
        e.preventDefault();
        if (DOM.aboutModal) {
          DOM.aboutModal.classList.remove('hidden');
          DOM.aboutModal.classList.add('flex');
        }
      });
    }

    if (DOM.btnNavHelp) {
      DOM.btnNavHelp.addEventListener('click', (e) => {
        e.preventDefault();
        if (DOM.helpModal) {
          DOM.helpModal.classList.remove('hidden');
          DOM.helpModal.classList.add('flex');
        }
      });
    }

    // Contrast and Font Size Adjusters
    if (DOM.toggleContrastBtn) DOM.toggleContrastBtn.addEventListener('click', toggleHighContrast);
    if (DOM.btnFontDecrease) DOM.btnFontDecrease.addEventListener('click', () => setFontSize(-1));
    if (DOM.btnFontIncrease) DOM.btnFontIncrease.addEventListener('click', () => setFontSize(1));

    // Heading Font Style Switcher
    if (DOM.fontFamilyToggle && DOM.fontFamilyMenu) {
      DOM.fontFamilyToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        DOM.fontFamilyMenu.classList.toggle('hidden');
      });

      document.querySelectorAll('.font-select-option').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const font = btn.getAttribute('data-font');
          if (font) {
            state.headingFont = font;
            localStorage.setItem('csl_heading_font', font);
            applyHeadingFont();
            DOM.fontFamilyMenu.classList.add('hidden');
            showToast(
              font === 'koulen' ? 'បានប្ដូរទៅពុម្ពអក្សរ គូលែន (Koulen)' :
              font === 'kantumruy' ? 'បានប្ដូរទៅពុម្ពអក្សរ កន្ទុំរុយ (Kantumruy Pro)' :
              'បានប្ដូរទៅពុម្ពអក្សរ មូល (Moul)',
              'success'
            );
          }
        });
      });

      document.addEventListener('click', (e) => {
        if (DOM.fontFamilyMenu && !DOM.fontFamilyToggle.contains(e.target)) {
          DOM.fontFamilyMenu.classList.add('hidden');
        }
      });
    }

    // About and Help Close Buttons
    document.querySelectorAll('.close-extra-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        if (DOM.aboutModal) DOM.aboutModal.classList.add('hidden');
        if (DOM.helpModal) DOM.helpModal.classList.add('hidden');
      });
    });

    setupAddAndImportEvents();
    setupMediaEditEvents();
    setupKeyboardShortcuts();

    // Admin Login Form Events
    const adminLoginModal = document.getElementById('admin-login-modal');
    const adminLoginForm = document.getElementById('admin-login-form');
    const adminLoginCancel = document.getElementById('admin-login-cancel');
    const adminUsername = document.getElementById('admin-username');
    const adminPassword = document.getElementById('admin-password');
    const adminLoginError = document.getElementById('admin-login-error');

    // Open admin login modal when clicking admin badge
    document.addEventListener('click', (e) => {
      if ((e.target.closest('#admin-badge') || e.target.closest('#btn-open-admin-login')) && !state.isAdmin) {
        e.preventDefault();
        if (adminLoginModal) adminLoginModal.classList.remove('hidden');
        if (adminLoginModal) adminLoginModal.classList.add('flex');
        if (adminUsername) adminUsername.focus();
      }
    });

    if (adminLoginForm) {
      adminLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = adminUsername ? adminUsername.value : '';
        const password = adminPassword ? adminPassword.value : '';
        if (adminLogin(username, password)) {
          if (adminLoginModal) {
            adminLoginModal.classList.add('hidden');
            adminLoginModal.classList.remove('flex');
          }
          if (adminUsername) adminUsername.value = '';
          if (adminPassword) adminPassword.value = '';
          if (adminLoginError) adminLoginError.classList.add('hidden');
          // Start polling after login
          startRealTimePolling();
        } else {
          if (adminLoginError) {
            adminLoginError.classList.remove('hidden');
            adminLoginError.textContent = 'ឈ្មោះអ្នកប្រើ ឬពាក្យសំងាត់មិនត្រឹមត្រូវ!';
          }
        }
      });
    }

    if (adminLoginCancel) {
      adminLoginCancel.addEventListener('click', () => {
        if (adminLoginModal) {
          adminLoginModal.classList.add('hidden');
          adminLoginModal.classList.remove('flex');
        }
        if (adminLoginError) adminLoginError.classList.add('hidden');
        if (adminUsername) adminUsername.value = '';
        if (adminPassword) adminPassword.value = '';
      });
    }

    // Close modal on outside click
    if (adminLoginModal) {
      adminLoginModal.addEventListener('click', (e) => {
        if (e.target === adminLoginModal) {
          adminLoginModal.classList.add('hidden');
          adminLoginModal.classList.remove('flex');
        }
      });
    }

    // Check URL hash for direct sign opening e.g. #sign=csl-drive-krasuong-baristhan
    if (window.location.hash && window.location.hash.includes('sign=')) {
      const signId = window.location.hash.split('sign=')[1].split('&')[0];
      if (signId) openDetailModal(signId);
    }

    // Start real-time polling for updates
    startRealTimePolling();
  }

  // --- CUSTOM WORD & BATCH IMPORT SYSTEM ---
  function sanitizeCustomWord(item) {
    if (!item) return null;
    const wordKh = String(item.wordKh || '').trim();
    const wordEn = String(item.wordEn || '').trim();
    if (!wordKh && !wordEn) return null;

    const consonant = item.consonant ? String(item.consonant).trim() : (wordKh ? wordKh.charAt(0) : 'ក');
    const category = item.category || 'daily';
    const phonetic = item.phonetic ? String(item.phonetic).trim() : wordEn;
    const description = item.description || `ធ្វើសញ្ញាសម្រាប់ពាក្យ "${wordKh}" (${wordEn})។`;
    const exampleKh = item.exampleKh || `នេះគឺជាសញ្ញាសម្រាប់ពាក្យ ${wordKh}។`;
    const exampleEn = item.exampleEn || `This is the sign for ${wordEn}.`;
    const tags = Array.isArray(item.tags) && item.tags.length > 0 
      ? item.tags 
      : [wordKh, wordEn.toLowerCase(), (phonetic || '').toLowerCase()].filter(Boolean);

    const rawDrawing = item.driveImageUrl || item.drawingUrl || item.pictureUrl || item.image || '';
    const normDrawing = normalizeDriveImageUrl(rawDrawing);
    const rawPicture = item.realImageUrl || item.pictureUrl || item.image || '';
    const normPicture = normalizeDriveImageUrl(rawPicture);
    const rawVideo = item.youtubeUrl || item.videoUrl || item.videoPlaceholder || '';
    const ytUrl = item.youtubeUrl || (getYouTubeEmbedUrl(rawVideo) ? rawVideo : '');

    return {
      id: item.id || `csl-custom-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      wordKh,
      wordEn,
      phonetic,
      category,
      consonant,
      level: item.level || 'កម្រិតដំបូង (Beginner)',
      popular: item.popular !== undefined ? !!item.popular : true,
      tags,
      handshape: item.handshape || 'បាតដៃលាតរាបស្មើ',
      location: item.location || 'នៅពីមុខដើមទ្រូង',
      movement: item.movement || 'រំកិលរលាស់ដៃទៅមុខ',
      facialExpression: item.facialExpression || 'ទឹកមុខធម្មតា រាក់ទាក់',
      description,
      exampleKh,
      exampleEn,
      related: Array.isArray(item.related) ? item.related : [],
      gestureType: item.gestureType || 'salute-wave',
      youtubeUrl: ytUrl,
      videoPlaceholder: rawVideo || normDrawing || 'assets/videos/custom.mp4',
      videoUrl: rawVideo,
      driveImageUrl: normDrawing,
      realImageUrl: normPicture || normDrawing,
      image: normPicture || normDrawing,
      fromDrive: !!normDrawing,
      fromSheets: !!item.fromSheets
    };
  }

  function loadCustomWords() {
    try {
      const stored = JSON.parse(localStorage.getItem('csl_custom_words') || '[]');
      if (Array.isArray(stored) && stored.length > 0) {
        stored.forEach(rawWord => {
          const customWord = sanitizeCustomWord(rawWord);
          if (!customWord) return;
          const existingIdx = CSL_DICTIONARY.findIndex(w => w.id === customWord.id);
          if (existingIdx !== -1) {
            CSL_DICTIONARY[existingIdx] = customWord;
          } else {
            CSL_DICTIONARY.unshift(customWord);
          }
        });
      }
    } catch (err) {
      console.warn("Could not load custom words:", err);
    }
  }

  function saveCustomWord(newWord) {
    if (!requireAdmin()) return;
    if (!newWord) return;
    saveCustomWordsBatch([newWord]);
  }

  function saveCustomWordsBatch(wordList) {
    if (!requireAdmin()) return;
    if (!Array.isArray(wordList) || wordList.length === 0) return;

    // --- Sync to Google Sheets (cloud sync for PC <-> phone) ---
    const sheetsUrl = CSL_CONFIG.GOOGLE_SHEETS_API_URL || localStorage.getItem('csl_sheets_api_url');
    if (sheetsUrl) {
      wordList.forEach(sign => {
        if (cslSheetWordIds.has(sign.id)) return; // already in the sheet
        cslSheetWordIds.add(sign.id);
        fetch('/api/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: sheetsUrl,
            method: 'POST',
            body: {
              id: sign.id,
              wordKh: sign.wordKh,
              wordEn: sign.wordEn,
              phonetic: sign.phonetic,
              category: sign.category,
              consonant: sign.consonant,
              youtubeUrl: sign.youtubeUrl || sign.videoUrl || '',
              videoUrl: sign.videoUrl || '',
              drawingUrl: sign.drawingUrl || sign.driveImageUrl || '',
              driveImageUrl: sign.driveImageUrl || sign.drawingUrl || '',
              realImageUrl: sign.realImageUrl || sign.image || '',
              image: sign.image || sign.realImageUrl || '',
              description: sign.description,
              handshape: sign.handshape,
              location: sign.location,
              movement: sign.movement,
              facialExpression: sign.facialExpression,
              exampleKh: sign.exampleKh,
              exampleEn: sign.exampleEn,
              level: sign.level,
              popular: !!sign.popular
            }
          })
        }).catch(err => {
          console.warn('Google Sheets sync failed for', sign.wordKh, err);
        });
      });
    }

    const sanitizedList = [];
    wordList.forEach(raw => {
      const sanitized = sanitizeCustomWord(raw);
      if (sanitized) {
        // 1. Add/update in-memory CSL_DICTIONARY FIRST
        const existingIdx = CSL_DICTIONARY.findIndex(w => w.id === sanitized.id);
        if (existingIdx !== -1) {
          CSL_DICTIONARY[existingIdx] = sanitized;
        } else {
          CSL_DICTIONARY.unshift(sanitized);
        }
        sanitizedList.push(sanitized);
      }
    });

    if (sanitizedList.length === 0) return;

    // 2. Ensure Word Grid is activated and filters reset to reveal new word(s)
    state.showWordGrid = true;
    state.selectedCategory = 'all';
    state.selectedConsonant = 'all';
    state.searchQuery = '';
    state.filterPopularOnly = false;
    state.filterFavoritesOnly = false;
    if (DOM.searchInput) DOM.searchInput.value = '';

    // 3. Re-render UI components
    renderCategories();
    renderAlphabetBar();
    renderWordGrid();

    // 4. Reveal dictionary container & scroll smoothly to results
    if (DOM.dictionaryContent) DOM.dictionaryContent.classList.remove('hidden');
    if (DOM.wordGridResultsHeader) {
      DOM.wordGridResultsHeader.classList.remove('hidden');
      setTimeout(() => {
        DOM.wordGridResultsHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }

    // 5. Persist to localStorage safely with quota protection
    try {
      let stored = JSON.parse(localStorage.getItem('csl_custom_words') || '[]');
      if (!Array.isArray(stored)) stored = [];

      sanitizedList.forEach(item => {
        const idx = stored.findIndex(w => w.id === item.id);
        if (idx !== -1) {
          stored[idx] = item;
        } else {
          stored.unshift(item);
        }
      });

      try {
        localStorage.setItem('csl_custom_words', JSON.stringify(stored));
      } catch (quotaErr) {
        console.warn("Storage quota exceeded in custom_words, stripping large data URLs for storage:", quotaErr);
        const safeStored = stored.map(w => {
          const clone = { ...w };
          if (clone.videoUrl && clone.videoUrl.startsWith('data:video/')) {
            clone.videoUrl = '';
            clone.videoPlaceholder = '';
          }
          if (clone.realImageUrl && clone.realImageUrl.length > 500000) {
            clone.realImageUrl = '';
            clone.image = '';
          }
          if (clone.driveImageUrl && clone.driveImageUrl.length > 500000) {
            clone.driveImageUrl = '';
          }
          return clone;
        });
        try {
          localStorage.setItem('csl_custom_words', JSON.stringify(safeStored));
        } catch (e2) {
          console.error("LocalStorage completely full, cannot write custom words:", e2);
        }
      }
    } catch (err) {
      console.error("Error saving custom words:", err);
    }
  }

  // --- SYNC ALL EXISTING WORDS TO GOOGLE SHEETS (PC <-> phone cloud sync) ---
  async function syncAllWordsToSheets() {
    const sheetsUrl = CSL_CONFIG.GOOGLE_SHEETS_API_URL || localStorage.getItem('csl_sheets_api_url');
    if (!sheetsUrl) {
      console.warn('No Google Sheets API URL configured, skipping full sync');
      return;
    }

    // Fetch existing sheet words so we don't append duplicate rows
    try {
      const items = await fetchSheetWords(sheetsUrl);
      items.forEach(item => { if (item && item.id) cslSheetWordIds.add(item.id); });
    } catch (e) {
      console.warn('Could not load existing sheet words:', e);
    }

    const allWords = [...CSL_DICTIONARY];
    console.log('Syncing', allWords.length, 'words to Google Sheets...');

    allWords.forEach(sign => {
      if (cslSheetWordIds.has(sign.id)) return; // already in the sheet
      cslSheetWordIds.add(sign.id); // mark as queued to avoid duplicate concurrent syncs
      fetch('/api/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: sheetsUrl,
          method: 'POST',
          body: {
            id: sign.id,
            wordKh: sign.wordKh,
            wordEn: sign.wordEn,
            phonetic: sign.phonetic,
            category: sign.category,
            consonant: sign.consonant,
            youtubeUrl: sign.youtubeUrl || sign.videoUrl || '',
            videoUrl: sign.videoUrl || '',
            drawingUrl: sign.drawingUrl || sign.driveImageUrl || '',
            driveImageUrl: sign.driveImageUrl || sign.drawingUrl || '',
            realImageUrl: sign.realImageUrl || sign.image || '',
            image: sign.image || sign.realImageUrl || '',
            description: sign.description,
            handshape: sign.handshape,
            location: sign.location,
            movement: sign.movement,
            facialExpression: sign.facialExpression,
            exampleKh: sign.exampleKh,
            exampleEn: sign.exampleEn,
            level: sign.level,
            popular: !!sign.popular
          }
        })
      }).catch(err => {
        console.warn('Google Sheets full sync failed for', sign.wordKh, err);
      });
    });
  }


  function openAddModal() {
    if (!requireAdmin()) return;
    if (DOM.addWordModal) {
      DOM.addWordModal.classList.remove('hidden');
      DOM.addWordModal.classList.add('flex');
    }
  }

  function closeAddModal() {
    if (DOM.addWordModal) {
      DOM.addWordModal.classList.add('hidden');
      DOM.addWordModal.classList.remove('flex');
    }
  }

  // --- MEDIA EDIT & UPLOAD EVENT HANDLERS ---
  function setupMediaEditEvents() {
    // Edit & Save Action Bar Buttons
    if (DOM.modalEditBtn) {
      DOM.modalEditBtn.addEventListener('click', enterModalEditMode);
    }
    if (DOM.modalSaveBtn) {
      DOM.modalSaveBtn.addEventListener('click', saveModalChanges);
    }
    if (DOM.modalCancelEditBtn) {
      DOM.modalCancelEditBtn.addEventListener('click', exitModalEditMode);
    }

    // Quick Edit Column Buttons
    if (DOM.btnQuickEditDrawing) {
      DOM.btnQuickEditDrawing.addEventListener('click', () => handleQuickEdit('drawing'));
    }
    if (DOM.btnQuickEditVideo) {
      DOM.btnQuickEditVideo.addEventListener('click', () => handleQuickEdit('video'));
    }
    if (DOM.btnQuickEditPicture) {
      DOM.btnQuickEditPicture.addEventListener('click', () => handleQuickEdit('picture'));
    }

    // Column 1: Drawing File Upload Handler
    if (DOM.inputDrawingFile) {
      DOM.inputDrawingFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvt) => {
          const dataUrl = loadEvt.target.result;
          if (DOM.inputDrawingUrl) DOM.inputDrawingUrl.value = dataUrl;
          if (DOM.drawingMediaTarget) {
            DOM.drawingMediaTarget.innerHTML = `
              <img id="modal-drawing-img" src="${dataUrl}" alt="CSL Sign Drawing" class="w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105">
            `;
          }
          showToast('បានជ្រើសរូបភាពគំនូរ!', file.name);
        };
        reader.readAsDataURL(file);
      });
    }

    // Column 1: Drawing URL Live Input Handler
    if (DOM.inputDrawingUrl) {
      DOM.inputDrawingUrl.addEventListener('input', () => {
        const url = DOM.inputDrawingUrl.value.trim();
        if (url && DOM.drawingMediaTarget) {
          DOM.drawingMediaTarget.innerHTML = `
            <img id="modal-drawing-img" src="${url}" alt="CSL Sign Drawing" class="w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105" onerror="this.onerror=null;">
          `;
        }
      });
    }

    // Column 2: Video File Upload Handler
    if (DOM.inputVideoFile) {
      DOM.inputVideoFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvt) => {
          const dataUrl = loadEvt.target.result;
          if (DOM.inputVideoUrl) DOM.inputVideoUrl.value = dataUrl;
          if (DOM.gestureVisualContainer) {
            DOM.gestureVisualContainer.innerHTML = `
              <div id="gesture-screen" class="relative w-full h-full flex items-center justify-center p-2 bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
                <video id="csl-modal-video" src="${dataUrl}" class="w-full h-full object-contain rounded-xl" autoplay loop muted playsinline></video>
              </div>
            `;
            applyPlaybackSpeed();
          }
          showToast('បានជ្រើសរើសវីដេអូ!', file.name);
        };
        reader.readAsDataURL(file);
      });
    }

    // Column 2: Video Gesture Type Selector Live Preview
    if (DOM.selectGestureType) {
      DOM.selectGestureType.addEventListener('change', (e) => {
        const newType = e.target.value;
        const currentWord = state.currentWord;
        if (!currentWord) return;
        const videoSrc = DOM.inputVideoUrl ? DOM.inputVideoUrl.value.trim() : '';
        if (!videoSrc) {
          const cat = CSL_CATEGORIES.find(c => c.id === currentWord.category) || {};
          const svgIllustration = generateGestureIllustration(newType, currentWord.wordKh, cat.color || '#1E40AF', true);
          if (DOM.gestureVisualContainer) {
            DOM.gestureVisualContainer.innerHTML = `
              <div id="gesture-screen" class="relative w-full h-full flex items-center justify-center p-3 bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
                <div class="relative w-full h-full flex items-center justify-center transform transition-transform duration-300" id="svg-player-target">
                  ${svgIllustration}
                </div>
              </div>
            `;
            applyPlaybackSpeed();
          }
        }
      });
    }

    // Column 3: Picture File Upload Handler
    if (DOM.inputPictureFile) {
      DOM.inputPictureFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvt) => {
          const dataUrl = loadEvt.target.result;
          if (DOM.inputPictureUrl) DOM.inputPictureUrl.value = dataUrl;
          if (DOM.pictureMediaTarget) {
            DOM.pictureMediaTarget.innerHTML = `
              <img id="modal-related-img" src="${dataUrl}" alt="Real Object" class="w-full h-full object-cover rounded-xl transition-transform duration-500 group-hover:scale-105">
            `;
          }
          showToast('បានជ្រើសរូបភាពជាក់ស្ដែង!', file.name);
        };
        reader.readAsDataURL(file);
      });
    }

    // Column 3: Picture URL Live Input Handler
    if (DOM.inputPictureUrl) {
      DOM.inputPictureUrl.addEventListener('input', () => {
        const url = DOM.inputPictureUrl.value.trim();
        if (url && DOM.pictureMediaTarget) {
          DOM.pictureMediaTarget.innerHTML = `
            <img id="modal-related-img" src="${url}" alt="Real Object" class="w-full h-full object-cover rounded-xl transition-transform duration-500 group-hover:scale-105" onerror="this.onerror=null;">
          `;
        }
      });
    }
  }

  function setupAddAndImportEvents() {
    if (DOM.btnOpenAddModal) {
      DOM.btnOpenAddModal.addEventListener('click', openAddModal);
    }

    document.querySelectorAll('.close-add-modal-btn').forEach(btn => {
      btn.addEventListener('click', closeAddModal);
    });

    if (DOM.closeAddModalBtn) {
      DOM.closeAddModalBtn.addEventListener('click', closeAddModal);
    }

    if (DOM.tabAddSingle && DOM.tabAddBatch) {
      DOM.tabAddSingle.addEventListener('click', () => {
        DOM.tabAddSingle.className = 'pb-2.5 px-4 font-bold text-sm text-blue-600 border-b-2 border-blue-600';
        DOM.tabAddBatch.className = 'pb-2.5 px-4 font-bold text-sm text-slate-500 hover:text-slate-800 border-b-2 border-transparent';
        if (DOM.formAddWord) DOM.formAddWord.classList.remove('hidden');
        if (DOM.panelAddBatch) DOM.panelAddBatch.classList.add('hidden');
      });

      DOM.tabAddBatch.addEventListener('click', () => {
        DOM.tabAddBatch.className = 'pb-2.5 px-4 font-bold text-sm text-blue-600 border-b-2 border-blue-600';
        DOM.tabAddSingle.className = 'pb-2.5 px-4 font-bold text-sm text-slate-500 hover:text-slate-800 border-b-2 border-transparent';
        if (DOM.formAddWord) DOM.formAddWord.classList.add('hidden');
        if (DOM.panelAddBatch) DOM.panelAddBatch.classList.remove('hidden');
      });
    }

    // Drawing/Picture URL & File Upload with Live Thumbnail Preview
    const inputAddDrawingUrl = document.getElementById('add-drawing-url');
    const inputAddDrawingFile = document.getElementById('add-drawing-file');
    const previewBox = document.getElementById('add-drawing-preview-box');
    const previewImg = document.getElementById('add-drawing-preview-img');
    const btnClearPreview = document.getElementById('btn-clear-add-drawing');

    function updateAddDrawingPreview(src) {
      if (!previewBox || !previewImg) return;
      if (src) {
        previewImg.src = src;
        previewBox.classList.remove('hidden');
      } else {
        previewImg.src = '';
        previewBox.classList.add('hidden');
      }
    }

    if (inputAddDrawingUrl) {
      inputAddDrawingUrl.addEventListener('input', () => {
        const val = inputAddDrawingUrl.value.trim();
        const norm = normalizeDriveImageUrl(val);
        if (norm) {
          updateAddDrawingPreview(norm);
        } else {
          updateAddDrawingPreview('');
        }
      });
      inputAddDrawingUrl.addEventListener('change', () => {
        const val = inputAddDrawingUrl.value.trim();
        const norm = normalizeDriveImageUrl(val);
        if (norm) {
          inputAddDrawingUrl.value = norm;
          updateAddDrawingPreview(norm);
        }
      });
    }

    if (inputAddDrawingFile) {
      inputAddDrawingFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvent) => {
          const res = loadEvent.target.result;
          if (inputAddDrawingUrl) inputAddDrawingUrl.value = res;
          updateAddDrawingPreview(res);
        };
        reader.readAsDataURL(file);
      });
    }

    if (btnClearPreview) {
      btnClearPreview.addEventListener('click', () => {
        if (inputAddDrawingUrl) inputAddDrawingUrl.value = '';
        if (inputAddDrawingFile) inputAddDrawingFile.value = '';
        updateAddDrawingPreview('');
      });
    }

    // Video URL & File Upload with Live Status Preview
    const inputAddVideoUrl = document.getElementById('add-video-url');
    const inputAddVideoFile = document.getElementById('add-video-file');
    const videoPreviewBox = document.getElementById('add-video-preview-box');
    const videoFilename = document.getElementById('add-video-filename');
    const btnClearVideoPreview = document.getElementById('btn-clear-add-video');

    function updateAddVideoPreview(nameOrUrl) {
      if (!videoPreviewBox) return;
      if (nameOrUrl) {
        if (videoFilename) {
          if (nameOrUrl.startsWith('data:video') || nameOrUrl.startsWith('blob:')) {
            videoFilename.textContent = 'វីដេអូរួចរាល់';
          } else {
            videoFilename.textContent = nameOrUrl.length > 20 ? (nameOrUrl.substring(0, 18) + '...') : nameOrUrl;
          }
        }
        videoPreviewBox.classList.remove('hidden');
      } else {
        videoPreviewBox.classList.add('hidden');
      }
    }

    if (inputAddVideoUrl) {
      inputAddVideoUrl.addEventListener('input', () => {
        const val = inputAddVideoUrl.value.trim();
        updateAddVideoPreview(val);
      });
      inputAddVideoUrl.addEventListener('change', () => {
        const val = inputAddVideoUrl.value.trim();
        updateAddVideoPreview(val);
      });
    }

    if (inputAddVideoFile) {
      inputAddVideoFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvent) => {
          const res = loadEvent.target.result;
          if (inputAddVideoUrl) inputAddVideoUrl.value = res;
          updateAddVideoPreview(file.name || 'វីដេអូរួចរាល់');
        };
        reader.readAsDataURL(file);
      });
    }

    if (btnClearVideoPreview) {
      btnClearVideoPreview.addEventListener('click', () => {
        if (inputAddVideoUrl) inputAddVideoUrl.value = '';
        if (inputAddVideoFile) inputAddVideoFile.value = '';
        updateAddVideoPreview('');
      });
    }

    // Submit single sign form
    if (DOM.formAddWord) {
      DOM.formAddWord.addEventListener('submit', (e) => {
        if (!requireAdmin()) return;
        e.preventDefault();
        const wordKh = document.getElementById('add-word-kh').value.trim();
        const wordEn = document.getElementById('add-word-en').value.trim();
        if (!wordKh || !wordEn) return;

        const consonant = document.getElementById('add-word-consonant').value.trim() || wordKh.charAt(0);
        const category = document.getElementById('add-word-category').value;
        const phonetic = document.getElementById('add-word-phonetic').value.trim() || wordEn;
        const handshape = document.getElementById('add-handshape')?.value?.trim() || 'បាតដៃលាតរាបស្មើ';
        const location = document.getElementById('add-location')?.value?.trim() || 'នៅពីមុខដើមទ្រូង';
        const movement = document.getElementById('add-movement')?.value?.trim() || 'រំកិលរលាស់ដៃទៅមុខ';
        const facial = document.getElementById('add-facial')?.value?.trim() || 'ទឹកមុខធម្មតា រាក់ទាក់';
        const description = document.getElementById('add-description').value.trim() || `ធ្វើសញ្ញាសម្រាប់ពាក្យ "${wordKh}" (${wordEn})។`;
        const exampleKh = document.getElementById('add-example-kh').value.trim() || `នេះគឺជាសញ្ញាសម្រាប់ពាក្យ ${wordKh}។`;
        const exampleEn = document.getElementById('add-example-en').value.trim() || `This is the sign for ${wordEn}.`;
        const rawDrawingUrl = document.getElementById('add-drawing-url')?.value?.trim() || '';
        const drawingUrl = normalizeDriveImageUrl(rawDrawingUrl);
        const videoUrl = document.getElementById('add-video-url').value.trim();

        const newSign = {
          id: `csl-custom-${Date.now()}`,
          wordKh,
          wordEn,
          phonetic,
          category,
          consonant,
          level: 'កម្រិតដំបូង (Beginner)',
          popular: true,
          tags: [wordKh, wordEn.toLowerCase(), phonetic.toLowerCase()],
          handshape,
          location,
          movement,
          facialExpression: facial,
          description,
          exampleKh,
          exampleEn,
          related: [],
          gestureType: 'salute-wave',
          videoPlaceholder: videoUrl || (drawingUrl || 'assets/videos/custom.mp4'),
          videoUrl: videoUrl || '',
          youtubeUrl: getYouTubeEmbedUrl(videoUrl) ? videoUrl : '',
          driveImageUrl: drawingUrl,
          realImageUrl: drawingUrl,
          image: drawingUrl,
          fromDrive: !!drawingUrl
        };

        saveCustomWord(newSign);
        DOM.formAddWord.reset();
        updateAddDrawingPreview('');
        updateAddVideoPreview('');
        closeAddModal();
        showToast('បានបញ្ចូលពាក្យថ្មីជោគជ័យ!', `ពាក្យ "${wordKh}" (${wordEn}) ត្រូវបានបញ្ចូលទៅក្នុងប្រព័ន្ធ។`);
        openDetailModal(newSign.id);
      });
    }

    // Batch JSON Import
    if (DOM.btnSubmitBatchImport && DOM.batchImportTextarea) {
      DOM.btnSubmitBatchImport.addEventListener('click', () => {
        if (!requireAdmin()) return;
        const raw = DOM.batchImportTextarea.value.trim();
        if (!raw) {
          alert('សូមបញ្ចូលទិន្នន័យ JSON ឬបញ្ជីពាក្យជាមុនសិន!');
          return;
        }

        try {
          const parsed = JSON.parse(raw);
          const items = Array.isArray(parsed) ? parsed : [parsed];
          const newSigns = [];

          items.forEach(item => {
            if (item.wordKh && item.wordEn) {
              const rawDrawing = item.driveImageUrl || item.drawingUrl || item.pictureUrl || item.image || '';
              const normDrawing = normalizeDriveImageUrl(rawDrawing);
              const rawPicture = item.realImageUrl || item.pictureUrl || item.image || '';
              const normPicture = normalizeDriveImageUrl(rawPicture);
              const rawVideo = item.youtubeUrl || item.videoUrl || item.videoPlaceholder || '';

              const newSign = {
                id: item.id || `csl-batch-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                wordKh: item.wordKh,
                wordEn: item.wordEn,
                phonetic: item.phonetic || item.wordEn,
                category: item.category || 'daily',
                consonant: item.consonant || item.wordKh.charAt(0),
                level: item.level || 'កម្រិតដំបូង (Beginner)',
                popular: !!item.popular,
                tags: item.tags || [item.wordKh, item.wordEn.toLowerCase()],
                handshape: item.handshape || 'បាតដៃលាតរាបស្មើ',
                location: item.location || 'នៅពីមុខដើមទ្រូង',
                movement: item.movement || 'រំកិលរលាស់ដៃទៅមុខ',
                facialExpression: item.facialExpression || 'ទឹកមុខធម្មតា រាក់ទាក់',
                description: item.description || `សញ្ញាសម្រាប់ពាក្យ "${item.wordKh}"`,
                exampleKh: item.exampleKh || `ឧទាហរណ៍៖ ${item.wordKh}`,
                exampleEn: item.exampleEn || `Example: ${item.wordEn}`,
                related: item.related || [],
                gestureType: item.gestureType || 'salute-wave',
                youtubeUrl: item.youtubeUrl || (getYouTubeEmbedUrl(rawVideo) ? rawVideo : ''),
                videoPlaceholder: rawVideo || normDrawing || '',
                videoUrl: rawVideo,
                driveImageUrl: normDrawing,
                realImageUrl: normPicture || normDrawing,
                image: normPicture || normDrawing,
                fromDrive: !!normDrawing
              };

              newSigns.push(newSign);
            }
          });

          if (newSigns.length > 0) {
            saveCustomWordsBatch(newSigns);
          }
          closeAddModal();
          DOM.batchImportTextarea.value = '';
          showToast('បាននាំចូលជោគជ័យ!', `បាននាំចូលទិន្នន័យចំនួន ${newSigns.length} ពាក្យ!`);
        } catch (err) {
          alert('មានកំហុសក្នុងការអានទម្រង់ JSON៖ សូមពិនិត្យមើល Syntax នៃកូដ JSON របស់អ្នក។\n\n' + err.message);
        }
      });
    }

    // Export template
    if (DOM.btnExportTemplate && DOM.batchImportTextarea) {
      DOM.btnExportTemplate.addEventListener('click', () => {
        const sample = JSON.stringify([
          {
            "wordKh": "សួស្តី",
            "wordEn": "Hello",
            "phonetic": "Suos-dey",
            "category": "daily",
            "consonant": "ស",
            "drawingUrl": "https://lh3.googleusercontent.com/d/1JSNdE72qmuZSYJ7qKnGVFlSP_-iyXSDe",
            "youtubeUrl": "https://youtu.be/dQw4w9WgXcQ",
            "videoUrl": "https://youtu.be/dQw4w9WgXcQ",
            "description": "លើកបាតដៃបក់ទៅមុខថ្នមៗដើម្បីបង្ហាញការគួរសម និងស្វាគមន៍",
            "exampleKh": "សួស្តី! តើអ្នកសុខសប្បាយជាទេ?",
            "exampleEn": "Hello! How are you?"
          }
        ], null, 2);
        DOM.batchImportTextarea.value = sample;
        alert('បានបង្ហាញគំរូទម្រង់ JSON ក្នុងប្រអប់រួចរាល់!');
      });
    }

    // Google Sheets Auto-Sync Handler (Fully Automatic - no user input needed)
    const sheetsAutoStatus = document.getElementById('sheets-auto-sync-status');
    const sheetsUrl = CSL_CONFIG.GOOGLE_SHEETS_API_URL;

    async function autoSyncSheets() {
      try {
        if (sheetsAutoStatus) {
          sheetsAutoStatus.textContent = 'កំពុងប្រើង...';
        }

        const proxyUrl = '/api/proxy?url=' + encodeURIComponent(sheetsUrl);
        const res = await fetch(proxyUrl, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });
        if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
          const json = await res.json();
          
          const items = Array.isArray(json) ? json : (json.data && Array.isArray(json.data) ? json.data : []);
          if (items.length === 0) {
            if (sheetsAutoStatus) {
              sheetsAutoStatus.className = 'text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold border border-slate-200';
              sheetsAutoStatus.textContent = 'ទទេ';
            }
            return;
          }

          const newSigns = [];
          items.forEach(item => {
            if (item.wordKh && item.wordEn) {
              const rawDrawing = item.driveImageUrl || item.drawingUrl || item.pictureUrl || item.image || '';
              const normDrawing = normalizeDriveImageUrl(rawDrawing);
              const rawPicture = item.realImageUrl || item.pictureUrl || item.image || '';
              const normPicture = normalizeDriveImageUrl(rawPicture);
              const rawVideo = item.youtubeUrl || item.videoUrl || item.videoPlaceholder || '';

              const newSign = {
                id: item.id || `csl-sheet-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                wordKh: item.wordKh,
                wordEn: item.wordEn,
                phonetic: item.phonetic || item.wordEn,
                category: item.category || 'daily',
                consonant: item.consonant || item.wordKh.charAt(0),
                level: item.level || 'កម្រិតដំបូង (Beginner)',
                popular: !!item.popular,
                tags: item.tags || [item.wordKh, item.wordEn.toLowerCase()],
                handshape: item.handshape || 'បាតដៃលាតរាបស្មើ',
                location: item.location || 'នៅពីមុខដើមទ្រូង',
                movement: item.movement || 'រំកិលរលាស់ដៃទៅមុខ',
                facialExpression: item.facialExpression || 'ទឹកមុខធម្មតា រាក់ទាក់',
                description: item.description || `សញ្ញាសម្រាប់ពាក្យ "${item.wordKh}"`,
                exampleKh: item.exampleKh || `ឧទាហរណ៍៖ ${item.wordKh}`,
                exampleEn: item.exampleEn || `Example: ${item.wordEn}`,
                related: item.related || [],
                gestureType: item.gestureType || 'salute-wave',
                youtubeUrl: item.youtubeUrl || (getYouTubeEmbedUrl(rawVideo) ? rawVideo : ''),
                videoPlaceholder: rawVideo || normDrawing || '',
                videoUrl: rawVideo,
                driveImageUrl: normDrawing,
                realImageUrl: normPicture || normDrawing,
                image: normPicture || normDrawing,
                fromDrive: !!normDrawing,
                fromSheets: true
              };

              newSigns.push(newSign);
            }
          });

          if (newSigns.length > 0) {
            saveCustomWordsBatch(newSigns);
          }

          if (sheetsAutoStatus) {
            sheetsAutoStatus.className = 'text-[11px] font-semibold text-emerald-800 flex items-center gap-1.5';
            sheetsAutoStatus.textContent = `✅ បានទាញយកជោគជ័យចំនួន ${newSigns.length} ពាក្យពី Google Sheets!`;
          }

        } catch (err) {
          console.warn('Auto-sync from Google Sheets failed:', err);
          if (sheetsAutoStatus) {
            sheetsAutoStatus.className = 'text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold border border-rose-200';
            sheetsAutoStatus.textContent = 'កំហុស';
          }
        }
      }  // close autoSyncSheets try/catch

      // Run auto-sync once on load (inside init, outside autoSyncSheets)
      autoSyncSheets();

    // Expose helpful controls to window for direct interaction
    window.cslOpenModal = openDetailModal;
    window.cslCloseModal = closeModal;
    window.openAddModal = openAddModal;
    window.adminLogout = adminLogout;
    window.toggleHeaderMenu = toggleHeaderMenu;
  }

  // Run on DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
