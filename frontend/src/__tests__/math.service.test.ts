import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMathProblem, validateAnswer } from '@/src/services/math.service';

function evaluateQuestion(question: string): number {
  const jsExpr = question.replace(/×/g, '*').replace(/÷/g, '/');
  // Safe in unit tests: generated questions contain only digits, spaces, and +-*/
  return Function(`"use strict"; return (${jsExpr});`)() as number;
}

test('generateMathProblem produces valid, accurate problems across difficulties', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    for (let i = 0; i < 40; i++) {
      const problem = generateMathProblem(difficulty);
      assert.equal(problem.difficulty, difficulty);
      assert.ok(Number.isSafeInteger(problem.answer), 'Answer must be an integer');
      assert.ok(problem.answer >= 0, 'Answer should be non-negative');
      assert.equal(
        evaluateQuestion(problem.question),
        problem.answer,
        `Mismatch for "${problem.question}"`
      );
    }
  }
});

test('validateAnswer accepts exact integers and rejects malformed strings', () => {
  assert.equal(validateAnswer('42', 42), true);
  assert.equal(validateAnswer('  42  ', 42), true);
  assert.equal(validateAnswer('0', 0), true);
  assert.equal(validateAnswer('-5', -5), true);

  // Reject wrong answers and trailing non-numeric characters
  assert.equal(validateAnswer('41', 42), false);
  assert.equal(validateAnswer('42abc', 42), false);
  assert.equal(validateAnswer('42.5', 42), false);
  assert.equal(validateAnswer('', 0), false);
  assert.equal(validateAnswer('   ', 0), false);
  assert.equal(validateAnswer('NaN', 0), false);
});
