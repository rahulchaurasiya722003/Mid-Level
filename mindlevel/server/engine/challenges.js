const { CHALLENGE_META, getTierForLevel } = require('./levels');

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uniqueNumericOptions(correct, offsets = [-4, -2, 2, 4, -6, 6, 3, -3, 8, -8, 10, -10, 1, -1]) {
  const set = new Set([String(correct)]);
  const shuffledOffsets = shuffle(offsets);
  for (const off of shuffledOffsets) {
    if (set.size >= 4) break;
    const candidate = correct + off;
    if (candidate >= 0 || correct < 0) {
      set.add(String(candidate));
    }
  }
  let fallback = 1;
  while (set.size < 4) {
    set.add(String(correct + fallback));
    fallback++;
  }
  return shuffle([...set]);
}

function getEffectiveDifficulty(levelNumber, adaptiveOffset = 0) {
  // Base tier 1..6 from level 1..30
  const baseTier = Math.ceil(levelNumber / 5);
  return Math.max(1, Math.min(6, baseTier + adaptiveOffset));
}

// 1. NUMBER PATTERN GENERATOR
function generateNumberPattern(effDiff, levelNumber) {
  const variant = randInt(0, effDiff <= 2 ? 2 : effDiff <= 4 ? 4 : 5);
  let seq = [];
  let answer = 0;
  let explanation = '';
  let uid = '';

  if (variant === 0) {
    // Arithmetic or growing arithmetic
    const start = randInt(2, 10 + effDiff * 4);
    const step = randInt(2, 5 + effDiff * 2);
    seq = Array.from({ length: 5 }, (_, i) => start + i * step);
    answer = start + 5 * step;
    explanation = `Each term increases by a constant difference of +${step}. So ${seq[4]} + ${step} = ${answer}.`;
    uid = `np_arith_${start}_${step}`;
  } else if (variant === 1) {
    // Second-order linear growth: +d, +(d+k), +(d+2k)...
    const start = randInt(1, 12);
    const d0 = randInt(2, 5 + effDiff);
    const inc = randInt(1, 2 + Math.floor(effDiff / 2));
    seq = [start];
    for (let i = 0; i < 4; i++) {
      seq.push(seq[i] + d0 + i * inc);
    }
    const nextDiff = d0 + 4 * inc;
    answer = seq[4] + nextDiff;
    explanation = `The differences grow by +${inc} each step (${d0}, ${d0 + inc}, ${d0 + 2 * inc}, ${d0 + 3 * inc}, next +${nextDiff}). ${seq[4]} + ${nextDiff} = ${answer}.`;
    uid = `np_2nd_${start}_${d0}_${inc}`;
  } else if (variant === 2) {
    // Fibonacci-like additive recurrence
    const a = randInt(1, 4 + effDiff);
    const b = randInt(a + 1, a + 5 + effDiff);
    seq = [a, b];
    for (let i = 2; i < 5; i++) seq.push(seq[i - 1] + seq[i - 2]);
    answer = seq[3] + seq[4];
    explanation = `Each term equals the sum of the two preceding terms. ${seq[3]} + ${seq[4]} = ${answer}.`;
    uid = `np_fib_${a}_${b}`;
  } else if (variant === 3) {
    // Multiplicative + offset: x_n = m * x_{n-1} + c
    const m = effDiff >= 5 ? 3 : 2;
    const c = randInt(-3, 5);
    const start = randInt(2, 6);
    seq = [start];
    for (let i = 1; i < 5; i++) seq.push(seq[i - 1] * m + c);
    answer = seq[4] * m + c;
    const cSign = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
    explanation = `Each number is multiplied by ${m} and shifted (${cSign}). ${seq[4]} × ${m} ${cSign} = ${answer}.`;
    uid = `np_mult_${m}_${c}_${start}`;
  } else if (variant === 4) {
    // Square sequence + offset: (n + base)^2 + k
    const base = randInt(1, 4 + effDiff);
    const k = randInt(-2, 7);
    seq = Array.from({ length: 5 }, (_, i) => (base + i) * (base + i) + k);
    answer = (base + 5) * (base + 5) + k;
    const kDesc = k === 0 ? '' : k > 0 ? ` + ${k}` : ` - ${Math.abs(k)}`;
    explanation = `Terms follow (n²${kDesc}) starting at n=${base}. Next is (${base + 5})²${kDesc} = ${answer}.`;
    uid = `np_sq_${base}_${k}`;
  } else {
    // Interleaved dual series: odd indices +p, even indices +q or *2
    const a0 = randInt(3, 12);
    const b0 = randInt(20, 45);
    const pa = randInt(4, 9);
    const qb = randInt(-5, -2);
    seq = [a0, b0, a0 + pa, b0 + qb, a0 + 2 * pa, b0 + 2 * qb];
    answer = a0 + 3 * pa;
    explanation = `Two interleaved sequences: positions 1,3,5 add +${pa} (${a0}, ${a0 + pa}, ${a0 + 2 * pa} → ${answer}), while positions 2,4,6 shift by ${qb}.`;
    uid = `np_dual_${a0}_${b0}_${pa}_${qb}`;
  }

  return {
    uid,
    type: 'number_pattern',
    prompt: `Find the missing next number in the sequence:`,
    visualData: {
      kind: 'sequence_cards',
      items: [...seq.map(String), '?'],
    },
    options: uniqueNumericOptions(answer),
    correctAnswer: String(answer),
    explanation,
    levelNumber,
  };
}

