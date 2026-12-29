import test from 'node:test';
import assert from 'node:assert/strict';
import {cases} from '../tools/cases.mjs';
import {decide} from '../core/github.mjs';

for (const {id,query,evidence,expected} of cases) {
  test('offline evaluation fixture ' + id, () => {
    const {identity,candidates:[run]} = decide(query,evidence);
    const outcome = identity === 'exact' ? run.conclusion ?? run.status : null;
    assert.deepEqual({identity,outcome}, expected);
  });
}
