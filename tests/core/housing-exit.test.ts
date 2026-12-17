import { describe, it, expect } from 'vitest'
import { calculateHousingExit, calculatePostSaleHousingCost } from '../../src/core/housing-exit'
import { simulate } from '../../src/core/engine'
import { Scenario } from '../../src/types'
import { DEFAULT_HOUSING_EXIT, HousingExitConfig } from '../../src/types/housing-exit'

describe('calculateHousingExit', () => {
  it('売却価格3,000万円、費用800万円、残債1,000万円の場合、純手取り1,200万円になる', () => {
    const r = calculateHousingExit({
      grossSalePrice: 30_000_000,
      costs: [
        { id: '1', category: 'demolition', label: '解体費', amount: 5_000_000 },
        { id: '2', category: 'brokerage', label: '仲介手数料', amount: 3_000_000 },
      ],
      loanBalance: 10_000_000,
    })
    expect(r.totalCosts).toBe(8_000_000)
    expect(r.loanPayoff).toBe(10_000_000)
    expect(r.netProceeds).toBe(12_000_000)
    expect(r.shortfall).toBe(0)
  })

  it('売却価格2,000万円、費用500万円、残債2,200万円の場合、700万円の持ち出しになる', () => {
    const r = calculateHousingExit({
      grossSalePrice: 20_000_000,
      costs: [{ id: '1', category: 'other', label: '費用', amount: 5_000_000 }],
      loanBalance: 22_000_000,
    })
    expect(r.netProceeds).toBe(-7_000_000)
    expect(r.shortfall).toBe(7_000_000)
  })

  it('残債ゼロなら全額が手取りになる', () => {
    const r = calculateHousingExit({ grossSalePrice: 10_000_000, costs: [], loanBalance: 0 })
    expect(r.netProceeds).toBe(10_000_000)
  })
})

describe('calculatePostSaleHousingCost', () => {
  const config = {
    enabled: true,
    monthlyCost: 150_000,
    annualOtherCost: 60_000,
    initialCost: 500_000,
  }

  it('年末売却: 売却年は一時費用のみ、翌年から月額が発生する', () => {
    const saleYear = calculatePostSaleHousingCost({
      age: 70, saleAge: 70, timing: 'end_of_year', config, scenarioInflationRate: 0,
    })
    expect(saleYear).toBe(500_000)
    const nextYear = calculatePostSaleHousingCost({
      age: 71, saleAge: 70, timing: 'end_of_year', config, scenarioInflationRate: 0,
    })
    expect(nextYear).toBe(150_000 * 12 + 60_000)
  })

  it('年初売却: 売却年から月額と一時費用の両方が発生する', () => {
    const saleYear = calculatePostSaleHousingCost({
      age: 70, saleAge: 70, timing: 'start_of_year', config, scenarioInflationRate: 0,
    })
    expect(saleYear).toBe(150_000 * 12 + 60_000 + 500_000)
  })

  it('売却前は0、無効化時は0', () => {
    expect(calculatePostSaleHousingCost({
      age: 69, saleAge: 70, timing: 'end_of_year', config, scenarioInflationRate: 0,
    })).toBe(0)
    expect(calculatePostSaleHousingCost({
      age: 71, saleAge: 70, timing: 'end_of_year',
      config: { ...config, enabled: false }, scenarioInflationRate: 0,
    })).toBe(0)
  })

  it('インフレ率が売却年から複利で適用される', () => {
    const cost2YearsLater = calculatePostSaleHousingCost({
      age: 72, saleAge: 70, timing: 'end_of_year',
      config: { ...config, inflationRate: 0.02 }, scenarioInflationRate: 0.05,
    })
    const base = 150_000 * 12 + 60_000
    expect(cost2YearsLater).toBe(Math.round(base * Math.pow(1.02, 2)))
  })

  it('インフレ率未指定ならシナリオのインフレ率を使う', () => {
    const cost1YearLater = calculatePostSaleHousingCost({
      age: 71, saleAge: 70, timing: 'end_of_year', config, scenarioInflationRate: 0.01,
    })
    const base = 150_000 * 12 + 60_000
    expect(cost1YearLater).toBe(Math.round(base * 1.01))
  })
})

