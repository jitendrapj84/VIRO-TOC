/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ControlFrequency, RiskProfile, AuditScenario, FactorInfluence } from './types';

export const SAMPLING_TABLE: Record<ControlFrequency, Record<RiskProfile, { minSize: number; label: string }>> = {
  annual: {
    lower: { minSize: 1, label: "1" },
    higher: { minSize: 1, label: "1" }
  },
  quarterly: {
    lower: { minSize: 2, label: "1 + 1 (Interim + Period-end)" },
    higher: { minSize: 2, label: "1 + 1 (Interim + Period-end)" }
  },
  monthly: {
    lower: { minSize: 2, label: "2" },
    higher: { minSize: 3, label: "3" }
  },
  weekly: {
    lower: { minSize: 5, label: "5" },
    higher: { minSize: 8, label: "8" }
  },
  daily: {
    lower: { minSize: 15, label: "15" },
    higher: { minSize: 25, label: "25" }
  },
  recurring: {
    lower: { minSize: 25, label: "25" },
    higher: { minSize: 40, label: "40" }
  }
};

export const FREQUENCY_INFO: Record<ControlFrequency, { name: string; description: string; estPopulation: string }> = {
  annual: {
    name: "Annual",
    description: "Operates once per financial year (e.g., annual physical count, tax provision).",
    estPopulation: "1 occurrence"
  },
  quarterly: {
    name: "Quarterly",
    description: "Operates 4 times per year, typically once per quarter (e.g., quarterly financial reviews).",
    estPopulation: "4 occurrences"
  },
  monthly: {
    name: "Monthly",
    description: "Operates once per month (e.g., bank reconciliations, monthly close journal entries).",
    estPopulation: "12 occurrences"
  },
  weekly: {
    name: "Weekly",
    description: "Operates once per week (e.g., weekly payroll review, system access reviews).",
    estPopulation: "52 occurrences"
  },
  daily: {
    name: "Daily",
    description: "Operates once per business day (e.g., daily cash sweep, daily end-of-day balances review).",
    estPopulation: "250 - 365 occurrences"
  },
  recurring: {
    name: "Recurring (Multiple times daily)",
    description: "Operates transaction-by-transaction or multiple times per day (e.g., sales invoicing, purchase orders).",
    estPopulation: "1000+ occurrences"
  }
};

export const AUDIT_SCENARIOS: AuditScenario[] = [
  {
    id: "sales_preset",
    name: "Revenue & Accounts Receivable Cycle",
    description: "Manual credit limit evaluations and sales order reviews performed prior to dispatch and billing. High volume of transactions requires rigorous recurring testing.",
    category: "Sales & Receivables",
    defaultFrequency: "recurring",
    defaultRisk: "higher",
    defaultControlType: "manual",
    processArea: "sales",
    primaryAssertion: "Occurrence, Accuracy & Valuation",
    testSteps: [
      "Select a sample of billing transactions from the sales register.",
      "Verify that credit limits were checked and manual order approvals were completed by authorized personnel before shipment.",
      "Inspect the signed dispatch note and trace to the invoice ledger to verify accuracy and date of recognition."
    ]
  },
  {
    id: "purchase_preset",
    name: "Procurement & Trade Payables Cycle",
    description: "Automated Three-Way Matching built into ERP matching purchase order, receiving records, and supplier invoice prior to processing disbursement.",
    category: "Purchases & Payables",
    defaultFrequency: "recurring",
    defaultRisk: "lower",
    defaultControlType: "manual",
    processArea: "purchase",
    primaryAssertion: "Completeness & Accuracy",
    testSteps: [
      "Test General IT Controls (GITCs) over system change control, secure configuration variables, and user roles.",
      "Test ERP match tolerances. Inspect a test sample of 1 transaction if GITC are fully effective.",
      "If GITCs have exceptions, trace a larger sampling of physical invoices to PO bounds manually."
    ]
  },
  {
    id: "expenses_preset",
    name: "Operating Expenses & Payroll Payments",
    description: "Weekly oversight of cost center ledger postings and manager-approved salary timesheets. Subject to override, hence classified as higher risk.",
    category: "Operating Expenses",
    defaultFrequency: "weekly",
    defaultRisk: "higher",
    defaultControlType: "manual",
    processArea: "expenses",
    primaryAssertion: "Accuracy, Cut-off & Completeness",
    testSteps: [
      "Select timesheet samples across multiple offices/departments and weeks during the auditing period.",
      "Confirm each timesheet contains physical or digital supervisor approval indicators.",
      "Recalculate salary, overtime parameters, and trace transactions back to certified bank bank sheets."
    ]
  },
  {
    id: "other_preset",
    name: "General Ledger, Cash & Treasury",
    description: "CFO review and sign-off on monthly bank reconciliation reports and major fixed-asset depreciation provisions.",
    category: "General Ledger / Other",
    defaultFrequency: "monthly",
    defaultRisk: "lower",
    defaultControlType: "manual",
    processArea: "other",
    primaryAssertion: "Existence & Completeness",
    testSteps: [
      "Inquire of the CFO on the precision, timeline, and parameters of bank reconciliation reviews.",
      "Inspect signed reconciliation worksheets for selected months to verify authorization signature.",
      "Trace high-value reconciling items to bank statements and subsequent accounting entries."
    ]
  },
  {
    id: "custom_preset",
    name: "Custom / Specific Audit Cycle Preset",
    description: "Tailor-made audit scenario. Configure your own process name, control specifications, and customized test procedures for localized compliance checks.",
    category: "Custom Audit Area",
    defaultFrequency: "monthly",
    defaultRisk: "higher",
    defaultControlType: "manual",
    processArea: "custom",
    primaryAssertion: "Tailored Assertions",
    testSteps: [
      "Obtain management standard operating procedures (SOP) for this process.",
      "Track and recalculate the audit sample from original physical trace logs down to ledger accounts.",
      "Verify sign-off and validation authorizations by matching signatory names to list of authorized officials."
    ]
  }
];

export const FACTORS_INFLUENCING: FactorInfluence[] = [
  {
    factor: "Increased reliance on the operating effectiveness of controls in risk assessment",
    effect: "increase",
    explanation: "If you rely heavily on controls to reduce substantive audit procedures (assessing control risk as 'Low'), you must gather more persuasive evidence, thus increasing sample size.",
    reference: "Appendix 1 (TOC) Note 1"
  },
  {
    factor: "An increase in the tolerable deviation rate that the auditor is willing to accept",
    effect: "decrease",
    explanation: "The higher the tolerable deviation rate (the maximum deviation rate you accept to conclude the control is effective), the smaller the sample size needed.",
    reference: "Appendix 1 (TOC) Note 2"
  },
  {
    factor: "An increase in the expected deviation rate in the population",
    effect: "increase",
    explanation: "If you expect some deviations, you need a larger sample to make a reasonable estimate of the actual deviation rate and confirm it is below tolerable levels.",
    reference: "Appendix 1 (TOC) Note 3"
  },
  {
    factor: "An increase in the required confidence level (assurance level)",
    effect: "increase",
    explanation: "A higher desired level of assurance that the sample is truly representative of the population dictates a larger sample size.",
    reference: "Appendix 1 (TOC) Note 4"
  },
  {
    factor: "An increase in the number of sampling units in the population",
    effect: "negligible",
    explanation: "For large populations, population size has negligible influence on sample size. For small populations, standard statistical sampling is less efficient.",
    reference: "Appendix 1 (TOC) Note 5"
  }
];
