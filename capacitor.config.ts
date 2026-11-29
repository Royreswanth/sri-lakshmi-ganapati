import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.linebookpro.finance",
  appName: "LineBook Pro",
  webDir: "dist",
  server: {
    url: "https://sri-lakshmi-ganapati-pi.vercel.app",
    cleartext: false,
    androidScheme: "https",
    allowNavigation: [
      "sri-lakshmi-ganapati-pi.vercel.app",
      "wa.me",
      "*.whatsapp.com",
      "api.whatsapp.com",
      "*.firebaseapp.com",
      "*.googleapis.com",
      "accounts.google.com",
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