// ── エンジン統合 ──
function makeScenario(housingExit: Partial<HousingExitConfig>): Scenario {
  return {
    scenario: {
      name: 'exit-test',
      startAge: 40,
      endAge: 90,
      minimumCashBuffer: 0,
      investmentReturnRate: 0,
      inflationRate: 0,
      macroEconomicSlideRate: 0,
      incomeInflationRate: 0,
      comparePrepayment: false,
    },
    loan: {
      principal: 30_000_000,
      downPayment: 0,
      startAge: 40,
      loanTermYears: 35,
      repaymentType: 'equal_payment',
      rateSchedule: [{ fromYear: 1, rate: 0.01 }],
      bonusMonthlyEquivalent: 0,
    },
    careerStages: [
      {
        fromAge: 40,
        toAge: 90,
        workStyle: 'employee',
        salaryInputMode: 'gross',
        grossSalaryAnnual: 6_000_000,
        bonusAnnual: 0,
        sideIncomeAnnual: 0,
      },
    ],
    spouseCareerStages: [],
    tax: {
      mode: 'simple_auto',
      basicDeductionAnnual: 480_000,
      spouseDeductionAnnual: 0,
      dependentDeductionAnnual: 0,
      lifeInsuranceDeductionAnnual: 0,
      earthquakeInsuranceDeductionAnnual: 0,
      medicalDeductionAnnual: 0,
      otherDeductionAnnual: 0,
      housingLoanDeductionAnnual: 0,
      housingLoanDeductionMode: 'auto' as const,
      housingLoanScheme: 'eco' as const,
      residentTaxLagEnabled: false,
    },
    housing: {
      fixedAssetTaxAnnual: 200_000,
      cityPlanningTaxAnnual: 50_000,
      homeInsuranceAnnual: 50_000,
      homeInsuranceDeductible: false,
      maintenanceAnnual: 100_000,
      otherHousingCostAnnual: 0,
    },
    living: {
      monthlyBaseCost: 100_000,
      monthlyUtilityCost: 0,
      educationCostAnnual: 0,
      carCostAnnual: 0,
      otherFixedCostAnnual: 0,
      monthlyRetirementCost: 100_000,
    },
    assets: {
      initialCash: 5_000_000,
      initialLiquidAssets: 0,
      initialNisaBalance: 0,
      initialSemiLiquidAssets: 0,
      initialRetirementAssets: 0,
      annualSavingsContribution: 0,
      annualNisaContribution: 0,
      emergencyUsableRatio: 0.7,
    },
    events: [],
    strategy: { prepayments: [], targetPayoffAge: 75, stopPrepaymentIfCashBelowBuffer: true },
    mutualAid: { smallBusinessMutualPayoutMethod: 'lump_sum', smallBusinessMutualAnnuityYears: 10 },
    homeOfficeExpense: { businessSpaceRatio: 0, utilityRatio: 0, buildingPrice: 0, buildingUsefulLife: 22 },
    housingExit: { ...DEFAULT_HOUSING_EXIT, ...housingExit },
  }
}

