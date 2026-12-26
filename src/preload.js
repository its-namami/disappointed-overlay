'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (ch) => (arg) => ipcRenderer.invoke(ch, arg);
contextBridge.exposeInMainWorld('api', {
  system: { linux: 'Linux', darwin: 'Mac' }[process.platform] || 'Windows',
  getSettings: invoke('settings:get'),
  setSettings: invoke('settings:set'),
  categoryTree: invoke('categories:tree'),
  extStatus: invoke('ext:status'),
  openExtensionFolder: invoke('ext:openFolder'),
  showFirefoxFile: invoke('ext:showFirefoxFile'),
  extensionPaths: invoke('ext:paths'),
  testOverlay: invoke('overlay:test'),
  sampleNow: invoke('sample:now'),
  sampleInfo: invoke('sample:info'),
  finishOnboarding: invoke('onboarding:done'),
  dismissOverlay: () => ipcRenderer.send('overlay:dismiss')
});
