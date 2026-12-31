// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://techit-llc.com',
  // Static output generates pure HTML/JS/CSS in dist/
  // compatible with GoDaddy shared hosting (upload dist/ to public_html)
  output: 'static',
});