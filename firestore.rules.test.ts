import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesSource = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  entities: Record<string, { properties: Record<string, { maxLength?: number }>; required?: string[] }>;
  firestore: Record<string, unknown>;
};

test('firestore.rules uses rules_version 2 and starts with a global default-deny catch-all', () => {
  assert.match(rulesSource, /rules_version\s*=\s*'2';/);
  assert.match(
    rulesSource,
    /match \/databases\/\{database\}\/documents \{\s*\/\/[^\n]*\n\s*match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/,
  );
  assert.match(rulesSource, /match \/admins\/\{adminId\}\s*\{\s*allow read, write: if false;/);
});

test('Dirty Dozen #1–#5: enforces verified owner isolation and verified bootstrapped admin RBAC', () => {
  assert.match(
    rulesSource,
    /function isVerified\(\)\s*\{\s*return isSignedIn\(\) && request\.auth\.token\.email_verified == true;/,
  );
  assert.match(
    rulesSource,
    /function isAdmin\(\)\s*\{\s*return isVerified\(\) && \(\s*request\.auth\.token\.email == 'lowkenglish@gmail\.com' \|\|\s*exists\(\/databases\/\$\(database\)\/documents\/admins\/\$\(request\.auth\.uid\)\)\s*\);/,
  );
  assert.match(
    rulesSource,
    /match \/users\/\{userId\}[\s\S]*allow get:\s*if isVerified\(\) && isValidId\(userId\) && isOwner\(userId\);/,
  );
  assert.match(rulesSource, /match \/users\/\{userId\}[\s\S]*allow list:\s*if false;/);
});

test('Dirty Dozen #6: enforces strict hasAll + hasOnly keys and identity matching on every entity', () => {
  for (const helper of [
    'isValidUserProfile',
    'isValidPhraseEntry',
    'isValidPracticeSession',
    'isValidCustomScenario',
    'isValidPhrasalMastery',
    'isValidShadowingAttempt',
    'isValidPhonemeMastery',
    'isValidEarTrainerStats',
    'isValidSharedAudioMeta',
    'isValidSharedAudioData',
    'isValidSharedVoiceProfile',
    'isValidSharedScenarioVoice',
    'isValidSharedPhrasalVerb',
  ]) {
    assert.ok(rulesSource.includes(`function ${helper}(`), `Missing helper ${helper}`);
  }
  assert.ok(rulesSource.includes('data.userId == userId'));
  assert.ok(rulesSource.includes('data.userId == request.auth.uid'));
  assert.ok(rulesSource.includes('data.publishedBy == request.auth.uid'));
  assert.ok(rulesSource.includes('data.keys().hasAll('));
  assert.ok(rulesSource.includes('data.keys().hasOnly('));
});

test('Dirty Dozen #7 & #12: Master Gate, atomic existsAfter split audio, and zero get()/exists() in allow list', () => {
  assert.match(
    rulesSource,
    /function hasOwnerProfile\(userId\)\s*\{\s*return exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)\s*&&\s*get\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)\.data\.userId == request\.auth\.uid;/,
  );

  // Atomic existsAfter guarantees for split audio collections
  assert.ok(rulesSource.includes('existsAfter(/databases/$(database)/documents/sharedAudioData/$(clipId))'));
  assert.ok(rulesSource.includes('!existsAfter(/databases/$(database)/documents/sharedAudioData/$(clipId))'));
  assert.ok(rulesSource.includes('existsAfter(/databases/$(database)/documents/sharedAudioMeta/$(clipId))'));
  assert.ok(rulesSource.includes('!existsAfter(/databases/$(database)/documents/sharedAudioMeta/$(clipId))'));

  // Extract all allow list rules and verify none call get() or exists(), and sharedAudioData forbids list
  const listRules = rulesSource.match(/allow list:[^;]+;/g) ?? [];
  assert.equal(listRules.length, 13);
  for (const rule of listRules) {
    assert.ok(!rule.includes('get('), `allow list must not call get(): ${rule}`);
    assert.ok(!rule.includes('exists('), `allow list must not call exists(): ${rule}`);
  }
  const denyLists = listRules.filter((r) => r.includes('if false'));
  assert.equal(denyLists.length, 2); // /users and /sharedAudioData
  const userSubLists = listRules.filter((r) => r.includes('existing().userId == request.auth.uid'));
  assert.equal(userSubLists.length, 7);
  const publicCatalogLists = listRules.filter((r) => r.includes('existing().isPublic == true'));
  assert.equal(publicCatalogLists.length, 4);
});

test('Dirty Dozen #8–#11: enforces server timestamps, immutability, affectedKeys, path ID regex, and blueprint payload caps', () => {
  assert.ok(rulesSource.includes('incoming().createdAt == request.time'));
  assert.ok(rulesSource.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesSource.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesSource.includes('incoming().userId == existing().userId'));
  assert.ok(rulesSource.includes('data.publishedBy == request.auth.uid'));
  assert.ok(rulesSource.includes("incoming().diff(existing()).affectedKeys().hasOnly(['mastered', 'updatedAt'])"));
  assert.ok(rulesSource.includes('data.missesByPairId is map && data.missesByPairId.size() <= 100'));
  assert.ok(rulesSource.includes("statsId == 'lifetime'"));
  assert.ok(rulesSource.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rulesSource.includes(`data.term.size() <= ${blueprint.entities.PhraseEntry.properties.term.maxLength}`));
  assert.ok(rulesSource.includes(`data.reviewSummary.size() <= ${blueprint.entities.PracticeSession.properties.reviewSummary.maxLength}`));
  assert.ok(
    rulesSource.includes(
      `data.targetText.size() <= ${blueprint.entities.ShadowingAttempt.properties.targetText.maxLength}`,
    ),
  );
  assert.ok(rulesSource.includes('data.overallScore is number && data.overallScore >= 0 && data.overallScore <= 100'));
  assert.ok(
    rulesSource.includes(
      `data.audioBase64.size() <= ${blueprint.entities.SharedAudioData.properties.audioBase64.maxLength}`,
    ),
  );
  assert.ok(
    rulesSource.includes(
      `data.exampleEn.size() <= ${blueprint.entities.SharedPhrasalVerb.properties.exampleEn.maxLength}`,
    ),
  );
  assert.ok(rulesSource.includes('data.sizeBytes <= 563200'));
  assert.ok(rulesSource.includes('data.takeaways is list && data.takeaways.size() <= 8'));
  assert.ok(rulesSource.includes('data.goalLabels is list && data.goalLabels.size() >= 1 && data.goalLabels.size() <= 6'));
  assert.match(rulesSource, /match \/sessions\/\{sessionId\}[\s\S]*allow update:\s*if false;/);
  assert.match(rulesSource, /match \/customScenarios\/\{scenarioId\}[\s\S]*allow update:\s*if false;/);
  assert.match(rulesSource, /match \/shadowingAttempts\/\{attemptId\}[\s\S]*allow update:\s*if false;/);
  assert.match(rulesSource, /match \/sharedAudioData\/\{clipId\}[\s\S]*allow list:\s*if false;/);
});

test('Every collection declared in firebase-blueprint.json has an explicit match block in firestore.rules', () => {
  const expectedPaths = [
    '/users/{userId}',
    '/users/{userId}/phrases/{phraseId}',
    '/users/{userId}/sessions/{sessionId}',
    '/users/{userId}/customScenarios/{scenarioId}',
    '/users/{userId}/phrasalMastery/{phrasalId}',
    '/users/{userId}/shadowingAttempts/{attemptId}',
    '/users/{userId}/phonemeMastery/{phonemeId}',
    '/users/{userId}/earTrainerStats/{statsId}',
    '/sharedAudioMeta/{clipId}',
    '/sharedAudioData/{clipId}',
    '/sharedVoices/{voiceId}',
    '/sharedScenarioVoices/{scenarioId}',
    '/sharedPhrasalVerbs/{phrasalId}',
  ];

  for (const p of expectedPaths) {
    assert.ok(blueprint.firestore[p], `Missing blueprint path ${p}`);
  }

  for (const matchDecl of [
    'match /users/{userId}',
    'match /phrases/{phraseId}',
    'match /sessions/{sessionId}',
    'match /customScenarios/{scenarioId}',
    'match /phrasalMastery/{phrasalId}',
    'match /shadowingAttempts/{attemptId}',
    'match /phonemeMastery/{phonemeId}',
    'match /earTrainerStats/{statsId}',
    'match /sharedAudioMeta/{clipId}',
    'match /sharedAudioData/{clipId}',
    'match /sharedVoices/{voiceId}',
    'match /sharedScenarioVoices/{scenarioId}',
    'match /sharedPhrasalVerbs/{phrasalId}',
  ]) {
    assert.ok(rulesSource.includes(matchDecl), `Missing match block ${matchDecl}`);
  }
});
