/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ControlFrequency = 'annual' | 'quarterly' | 'monthly' | 'weekly' | 'daily' | 'recurring';

export type RiskProfile = 'lower' | 'higher';

export type ControlType = 'manual' | 'automated' | 'it_dependent';

export interface AuditScenario {
  id: string;
  name: string;
  description: string;
  category: string;
  defaultFrequency: ControlFrequency;
  defaultRisk: RiskProfile;
  defaultControlType: ControlType;
  primaryAssertion: string;
  testSteps: string[];
  processArea?: 'sales' | 'purchase' | 'expenses' | 'other' | 'custom';
}

export interface FactorInfluence {
  factor: string;
  effect: 'increase' | 'decrease' | 'negligible';
  explanation: string;
  reference: string;
}

export type Likelihood = 'remote' | 'reasonable';
export type Magnitude = 'immaterial' | 'material';

export interface DeficiencyAssessment {
  likelihood: Likelihood;
  magnitude: Magnitude;
  classification: 'deficiency' | 'significant_deficiency' | 'material_weakness';
  colorClass: string;
  description: string;
}
