import { Question } from '../types';
import { shuffleArray } from './exam';

export type PhysicsCalcKind = 'temperature' | 'boyle' | 'vaporDensity' | 'heat';

export interface PhysicsCalcDrillProblem {
  id: string;
  kind: PhysicsCalcKind;
  categoryLabel: string;
  guideId: string;
  question: string;
  choices: string[];
  answerIndex: number;
  formula: string;
  explanation: string;
}

export const PHYSICS_FORMULAS: { name: string; formula: string; note: string }[] = [
  { name: '絶対温度の変換', formula: 'T(K) = t(℃) + 273', note: 't(℃) = T(K) - 273' },
  { name: 'ボイルの法則', formula: 'P₁ × V₁ = P₂ × V₂', note: '温度が一定のとき圧力と体積は反比例' },
  { name: '蒸気比重（空気=1）', formula: '蒸気比重 ≒ 分子量 ÷ 29', note: '空気の平均分子量を29として概算' },
  { name: '熱量の計算', formula: 'Q = m × c × ΔT', note: 'm:質量(g), c:比熱(J/(g・K)), ΔT:温度差' },
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function buildNumericChoices(
  answer: number,
  candidates: number[],
  unit: string,
  count: number
): { choices: string[]; answerIndex: number } {
  const unique = new Set<number>([answer]);
  for (const c of shuffleArray(candidates)) {
    const rounded = Math.round(c * 100) / 100;
    if (rounded > 0 && rounded !== answer) {
      unique.add(rounded);
    }
    if (unique.size >= count) break;
  }
  let step = Math.max(1, Math.round(Math.abs(answer) * 0.2));
  while (unique.size < count) {
    const fallback = Math.round((answer + step) * 100) / 100;
    if (fallback > 0 && !unique.has(fallback)) unique.add(fallback);
    step += Math.max(1, Math.round(Math.abs(answer) * 0.15));
  }
  const ordered = shuffleArray(Array.from(unique));
  return {
    choices: ordered.map((v) => `${v.toLocaleString()}${unit}`),
    answerIndex: ordered.indexOf(answer),
  };
}

function makeTemperatureProblem(choiceCount: number): PhysicsCalcDrillProblem {
  const toKelvin = Math.random() < 0.6;
  if (toKelvin) {
    const c = pick([0, 15, 20, 25, 27, 30, 40, 50, 77, 100, 127]);
    const ans = c + 273;
    const { choices, answerIndex } = buildNumericChoices(
      ans,
      [ans - 273, ans + 100, ans - 100, ans + 20, ans - 20, ans + 273],
      ' K',
      choiceCount
    );
    return {
      id: `mock-phys-temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'temperature',
      categoryLabel: '絶対温度の変換',
      guideId: 'guide-physics-01',
      question: `セルシウス温度 ${c}℃ を絶対温度（K）で表した値はどれか。`,
      choices,
      answerIndex,
      formula: 'T(K) = t(℃) + 273',
      explanation: `絶対温度はセルシウス温度に273を加えて求めます。${c} + 273 = ${ans} K です。`,
    };
  }
  const k = pick([273, 293, 300, 313, 323, 350, 373, 400]);
  const ans = k - 273;
  const { choices, answerIndex } = buildNumericChoices(
    ans,
    [ans + 10, ans - 10, ans + 27, ans + 50, k + 273, ans + 100],
    '℃',
    choiceCount
  );
  return {
    id: `mock-phys-temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'temperature',
    categoryLabel: '絶対温度の変換',
    guideId: 'guide-physics-01',
    question: `絶対温度 ${k}K をセルシウス温度（℃）で表した値はどれか。`,
    choices,
    answerIndex,
    formula: 't(℃) = T(K) - 273',
    explanation: `セルシウス温度は絶対温度から273を引いて求めます。${k} - 273 = ${ans}℃ です。`,
  };
}

function makeBoyleProblem(choiceCount: number): PhysicsCalcDrillProblem {
  const presets = [
    { p1: 1, v1: 40, p2: 2, v2: 20 },
    { p1: 1, v1: 60, p2: 3, v2: 20 },
    { p1: 2, v1: 30, p2: 3, v2: 20 },
    { p1: 2, v1: 20, p2: 4, v2: 10 },
    { p1: 1, v1: 50, p2: 2, v2: 25 },
    { p1: 3, v1: 20, p2: 2, v2: 30 },
    { p1: 4, v1: 15, p2: 3, v2: 20 },
  ];
  const s = pick(presets);
  const { choices, answerIndex } = buildNumericChoices(
    s.v2,
    [s.v1, s.v2 * 2, s.v2 / 2, s.v2 + 10, s.v2 - 5, s.v1 + s.v2],
    ' L',
    choiceCount
  );
  return {
    id: `mock-phys-boyle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'boyle',
    categoryLabel: 'ボイルの法則',
    guideId: 'guide-physics-02',
    question: `温度一定のとき、圧力 ${s.p1}atm で体積 ${s.v1}L の気体を圧力 ${s.p2}atm にすると、体積はいくらになるか。`,
    choices,
    answerIndex,
    formula: 'P₁ × V₁ = P₂ × V₂',
    explanation: `ボイルの法則（温度一定）より ${s.p1} × ${s.v1} = ${s.p2} × V₂ となり、V₂ = ${s.p1 * s.v1} ÷ ${s.p2} = ${s.v2} L です。`,
  };
}

function makeVaporDensityProblem(choiceCount: number): PhysicsCalcDrillProblem {
  const presets = [
    { name: 'ある可燃性蒸気', mw: 58, ans: 2 },
    { name: 'ある可燃性蒸気', mw: 87, ans: 3 },
    { name: 'ある可燃性蒸気', mw: 116, ans: 4 },
    { name: 'ある可燃性蒸気', mw: 43.5, ans: 1.5 },
    { name: 'ある可燃性蒸気', mw: 72.5, ans: 2.5 },
    { name: 'ジエチルエーテル（分子量約74）', mw: 74, ans: 2.55 },
  ];
  const s = pick(presets);
  const { choices, answerIndex } = buildNumericChoices(
    s.ans,
    [s.ans - 0.5, s.ans + 0.5, s.ans + 1, s.ans - 1, s.ans * 2, s.ans / 2],
    '',
    choiceCount
  );
  return {
    id: `mock-phys-vd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'vaporDensity',
    categoryLabel: '蒸気比重の概算',
    guideId: 'guide-physics-02',
    question: `空気の平均分子量を29としたとき、分子量 ${s.mw} の${s.name}の蒸気比重（空気=1）はおよそいくらか。`,
    choices,
    answerIndex,
    formula: '蒸気比重 ≒ 分子量 ÷ 29',
    explanation: `蒸気比重は空気の平均分子量29で割って求めます。${s.mw} ÷ 29 ≒ ${s.ans}（空気より重く、低い場所に滞留しやすい）です。`,
  };
}

function makeHeatProblem(choiceCount: number): PhysicsCalcDrillProblem {
  const m = pick([50, 100, 200, 250, 500]);
  const dt = pick([10, 20, 30, 40]);
  const useWater = Math.random() < 0.7;
  const c = useWater ? 4.2 : 0.4;
  const substance = useWater ? '水（比熱 4.2 J/(g・K)）' : '鉄（比熱 0.4 J/(g・K)）';
  const ans = Math.round(m * c * dt);
  const { choices, answerIndex } = buildNumericChoices(
    ans,
    [ans / 2, ans * 2, ans + m * c * 10, ans - m * c * 10, Math.round(ans * 1.5)],
    ' J',
    choiceCount
  );
  return {
    id: `mock-phys-heat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'heat',
    categoryLabel: '熱量（比熱）計算',
    guideId: 'guide-physics-01',
    question: `${substance} ${m}g の温度を ${dt}℃ 上げるのに必要な熱量（J）はいくらか。`,
    choices,
    answerIndex,
    formula: 'Q = m × c × ΔT',
    explanation: `Q = 質量(${m}g) × 比熱(${c}) × 温度差(${dt}℃) = ${ans.toLocaleString()} J です。`,
  };
}

export function generatePhysicsCalcDrill(kind?: PhysicsCalcKind): PhysicsCalcDrillProblem {
  const chosen: PhysicsCalcKind =
    kind ?? pick(['temperature', 'boyle', 'vaporDensity', 'heat']);
  if (chosen === 'temperature') return makeTemperatureProblem(4);
  if (chosen === 'boyle') return makeBoyleProblem(4);
  if (chosen === 'vaporDensity') return makeVaporDensityProblem(4);
  return makeHeatProblem(4);
}

export function generatePhysicsCalcExamQuestion(index = 1): Question {
  const chosen: PhysicsCalcKind = pick(['temperature', 'boyle', 'vaporDensity', 'heat']);
  const p =
    chosen === 'temperature'
      ? makeTemperatureProblem(5)
      : chosen === 'boyle'
        ? makeBoyleProblem(5)
        : chosen === 'vaporDensity'
          ? makeVaporDensityProblem(5)
          : makeHeatProblem(5);
  const answerText = p.choices[p.answerIndex];
  const choiceExplanations = p.choices.map((choice, idx) =>
    idx === p.answerIndex
      ? `正解です。公式「${p.formula}」に代入すると ${answerText} になります。`
      : `誤りです。${choice} ではなく、公式「${p.formula}」で計算すると ${answerText} になります。`
  );
  return {
    id: `mock-phys-${Date.now()}-${index}`,
    subject: 'physics',
    guideId: p.guideId,
    question: p.question,
    choices: p.choices,
    choiceExplanations,
    answerIndex: p.answerIndex,
    explanation: `${p.explanation}（公式: ${p.formula}）`,
  };
}
