/**
 * Math Challenge Service
 * 
 * Generates math problems based on difficulty level.
 * 
 * Difficulty Levels:
 * - Easy: Single-digit addition/subtraction (e.g., 7 + 5, 12 - 8)
 * - Medium: Multiplication/division (e.g., 8 × 6, 24 ÷ 4)
 * - Hard: Mixed operations with larger numbers (e.g., 15 × 4 - 12)
 */

import { Difficulty, MathProblem } from '@/src/types';

/**
 * Generate a random integer between min and max (inclusive)
 */
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Pick a random element from an array
 */
function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate an EASY math problem
 * - Addition: 2-15 + 2-15
 * - Subtraction: 5-20 - 1-9 (no negatives)
 */
function generateEasyProblem(): MathProblem {
  const operations = ['+', '-'];
  const op = pickRandom(operations);

  if (op === '+') {
    const a = randomInt(2, 15);
    const b = randomInt(2, 15);
    return {
      question: `${a} + ${b}`,
      answer: a + b,
      difficulty: 'easy',
    };
  } else {
    // Ensure no negative results
    const a = randomInt(10, 20);
    const b = randomInt(1, 9);
    return {
      question: `${a} - ${b}`,
      answer: a - b,
      difficulty: 'easy',
    };
  }
}

/**
 * Generate a MEDIUM math problem
 * - Multiplication: 2-12 × 2-12
 * - Division: exact division only (no remainders)
 */
function generateMediumProblem(): MathProblem {
  const operations = ['×', '÷'];
  const op = pickRandom(operations);

  if (op === '×') {
    const a = randomInt(2, 12);
    const b = randomInt(2, 12);
    return {
      question: `${a} × ${b}`,
      answer: a * b,
      difficulty: 'medium',
    };
  } else {
    // Generate exact division (multiply first, then divide)
    const b = randomInt(2, 12);
    const answer = randomInt(2, 12);
    const a = b * answer;
    return {
      question: `${a} ÷ ${b}`,
      answer: answer,
      difficulty: 'medium',
    };
  }
}

/**
 * Generate a HARD math problem
 * - Mixed: multiplication with addition/subtraction
 * - Examples: 15 × 4 - 12, 8 × 7 + 15
 */
function generateHardProblem(): MathProblem {
  const patterns = [
    // Pattern 1: a × b + c
    () => {
      const a = randomInt(5, 20);
      const b = randomInt(2, 12);
      const c = randomInt(5, 30);
      return {
        question: `${a} × ${b} + ${c}`,
        answer: a * b + c,
        difficulty: 'hard' as Difficulty,
      };
    },
    // Pattern 2: a × b - c
    () => {
      const a = randomInt(5, 20);
      const b = randomInt(2, 12);
      const product = a * b;
      const c = randomInt(5, Math.min(product - 1, 50));
      return {
        question: `${a} × ${b} - ${c}`,
        answer: product - c,
        difficulty: 'hard' as Difficulty,
      };
    },
    // Pattern 3: a + b × c
    () => {
      const a = randomInt(10, 50);
      const b = randomInt(3, 10);
      const c = randomInt(3, 10);
      return {
        question: `${a} + ${b} × ${c}`,
        answer: a + b * c,
        difficulty: 'hard' as Difficulty,
      };
    },
  ];

  const generator = pickRandom(patterns);
  return generator();
}

/**
 * Generate a math problem based on difficulty
 * 
 * @param difficulty - The difficulty level
 * @returns A math problem with question and answer
 */
export function generateMathProblem(difficulty: Difficulty): MathProblem {
  switch (difficulty) {
    case 'easy':
      return generateEasyProblem();
    case 'medium':
      return generateMediumProblem();
    case 'hard':
      return generateHardProblem();
    default:
      return generateMediumProblem();
  }
}

/**
 * Validate if the user's answer matches the correct answer
 * 
 * @param userAnswer - The user's input (string)
 * @param correctAnswer - The correct numerical answer
 * @returns true if correct, false otherwise
 */
export function validateAnswer(userAnswer: string, correctAnswer: number): boolean {
  const trimmed = userAnswer.trim();
  if (!/^-?\d+$/.test(trimmed)) return false;

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) return false;

  return parsed === correctAnswer;
}
