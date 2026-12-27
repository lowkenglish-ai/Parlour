import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import {
  getArticulationSpec,
  PHONEME_ARTICULATION_MAP,
} from './phonemeArticulationDiagram';

test('PHONEME_ARTICULATION_MAP covers all 44 English IPA phonemes with valid SVG geometry and Spanish labels', () => {
  assert.equal(Object.keys(PHONEME_ARTICULATION_MAP).length, ENGLISH_PHONEMES.length);

  for (const phoneme of ENGLISH_PHONEMES) {
    const spec = PHONEME_ARTICULATION_MAP[phoneme.id];
    assert.ok(spec, `Missing articulation diagram spec for ${phoneme.id}`);
    assert.equal(getArticulationSpec(phoneme), spec);

    assert.match(spec.tonguePath, /^M\s+\d+/, `Invalid SVG path for ${phoneme.id}`);
    assert.ok(
      spec.focusPoint.x >= 35 && spec.focusPoint.x <= 185,
      `Focus x out of viewport for ${phoneme.id}`,
    );
    assert.ok(
      spec.focusPoint.y >= 40 && spec.focusPoint.y <= 135,
      `Focus y out of viewport for ${phoneme.id}`,
    );
    assert.ok(spec.tongueLabel.trim().length > 4, `Missing tongueLabel for ${phoneme.id}`);
    assert.ok(spec.lipsLabel.trim().length > 4, `Missing lipsLabel for ${phoneme.id}`);
    assert.ok(spec.airflowLabel.trim().length > 4, `Missing airflowLabel for ${phoneme.id}`);
  }
});

test('all 8 diphthongs include a starting tongue contour and glide trajectory arrow', () => {
  const diphthongs = ENGLISH_PHONEMES.filter((p) => p.category === 'diphthongs');
  assert.equal(diphthongs.length, 8);

  for (const d of diphthongs) {
    const spec = getArticulationSpec(d);
    assert.ok(spec.glideStartPath, `Diphthong ${d.id} must define glideStartPath`);
    assert.ok(spec.glideArrow, `Diphthong ${d.id} must define glideArrow`);
  }
});

test('all 3 nasal consonants lower the velum and route airflow nasally', () => {
  for (const nasalId of ['c-m', 'c-n', 'c-ng']) {
    const spec = PHONEME_ARTICULATION_MAP[nasalId];
    assert.equal(spec.airflow, 'nasal', `${nasalId} must have nasal airflow`);
    assert.equal(spec.velumLowered, true, `${nasalId} must lower velum`);
  }
});
