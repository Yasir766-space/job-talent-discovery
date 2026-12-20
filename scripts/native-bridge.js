import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";

// Expose only the native APIs needed by the app's OAuth callback flow.
window.JTDNativeApp = App;
window.JTDNativeBrowser = Browser;
window.JTDNativePlatform = Capacitor.isNativePlatform();
window.JTDNativeBridgeReady = true;
