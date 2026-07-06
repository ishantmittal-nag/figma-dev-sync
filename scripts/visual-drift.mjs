#!/usr/bin/env node
import https from 'https';
import http from 'http';
import fs from 'fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ─── CLI Args ───────────────────────────────────────────────────────────────
function parseArgs() {
  const args = process.argv.slice(2);
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--threshold' && args[i + 1]) parsed.threshold = parseFloat(args[++i]);
    else if (args[i] === '--config' && args[i + 1]) parsed.config = args[++i];
    else if (args[i] === '--help') parsed.help = true;
  }
  return parsed;
}

function printHelp() {
  console.log(`Usage: node scripts/visual-drift.mjs [options]

Options:
  --threshold <value>   Pixel diff threshold 0-1 (default: 0.1)
  --config <path>       Drift config JSON path (default: scripts/visual-drift-config.json)
  --help                Show this message`);
  process.exit(0);
}

// ─── Config ─────────────────────────────────────────────────────────────────
function loadConfig(configPath) {
  const resolved = path.isAbsolute(configPath) ? configPath : path.join(ROOT, configPath);
  if (!fs.existsSync(resolved)) throw new Error(`Config not found: ${resolved}`);
  return JSON.parse(fs.readFileSync(resolved, 'utf-8'));
}

// ─── Figma API ──────────────────────────────────────────────────────────────
function figmaGet(url, token) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: { 'X-Figma-Token': token, 'User-Agent': 'figma-visual-drift/1.0' },
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`Figma API ${res.statusCode}: ${data.slice(0, 200)}`));
        } else {
          try { resolve(JSON.parse(data)); }
          catch (e) { reject(new Error(`Invalid JSON: ${e.message}`)); }
        }
      });
    }).on('error', reject);
  });
}

async function fetchFigmaImages(config, token) {
  const { fileKey, scale, components } = config;
  const mappable = components
    .filter(c => c.figmaNodeId && !c.figmaNodeId.startsWith('<'))
    .map(c => ({ id: c.figmaNodeId, name: c.name }));

  if (mappable.length === 0) {
    console.log('  ⚠️  No Figma node IDs configured — add them in visual-drift-config.json');
    return {};
  }

  console.log(`  Fetching ${mappable.length} node(s) from Figma...`);
  const url = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(mappable.map(m => m.id).join(','))}&format=png&scale=${scale}`;
  const response = await figmaGet(url, token);
  if (response.err) throw new Error(`Figma image API: ${response.err}`);

  const images = {};
  const tasks = [];
  for (const [nodeId, imageUrl] of Object.entries(response.images || {})) {
    const comp = mappable.find(m => m.id === nodeId);
    const fileName = `figma-${(comp?.name ?? nodeId).toLowerCase()}.png`;
    const out = path.join(ROOT, 'figma-reference', fileName);
    tasks.push({ url: imageUrl, outputPath: out, fileName, componentName: comp?.name });
  }

  for (const t of tasks) {
    try {
      await downloadPng(t.url, t.outputPath);
      images[t.componentName] = t.outputPath;
      console.log(`    ✓ ${t.fileName}`);
    } catch (err) {
      console.warn(`    ✗ ${t.fileName}: ${err.message}`);
    }
  }
  return images;
}

function downloadPng(url, outputPath) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const file = fs.createWriteStream(outputPath);
    const download = (targetUrl) => {
      https.get(targetUrl, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          download(res.headers.location);
        } else {
          res.pipe(file);
          file.on('finish', () => { file.close(); resolve(); });
        }
      }).on('error', reject);
    };
    download(url);
  });
}

// ─── Static file server ──────────────────────────────────────────────────────
function createStaticServer(rootDir, port) {
  const mime = {
    '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  };
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let filePath = path.join(rootDir, decodeURIComponent(req.url.split('?')[0]));
      if (filePath.endsWith('/')) filePath += 'index.html';
      if (!path.extname(filePath)) filePath += '.html';
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          return res.end('Not found');
        }
        res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('listening', () => resolve(server));
    server.on('error', reject);
    server.listen(port, '127.0.0.1');
  });
}

// ─── Puppeteer ───────────────────────────────────────────────────────────────
async function launchBrowser() {
  const { default: puppeteer } = await import('puppeteer');
  return puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

async function screenshotStory(page, storyId, outputPath, port) {
  const url = `http://localhost:${port}/iframe.html?id=${storyId}`;
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

  // Wait for the preview iframe inside Storybook's viewer
  await page.waitForSelector('iframe', { timeout: 10000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 800));

  // Try to screenshot the story iframe's content frame
  const frames = page.frames();
  const storyFrame = frames.find(f => f.url().includes('/iframe.html?id=')) || page;
  await storyFrame.screenshot({ path: outputPath, type: 'png' });
}

