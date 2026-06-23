/* background.js — opens the full trainer on a keyboard command or first install. */
(function () {
  'use strict';
  const api = typeof browser !== 'undefined' ? browser : chrome;

  function openTrainer(mode) {
    const url = api.runtime.getURL('trainer.html') + (mode ? '#' + mode : '');
    api.tabs.create({ url });
  }

  if (api.commands && api.commands.onCommand) {
    api.commands.onCommand.addListener((cmd) => {
      if (cmd === 'open-trainer') openTrainer('play');
    });
  }

  api.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') openTrainer('play');
  });
})();
