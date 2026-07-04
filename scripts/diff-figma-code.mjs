#!/usr/bin/env node

/**
 * diff-figma-code.mjs
 * 
 * Compares extracted Figma design values against actual code values.
 * Uses acceptance criteria from sync-requirements file.
 * Outputs DRIFT_REPORT.md and structured diff JSON.
 */

import fs from 'fs';
import path from 'path';

/**
 * Parse CSS custom properties from tokens.css
 */
function parseTokensCss(filePath) {
  const tokens = {};
  const content = fs.readFileSync(filePath, 'utf-8');

  // Match --variable-name: value;
  const regex = /--([a-z0-9\-]+):\s*([^;]+);/gi;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const varName = match[1];
    const varValue = match[2].trim();
    tokens[varName] = varValue;
  }

  return tokens;
}

/**
 * Extract colors from CSS custom properties
 * e.g., "--color-primary: #3b82f6" → { "color-primary": "#3b82f6" }
 */
function extractColorTokens(tokens) {
  const colors = {};
  Object.entries(tokens).forEach(([key, value]) => {
    if (key.startsWith('color-') && value.startsWith('#')) {
      colors[key] = value.toUpperCase();
    }
  });
  return colors;
}

/**
 * Parse React component to extract hardcoded values
 * This is a simple regex-based approach; a real parser would use AST
 */
function parseComponentValues(filePath) {
  const values = {};
  const content = fs.readFileSync(filePath, 'utf-8');

  // Look for style objects, classNames with hardcoded values, etc.
  // For now, we'll extract from inline styles or known patterns
  // Example: style={{ color: "#ffffff" }}
  const styleRegex = /style\s*=\s*\{\{([^}]+)\}\}/g;
  let match;
  while ((match = styleRegex.exec(content)) !== null) {
    const styleContent = match[1];
    // Parse individual properties (simplified)
    const propRegex = /(\w+):\s*["']?([^,"']+)["']?/g;
    let propMatch;
    while ((propMatch = propRegex.exec(styleContent)) !== null) {
      const prop = propMatch[1];
      const val = propMatch[2].trim();
      values[prop] = val;
    }
  }

  return values;
}

/**
 * Normalize color for comparison (uppercase hex)
 */
function normalizeColor(color) {
  if (color.startsWith('#')) {
    return color.toUpperCase();
  }
  if (color.startsWith('var(')) {
    return color; // CSS variable reference
  }
  return color;
}

/**
 * Compare Figma values against code
 * Returns array of diffs
 */
function computeDiff(figmaValues, codeTokens, codeComponents) {
  const diffs = [];

  // Mapping of Figma-extracted keys to code tokens
  // Adjust based on your actual component/token structure
  const mappings = [
    // Canvas/frame background
    {
      figmaKey: 'LoginForm:backgroundColor',
      codeName: 'Canvas background',
      codeSource: codeTokens,
      codeKey: 'color-bg',
      expectedValue: '#D9D9D9'
    },
    // Card colors
    {
      figmaKey: 'LoginForm/Login Form:fill',
      codeName: 'Card background',
      codeSource: codeTokens,
      codeKey: 'login-parity-card-bg',
      expectedValue: '#000000'
    },
    // Input field 1 stroke
    {
      figmaKey: 'LoginForm/Login Form/input-field:stroke',
      codeName: 'Input 1 border',
      codeSource: codeTokens,
      codeKey: 'login-parity-input-1-border',
      expectedValue: '#B09A9A'
    },
    // Button background
    {
      figmaKey: 'LoginForm/Login Form/button-login:fill',
      codeName: 'Button background',
      codeSource: codeTokens,
      codeKey: 'login-parity-button-bg',
      expectedValue: '#4E85F2'
    },
    // Button text color
    {
      figmaKey: 'LoginForm/Login Form/button-login/LOGIN:fill',
      codeName: 'Button text color',
      codeSource: codeTokens,
      codeKey: 'login-parity-button-text-color',
      expectedValue: '#FFFFFF'
    },
    // Dimensions
    {
      figmaKey: 'LoginForm/Login Form:width',
      codeName: 'Card width',
      codeSource: codeTokens,
      codeKey: 'login-parity-card-w',
      expectedValue: 286,
      compare: (a, b) => Math.abs(parseFloat(a) - parseFloat(b)) < 1
    },
    {
      figmaKey: 'LoginForm/Login Form:height',
      codeName: 'Card height',
      codeSource: codeTokens,
      codeKey: 'login-parity-card-h',
      expectedValue: 354,
      compare: (a, b) => Math.abs(parseFloat(a) - parseFloat(b)) < 1
    },
    // Typography
    {
      figmaKey: 'LoginForm/Login Form/button-login/LOGIN:fontSize',
      codeName: 'Button font size',
      codeSource: codeTokens,
      codeKey: 'login-parity-button-text-size',
      expectedValue: 40,
      compare: (a, b) => Math.abs(parseFloat(a) - parseFloat(b)) < 1
    },
  ];

  mappings.forEach((mapping) => {
    const figmaVal = figmaValues[mapping.figmaKey];
    const codeVal = mapping.codeSource[mapping.codeKey];

    if (figmaVal === undefined) {
      diffs.push({
        name: mapping.codeName,
        status: 'MISSING_IN_FIGMA',
        figmaValue: null,
        codeValue: codeVal,
        expectedValue: mapping.expectedValue
      });
      return;
    }

    if (codeVal === undefined) {
      diffs.push({
        name: mapping.codeName,
        status: 'MISSING_IN_CODE',
        figmaValue: figmaVal,
        codeValue: null,
        expectedValue: mapping.expectedValue
      });
      return;
    }

    // Compare values
    const figmaNorm = normalizeColor(figmaVal.toString());
    const codeNorm = normalizeColor(codeVal.toString());

    const compareFn = mapping.compare || ((a, b) => a === b);
    const isMatch = compareFn(figmaNorm, codeNorm);

    if (!isMatch) {
      diffs.push({
        name: mapping.codeName,
        status: 'MISMATCH',
        figmaValue: figmaNorm,
        codeValue: codeNorm,
        expectedValue: mapping.expectedValue
      });
    }
  });

  return diffs;
}

