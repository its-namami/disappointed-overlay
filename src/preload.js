'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (ch) => (arg) => ipcRenderer.invoke(ch, arg);
contextBridge.exposeInMainWorld('api', {
  isLinux: process.platform === 'linux',
  getSettings: invoke('settings:get'),
  setSettings: invoke('settings:set'),
  categoryTree: invoke('categories:tree'),
  extStatus: invoke('ext:status'),
  openExtensionFolder: invoke('ext:openFolder'),
  extensionPath: invoke('ext:path'),
  testOverlay: invoke('overlay:test'),
  sampleNow: invoke('sample:now'),
  sampleInfo: invoke('sample:info'),
  finishOnboarding: invoke('onboarding:done'),
  dismissOverlay: () => ipcRenderer.send('overlay:dismiss')
});