// ─── Pixel Diff ──────────────────────────────────────────────────────────────
function compareImages(figmaPath, storybookPath, diffPath, threshold) {
  if (!fs.existsSync(figmaPath) || !fs.existsSync(storybookPath)) return null;

  const img1 = PNG.sync.read(fs.readFileSync(figmaPath));
  const img2 = PNG.sync.read(fs.readFileSync(storybookPath));
  const { width, height } = img1;
  const diff = new PNG({ width, height });

  const numDiffPixels = pixelmatch(img1.data, img2.data, diff.data, width, height, { threshold });
  const totalPixels = width * height;
  const diffPercent = ((numDiffPixels / totalPixels) * 100).toFixed(2);
  const matchPercent = (100 - parseFloat(diffPercent)).toFixed(2);

  if (numDiffPixels > 0) fs.writeFileSync(diffPath, PNG.sync.write(diff));

  return {
    numDiffPixels, totalPixels, diffPercent, matchPercent,
    width, height, diffPath,
  };
}

// ─── Report ──────────────────────────────────────────────────────────────────
function generateReport(results, config, figmaCount) {
  const md = [];
  md.push('# Visual Drift Report\n');
  md.push(`**Date:** ${new Date().toISOString()}`);
  md.push(`**Figma file:** \`${config.fileKey}\``);
  md.push(`**Pixel threshold:** ${config.threshold}`);
  md.push(`**Components with Figma refs:** ${figmaCount}/${config.components.length}\n`);
  md.push('---\n');
  md.push('## Results\n');
  md.push('| Component | Story | Match | Diff % | Pixels | Status |');
  md.push('|-----------|-------|-------|--------|--------|--------|');

  let hasDrift = false;
  for (const r of results) {
    if (r.status === 'SKIPPED') {
      md.push(`| ${r.component} | ${r.story} | — | — | — | ⚠️ Skipped |`);
      continue;
    }
    if (r.status === 'ERROR') {
      md.push(`| ${r.component} | ${r.story} | — | — | — | ❌ Error |`);
      hasDrift = true;
      continue;
    }
    const pct = parseFloat(r.matchPercent);
    const icon = pct >= 99 ? '✅' : pct >= 95 ? '🟡' : '🔴';
    const label = pct >= 99 ? 'Pass' : pct >= 95 ? 'Warn' : 'Fail';
    if (label !== 'Pass') hasDrift = true;
    md.push(`| ${r.component} | ${r.story} | ${r.matchPercent}% | ${r.diffPercent}% | ${r.numDiffPixels.toLocaleString()} | ${icon} ${label} |`);
  }

  md.push('\n## Drift Details\n');
  const driftResults = results.filter(r => r.status !== 'SKIPPED' && r.status !== 'ERROR' && parseFloat(r.matchPercent) < 99);
  if (driftResults.length === 0) {
    md.push('No drifts detected above threshold.\n');
  } else {
    for (const r of driftResults) {
      md.push(`### ${r.component} — ${r.story}\n`);
      md.push(`- Match: ${r.matchPercent}%, Diff: ${r.diffPercent}%`);
      md.push(`- Figma: ${path.basename(r.figmaImage ?? 'N/A')}`);
      md.push(`- Storybook: ${path.basename(r.storybookImage ?? 'N/A')}`);
      if (r.diffImage) md.push(`- Diff: \`${r.diffImage}\``);
      md.push('');
    }
  }

  md.push(hasDrift
    ? '## ❌ Visual drift detected. Upload drift-diff/ artifacts for review.\n'
    : '## ✅ All components visually in sync.\n');

  return { report: md.join('\n'), hasDrift };
}

