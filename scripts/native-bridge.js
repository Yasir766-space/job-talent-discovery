import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";

// Expose native lifecycle and browser APIs to the existing UI.
window.JTDNativeApp = App;
window.JTDNativeBrowser = Browser;
