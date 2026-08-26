import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const storeSource = readFileSync(new URL("../src/store.ts", import.meta.url), "utf8");
const layoutSource = readFileSync(new URL("../src/components/Layout.tsx", import.meta.url), "utf8");
const voiceSource = readFileSync(new URL("../src/lib/voice.ts", import.meta.url), "utf8");
const guideSource = readFileSync(new URL("../src/components/SwasthyaSewaGuide.tsx", import.meta.url), "utf8");
const chatSource = readFileSync(new URL("../src/components/SwasthyaSewaChatPanel.tsx", import.meta.url), "utf8");

assert.match(storeSource, /ttsEnabled: boolean/);
assert.match(storeSource, /toggleTts: \(\) => void/);
assert.match(storeSource, /ttsEnabled: true/);
assert.match(layoutSource, /Volume2|VolumeX/);
assert.match(layoutSource, /toggleTts/);
assert.match(layoutSource, /aria-label=.*(?:text-to-speech|TTS)/i);
assert.match(voiceSource, /useAppStore\.getState\(\)\.ttsEnabled/);
assert.match(voiceSource, /ignoreTtsPreference/);
assert.match(guideSource, /allowMutedTts/);
assert.match(chatSource, /setChatVoiceMode\(true\)/);

console.log("tts toggle regression test passed");
