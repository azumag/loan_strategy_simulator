import { describe, it, expect } from 'vitest'
import { simulate } from '../../src/core/engine'
import { solveMaxMonthlyLivingCost, solveMaxAnnualInvestment } from '../../src/core/solver'
import { Scenario } from '../../src/types'

// engine.test.ts と同系のサンプル（生活費・投資を変えて検証する）
const BASE: Scenario = {
  scenario: {
    name: 'ソルバーテスト',
    startAge: 40,
    endAge: 90,
    minimumCashBuffer: 3_000_000,
    investmentReturnRate: 0.03,
    inflationRate: 0.01,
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
      toAge: 49,
      workStyle: 'self_employed',
      grossRevenueAnnual: 10_000_000,
      businessExpenseAnnual: 2_000_000,
      bluePenaltyDeduction: 650_000,
      smallBusinessMutualAnnual: 840_000,
      bankruptcyMutualAnnual: 0,
      sideIncomeAnnual: 0,
    },
    {
      fromAge: 50,
      toAge: 64,
      workStyle: 'employee',
      salaryInputMode: 'gross',
      grossSalaryAnnual: 8_000_000,
      bonusAnnual: 0,
      sideIncomeAnnual: 0,
    },
    {
      fromAge: 65,
      toAge: 90,
      workStyle: 'retired',
      retirementNationalPensionAnnual: 780_000,
      retirementEmployeesPensionAnnual: 1_200_000,
      retirementOtherIncomeAnnual: 0,
    },
  ],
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
    fixedAssetTaxAnnual: 250_000,
    cityPlanningTaxAnnual: 80_000,
    homeInsuranceAnnual: 50_000,
    homeInsuranceDeductible: false,
    maintenanceAnnual: 200_000,
    otherHousingCostAnnual: 0,
  },
  living: {
    monthlyBaseCost: 200_000,
    monthlyUtilityCost: 0,
    educationCostAnnual: 0,
    carCostAnnual: 300_000,
    otherFixedCostAnnual: 0,
    monthlyRetirementCost: 180_000,
  },
  assets: {
    initialCash: 5_000_000,
    initialLiquidAssets: 2_000_000,
    initialNisaBalance: 0,
    initialSemiLiquidAssets: 0,
    initialRetirementAssets: 0,
    annualSavingsContribution: 0,
    annualNisaContribution: 0,
    emergencyUsableRatio: 0.7,
  },
  events: [],
  strategy: {
    prepayments: [],
    targetPayoffAge: 75,
    stopPrepaymentIfCashBelowBuffer: true,
  },
  mutualAid: {
    smallBusinessMutualPayoutMethod: 'lump_sum',
    smallBusinessMutualAnnuityYears: 10,
  },
  homeOfficeExpense: {
    utilityRatio: 0,
    loanInterestRatio: 0,
  },
}

function clone(mut: (s: Scenario) => void): Scenario {
  const c: Scenario = JSON.parse(JSON.stringify(BASE))
  mut(c)
  return c
}

function minCash(s: Scenario): number {
  return Math.min(...simulate(s).rows.map((r) => r.endingCash))
}

describe('solveMaxMonthlyLivingCost', () => {
  it('解はバッファを割らず、解+5万円はバッファを割る', () => {
    const { maxMonthlyBaseCost } = solveMaxMonthlyLivingCost(BASE)
    expect(maxMonthlyBaseCost).not.toBeNull()
    const max = maxMonthlyBaseCost!
    // 解を設定した場合は全年齢でバッファ以上
    const feasible = clone((s) => { s.living.monthlyBaseCost = max })
    expect(minCash(feasible)).toBeGreaterThanOrEqual(BASE.scenario.minimumCashBuffer)
    // 探索上限到達でなければ、+5万円は実行不可のはず
    if (max < 3_000_000) {
      const infeasible = clone((s) => { s.living.monthlyBaseCost = max + 50_000 })
      expect(minCash(infeasible)).toBeLessThan(BASE.scenario.minimumCashBuffer)
    }
  })

  it('固定費が所得を大きく超える場合は null を返す', () => {
    // 固定費を年3,000万円にすると基礎生活費0でも破綻する
    const broke = clone((s) => { s.living.otherFixedCostAnnual = 30_000_000 })
    const { maxMonthlyBaseCost } = solveMaxMonthlyLivingCost(broke)
    expect(maxMonthlyBaseCost).toBeNull()
  })

  it('現在設定がバッファを割る場合 currentHasShortage が true', () => {
    const tight = clone((s) => { s.living.monthlyBaseCost = 900_000 })
    const { currentHasShortage } = solveMaxMonthlyLivingCost(tight)
    expect(currentHasShortage).toBe(true)
  })

  it('結果は千円単位に丸められる', () => {
    const { maxMonthlyBaseCost } = solveMaxMonthlyLivingCost(BASE)
    expect(maxMonthlyBaseCost! % 1_000).toBe(0)
  })
})

describe('solveMaxAnnualInvestment', () => {
  it('解はバッファを割らない', () => {
    // BASE は現行生活費のままではバッファを割るため（退職期の収支）、
    // 実行可能なベースシナリオに下げて検証する
    const feasibleBase = clone((s) => {
      s.living.monthlyBaseCost = 100_000
      s.living.monthlyRetirementCost = 100_000
    })
    const { maxAnnualInvestment } = solveMaxAnnualInvestment(feasibleBase)
    expect(maxAnnualInvestment).not.toBeNull()
    const feasible = clone((s) => {
      s.living.monthlyBaseCost = 100_000
      s.living.monthlyRetirementCost = 100_000
      s.assets.investmentContributionMode = 'unified'
      s.assets.totalAnnualInvestment = maxAnnualInvestment!
    })
    expect(minCash(feasible)).toBeGreaterThanOrEqual(BASE.scenario.minimumCashBuffer)
  })

  it('収入ゼロのシナリオでは null または 0 に近い値を返す', () => {
    // 給料も事業収入もない場合、積立できる余裕はほぼない
    const noIncome = clone((s) => {
      s.careerStages = [
        {
          fromAge: 40,
          toAge: 90,
          workStyle: 'retired',
          retirementNationalPensionAnnual: 0,
          retirementEmployeesPensionAnnual: 0,
          retirementOtherIncomeAnnual: 0,
        },
      ]
    })
    const { maxAnnualInvestment } = solveMaxAnnualInvestment(noIncome)
    // null（0でも不可）か、ごく小さい値
    if (maxAnnualInvestment !== null) {
      expect(maxAnnualInvestment).toBeLessThan(500_000)
    }
  })

  it('結果は万円単位に丸められる', () => {
    const feasibleBase = clone((s) => {
      s.living.monthlyBaseCost = 100_000
      s.living.monthlyRetirementCost = 100_000
    })
    const { maxAnnualInvestment } = solveMaxAnnualInvestment(feasibleBase)
    expect(maxAnnualInvestment! % 10_000).toBe(0)
  })
})