// 2. MEMORY RECALL GENERATOR (Timed Reveal -> Recall!)
const MEMORY_SYMBOL_BANK = [
  { id: 'teal-hex', label: 'Hex', glyph: '⬡', color: '#0F766E' },
  { id: 'blue-tri', label: 'Tri', glyph: '▲', color: '#2563EB' },
  { id: 'slate-dia', label: 'Dia', glyph: '◆', color: '#1E293B' },
  { id: 'emerald-star', label: 'Star', glyph: '★', color: '#059669' },
  { id: 'indigo-ring', label: 'Ring', glyph: '◎', color: '#4F46E5' },
  { id: 'amber-sq', label: 'Cube', glyph: '■', color: '#D97706' },
  { id: 'cyan-orb', label: 'Orb', glyph: '●', color: '#0891B2' },
  { id: 'violet-cross', label: 'Plus', glyph: '✚', color: '#7C3AED' },
  { id: 'rose-spark', label: 'Spark', glyph: '✦', color: '#E11D48' },
  { id: 'teal-wave', label: 'Delta', glyph: '▽', color: '#0D9488' },
  { id: 'blue-crown', label: 'Crown', glyph: '♛', color: '#1D4ED8' },
  { id: 'slate-bolt', label: 'Bolt', glyph: '⚡', color: '#334155' },
];

function generateMemoryRecall(effDiff, levelNumber) {
  const mode = randInt(0, 1);
  if (mode === 0) {
    // Sequence recall: memorize 3..6 items, answer position or full order
    const length = Math.min(6, 3 + Math.floor(effDiff / 2));
    const useDigits = randInt(0, 1) === 1;
    const pool = useDigits
      ? shuffle(['14', '27', '39', '42', '58', '63', '75', '81', '96', '19', '33', '68'])
      : shuffle(MEMORY_SYMBOL_BANK).map((s) => `${s.glyph} ${s.label}`);

    const sequence = pool.slice(0, length);
    const askIndex = randInt(0, length - 1);
    const correct = sequence[askIndex];
    const distractors = shuffle(pool.slice(length)).slice(0, 3);
    // Ensure distractors don't collide
    const options = shuffle([correct, ...distractors]);
    const revealMs = Math.max(2200, 3400 - effDiff * 180 + length * 200);

    return {
      uid: `mem_seq_${length}_${sequence.join('_')}_pos${askIndex}`,
      type: 'memory_recall',
      prompt: `Memorize the sequence carefully. Once hidden, recall item #${askIndex + 1}:`,
      recallPrompt: `Which item appeared in position #${askIndex + 1}?`,
      visualData: {
        kind: 'memory_sequence',
        items: sequence,
        revealMs,
        targetPosition: askIndex + 1,
      },
      options,
      correctAnswer: correct,
      explanation: `The memorized sequence was [${sequence.join(' → ')}]. Position #${askIndex + 1} was ${correct}.`,
      levelNumber,
    };
  } else {
    // Spatial Grid Memory: NxN grid with K lit cells -> match exact pattern code or cell count/coordinate
    const gridSize = effDiff >= 4 ? 4 : 3;
    const litCount = Math.min(gridSize === 4 ? 6 : 5, 3 + Math.floor(effDiff / 2));
    const totalCells = gridSize * gridSize;
    const indices = shuffle(Array.from({ length: totalCells }, (_, i) => i)).slice(0, litCount).sort((a, b) => a - b);

    const toCoord = (idx) => `R${Math.floor(idx / gridSize) + 1}C${(idx % gridSize) + 1}`;
    const correctCoords = indices.map(toCoord).join(', ');

    // Create 3 plausible mutated coordinate sets
    const optionSets = new Set([correctCoords]);
    let guard = 0;
    while (optionSets.size < 4 && guard < 30) {
      guard++;
      const mutated = [...indices];
      const replacePos = randInt(0, mutated.length - 1);
      const available = Array.from({ length: totalCells }, (_, i) => i).filter((c) => !mutated.includes(c));
      if (available.length > 0) {
        mutated[replacePos] = pickRandom(available);
        mutated.sort((a, b) => a - b);
        optionSets.add(mutated.map(toCoord).join(', '));
      }
    }
    const revealMs = Math.max(2400, 3400 - effDiff * 150 + litCount * 180);

    return {
      uid: `mem_grid_${gridSize}_${indices.join('-')}`,
      type: 'memory_recall',
      prompt: `Memorize the highlighted cells on the ${gridSize}×${gridSize} cognitive grid (Row, Col):`,
      recallPrompt: `Select the exact set of highlighted coordinates (Row, Column):`,
      visualData: {
        kind: 'memory_grid',
        gridSize,
        litIndices: indices,
        revealMs,
      },
      options: shuffle([...optionSets]),
      correctAnswer: correctCoords,
      explanation: `The highlighted coordinates on the ${gridSize}×${gridSize} grid were ${correctCoords}.`,
      levelNumber,
    };
  }
}