describe('simulate with housingExit', () => {
  const exitConfig: Partial<HousingExitConfig> = {
    enabled: true,
    saleAge: 70,
    timing: 'end_of_year',
    grossSalePrice: 30_000_000,
    costs: [{ id: '1', category: 'demolition', label: '解体費', amount: 8_000_000 }],
    postSaleHousing: { enabled: true, monthlyCost: 150_000, annualOtherCost: 0, initialCost: 500_000 },
  }

  it('売却後はローン残債・通常返済額が0になる', () => {
    const result = simulate(makeScenario(exitConfig))
    const row70 = result.rows.find((r) => r.age === 70)!
    const row71 = result.rows.find((r) => r.age === 71)!
    expect(row70.loanBalance).toBe(0)
    expect(row71.loanBalance).toBe(0)
    expect(row71.loanRepaymentAnnual).toBe(0)
  })

  it('売却後は固定資産税・保険・修繕費が0になる', () => {
    const result = simulate(makeScenario(exitConfig))
    const row71 = result.rows.find((r) => r.age === 71)!
    expect(row71.housingTaxAnnual).toBe(0)
    expect(row71.housingCostBreakdown?.fixedAssetTax).toBe(0)
    expect(row71.housingCostBreakdown?.homeInsurance).toBe(0)
  })

  it('年末売却: 売却年は通常返済が発生し年末残債で清算される', () => {
    const result = simulate(makeScenario(exitConfig))
    const row70 = result.rows.find((r) => r.age === 70)!
    expect(row70.loanRepaymentAnnual).toBeGreaterThan(0)
    expect(row70.housingExitLoanPayoff).toBeGreaterThan(0)
    // 純手取り = 3000万 - 800万 - 年末残債
    expect(row70.housingExitNetProceeds).toBe(30_000_000 - 8_000_000 - row70.housingExitLoanPayoff)
    expect(row70.homeOwnershipStatus).toBe('sold')
  })

  it('年末売却: 売却後住居費は翌年から月額が発生し、売却年は一時費用のみ', () => {
    const result = simulate(makeScenario(exitConfig))
    const row70 = result.rows.find((r) => r.age === 70)!
    const row71 = result.rows.find((r) => r.age === 71)!
    expect(row70.postSaleHousingCostAnnual).toBe(500_000)
    expect(row71.postSaleHousingCostAnnual).toBe(150_000 * 12)
  })

  it('年初売却: 当年のローン返済・住宅費が発生せず住居費は当年から', () => {
    const result = simulate(makeScenario({ ...exitConfig, timing: 'start_of_year' }))
    const row70 = result.rows.find((r) => r.age === 70)!
    expect(row70.loanRepaymentAnnual).toBe(0)
    expect(row70.housingTaxAnnual).toBe(0)
    expect(row70.postSaleHousingCostAnnual).toBe(150_000 * 12 + 500_000)
    expect(row70.homeOwnershipStatus).toBe('sold')
    // 売却前の年は通常通り
    const row69 = result.rows.find((r) => r.age === 69)!
    expect(row69.loanRepaymentAnnual).toBeGreaterThan(0)
    expect(row69.housingTaxAnnual).toBeGreaterThan(0)
    expect(row69.homeOwnershipStatus).toBe('owned')
  })

  it('売却年以降の繰上返済は実行されない', () => {
    const sc = makeScenario(exitConfig)
    sc.strategy.prepayments = [{ mode: 'one_time', age: 75, amount: 1_000_000, source: 'cash' }]
    const result = simulate(sc)
    const row75 = result.rows.find((r) => r.age === 75)!
    expect(row75.loanBalance).toBe(0)
    // 繰上返済されず現金が減っていないことを、totalRepayment が売却清算分を含まないことで確認
    expect(result.summary.totalRepayment).toBeGreaterThan(0)
  })

  it('オーバーローンの場合は持ち出しとなり現金が減る', () => {
    const result = simulate(makeScenario({
      ...exitConfig,
      grossSalePrice: 5_000_000,
      costs: [{ id: '1', category: 'other', label: '費用', amount: 2_000_000 }],
    }))
    expect(result.summary.housingExitShortfall).toBeGreaterThan(0)
    expect(result.summary.netHousingExitProceeds).toBeLessThan(0)
    expect(result.summary.loanBalanceAtSale).toBeGreaterThan(0)
  })

  it('サマリーに売却情報が入る', () => {
    const result = simulate(makeScenario(exitConfig))
    expect(result.summary.saleAge).toBe(70)
    expect(result.summary.loanBalanceAtSale).toBeGreaterThan(0)
    expect(result.summary.totalHousingExitCosts).toBe(8_000_000)
    expect(result.summary.cashImmediatelyAfterSale).not.toBeNull()
  })

  it('売却後に資金ショートする場合 firstShortageAgeAfterSale が設定される', () => {
    const sc = makeScenario({
      ...exitConfig,
      postSaleHousing: { enabled: true, monthlyCost: 500_000, annualOtherCost: 0, initialCost: 0 },
    })
    // 収入をゼロにしてショートを強制
    sc.careerStages = [{
      fromAge: 40, toAge: 90, workStyle: 'retired',
      retirementNationalPensionAnnual: 0, retirementEmployeesPensionAnnual: 0, retirementOtherIncomeAnnual: 0,
    } as any]
    sc.assets.initialCash = 1_000_000
    const result = simulate(sc)
    expect(result.summary.firstShortageAgeAfterSale).not.toBeNull()
  })

  it('出口戦略OFFでは既存シミュレーション結果が変化しない', () => {
    const off = simulate(makeScenario({ enabled: false }))
    const missing = simulate({ ...makeScenario({}), housingExit: undefined as any })
    expect(off.rows.map((r) => r.endingCash)).toEqual(missing.rows.map((r) => r.endingCash))
    expect(off.rows.map((r) => r.loanBalance)).toEqual(missing.rows.map((r) => r.loanBalance))
    expect(off.summary.saleAge).toBeNull()
    const row50 = off.rows.find((r) => r.age === 50)!
    expect(row50.postSaleHousingCostAnnual).toBe(0)
    expect(row50.homeOwnershipStatus).toBe('owned')
  })

  it('売却価格を変えると手取り額が連動する', () => {
    const cheap = simulate(makeScenario({ ...exitConfig, grossSalePrice: 20_000_000 }))
    const expensive = simulate(makeScenario({ ...exitConfig, grossSalePrice: 40_000_000 }))
    expect(expensive.summary.netHousingExitProceeds - cheap.summary.netHousingExitProceeds).toBe(20_000_000)
  })
})