// ─── Main ─────────────────────────────────────────────────────────────────────
function fatal(msg) {
  console.error(`\n❌ ${msg}`);
  process.exit(1);
}

const args = parseArgs();
if (args.help) printHelp();

const configPath = args.config || 'scripts/visual-drift-config.json';
const config = loadConfig(configPath);

const envThreshold = process.env.DRIFT_THRESHOLD ? parseFloat(process.env.DRIFT_THRESHOLD) : null;
config.threshold = args.threshold ?? envThreshold ?? config.threshold ?? 0.1;

console.log('\n🔍 Visual Drift Detection');
console.log(`   Threshold : ${config.threshold}`);
console.log(`   Components: ${config.components.length}`);

const token = process.env[config.figmaTokenEnv || 'FIGMA_TOKEN'];
if (!token) fatal(`Missing env var ${config.figmaTokenEnv || 'FIGMA_TOKEN'}`);

const diffDir = path.join(ROOT, config.diffDir || 'drift-diff');
fs.mkdirSync(diffDir, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'figma-reference'), { recursive: true });

// 1. Fetch Figma images
console.log('\n1️⃣ Fetching Figma images...');
const figmaImages = {};
try {
  figmaImages = await fetchFigmaImages(config, token);
} catch (err) {
  console.warn(`  ⚠️  Figma error: ${err.message}`);
}
const mappedCount = Object.keys(figmaImages).length;
console.log(`   Got ${mappedCount} image(s)\n`);

// 2. Build Storybook
console.log('2️⃣ Building Storybook...');
const build = spawn('npm', ['run', 'build-storybook'], { cwd: ROOT, shell: process.platform === 'win32' });
await new Promise((ok, fail) => {
  build.on('close', (code) => code === 0 ? ok() : fail(new Error(`Storybook build failed (exit ${code})`)));
});
console.log('   ✅ Built\n');

// 3. Serve Storybook
console.log(`3️⃣ Starting static server on :${config.storybookPort}...`);
const server = await createStaticServer(path.join(ROOT, config.storybookBuildDir), config.storybookPort);

// 4. Screenshot + diff
console.log('4️⃣ Screenshotting stories & diffing...');
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const results = [];

  for (const comp of config.components) {
    const figmaPath = figmaImages[comp.name];
    if (!figmaPath) {
      console.log(`   ⚠️  ${comp.name} — no Figma ref, skipping`);
      for (const s of comp.stories) results.push({ component: comp.name, story: s.name, status: 'SKIPPED' });
      continue;
    }

    for (const s of comp.stories) {
      const sBPath = path.join(diffDir, `storybook-${comp.name.toLowerCase()}-${s.name}.png`);
      const diffPath = path.join(diffDir, `diff-${comp.name.toLowerCase()}-${s.name}.png`);
      try {
        console.log(`   📸 ${comp.name}/${s.name}`);
        await screenshotStory(page, s.storyId, sBPath, config.storybookPort);
        const diff = compareImages(figmaPath, sBPath, diffPath, config.threshold);
        if (diff) {
          results.push({
            ...diff, component: comp.name, story: s.name, status: 'COMPLETE',
            figmaImage: figmaPath, storybookImage: sBPath,
            diffImage: diff.numDiffPixels > 0 ? diffPath : null,
          });
        } else {
          results.push({ component: comp.name, story: s.name, status: 'COMPLETE', matchPercent: '100.00' });
        }
      } catch (err) {
        console.warn(`   ❌ ${comp.name}/${s.name}: ${err.message}`);
        results.push({ component: comp.name, story: s.name, status: 'ERROR', error: err.message });
      }
    }
  }

  await browser.close();

  // 5. Report
  console.log('\n5️⃣ Generating report...');
  const { report, hasDrift } = generateReport(results, config, mappedCount);
  const reportPath = path.join(ROOT, 'visual-drift-report.md');
  fs.writeFileSync(reportPath, report);
  console.log(`   ${reportPath}`);
  console.log(`   ${diffDir}/`);
  console.log(`\n${report}`);

  server.close(() => {
    console.log('✅ Done.');
    process.exit(hasDrift ? 1 : 0);
  });
} catch (err) {
  if (browser) await browser.close().catch(() => {});
  server.close();
  fatal(err.message);
}
