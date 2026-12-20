import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.wandermin.focus",
  appName: "WANDERMIN",
  webDir: "out",
  backgroundColor: "#f4ecd8",
  server: {
    androidScheme: "https",
    iosScheme: "capacitor",
  },
  plugins: {
    LocalNotifications: {
      presentationOptions: ["badge", "sound", "banner", "list"],
    },
    StatusBar: {
      overlaysWebView: true,
      style: "DEFAULT",
    },
  },
};

export default config;

