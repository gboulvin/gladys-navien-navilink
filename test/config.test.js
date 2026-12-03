import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, isConfigured, normalizeConfig } from '../src/config.js';

test('normalizeConfig fills the defaults and forces the types', () => {
  const c = normalizeConfig({ email: ' a@b.c ', poll_frequency: '300' });
  assert.equal(c.email, 'a@b.c');
  assert.equal(c.poll_frequency, 300);
  assert.equal(c.temperature_unit, 'celsius');
  assert.equal(normalizeConfig().poll_frequency, DEFAULT_CONFIG.poll_frequency);
});

test('the refresh interval never goes under one minute', () => {
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60);
});

test('the API address loses its trailing slash and falls back to the default', () => {
  assert.equal(normalizeConfig({ api_url: 'https://x.test/api/' }).api_url, 'https://x.test/api');
  assert.equal(normalizeConfig({ api_url: '' }).api_url, DEFAULT_CONFIG.api_url);
});

test('isConfigured needs both e-mail and password', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ email: 'a@b.c' })), false);
  assert.equal(isConfigured(normalizeConfig({ email: 'a@b.c', password: 'x' })), true);
});
