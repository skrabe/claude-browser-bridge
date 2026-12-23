import fs from 'node:fs';

const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
export const source = () => read('background.js').replace("importScripts('keeper.js');", () => read('keeper.js'));

const events = ['onActivated', 'onRemoved', 'onUpdated', 'onCreated', 'onFocusChanged', 'onClicked', 'onButtonClicked', 'onClosed', 'onCreatedNavigationTarget', 'onDetach', 'onEvent', 'onAlarm', 'onMessage', 'onStartup', 'onInstalled', 'onChanged', 'onSuspend', 'onConnect', 'onAttached', 'onReplaced', 'onMoved'];
const areas = ['tabs', 'windows', 'webNavigation', 'action', 'notifications', 'alarms', 'debugger', 'runtime', 'downloads', 'tabGroups'];
const silent = { addListener() {}, removeListener() {} };
export const complete = chrome => {
  for (const area of areas) {
    chrome[area] ||= {};
    for (const event of events) chrome[area][event] ||= silent;
  }
  chrome.windows.getLastFocused ||= async () => null;
  chrome.windows.getAll ||= async () => [];
  chrome.runtime.getManifest ||= () => ({ version: 'test' });
  for (const name of ['setBadgeText', 'setBadgeBackgroundColor', 'setTitle']) chrome.action[name] ||= async () => {};
  for (const name of ['create', 'clear', 'update']) chrome.notifications[name] ||= async () => {};
  return chrome;
};
