import { defineConfig, devices } from '@playwright/test';
// Les tests utilisent le Chrome déjà installé sur l'ordinateur, avec un profil vide : rien à télécharger.
export default defineConfig({
  testDir: 'tests', workers: 1, reporter: 'list', timeout: 60000,
  use: { baseURL: process.env.SITE ?? 'http://127.0.0.1:4321' },
  // npm test : Chromium seul. npm run test:partout : aussi le moteur de Safari et Firefox (npx playwright install une première fois)
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } }
  ],
  // --ignore-lock : garde le serveur au premier plan (lancé par un agent comme Claude Code, Astro le met sinon en arrière-plan)
  webServer: process.env.SITE ? undefined : { command: 'npm run build && npx astro preview --host 127.0.0.1 --port 4321 --ignore-lock', url: 'http://127.0.0.1:4321', reuseExistingServer: false, timeout: 120000 }
});
