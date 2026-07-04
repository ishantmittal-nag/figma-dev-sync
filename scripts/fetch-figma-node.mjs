#!/usr/bin/env node

/**
 * fetch-figma-node.mjs
 * 
 * Fetches the LoginForm node (1:2) from Figma live via REST API,
 * extracts colors, dimensions, and text properties,
 * and outputs a structured JSON for diffing against code.
 */

import https from 'https';
import fs from 'fs';

const FIGMA_TOKEN = process.env.FIGMA_TOKEN;
const FILE_KEY = 'Sx4AoblSLIz7ArUJxtkABL';
const NODE_ID = '1:2'; // LoginForm

if (!FIGMA_TOKEN) {
  console.error('Error: FIGMA_TOKEN environment variable not set');
  process.exit(1);
}

/**
 * Converts RGBA (0-1 range) to hex color code
 */
function rgbaToHex(r, g, b, a = 1) {
  const toHex = (val) => Math.round(val * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Fetch node data from Figma API
 */
function fetchFigmaNode() {
  return new Promise((resolve, reject) => {
    const url = `https://api.figma.com/v1/files/${FILE_KEY}/nodes?ids=${NODE_ID}`;
    const options = {
      headers: {
        'X-Figma-Token': FIGMA_TOKEN,
        'User-Agent': 'figma-sync-bot/1.0'
      }
    };

    https.get(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`Figma API error ${res.statusCode}: ${data}`));
        } else {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Failed to parse Figma response: ${e.message}`));
          }
        }
      });
    }).on('error', reject);
  });
}

/**
 * Walk the node tree and extract design tokens/values
 */
function extractDesignValues(node, path = []) {
  const extracted = {};

  if (!node) return extracted;

  const nodePath = [...path, node.name].join('/');

  // Extract colors from fills
  if (node.fills && node.fills.length > 0) {
    const fill = node.fills[0];
    if (fill.type === 'SOLID' && fill.color) {
      extracted[`${nodePath}:fill`] = rgbaToHex(fill.color.r, fill.color.g, fill.color.b, fill.color.a);
    }
  }

  // Extract colors from strokes
  if (node.strokes && node.strokes.length > 0) {
    const stroke = node.strokes[0];
    if (stroke.type === 'SOLID' && stroke.color) {
      extracted[`${nodePath}:stroke`] = rgbaToHex(stroke.color.r, stroke.color.g, stroke.color.b, stroke.color.a);
    }
  }

  // Extract dimensions
  if (node.absoluteBoundingBox) {
    const { x, y, width, height } = node.absoluteBoundingBox;
    extracted[`${nodePath}:width`] = width;
    extracted[`${nodePath}:height`] = height;
    extracted[`${nodePath}:x`] = x;
    extracted[`${nodePath}:y`] = y;
  }

  // Extract text content and typography
  if (node.type === 'TEXT') {
    if (node.characters) {
      extracted[`${nodePath}:text`] = node.characters;
    }
    if (node.style) {
      extracted[`${nodePath}:fontSize`] = node.style.fontSize;
      extracted[`${nodePath}:fontWeight`] = node.style.fontWeight;
      extracted[`${nodePath}:fontFamily`] = node.style.fontFamily;
    }
  }

  // Background color (alternative source if fills not set)
  if (node.backgroundColor && node.backgroundColor.r !== undefined) {
    extracted[`${nodePath}:backgroundColor`] = rgbaToHex(
      node.backgroundColor.r,
      node.backgroundColor.g,
      node.backgroundColor.b,
      node.backgroundColor.a
    );
  }

  // Recurse into children
  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      const childExtracted = extractDesignValues(child, path.concat(node.name));
      Object.assign(extracted, childExtracted);
    }
  }

  return extracted;
}

/**
 * Main
 */
async function main() {
  try {
    console.log(`Fetching Figma node ${NODE_ID} from file ${FILE_KEY}...`);
    const response = await fetchFigmaNode();

    if (!response.nodes || !response.nodes[NODE_ID]) {
      throw new Error(`Node ${NODE_ID} not found in response`);
    }

    const nodeData = response.nodes[NODE_ID].document;
    console.log(`Found node: ${nodeData.name}`);

    // Extract all design values
    const designValues = extractDesignValues(nodeData);

    // Write to file for inspection
    fs.writeFileSync('figma-extracted.json', JSON.stringify(designValues, null, 2));
    console.log(`\nExtracted ${Object.keys(designValues).length} design values`);
    console.log('Saved to: figma-extracted.json\n');

    // Pretty print for demo
    console.log('Sample extracted values:');
    Object.entries(designValues)
      .slice(0, 10)
      .forEach(([key, val]) => {
        console.log(`  ${key}: ${val}`);
      });

    // Output JSON for downstream processing
    console.log(JSON.stringify(designValues));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

main();
