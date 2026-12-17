import type { Scenario } from '../types'
import { simulate } from './engine'

/**
 * 逆算ソルバー: 「生活費は最大いくら取れるか」「積立は最大いくら可能か」
 * を二分探索で求める。
 *
 * 単調性の仮定: 生活費・積立額を増やすほどキャッシュは悪化するため、
 * 「不足が発生しない」という実行可能集合は [0, Xmax] の区間になる。
 * エンジンの仕様上この単調性が理論的に崩れる経路（非線形な税控除など）は
 * 実用上のパラメータ範囲では観測されないが、結果は「目安」として表示する。
 */

function cloneWith(scenario: Scenario, mutate: (s: Scenario) => void): Scenario {
  const clone: Scenario = JSON.parse(JSON.stringify(scenario))
  mutate(clone)
  return clone
}

/**
 * 実行可能判定: 全年齢で期末現金が最低現金バッファ（minimumCashBuffer）を
 * 下回らないこと。
 *
 * 「現金 < 0」（firstShortageAge）ではなくバッファ基準を使う理由:
 * エンジンの積立処理は手持ち現金の範囲で自動キャップされるため、
 * 積立額をいくら増やしても現金は負にならず、現金<0基準では
 * 「積立は無限に可能」という無意味な答えになる。ユーザーが実際に
 * 知りたいのは「安全余裕を保ったまま増やせる上限」であり、
 * アプリ自身の安全概念であるバッファを制約に使うのが自然。
 */
function isFeasible(scenario: Scenario): boolean {
  const result = simulate(scenario)
  const buffer = scenario.scenario.minimumCashBuffer ?? 0
  return !result.rows.some((r) => r.endingCash < buffer)
}

/**
 * 実行可能性が単調な量 x について、不足が発生しない最大値を二分探索する。
 * x=0 でも不可なら null を返す。上限でも可能なら上限値を返す。
 */
function binarySearchMax(
  feasible: (x: number) => boolean,
  hi: number,
  iterations = 32,
): number | null {
  if (!feasible(0)) return null
  if (feasible(hi)) return hi
  let lo = 0
  let upper = hi
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + upper) / 2
    if (feasible(mid)) {
      lo = mid
    } else {
      upper = mid
    }
  }
  return lo
}

export interface LivingCostSolverResult {
  /** 不足が発生しない最大の月間生活費（基礎生活費、円/月、千円単位に切り捨て）。0でも不可なら null */
  maxMonthlyBaseCost: number | null
  /** 現在設定のまま不足が発生するか */
  currentHasShortage: boolean
}

/**
 * 月間基礎生活費（living.monthlyBaseCost）の上限を求める。
 * 光熱費・教育費・車費など他の生活費項目は現在値のまま固定する。
 */
export function solveMaxMonthlyLivingCost(scenario: Scenario): LivingCostSolverResult {
  const currentHasShortage = !isFeasible(cloneWith(scenario, () => {}))
  const feasible = (monthly: number) =>
    isFeasible(cloneWith(scenario, (s) => {
      s.living.monthlyBaseCost = monthly
    }))
  const raw = binarySearchMax(feasible, 3_000_000)
  return {
    maxMonthlyBaseCost: raw === null ? null : Math.floor(raw / 1_000) * 1_000,
    currentHasShortage,
  }
}

export interface InvestmentSolverResult {
  /** 不足が発生しない最大の年間積立総額（円/年、万円単位に切り捨て）。0でも不可なら null */
  maxAnnualInvestment: number | null
  /** 現在設定のまま不足が発生するか */
  currentHasShortage: boolean
}

/**
 * 年間積立総額の上限を求める。
 * 配分は「NISAを年360万まで優先し、残りを課税口座へ」という unified モードの
 * 標準的な配分を仮定する（税優遇を先に使う合理的な順序）。
 * 現在値との比較ではなく絶対額として求めるため、現在の配分比率には依存しない。
 */
export function solveMaxAnnualInvestment(scenario: Scenario): InvestmentSolverResult {
  const currentHasShortage = !isFeasible(cloneWith(scenario, () => {}))
  const feasible = (annual: number) =>
    isFeasible(cloneWith(scenario, (s) => {
      s.assets.investmentContributionMode = 'unified'
      s.assets.totalAnnualInvestment = annual
    }))
  const raw = binarySearchMax(feasible, 20_000_000)
  return {
    maxAnnualInvestment: raw === null ? null : Math.floor(raw / 10_000) * 10_000,
    currentHasShortage,
  }
}
