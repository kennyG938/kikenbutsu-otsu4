import { Question } from '../types';
import { shuffleArray } from './exam';

export interface SubstanceMaster {
  name: string;
  category: string;
  designatedQuantity: number;
  solubility: '非水溶性' | '水溶性' | '—';
}

export const SUBSTANCE_MASTER: SubstanceMaster[] = [
  { name: 'ジエチルエーテル', category: '特殊引火物', designatedQuantity: 50, solubility: '—' },
  { name: '二硫化炭素', category: '特殊引火物', designatedQuantity: 50, solubility: '—' },
  { name: 'ガソリン', category: '第1石油類', designatedQuantity: 200, solubility: '非水溶性' },
  { name: 'ベンゼン', category: '第1石油類', designatedQuantity: 200, solubility: '非水溶性' },
  { name: 'アセトン', category: '第1石油類', designatedQuantity: 400, solubility: '水溶性' },
  { name: 'メタノール', category: 'アルコール類', designatedQuantity: 400, solubility: '水溶性' },
  { name: 'エタノール', category: 'アルコール類', designatedQuantity: 400, solubility: '水溶性' },
  { name: '灯油', category: '第2石油類', designatedQuantity: 1000, solubility: '非水溶性' },
  { name: '軽油', category: '第2石油類', designatedQuantity: 1000, solubility: '非水溶性' },
  { name: '酢酸', category: '第2石油類', designatedQuantity: 2000, solubility: '水溶性' },
  { name: '重油', category: '第3石油類', designatedQuantity: 2000, solubility: '非水溶性' },
  { name: 'グリセリン', category: '第3石油類', designatedQuantity: 4000, solubility: '水溶性' },
  { name: 'ギヤー油', category: '第4石油類', designatedQuantity: 6000, solubility: '—' },
  { name: '動植物油類（アマニ油）', category: '動植物油類', designatedQuantity: 10000, solubility: '—' },
];

const NICE_MULTIPLES = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3];

export interface DrillItem {
  substance: SubstanceMaster;
  amount: number;
  multiple: number;
}

export interface MultipleDrillProblem {
  id: string;
  items: DrillItem[];
  answer: number;
  choices: number[];
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatMultiple(value: number): string {
  const rounded = roundTo2(value);
  return Number.isInteger(rounded) ? `${rounded}倍` : `${rounded}倍`;
}

export function generateMultipleProblem(): MultipleDrillProblem {
  const itemCount = Math.random() < 0.55 ? 2 : 3;
  const picked = shuffleArray(SUBSTANCE_MASTER).slice(0, itemCount);

  const items: DrillItem[] = picked.map((substance) => {
    const multiple = NICE_MULTIPLES[Math.floor(Math.random() * NICE_MULTIPLES.length)];
    const amount = roundTo2(substance.designatedQuantity * multiple);
    return { substance, amount, multiple };
  });

  const answer = roundTo2(items.reduce((sum, item) => sum + item.multiple, 0));

  const distractors = new Set<number>();
  const candidates = [
    roundTo2(answer + 0.5),
    roundTo2(answer - 0.5),
    roundTo2(answer + 1),
    roundTo2(answer - 1),
    roundTo2(answer + 0.25),
    roundTo2(answer - 0.25),
    roundTo2(answer + 1.5),
    roundTo2(answer * 2),
    roundTo2(answer / 2),
  ];

  // 指定数量の2倍/半分取り違えパターンも混入
  if (items.length > 0) {
    const wrongDouble = roundTo2(answer + items[0].multiple);
    const wrongHalf = roundTo2(answer - items[0].multiple / 2);
    candidates.unshift(wrongDouble, wrongHalf);
  }

  for (const c of shuffleArray(candidates)) {
    if (c > 0 && c !== answer && !distractors.has(c)) {
      distractors.add(c);
    }
    if (distractors.size === 3) break;
  }

  // 万一3つ揃わなければ安全な値で補完
  let step = 0.5;
  while (distractors.size < 3) {
    const fallback = roundTo2(answer + step);
    if (fallback > 0 && fallback !== answer) {
      distractors.add(fallback);
    }
    step += 0.5;
  }

  const choices = shuffleArray([answer, ...Array.from(distractors)]);

  return {
    id: `drill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    items,
    answer,
    choices,
  };
}

export function generateMultipleExamQuestion(index = 1): Question {
  const base = generateMultipleProblem();
  const valueSet = new Set<number>(base.choices);
  let step = 0.5;
  while (valueSet.size < 5) {
    const candidate = roundTo2(base.answer + (valueSet.size % 2 === 0 ? step : -step));
    if (candidate > 0 && !valueSet.has(candidate)) {
      valueSet.add(candidate);
    }
    step += 0.25;
  }

  const orderedValues = shuffleArray(Array.from(valueSet));
  const choices = orderedValues.map((v) => formatMultiple(v));
  const answerIndex = orderedValues.indexOf(base.answer);
  const answerLabel = formatMultiple(base.answer);
  const choiceExplanations = orderedValues.map((v, idx) =>
    idx === answerIndex
      ? `正解です。各品目の倍数を合計すると ${answerLabel} になります。`
      : `誤りです。${formatMultiple(v)} ではなく、各品目の「貯蔵量÷指定数量」を合計すると ${answerLabel} になります。`
  );

  const itemSummary = base.items
    .map((item) => `${item.substance.name} ${item.amount.toLocaleString()}L`)
    .join('、');

  const steps = base.items
    .map(
      (item) =>
        `${item.substance.name}（指定数量${item.substance.designatedQuantity.toLocaleString()}L）: ${item.amount.toLocaleString()} ÷ ${item.substance.designatedQuantity.toLocaleString()} = ${item.multiple}倍`
    )
    .join(' / ');

  return {
    id: `mock-calc-${Date.now()}-${index}`,
    subject: 'law',
    guideId: 'guide-law-02',
    question: `同一の場所で ${itemSummary} を貯蔵する場合、指定数量の合計は何倍か。`,
    choices,
    choiceExplanations,
    answerIndex,
    explanation: `${steps}。これらを合計すると ${formatMultiple(base.answer)} になります（${
      base.answer >= 1
        ? '1倍以上のため、許可を受けた製造所等が必要です'
        : '1倍未満のため、少量危険物として市町村条例が適用されます'
    }）。`,
  };
}
