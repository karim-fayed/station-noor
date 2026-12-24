import { describe, it, expect } from "vitest";
import {
  FIELD_INSPECTION_ITEMS,
  OPERATOR_CRITERIA,
  PRE_CONTRACT_ITEMS,
  calculateFieldInspectionMetrics,
  calculatePreContractMetrics,
  getImpactMultiplier,
  FieldAnswerEntry,
  InspectionResultValue,
} from "../fieldMonitoringTemplates";

describe("fieldMonitoringTemplates — Module A (97-item Field Inspection)", () => {
  it("contains 97 field inspection items", () => {
    expect(FIELD_INSPECTION_ITEMS.length).toBe(97);
  });

  it("excludes 'لا ينطبق' and 'لم يتم التحقق' from totalApplicable denominator and counts severities accurately", () => {
    const answers: Record<number, FieldAnswerEntry> = {};

    // Find 1 item of each severity
    const criticalItem = FIELD_INSPECTION_ITEMS.find((i) => i.severity === "جسيمة")!;
    const highItem = FIELD_INSPECTION_ITEMS.find((i) => i.severity === "عالية" && i.id !== criticalItem.id)!;
    const mediumItem = FIELD_INSPECTION_ITEMS.find((i) => i.severity === "متوسطة")!;
    const lowItem = FIELD_INSPECTION_ITEMS.find((i) => i.severity === "منخفضة")!;

    const usedIds = new Set([criticalItem.id, highItem.id, mediumItem.id, lowItem.id]);
    const otherItems = FIELD_INSPECTION_ITEMS.filter((i) => !usedIds.has(i.id));

    // 4 compliant, 4 non-compliant (1 of each severity) => 50% compliance
    answers[criticalItem.id] = { result: "غير مطابق" };
    answers[highItem.id] = { result: "غير مطابق" };
    answers[mediumItem.id] = { result: "غير مطابق" };
    answers[lowItem.id] = { result: "غير مطابق" };

    answers[otherItems[0].id] = { result: "مطابق" };
    answers[otherItems[1].id] = { result: "مطابق" };
    answers[otherItems[2].id] = { result: "مطابق" };
    answers[otherItems[3].id] = { result: "مطابق" };

    // Excluded from denominator
    answers[otherItems[4].id] = { result: "لا ينطبق" };
    answers[otherItems[5].id] = { result: "لم يتم التحقق" };

    const metrics = calculateFieldInspectionMetrics(answers);

    expect(metrics.totalApplicable).toBe(8);
    expect(metrics.compliantCount).toBe(4);
    expect(metrics.nonCompliantCount).toBe(4);
    expect(metrics.notApplicableCount).toBe(1);
    expect(metrics.unverifiedCount).toBe(1);
    expect(metrics.complianceRate).toBe(50);
    expect(metrics.criticalCount).toBe(1);
    expect(metrics.highCount).toBe(1);
    expect(metrics.mediumCount).toBe(1);
    expect(metrics.lowCount).toBe(1);
  });

  it("returns 0% compliance when all answered items are 'لا ينطبق' or 'لم يتم التحقق'", () => {
    const metrics = calculateFieldInspectionMetrics({
      [FIELD_INSPECTION_ITEMS[0].id]: { result: "لا ينطبق" },
      [FIELD_INSPECTION_ITEMS[1].id]: { result: "لم يتم التحقق" },
    });
    expect(metrics.totalApplicable).toBe(0);
    expect(metrics.complianceRate).toBe(0);
  });
});

