const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BIN_DIR = path.join(__dirname, '..', 'resources', 'bin');
const MODELS_DIR = path.join(__dirname, '..', 'resources', 'models');

const DEPS = [
  {
    name: 'yt-dlp',
    filename: 'yt-dlp.exe',
    url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
    isArchive: false
  },
  {
    name: 'ffmpeg',
    filename: 'ffmpeg.zip',
    url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip',
    isArchive: true
  },
  {
    name: 'pdftoppm',
    filename: 'poppler.zip',
    url: 'https://github.com/oschwartz10612/poppler-windows/releases/download/v24.08.0-0/Release-24.08.0-0.zip',
    isArchive: true
  },
  {
    name: 'realesrgan-ncnn-vulkan',
    filename: 'realesrgan.zip',
    url: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-windows.zip',
    isArchive: true
  },
  {
    name: 'rife-ncnn-vulkan',
    filename: 'rife.zip',
    url: 'https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-windows.zip',
    isArchive: true
  }
];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function checkExists(name) {
  const ext = process.platform === 'win32' ? '.exe' : '';
  return fs.existsSync(path.join(BIN_DIR, `${name}${ext}`));
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    function doRequest(targetUrl, redirects) {
      if (redirects > 10) { reject(new Error('重定向过多')); return; }
      const lib = targetUrl.startsWith('https') ? https : http;
      lib.get(targetUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          doRequest(res.headers.location, redirects + 1);
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const total = parseInt(res.headers['content-length'] || '0', 10);
        let downloaded = 0;
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        res.on('data', (chunk) => {
          downloaded += chunk.length;
          if (total > 0) {
            const pct = Math.round((downloaded / total) * 100);
            process.stdout.write(`\r  下载进度: ${pct}% (${(downloaded / 1024 / 1024).toFixed(1)}MB)`);
          }
        });
        file.on('finish', () => { file.close(); console.log(''); resolve(); });
        file.on('error', (e) => { fs.unlinkSync(dest); reject(e); });
      }).on('error', reject);
    }
    doRequest(url, 0);
  });
}

function extractZip(zipPath, destDir) {
  console.log('  解压中...');
  execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force"`, { stdio: 'pipe' });
  fs.unlinkSync(zipPath);
  flattenFiles(destDir);
}

function flattenFiles(dir) {
  function find(d) {
    const results = [];
    try {
      for (const entry of fs.readdirSync(d)) {
        const full = path.join(d, entry);
        if (fs.statSync(full).isDirectory()) {
          results.push(...find(full));
        } else if (/\.(exe|dll|param|bin|traineddata)$/i.test(entry)) {
          results.push(full);
        }
      }
    } catch {}
    return results;
  }

  for (const file of find(dir)) {
    const filename = path.basename(file);
    const dest = path.join(dir, filename);
    if (file !== dest && !fs.existsSync(dest)) {
      try { fs.renameSync(file, dest); } catch {}
    }
  }

  // 清理空的子目录
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    try {
      if (fs.statSync(full).isDirectory()) {
        fs.rmSync(full, { recursive: true, force: true });
      }
    } catch {}
  }
}

async function main() {
  console.log('检查并下载运行依赖...\n');
  ensureDir(BIN_DIR);
  ensureDir(MODELS_DIR);

  let allReady = true;
  for (const dep of DEPS) {
    if (checkExists(dep.name)) {
      console.log(`✓ ${dep.name} 已就绪`);
      continue;
    }

    allReady = false;
    console.log(`→ 正在下载 ${dep.name}...`);
    const destFile = path.join(BIN_DIR, dep.filename);

    try {
      await download(dep.url, destFile);
      if (dep.isArchive) {
        extractZip(destFile, BIN_DIR);
      }
      console.log(`  ✓ ${dep.name} 下载完成`);
    } catch (e) {
      console.error(`  ✗ ${dep.name} 下载失败: ${e.message}`);
      console.error(`    请手动下载: ${dep.url}`);
      console.error(`    放置到: ${BIN_DIR}`);
    }
  }

  if (allReady) {
    console.log('\n所有依赖已就绪，可以直接运行。');
  } else {
    console.log('\n依赖下载完成。运行 pnpm run dev 启动应用。');
  }
}

main().catch(console.error);
