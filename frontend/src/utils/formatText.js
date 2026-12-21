'use client';

import React from 'react';

const ALLOWED_INLINE_TAGS = new Set(['strong', 'b', 'em', 'i', 'u', 'sub', 'sup']);

const ENTITY_MAP = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&ndash;': '–',
  '&mdash;': '—',
  '&lsquo;': "'",
  '&rsquo;': "'",
  '&ldquo;': '"',
  '&rdquo;': '"',
  '&lt;': '<',
  '&gt;': '>'
};

function decodeEntities(str) {
  return String(str || '').replace(
    /&(?:nbsp|amp|quot|#39|apos|ndash|mdash|lsquo|rsquo|ldquo|rdquo|lt|gt);/gi,
    (match) => ENTITY_MAP[match.toLowerCase()] ?? match
  );
}

function getSafeImageUrl(rawTag) {
  const srcMatch = rawTag.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/i);
  const rawSrc = srcMatch ? (srcMatch[1] || srcMatch[2] || srcMatch[3] || '').trim() : '';
  if (!rawSrc) return null;
  try {
    const parsed = new URL(rawSrc);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Safely converts question/option/explanation strings containing basic formatting tags
 * (e.g. <strong>, <b>, <em>, <i>, <u>, <sub>, <sup>, <br>, or safe DigiALM <img> URLs)
 * into pure React elements WITHOUT using dangerouslySetInnerHTML.
 * Preserves mathematical inequalities like "x < 5 and y > 2".
 */
export function renderFormattedText(raw) {
  if (raw === null || raw === undefined) return '';
  let input = String(raw);
  if (!input) return '';

  // Remove dangerous blocks completely (including inner content)
  input = input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '');

  // Unescape ONLY known safe formatting tags if double-escaped in legacy DB records
  input = input.replace(
    /&lt;(\/?(?:strong|b|em|i|u|sub|sup|br|p))\s*\/?&gt;/gi,
    '<$1>'
  );

  // Match only recognizable HTML tags so math inequalities ("x < 5") remain untouched text
  const tagRegex = /<\/?(strong|b|em|i|u|sub|sup|br|p|div|span|img|a|font|table|tr|td|th|ul|ol|li|script|style|iframe|object|embed|svg)(?:\s[^<>]*?)?\/?>/gi;

  const root = { tag: null, children: [] };
  const stack = [root];
  let lastIndex = 0;
  let keyCounter = 0;

  const pushNode = (node) => {
    stack[stack.length - 1].children.push(node);
  };

  let match;
  while ((match = tagRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      pushNode(decodeEntities(input.slice(lastIndex, match.index)));
    }

    const fullTag = match[0];
    const tagName = match[1].toLowerCase();
    const isClosing = fullTag.startsWith('</');

    if (tagName === 'br') {
      pushNode(<br key={`br_${keyCounter++}`} />);
    } else if (tagName === 'img' && !isClosing) {
      const safeSrc = getSafeImageUrl(fullTag);
      if (safeSrc) {
        pushNode(
          <img
            key={`img_${keyCounter++}`}
            src={safeSrc}
            alt="Question Figure"
            style={{
              maxHeight: 200,
              maxWidth: '100%',
              verticalAlign: 'middle',
              margin: '8px 0',
              display: 'inline-block',
              borderRadius: 6,
              border: '1px solid #cbd5e1'
            }}
          />
        );
      }
    } else if (tagName === 'p' || tagName === 'div') {
      if (isClosing) {
        pushNode('\n');
      }
    } else if (ALLOWED_INLINE_TAGS.has(tagName)) {
      if (!isClosing) {
        const node = { tag: tagName, children: [], key: `${tagName}_${keyCounter++}` };
        stack.push(node);
      } else {
        // Find matching opening tag in stack and unwind cleanly
        for (let sIdx = stack.length - 1; sIdx >= 1; sIdx--) {
          if (stack[sIdx].tag === tagName) {
            while (stack.length > sIdx) {
              const finished = stack.pop();
              const el = React.createElement(finished.tag, { key: finished.key }, finished.children);
              pushNode(el);
            }
            break;
          }
        }
      }
    }
    // Disallowed tags (e.g. span, font, script, etc.) are silently dropped

    lastIndex = tagRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    pushNode(decodeEntities(input.slice(lastIndex)));
  }

  // Close any unclosed inline formatting tags cleanly
  while (stack.length > 1) {
    const finished = stack.pop();
    const el = React.createElement(finished.tag, { key: finished.key }, finished.children);
    pushNode(el);
  }

  return root.children;
}

/**
 * Removes redundant leading numbering prefixes (e.g. "1. ", "2) ") baked into option text,
 * without stripping decimal numbers like "1.5" or integers like "20".
 */
export function stripOptionNumberPrefix(optText) {
  return String(optText ?? '').replace(/^\s*(?:[1-4]|[A-Da-d])\s*[.)]\s+/, '').trim();
}

/**
 * Returns true if the text is predominantly written in Devanagari (Hindi) script.
 */
export function isHindiDominantText(raw) {
  const s = String(raw || '').replace(/<[^>]+>/g, '');
  const devCount = (s.match(/[\u0900-\u097F]/g) || []).length;
  const latCount = (s.match(/[A-Za-z]/g) || []).length;
  return devCount > 0 && devCount >= latCount;
}

/**
 * Returns true if the text is exclusively Latin/English (no Devanagari script).
 */
export function isEnglishOnlyText(raw) {
  const s = String(raw || '').replace(/<[^>]+>/g, '');
  const devCount = (s.match(/[\u0900-\u097F]/g) || []).length;
  const latCount = (s.match(/[A-Za-z]/g) || []).length;
  return latCount > 0 && devCount === 0;
}
