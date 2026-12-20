import { readFile, writeFile } from "node:fs/promises";

const path = "android/app/src/main/AndroidManifest.xml";
let xml = await readFile(path, "utf8");

const marker = 'android:host="login-callback"';
if (!xml.includes(marker)) {
  const activityClose = xml.indexOf("</activity>");
  if (activityClose < 0) throw new Error("MainActivity closing tag was not found in AndroidManifest.xml");
  const intentFilter = `\n            <intent-filter>\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="com.jobtalentdiscovery.test" android:host="login-callback" />\n            </intent-filter>\n        `;
  xml = xml.slice(0, activityClose) + intentFilter + xml.slice(activityClose);
  await writeFile(path, xml, "utf8");
}
console.log("Android OAuth deep-link intent filter is configured.");