// 3. ODD-ONE-OUT GENERATOR
function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
}

function generateOddOneOut(effDiff, levelNumber) {
  const mode = randInt(0, effDiff <= 2 ? 2 : 4);
  let items = [];
  let odd = '';
  let explanation = '';
  let uid = '';

  if (mode === 0) {
    // Primes vs 1 composite
    const primes = shuffle([11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53]);
    const composites = [15, 21, 25, 27, 33, 35, 39, 45, 49, 51];
    const chosenPrimes = primes.slice(0, 3).map(String);
    odd = String(pickRandom(composites));
    items = shuffle([...chosenPrimes, odd]);
    explanation = `${odd} is a composite number (divisible by smaller factors), whereas ${chosenPrimes.join(', ')} are all prime numbers.`;
    uid = `ooo_prime_${items.join('_')}`;
  } else if (mode === 1) {
    // Perfect squares vs 1 non-square
    const bases = shuffle([3, 4, 5, 6, 7, 8, 9, 11, 12]);
    const squares = bases.slice(0, 3).map((b) => String(b * b));
    const nonSquares = [18, 24, 32, 40, 45, 50, 60, 72, 90, 120];
    odd = String(pickRandom(nonSquares));
    items = shuffle([...squares, odd]);
    explanation = `${odd} is not a perfect square, whereas ${squares.join(', ')} are all exact squares.`;
    uid = `ooo_sq_${items.join('_')}`;
  } else if (mode === 2) {
    // Multiple of K vs non-multiple
    const k = randInt(4, 6 + effDiff);
    const muls = shuffle([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).map((m) => m * k);
    const bad = randInt(2, 8) * k + randInt(1, k - 1);
    odd = String(bad);
    items = shuffle([...muls.map(String), odd]);
    explanation = `Three numbers (${muls.join(', ')}) are exact multiples of ${k}; ${odd} is not divisible by ${k}.`;
    uid = `ooo_mul_${k}_${items.join('_')}`;
  } else if (mode === 3) {
    // Digit-sum invariant: 3 numbers have digit sum = targetSum
    const targetSum = randInt(9, 14);
    const matching = [];
    for (let n = 19; n <= 99 && matching.length < 10; n++) {
      const ds = Math.floor(n / 10) + (n % 10);
      if (ds === targetSum) matching.push(n);
    }
    const picked = shuffle(matching).slice(0, 3).map(String);
    let oddNum = randInt(22, 95);
    while (Math.floor(oddNum / 10) + (oddNum % 10) === targetSum) {
      oddNum = randInt(22, 95);
    }
    odd = String(oddNum);
    items = shuffle([...picked, odd]);
    const oddSum = Math.floor(oddNum / 10) + (oddNum % 10);
    explanation = `${picked.join(', ')} each have a digit sum equal to ${targetSum}, whereas ${odd} sums to ${oddSum}.`;
    uid = `ooo_dsum_${targetSum}_${items.join('_')}`;
  } else {
    // Pair relationship: (x, x^2 + offset) vs 1 outlier
    const offset = randInt(1, 3);
    const bases = shuffle([3, 4, 5, 6, 7]);
    const pairs = bases.slice(0, 3).map((b) => `${b} → ${b * b + offset}`);
    const ob = bases[3];
    odd = `${ob} → ${ob * ob + offset + randInt(2, 5)}`;
    items = shuffle([...pairs, odd]);
    explanation = `Three pairs follow the rule n → n² + ${offset}. The pair (${odd}) breaks that relationship.`;
    uid = `ooo_pair_${offset}_${items.join('_')}`;
  }

  return {
    uid,
    type: 'odd_one_out',
    prompt: `Identify the single item that does NOT share the underlying rule with the other three:`,
    visualData: {
      kind: 'classification_cards',
      items,
    },
    options: items,
    correctAnswer: odd,
    explanation,
    levelNumber,
  };
}

// 4. SEQUENCE COMPLETION GENERATOR
function generateSequenceCompletion(effDiff, levelNumber) {
  const mode = randInt(0, effDiff >= 3 ? 2 : 1);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  if (mode === 0) {
    // Letter + Number hybrid series: e.g. B4, D8, F12, H16, ?
    const startIdx = randInt(0, 5);
    const letterStep = effDiff >= 4 ? randInt(2, 4) : randInt(1, 3);
    const numStart = randInt(2, 6);
    const numMult = randInt(2, 3 + Math.floor(effDiff / 2));

    const terms = [];
    for (let i = 0; i < 4; i++) {
      const ch = alphabet[(startIdx + i * letterStep) % 26];
      const num = numStart + i * numMult;
      terms.push(`${ch}${num}`);
    }
    const ansChar = alphabet[(startIdx + 4 * letterStep) % 26];
    const ansNum = numStart + 4 * numMult;
    const answer = `${ansChar}${ansNum}`;

    const distractors = [
      `${alphabet[(startIdx + 4 * letterStep + 1) % 26]}${ansNum}`,
      `${ansChar}${ansNum + numMult}`,
      `${alphabet[(startIdx + 3 * letterStep) % 26]}${ansNum + 1}`,
    ];
    return {
      uid: `seq_letnum_${startIdx}_${letterStep}_${numStart}_${numMult}`,
      type: 'sequence_completion',
      prompt: `Complete the alphanumeric progression:`,
      visualData: {
        kind: 'sequence_cards',
        items: [...terms, '?'],
      },
      options: shuffle([answer, ...distractors]),
      correctAnswer: answer,
      explanation: `Letters advance by +${letterStep} alphabetically and numbers increase by +${numMult} each step, yielding ${answer}.`,
      levelNumber,
    };
  } else if (mode === 1) {
    // Clock rotation progression
    const startHr = randInt(1, 12);
    const stepMin = pickRandom([45, 75, 90, 105, 135]);
    const toTime = (totalMins) => {
      const wrapped = ((totalMins % 720) + 720) % 720;
      const h = Math.floor(wrapped / 60) || 12;
      const m = wrapped % 60;
      return `${h}:${String(m).padStart(2, '0')}`;
    };
    const baseMins = startHr * 60;
    const terms = [0, 1, 2, 3].map((i) => toTime(baseMins + i * stepMin));
    const answer = toTime(baseMins + 4 * stepMin);
    const dSet = new Set([answer]);
    for (const delta of [15, -15, 30, 45, -30]) {
      if (dSet.size >= 4) break;
      dSet.add(toTime(baseMins + 4 * stepMin + delta));
    }
    return {
      uid: `seq_clock_${startHr}_${stepMin}`,
      type: 'sequence_completion',
      prompt: `Predict the next time in the progressive rotation sequence:`,
      visualData: {
        kind: 'sequence_cards',
        items: [...terms, '?'],
      },
      options: shuffle([...dSet]),
      correctAnswer: answer,
      explanation: `Each clock step advances forward by ${stepMin} minutes (${Math.floor(stepMin / 60)}h ${stepMin % 60}m). Adding ${stepMin} minutes to ${terms[3]} gives ${answer}.`,
      levelNumber,
    };
  } else {
    // Cyclic geometric growth: ▲1●, ▲2●, ▲3● or alternating symbol count
    const syms = shuffle(['◆', '▲', '●', '★']);
    const a = syms[0];
    const b = syms[1];
    const step = randInt(1, 2);
    const terms = [1, 2, 3, 4].map((i) => `${a.repeat(i)}${b.repeat(step)}`);
    const answer = `${a.repeat(5)}${b.repeat(step)}`;
    const distractors = [
      `${a.repeat(4)}${b.repeat(step + 1)}`,
      `${a.repeat(6)}${b.repeat(step)}`,
      `${a.repeat(5)}${b.repeat(step + 1)}`,
    ];
    return {
      uid: `seq_sym_${a}_${b}_${step}`,
      type: 'sequence_completion',
      prompt: `Determine the 5th structural token in the sequence:`,
      visualData: {
        kind: 'sequence_cards',
        items: [...terms, '?'],
      },
      options: shuffle([answer, ...distractors]),
      correctAnswer: answer,
      explanation: `The leading symbol ${a} increases by 1 on every step while ${b.repeat(step)} remains constant, producing ${answer}.`,
      levelNumber,
    };
  }
}

// 5. LOGICAL REASONING GENERATOR
function generateLogicalReasoning(effDiff, levelNumber) {
  const mode = randInt(0, effDiff >= 4 ? 2 : 1);

  if (mode === 0) {
    // Transitive ordering puzzle (verified ranking)
    const names = shuffle(['Aria', 'Liam', 'Noah', 'Maya', 'Zara', 'Ethan']).slice(0, 4);
    const metric = pickRandom([
      { verb: 'scored higher than', high: 'highest score', low: 'lowest score' },
      { verb: 'finished faster than', high: 'fastest time', low: 'slowest time' },
      { verb: 'is taller than', high: 'tallest', low: 'shortest' },
    ]);
    // True descending order: names[0] > names[1] > names[2] > names[3]
    const askHighest = randInt(0, 1) === 1;
    const clues = shuffle([
      `${names[0]} ${metric.verb} ${names[1]}.`,
      `${names[1]} ${metric.verb} ${names[2]}.`,
      `${names[2]} ${metric.verb} ${names[3]}.`,
    ]);
    const target = askHighest ? names[0] : names[3];
    return {
      uid: `log_order_${names.join('_')}_${askHighest}`,
      type: 'logical_reasoning',
      prompt: `${clues.join(' ')} Based strictly on these premises, who has the ${askHighest ? metric.high : metric.low}?`,
      visualData: {
        kind: 'premise_cards',
        clues,
      },
      options: shuffle([...names]),
      correctAnswer: target,
      explanation: `Chaining the premises yields the strict order: ${names[0]} > ${names[1]} > ${names[2]} > ${names[3]}. Therefore ${target} is the ${askHighest ? metric.high : metric.low}.`,
      levelNumber,
    };
  } else if (mode === 1) {
    // Propositional modus tollens / syllogism
    const scenarios = [
      {
        p1: 'All calibrated sensors transmit verified telemetry.',
        p2: 'Node K did NOT transmit verified telemetry.',
        q: 'Which conclusion is logically guaranteed?',
        ans: 'Node K is not a calibrated sensor.',
        wrong: ['Node K is a calibrated sensor.', 'All sensors failed calibration.', 'No sensors transmit telemetry.'],
        exp: 'By contrapositive (Modus Tollens): if all A are B, and X is not B, then X cannot be A.',
      },
      {
        p1: 'Every strategy inside Tier-4 requires dual-step verification.',
        p2: 'Protocol M is a strategy inside Tier-4.',
        q: 'What must be true about Protocol M?',
        ans: 'Protocol M requires dual-step verification.',
        wrong: ['Protocol M skips verification.', 'Only Protocol M is in Tier-4.', 'Dual-step verification belongs only to Tier-4.'],
        exp: 'Universal instantiation: since Protocol M belongs to Tier-4, it inherits the Tier-4 requirement.',
      },
      {
        p1: 'If the adaptive engine detects cognitive overload, the timer buffer expands.',
        p2: 'The timer buffer did NOT expand.',
        q: 'What can we validly conclude?',
        ans: 'The adaptive engine did not detect cognitive overload.',
        wrong: ['The player answered incorrectly.', 'Cognitive overload occurred anyway.', 'The timer was disabled.'],
        exp: 'If P → Q and ¬Q holds, then ¬P must hold (Modus Tollens).',
      },
      {
        p1: 'No randomized guesses qualify as deliberate mastery.',
        p2: 'All Tier-5 badges represent deliberate mastery.',
        q: 'Which statement is necessarily true?',
        ans: 'No randomized guesses earn a Tier-5 badge.',
        wrong: ['Some randomized guesses earn a Tier-5 badge.', 'All deliberate mastery earns a Tier-5 badge.', 'Tier-5 badges require fast guessing.'],
        exp: 'Since Tier-5 badges are a subset of deliberate mastery and randomized guesses are disjoint from deliberate mastery, they cannot overlap.',
      },
    ];
    const s = pickRandom(scenarios);
    return {
      uid: `log_prop_${s.ans.slice(0, 18)}_${levelNumber}`,
      type: 'logical_reasoning',
      prompt: s.q,
      visualData: {
        kind: 'premise_cards',
        clues: [`Premise 1: ${s.p1}`, `Premise 2: ${s.p2}`],
      },
      options: shuffle([s.ans, ...s.wrong]),
      correctAnswer: s.ans,
      explanation: s.exp,
      levelNumber,
    };
  } else {
    // Truth-teller / Liar deduction (Higher difficulty)
    const people = shuffle(['Kiran', 'Dev', 'Sana']).slice(0, 3);
    // Suppose people[0] is the ONLY truth-teller, others always lie
    // P0 says: "P1 is lying." (True)
    // P1 says: "P2 tells the truth." (False, since P2 lies)
    // P2 says: "I always tell the truth." (False)
    const clues = [
      `Exactly ONE person always tells the truth; the other two always lie.`,
      `${people[0]} says: "${people[1]} is lying."`,
      `${people[1]} says: "${people[2]} tells the truth."`,
      `${people[2]} says: "${people[0]} is lying."`,
    ];
    return {
      uid: `log_truth_${people.join('_')}`,
      type: 'logical_reasoning',
      prompt: `Identify who is the single truth-teller:`,
      visualData: {
        kind: 'premise_cards',
        clues,
      },
      options: shuffle([...people, 'Cannot be determined']),
      correctAnswer: people[0],
      explanation: `Test each candidate: if ${people[0]} tells the truth, then ${people[1]} lies (consistent with ${people[1]}'s false claim about ${people[2]}), and ${people[2]} lies. Any other choice creates two truth-tellers or zero.`,
      levelNumber,
    };
  }
}

// 6. MULTI-STEP PROBLEM SOLVING GENERATOR
function generateMultiStep(effDiff, levelNumber) {
  const mode = randInt(0, 1);

  if (mode === 0) {
    // Sequential Pipeline Transform: Start -> Op1 -> Op2 -> Op3
    const start = randInt(4, 12 + effDiff * 3);
    const add1 = randInt(3, 9);
    const mult2 = randInt(2, effDiff >= 4 ? 4 : 3);
    const sub3 = randInt(2, 8);
    const div4 = effDiff >= 3 ? pickRandom([2, 3]) : 1;

    // Make sure division is exact if used
    let s1 = start + add1;
    let s2 = s1 * mult2;
    let s3 = s2 - sub3;
    if (div4 > 1) {
      const rem = s3 % div4;
      s3 += div4 - rem;
      // adjust sub3 cleanly
      const adjustedSub = sub3 - (div4 - rem);
      const step3Desc = adjustedSub >= 0 ? `Subtract ${adjustedSub}` : `Add ${Math.abs(adjustedSub)}`;
      const finalAns = s3 / div4;
      const steps = [
        `Start with ${start}`,
        `Step 1: Add ${add1}`,
        `Step 2: Multiply by ${mult2}`,
        `Step 3: ${step3Desc}`,
        `Step 4: Divide by ${div4}`,
      ];
      return {
        uid: `ms_pipe_${start}_${add1}_${mult2}_${adjustedSub}_${div4}`,
        type: 'multi_step',
        prompt: `Trace the multi-stage processing pipeline and find the final output value:`,
        visualData: {
          kind: 'step_pipeline',
          steps,
        },
        options: uniqueNumericOptions(finalAns),
        correctAnswer: String(finalAns),
        explanation: `${start} + ${add1} = ${s1}; ${s1} × ${mult2} = ${s2}; ${s2} ${adjustedSub >= 0 ? '-' : '+'} ${Math.abs(adjustedSub)} = ${s3}; ${s3} ÷ ${div4} = ${finalAns}.`,
        levelNumber,
      };
    }

    const steps = [`Start with ${start}`, `Step 1: Add ${add1}`, `Step 2: Multiply by ${mult2}`, `Step 3: Subtract ${sub3}`];
    return {
      uid: `ms_pipe3_${start}_${add1}_${mult2}_${sub3}`,
      type: 'multi_step',
      prompt: `Execute the 3-step transformation pipeline to compute the final result:`,
      visualData: {
        kind: 'step_pipeline',
        steps,
      },
      options: uniqueNumericOptions(s3),
      correctAnswer: String(s3),
      explanation: `${start} + ${add1} = ${s1}; ${s1} × ${mult2} = ${s2}; ${s2} - ${sub3} = ${s3}.`,
      levelNumber,
    };
  } else {
    // Resource / Capacity / Planning word problem
    const units = randInt(3, 6 + effDiff);
    const rateA = randInt(4, 9);
    const rateB = randInt(2, 5);
    const overhead = randInt(3, 8);
    // Total compute cycles = units * rateA + Math.floor(units / 2) * rateB - overhead
    const bonusBlocks = Math.floor(units / 2);
    const total = units * rateA + bonusBlocks * rateB - overhead;
    const steps = [
      `You manage ${units} neural modules.`,
      `Each module yields ${rateA} focus points.`,
      `Every pair of modules adds a +${rateB} synergy bonus (${bonusBlocks} pairs).`,
      `System calibration costs -${overhead} points.`,
    ];
    return {
      uid: `ms_plan_${units}_${rateA}_${rateB}_${overhead}`,
      type: 'multi_step',
      prompt: `Calculate the net cognitive score after all planning constraints:`,
      visualData: {
        kind: 'step_pipeline',
        steps,
      },
      options: uniqueNumericOptions(total),
      correctAnswer: String(total),
      explanation: `Base: ${units} × ${rateA} = ${units * rateA}. Synergy pairs: ${bonusBlocks} × ${rateB} = ${bonusBlocks * rateB}. Net: ${units * rateA} + ${bonusBlocks * rateB} - ${overhead} = ${total}.`,
      levelNumber,
    };
  }
}

// 7. FOCUS & SPEED GENERATOR
function generateFocusSpeed(effDiff, levelNumber) {
  const mode = randInt(0, 1);
  const colors = [
    { name: 'Teal', hex: '#0F766E' },
    { name: 'Blue', hex: '#2563EB' },
    { name: 'Amber', hex: '#D97706' },
    { name: 'Crimson', hex: '#DC2626' },
  ];

  if (mode === 0) {
    // Stroop Inhibition Task
    const wordColor = pickRandom(colors);
    const inkColor = pickRandom(colors.filter((c) => c.name !== wordColor.name));
    const askInk = effDiff >= 2 ? true : randInt(0, 1) === 1;
    const answer = askInk ? inkColor.name : wordColor.name;

    return {
      uid: `fs_stroop_${wordColor.name}_${inkColor.name}_${askInk}`,
      type: 'focus_speed',
      prompt: askInk
        ? `Rapid Focus Check: Select the INK COLOR of the word below (ignore what the word reads!):`
        : `Rapid Focus Check: Select the WRITTEN WORD below (ignore the ink color!):`,
      visualData: {
        kind: 'stroop_card',
        word: wordColor.name.toUpperCase(),
        inkHex: inkColor.hex,
        rule: askInk ? 'SELECT INK COLOR' : 'SELECT WRITTEN WORD',
      },
      options: shuffle(colors.map((c) => c.name)),
      correctAnswer: answer,
      explanation: `The text reads "${wordColor.name.toUpperCase()}" rendered in ${inkColor.name} ink. Following the rule (${askInk ? 'Ink Color' : 'Written Word'}), the answer is ${answer}.`,
      levelNumber,
    };
  } else {
    // Selective Visual Scan: count tokens matching BOTH Shape & Color
    const targetShapes = ['▲', '◆', '●'];
    const targetShape = pickRandom(targetShapes);
    const targetColor = pickRandom(colors.slice(0, 3));
    const countItems = Math.min(16, 8 + effDiff * 2);
    const tokens = [];
    let matchCount = 0;

    for (let i = 0; i < countItems; i++) {
      const sh = pickRandom(targetShapes);
      const col = pickRandom(colors.slice(0, 3));
      const isMatch = sh === targetShape && col.name === targetColor.name;
      if (isMatch) matchCount++;
      tokens.push({ shape: sh, colorName: col.name, hex: col.hex });
    }
    // Guarantee at least 1 match
    if (matchCount === 0) {
      tokens[0] = { shape: targetShape, colorName: targetColor.name, hex: targetColor.hex };
      matchCount = 1;
    }

    return {
      uid: `fs_scan_${targetShape}_${targetColor.name}_${countItems}_${matchCount}`,
      type: 'focus_speed',
      prompt: `Selective Attention Scan: Count how many tokens are BOTH ${targetColor.name} AND shaped like (${targetShape}):`,
      visualData: {
        kind: 'focus_grid',
        tokens,
        targetShape,
        targetColor: targetColor.name,
      },
      options: uniqueNumericOptions(matchCount, [-2, -1, 1, 2, 3]),
      correctAnswer: String(matchCount),
      explanation: `Scanning for tokens that match both (${targetColor.name}) and (${targetShape}) gives an exact count of ${matchCount}.`,
      levelNumber,
    };
  }
}

// 8. ADVANCED REASONING GENERATOR
function generateAdvancedReasoning(effDiff, levelNumber) {
  const mode = randInt(0, 1);

  if (mode === 0) {
    // 2x2 Matrix / Algebra-Logic Deduction:
    // A + A = 2A; A + B = A+B; B * C = B*C -> find C + A
    const a = randInt(3, 7 + effDiff);
    const b = randInt(2, 6 + effDiff);
    const c = randInt(4, 9 + effDiff);

    const eq1 = a + a;
    const eq2 = a + b;
    const eq3 = b * c;
    const target = c + a * 2;

    const clues = [
      `◆ + ◆ = ${eq1}`,
      `◆ + ▲ = ${eq2}`,
      `▲ × ● = ${eq3}`,
      `Find the value of: ● + (◆ × 2)`,
    ];

    return {
      uid: `adv_sym_${a}_${b}_${c}`,
      type: 'advanced_reasoning',
      prompt: `Solve the symbolic constraint system:`,
      visualData: {
        kind: 'premise_cards',
        clues,
      },
      options: uniqueNumericOptions(target),
      correctAnswer: String(target),
      explanation: `From ◆ + ◆ = ${eq1}, ◆ = ${a}. Then ${a} + ▲ = ${eq2} → ▲ = ${b}. Next ${b} × ● = ${eq3} → ● = ${c}. Finally ● + (◆ × 2) = ${c} + ${a * 2} = ${target}.`,
      levelNumber,
    };
  } else {
    // 3x3 Rule-Grid Matrix (Row sum / Row transform invariant)
    const r1 = [randInt(2, 6), randInt(3, 8)];
    const rowConst = r1[0] + r1[1] + randInt(4, 9 + effDiff);
    r1.push(rowConst - r1[0] - r1[1]);

    const r2a = randInt(3, 9);
    const r2b = randInt(2, rowConst - r2a - 2);
    const r2 = [r2a, r2b, rowConst - r2a - r2b];

    const r3a = randInt(4, 10);
    const r3b = randInt(2, Math.max(3, rowConst - r3a - 2));
    const ans = rowConst - r3a - r3b;

    return {
      uid: `adv_mat_${rowConst}_${r1[0]}_${r2a}_${r3a}`,
      type: 'advanced_reasoning',
      prompt: `Analyze the 3×3 cognitive matrix rule across all rows and determine the missing bottom-right number:`,
      visualData: {
        kind: 'matrix_3x3',
        rows: [
          r1.map(String),
          r2.map(String),
          [String(r3a), String(r3b), '?'],
        ],
      },
      options: uniqueNumericOptions(ans),
      correctAnswer: String(ans),
      explanation: `Every row sums to the invariant total ${rowConst}. In row 3: ${r3a} + ${r3b} + ? = ${rowConst}, so ? = ${ans}.`,
      levelNumber,
    };
  }
}

const GENERATORS = {
  number_pattern: generateNumberPattern,
  memory_recall: generateMemoryRecall,
  odd_one_out: generateOddOneOut,
  sequence_completion: generateSequenceCompletion,
  logical_reasoning: generateLogicalReasoning,
  multi_step: generateMultiStep,
  focus_speed: generateFocusSpeed,
  advanced_reasoning: generateAdvancedReasoning,
};

function generateChallenge({ type, levelNumber, adaptiveOffset = 0, timerMultiplier = 1.0, excludeUids = new Set() }) {
  const effDiff = getEffectiveDifficulty(levelNumber, adaptiveOffset);
  const tier = getTierForLevel(levelNumber);
  const meta = CHALLENGE_META[type] || CHALLENGE_META.number_pattern;
  const gen = GENERATORS[type] || generateNumberPattern;

  let challenge = null;
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = gen(effDiff, levelNumber);
    if (!excludeUids.has(candidate.uid)) {
      challenge = candidate;
      break;
    }
    challenge = candidate;
  }

  const targetTimeMs = Math.round((meta.baseTimeSec + (tier.min - 1) * 0.4) * 1000 * timerMultiplier);

  return {
    ...challenge,
    typeLabel: meta.label,
    skills: meta.skills,
    difficultyTier: tier.name,
    effectiveDifficulty: effDiff,
    targetTimeMs,
  };
}

module.exports = {
  generateChallenge,
  getEffectiveDifficulty,
};
