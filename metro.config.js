const path = require('path');
const fs = require('fs');
const { getDefaultConfig } = require('expo/metro-config');
const { syncWalletAssets } = require('./scripts/sync-wallet-assets');

const IMAGE_EXT = /\.(jpe?g|png|gif|webp)$/i;

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

const ASSET_ROUTES = [
  {
    dir: path.join(__dirname, 'assets', 'profile'),
    manifestPath: '/wallet-profile/manifest.json',
    filePrefix: '/wallet-profile/',
  },
  {
    dir: path.join(__dirname, 'assets', 'balance-card'),
    manifestPath: '/wallet-balance-card/manifest.json',
    filePrefix: '/wallet-balance-card/',
  },
];

// Sync bundled requires every time Metro starts
try {
  const { profiles, cards } = syncWalletAssets();
  console.log(`[wallet-assets] Metro boot — profile: ${profiles}, balance-card: ${cards}`);
} catch (error) {
  console.warn('[wallet-assets] sync failed on Metro boot:', error);
}

let syncDebounce = null;
function scheduleAssetSync(label) {
  if (syncDebounce) clearTimeout(syncDebounce);
  syncDebounce = setTimeout(() => {
    try {
      const { profiles, cards } = syncWalletAssets();
      console.log(`[wallet-assets] Re-synced (${label}) — profile: ${profiles}, balance-card: ${cards}`);
      console.log('[wallet-assets] Reload the app (press r in terminal) to see new images.');
    } catch (error) {
      console.warn('[wallet-assets] re-sync failed:', error);
    }
  }, 400);
}

function watchAssetFolder(dir, label) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  try {
    fs.watch(dir, (event, filename) => {
      if (!filename || !IMAGE_EXT.test(filename)) return;
      scheduleAssetSync(`${label}/${filename}`);
    });
  } catch (error) {
    console.warn(`[wallet-assets] Could not watch ${dir}:`, error.message);
  }
}

watchAssetFolder(path.join(__dirname, 'assets', 'profile'), 'profile');
watchAssetFolder(path.join(__dirname, 'assets', 'balance-card'), 'balance-card');

function listImages(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_EXT.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

function walletAssetsMiddleware(req, res, next) {
  const url = (req.url || '').split('?')[0];

  for (const route of ASSET_ROUTES) {
    if (url === route.manifestPath) {
      const files = listImages(route.dir);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ files, updatedAt: Date.now() }));
      return;
    }

    if (url.startsWith(route.filePrefix)) {
      const filename = decodeURIComponent(url.slice(route.filePrefix.length));
      if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }

      const filePath = path.join(route.dir, filename);
      if (!fs.existsSync(filePath) || !IMAGE_EXT.test(filename)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }

      const ext = path.extname(filename).toLowerCase();
      res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(filePath).pipe(res);
      return;
    }
  }

  next();
}

const config = getDefaultConfig(__dirname);

config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    walletAssetsMiddleware(req, res, () => middleware(req, res, next));
  };
};

module.exports = config;
