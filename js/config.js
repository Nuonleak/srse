// CSL Dictionary Configuration
// API URL - automatically detects Vercel domain or uses localhost for development
const CSL_CONFIG = {
  API_BASE_URL: window.location.hostname.includes('vercel.app')
    ? 'https://' + window.location.hostname + '/api'
    : 'http://localhost:8000/api',
  APP_NAME: 'CSL Dictionary',
  APP_VERSION: '1.0.0',

  // Real-time polling interval (milliseconds)
  POLL_INTERVAL: 5000,

  // Admin credentials (for demo - change in production)
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'admin123',

  // ============================================================
  // GOOGLE SHEETS CLOUD SYNC (AUTOMATIC - no user input needed)
  // ============================================================
  // Your Google Sheet ID (from your sheet URL)
  GOOGLE_SHEET_ID: '16fFffVqkiOOEY0HobyBRryjzdatb-CUCET1NYtOW4nc',

  // Google Apps Script Web App URL - Auto-synced with your Google Sheet
  GOOGLE_SHEETS_API_URL: 'https://script.google.com/macros/s/AKfycbxG2Lz9sh7UzNZoeiSfphyp8PHsikhzf7VJ3D-6HT5uO6HOhH1jQ7VyxH7k3RFl3Ptl/exec',
};