import fs from 'node:fs';
import path from 'node:path';

export const ownFolder = folder => {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const { uid, mode } = fs.lstatSync(folder);
  if (process.getuid && uid !== process.getuid()) throw new Error(`${folder} belongs to another user of this computer`);
  if (mode & 0o077) fs.chmodSync(folder, 0o700);
  return folder;
};
const replaceFile = (file, text) => {
  const draft = `${file}.${process.pid}`;
  fs.writeFileSync(draft, text, { mode: 0o600 });
  fs.renameSync(draft, file);
};
export const store = (file, text) => {
  try {
    ownFolder(path.dirname(file));
    replaceFile(file, scrub(text));
    return true;
  } catch (error) {
    console.error(`not saved, ${file}: ${error.message}`);
    return false;
  }
};
const secrets = new Map();
let labels = [];
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let pattern = null;
const strictly = text => encodeURIComponent(text).replace(/[!'()*]/g, sign => '%' + sign.charCodeAt(0).toString(16).toUpperCase());
export const isCard = text => {
  const digits = String(text).replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  return [...digits].reverse().reduce((sum, digit, index) => sum + (index % 2 ? (digit * 2 > 9 ? digit * 2 - 9 : digit * 2) : +digit), 0) % 10 === 0;
};

const formsOf = value => {
  const spaced = /^[\d\s-]{8,}$/.test(value) ? value.replace(/\D/g, '').split('').join('[\\s-]?') : null;
  return [...new Set([escape(value), escape(JSON.stringify(value).slice(1, -1)), ...[encodeURIComponent(value), strictly(value)].flatMap(coded => [escape(coded), escape(coded.replace(/%20/g, '+'))]), spaced].filter(Boolean))].join('|');
};
export const hide = (text, name) => {
  const value = String(text ?? '');
  if (name ? value.length < 3 || secrets.get(value) === name : value.length < 6 || /^\p{L}{1,9}$/u.test(value) || secrets.has(value)) return;
  secrets.set(value, name);
  const listed = [...secrets].sort(([one], [other]) => other.length - one.length);
  labels = listed.map(([, called]) => (called ? `(secret ${called})` : '(hidden)'));
  pattern = new RegExp(listed.map(([each]) => `(${formsOf(each)})`).join('|'), 'g');
};
export const scrub = text => (pattern && typeof text === 'string' ? text.replace(pattern, (...found) => labels[found.slice(1).findIndex(each => each !== undefined)]) : text);
const PASSWORD = '[^"=&]*(?:passw|passcode|passphrase|pwd|cvc|cvv|card.?num|secret)[^"=&]*';
const JSON_PASSWORD = new RegExp(`("${PASSWORD}"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"`, 'gi');
const FORM_PASSWORD = new RegExp(`((?:^|&)${PASSWORD}=)[^&]*`, 'gi');
const PART_PASSWORD = new RegExp(`(name="${PASSWORD}"\\r?\\n\\r?\\n)[^\\r\\n]*`, 'gi');
export const withoutPasswords = text => String(text).replace(JSON_PASSWORD, '$1"(hidden)"').replace(FORM_PASSWORD, '$1(hidden)').replace(PART_PASSWORD, '$1(hidden)');
const PRIVATE = /pass(?!port)|secret|\bpin\b|cvc|cvv|card|one.?time|\bcode\b|token/i;
export const isPrivate = text => PRIVATE.test(String(text));
export const echo = step => {
  const hidden = value => {
    if (Array.isArray(value)) return value.map(hidden);
    if (!value || typeof value !== 'object') return value;
    const copy = Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, hidden(inner)]));
    if (copy.do === 'type' && copy.text !== undefined && PRIVATE.test(JSON.stringify(copy.on ?? ''))) copy.text = '(hidden)';
    if (copy.q !== undefined && copy.a !== undefined && PRIVATE.test(copy.q)) copy.a = '(hidden)';
    return copy;
  };
  return scrub(JSON.stringify(hidden(step)) ?? '');
};
