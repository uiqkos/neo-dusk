import {initialize} from './app/game.js';
import {installOrbit, installOptionRows} from './app/menu.js';
import {installDistrictPicker} from './app/districts.js';
import {installButtons, installKeyboard, installTouch, installWindowEvents} from './app/controls.js';
import {diagnostics} from './app/diagnostics.js';

installOrbit();
installOptionRows();
installDistrictPicker();
installButtons();
installKeyboard();
installTouch();
installWindowEvents();

const diagnostic = location.search === '?test';
requestAnimationFrame(() =>
  initialize({
    onReady() {
      if (diagnostic) window.demo = diagnostics();
    },
  }),
);