/**
 * Generate markdown report
 */
function generateReport(diffs) {
  const now = new Date().toISOString();
  const mismatchCount = diffs.filter(d => d.status !== 'OK').length;

  let md = `# Figma–Code Drift Report\n\n`;
  md += `Generated: ${now}\n`;
  md += `Status: **${mismatchCount === 0 ? '✅ IN SYNC' : `⚠️ ${mismatchCount} DRIFTS FOUND`}**\n\n`;

  if (mismatchCount === 0) {
    md += `All design values match. No action needed.\n`;
    return md;
  }

  md += `## Summary\n\n`;
  md += `| Property | Figma | Code | Status |\n`;
  md += `|----------|-------|------|--------|\n`;

  diffs.forEach((diff) => {
    const statusEmoji = {
      'MISMATCH': '❌',
      'MISSING_IN_FIGMA': '⚠️',
      'MISSING_IN_CODE': '⚠️'
    }[diff.status] || '✓';

    const figmaDisplay = diff.figmaValue !== null ? `\`${diff.figmaValue}\`` : '(missing)';
    const codeDisplay = diff.codeValue !== null ? `\`${diff.codeValue}\`` : '(missing)';

    md += `| ${diff.name} | ${figmaDisplay} | ${codeDisplay} | ${statusEmoji} ${diff.status} |\n`;
  });

  md += `\n## Details\n\n`;

  diffs.forEach((diff) => {
    if (diff.status !== 'OK') {
      md += `### ${diff.name}\n`;
      md += `- **Status**: ${diff.status}\n`;
      md += `- **Figma value**: \`${diff.figmaValue || 'N/A'}\`\n`;
      md += `- **Code value**: \`${diff.codeValue || 'N/A'}\`\n`;
      md += `- **Expected**: \`${diff.expectedValue || 'N/A'}\`\n\n`;
    }
  });

  md += `## Next Steps\n\n`;
  md += `1. Review the differences above.\n`;
  md += `2. If Figma is the source of truth, update code values to match.\n`;
  md += `3. If code values are intentional, update Figma to match.\n`;
  md += `4. Approve and merge this PR once aligned.\n`;

  return md;
}

/**
 * Main
 */
async function main() {
  try {
    // Read extracted Figma values (from previous script output)
    if (!fs.existsSync('figma-extracted.json')) {
      console.error('Error: figma-extracted.json not found. Run fetch-figma-node.mjs first.');
      process.exit(1);
    }

    const figmaValues = JSON.parse(fs.readFileSync('figma-extracted.json', 'utf-8'));
    console.log(`Loaded ${Object.keys(figmaValues).length} Figma values`);

    // Parse code tokens
    const codeTokens = parseTokensCss('src/tokens.css');
    console.log(`Loaded ${Object.keys(codeTokens).length} CSS tokens`);

    // Compute diffs
    const diffs = computeDiff(figmaValues, codeTokens, {});
    const hasDrift = diffs.some(d => d.status !== 'OK');

    console.log(`\nFound ${diffs.filter(d => d.status !== 'OK').length} drift(s)`);

    // Write report
    const report = generateReport(diffs);
    fs.writeFileSync('DRIFT_REPORT.md', report);
    console.log('Wrote DRIFT_REPORT.md');

    // Write structured diff for CI consumption
    const diffJson = {
      timestamp: new Date().toISOString(),
      hasDrift,
      driftCount: diffs.filter(d => d.status !== 'OK').length,
      diffs
    };
    fs.writeFileSync('figma-code-diff.json', JSON.stringify(diffJson, null, 2));
    console.log('Wrote figma-code-diff.json');

    if (hasDrift) {
      console.log('\n⚠️ Drift detected. Review DRIFT_REPORT.md for details.');
      process.exit(0); // Exit 0 so CI continues to PR creation
    } else {
      console.log('\n✅ No drift found.');
      process.exit(0);
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

main();