describe("fieldMonitoringTemplates — Module B (76-item Pre-Contract & Unified 50% Rule)", () => {
  it("contains 76 pre-contract items and 7 operator criteria summing to 100%", () => {
    expect(PRE_CONTRACT_ITEMS.length).toBe(76);
    expect(OPERATOR_CRITERIA.length).toBe(7);
    const weightSum = OPERATOR_CRITERIA.reduce((acc, c) => acc + c.weightPct, 0);
    expect(weightSum).toBe(100);
  });

  it("applies exact 3/2/1 impact multipliers", () => {
    expect(getImpactMultiplier("مانع تعاقد")).toBe(3);
    expect(getImpactMultiplier("شرط قبل التوقيع")).toBe(2);
    expect(getImpactMultiplier("قابل للمعالجة")).toBe(1);
  });

  const buildAllAnswers = (
    defaultResult: InspectionResultValue,
    overrides: Record<number, InspectionResultValue> = {}
  ) => {
    const res: Record<number, { result: InspectionResultValue }> = {};
    for (const item of PRE_CONTRACT_ITEMS) {
      res[item.id] = { result: overrides[item.id] ?? defaultResult };
    }
    return res;
  };

  const buildOperatorScores = (scorePerCriterion: number) => {
    const res: Record<string, number> = {};
    for (const c of OPERATOR_CRITERIA) {
      res[c.id] = scorePerCriterion;
    }
    return res;
  };

  it("returns 'pending' when evaluation is incomplete", () => {
    const partialAnswers = { [PRE_CONTRACT_ITEMS[0].id]: { result: "مطابق" as const } };
    const metrics = calculatePreContractMetrics(partialAnswers, buildOperatorScores(5));
    expect(metrics.autoDecision).toBe("pending");
  });

  it("returns 'eligible' only when both station and operator > 50% and 0 blockers/conditions", () => {
    const metrics = calculatePreContractMetrics(buildAllAnswers("مطابق"), buildOperatorScores(4));
    expect(metrics.stationWeightedScore).toBe(100);
    expect(metrics.operatorScore).toBe(80);
    expect(metrics.blockersCount).toBe(0);
    expect(metrics.conditionsCount).toBe(0);
    expect(metrics.autoDecision).toBe("eligible");
  });

  it("returns 'conditional' when both > 50% but at least one blocker or condition exists", () => {
    const blockerItem = PRE_CONTRACT_ITEMS.find((i) => i.impact === "مانع تعاقد")!;
    const conditionItem = PRE_CONTRACT_ITEMS.find((i) => i.impact === "شرط قبل التوقيع")!;

    const withBlocker = calculatePreContractMetrics(
      buildAllAnswers("مطابق", { [blockerItem.id]: "غير مطابق" }),
      buildOperatorScores(4)
    );
    expect(withBlocker.stationWeightedScore).toBeGreaterThan(50);
    expect(withBlocker.blockersCount).toBe(1);
    expect(withBlocker.autoDecision).toBe("conditional");

    const withCondition = calculatePreContractMetrics(
      buildAllAnswers("مطابق", { [conditionItem.id]: "غير مطابق" }),
      buildOperatorScores(4)
    );
    expect(withCondition.stationWeightedScore).toBeGreaterThan(50);
    expect(withCondition.conditionsCount).toBe(1);
    expect(withCondition.autoDecision).toBe("conditional");
  });

  it("returns 'rejected' when either stationWeightedScore <= 50% or operatorScore <= 50%", () => {
    // Case 1: Operator <= 50% (2.5 / 5 = 50% exact) even with 100% station score
    const opRejected = calculatePreContractMetrics(
      buildAllAnswers("مطابق"),
      buildOperatorScores(2.5)
    );
    expect(opRejected.stationWeightedScore).toBe(100);
    expect(opRejected.operatorScore).toBe(50);
    expect(opRejected.autoDecision).toBe("rejected");

    // Case 2: Station <= 50% even with 100% operator score
    const stRejected = calculatePreContractMetrics(
      buildAllAnswers("غير مطابق"),
      buildOperatorScores(5)
    );
    expect(stRejected.stationWeightedScore).toBe(0);
    expect(stRejected.operatorScore).toBe(100);
    expect(stRejected.autoDecision).toBe("rejected");
  });
});
