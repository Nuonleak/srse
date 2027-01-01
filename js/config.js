// CSL Dictionary Configuration
// API URL - automatically detects Vercel domain or uses localhost for development
const CSL_CONFIG = {
  API_BASE_URL: window.location.hostname.includes('vercel.app')
    ? 'https://' + window.location.hostname + '/api'
    : 'http://localhost:8000/api/v1',
  APP_NAME: 'CSL Dictionary',
  APP_VERSION: '1.0.0'
};