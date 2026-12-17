import {
  HousingDispositionCost,
  HousingExitTiming,
  PostSaleHousingConfig,
} from '../types/housing-exit'

/**
 * 売却時の基本計算。
 * netProceeds = 売却価格 - 費用合計 - ローン残債（負なら持ち出し）
 */
export function calculateHousingExit(params: {
  grossSalePrice: number
  costs: HousingDispositionCost[]
  loanBalance: number
}): {
  totalCosts: number
  loanPayoff: number
  netProceeds: number
  shortfall: number
} {
  const totalCosts = params.costs.reduce((sum, c) => sum + Math.max(0, c.amount), 0)
  const loanPayoff = Math.max(0, params.loanBalance)
  const netProceeds = params.grossSalePrice - totalCosts - loanPayoff
  const shortfall = Math.max(0, -netProceeds)
  return { totalCosts, loanPayoff, netProceeds, shortfall }
}

/**
 * 指定年齢の売却後住居費（年額）。
 * - 年初売却: 売却年から月額が発生。入居時一時費用も売却年。
 * - 年末売却: 月額は翌年から。入居時一時費用は売却年。
 * - インフレ率は config.inflationRate ?? scenarioInflationRate を売却年から複利適用。
 */
export function calculatePostSaleHousingCost(params: {
  age: number
  saleAge: number
  timing: HousingExitTiming
  config: PostSaleHousingConfig
  scenarioInflationRate: number
}): number {
  const { age, saleAge, timing, config, scenarioInflationRate } = params
  if (!config.enabled) return 0
  if (age < saleAge) return 0

  const rate = config.inflationRate ?? scenarioInflationRate
  const yearsSinceSale = age - saleAge
  const inflationFactor = Math.pow(1 + rate, yearsSinceSale)

  // 入居時一時費用は売却年のみ
  const initial = age === saleAge ? config.initialCost : 0

  const monthlyApplies =
    age > saleAge || (age === saleAge && timing === 'start_of_year')
  const recurring = monthlyApplies
    ? (config.monthlyCost * 12 + config.annualOtherCost) * inflationFactor
    : 0

  return Math.round(recurring + initial)
}
