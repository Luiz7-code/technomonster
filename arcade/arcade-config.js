// Portable panel profile: measured on 2026-12-04.
// K1-K4 retain the previously confirmed wiring; L1 and axes use the calibration export.
// Recalibrate via F8 if the device identity or signals differ on Linux Mint.
window.TECHNOMONSTER_ARCADE_CONFIG = {
  "version": 1,
  "device": {
    "id": "Generic   USB  Joystick   (Vendor: 0079 Product: 0006)",
    "buttons": 12,
    "axes": 10
  },
  "neutral": [
    -0.003921568393707275,
    -0.003921568393707275,
    -0.003921568393707275,
    0,
    0,
    -0.003921568393707275,
    0,
    0,
    0,
    3.2857141494750977
  ],
  "bindings": {
    "K1": {
      "type": "button",
      "index": 0
    },
    "K2": {
      "type": "button",
      "index": 1
    },
    "K3": {
      "type": "button",
      "index": 2
    },
    "K4": {
      "type": "button",
      "index": 3
    },
    "L1": {
      "type": "button",
      "index": 6
    },
    "UP": {
      "type": "axis",
      "index": 1,
      "neutral": -0.003921568393707275,
      "sign": -1
    },
    "DOWN": {
      "type": "axis",
      "index": 1,
      "neutral": -0.003921568393707275,
      "sign": 1
    },
    "LEFT": {
      "type": "axis",
      "index": 0,
      "neutral": -0.003921568393707275,
      "sign": -1
    },
    "RIGHT": {
      "type": "axis",
      "index": 0,
      "neutral": -0.003921568393707275,
      "sign": 1
    }
  },
  "holdMs": null
};
