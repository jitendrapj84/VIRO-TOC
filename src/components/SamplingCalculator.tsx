/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import * as XLSX from 'xlsx';
import { ControlFrequency, RiskProfile, ControlType } from '../types';
import { SAMPLING_TABLE, FREQUENCY_INFO, AUDIT_SCENARIOS } from '../data';
import { 
  Calculator, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  RefreshCw, 
  ArrowRight, 
  ShieldCheck, 
  TrendingUp, 
  Briefcase, 
  FileSpreadsheet,
  Download,
  Printer
} from 'lucide-react';

const getTodayString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function SamplingCalculator() {
  const [frequency, setFrequency] = useState<ControlFrequency>('recurring');
  const [risk, setRisk] = useState<RiskProfile>('higher');
  const [controlType, setControlType] = useState<ControlType>('manual');
  
  // Advanced variables
  const [population, setPopulation] = useState<string>('');
  const [gitcEffective, setGitcEffective] = useState<boolean>(true);
  const [deviationsExpected, setDeviationsExpected] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string>('sales_preset');
  const [autoFrequencyBadge, setAutoFrequencyBadge] = useState<string>('');

  // Process Area under Audit
  const [processArea, setProcessArea] = useState<'sales' | 'purchase' | 'expenses' | 'other' | 'custom'>('sales');
  
  // Custom Process Area Name & Customized Test Checklist Traces
  const [customProcessName, setCustomProcessName] = useState<string>('Inventory & Spares Ledger');
  const [customTestStepsText, setCustomTestStepsText] = useState<string>(
    "Obtain management standard operating procedures (SOP) for this process.\nTrack and recalculate the audit sample from original physical trace logs down to ledger accounts.\nVerify sign-off and validation authorizations by matching signatory names to list of authorized officials."
  );

  // Working Paper Details
  const [clientName, setClientName] = useState<string>('Acme Global Limited');
  const [fiscalYear, setFiscalYear] = useState<string>('FY 2026-27');
  const [preparedBy, setPreparedBy] = useState<string>('');
  const [preparedDate, setPreparedDate] = useState<string>(getTodayString());
  const [reviewedBy, setReviewedBy] = useState<string>('');
  const [reviewedDate, setReviewedDate] = useState<string>(getTodayString());

  // Exceptions / Deviations Counter
  const [exceptionsFound, setExceptionsFound] = useState<number>(0);

  const lookupResult = SAMPLING_TABLE[frequency][risk];

  // Map pre-set scenario
  const handleSelectScenario = (id: string) => {
    const sc = AUDIT_SCENARIOS.find(s => s.id === id);
    if (sc) {
      setFrequency(sc.defaultFrequency);
      setRisk(sc.id === 'sales_preset' ? 'higher' : sc.defaultRisk);
      setControlType(sc.defaultControlType);
      setActiveScenarioId(id);
      if (sc.processArea) {
        setProcessArea(sc.processArea as any);
      }
      if (sc.id === 'sales_preset') {
        setRisk('higher');
      }
    }
  };

  const handleSelectProcessArea = (area: 'sales' | 'purchase' | 'expenses' | 'other' | 'custom') => {
    setProcessArea(area);
    const presetId = `${area}_preset`;
    handleSelectScenario(presetId);
    if (area === 'sales') {
      setRisk('higher');
    }
  };

  // Reset calculations
  const handleReset = () => {
    setFrequency('recurring');
    setRisk('higher');
    setControlType('manual');
    setPopulation('');
    setGitcEffective(true);
    setDeviationsExpected(false);
    setActiveScenarioId('sales_preset');
    setProcessArea('sales');
    setExceptionsFound(0);
    setClientName('Acme Global Limited');
    setFiscalYear('FY 2026-27');
    setPreparedBy('');
    setPreparedDate(getTodayString());
    setReviewedBy('');
    setReviewedDate(getTodayString());
    setCustomProcessName('Inventory & Spares Ledger');
    setCustomTestStepsText(
      "Obtain management standard operating procedures (SOP) for this process.\nTrack and recalculate the audit sample from original physical trace logs down to ledger accounts.\nVerify sign-off and validation authorizations by matching signatory names to list of authorized officials."
    );
    setAutoFrequencyBadge('');
  };

  // Handler for population change that automatically computes frequency
  const handlePopulationChange = (newPopStr: string) => {
    setPopulation(newPopStr);
    const num = parseInt(newPopStr, 10);
    if (!isNaN(num) && num > 0) {
      let resolvedFreq: ControlFrequency = 'recurring';
      let badge = '';
      if (num === 1) {
        resolvedFreq = 'annual';
        badge = 'Auto: Annual (1x)';
      } else if (num >= 2 && num <= 4) {
        resolvedFreq = 'quarterly';
        badge = 'Auto: Quarterly (4x)';
      } else if (num >= 5 && num <= 12) {
        resolvedFreq = 'monthly';
        badge = 'Auto: Monthly (12x)';
      } else if (num >= 13 && num <= 52) {
        resolvedFreq = 'weekly';
        badge = 'Auto: Weekly (52x)';
      } else if (num >= 53 && num <= 365) {
        resolvedFreq = 'daily';
        badge = 'Auto: Daily (250+)';
      } else if (num >= 366) {
        resolvedFreq = 'recurring';
        badge = 'Auto: Recurring (1000+)';
      }
      setFrequency(resolvedFreq);
      setAutoFrequencyBadge(badge);
    } else {
      setAutoFrequencyBadge('');
    }
    setActiveScenarioId('');
  };

  // Resolves currently loaded test steps safely
  const getDisplayTestSteps = () => {
    if (processArea === 'custom') {
      return customTestStepsText
        .split('\n')
        .map(line => line.trim())
        .filter(line => line !== '');
    }
    const targetId = activeScenarioId || `${processArea}_preset`;
    const sc = AUDIT_SCENARIOS.find(s => s.id === targetId || s.processArea === processArea);
    return sc && sc.testSteps ? sc.testSteps : [
      "Select a clear random sample from transaction flow log.",
      "Verify signatures and review approvals in physical records.",
      "Recalculate balances and map to secondary system source reports."
    ];
  };

  // Determine actual display sample size and textual advice based on inputs
  let baseRequiredSize = lookupResult.minSize;
  let customAdviceText = "";

  if (controlType === 'automated') {
    if (gitcEffective) {
      baseRequiredSize = 1;
      customAdviceText = "Since you are testing an entirely automated application control and General IT Controls (GITC) are operating effectively, a baseline program match is expected. Tracing 1 test transaction is sufficient to confirm the system's logic (benchmarking).";
    } else {
      baseRequiredSize = Math.max(15, lookupResult.minSize);
      customAdviceText = "WARNING: Although the control is automated, General IT Controls are assessed as INEFFECTIVE. You cannot safely benchmark the software code. Therefore, you must test a larger sample of transaction flows near year-end to verify continuous operations.";
    }
  } else if (controlType === 'it_dependent') {
    customAdviceText = "This is an IT-Dependent Manual Control. You must: (1) Test the manual procedure (e.g. signature/review) using the standard sample lookup size shown below. (2) Independently verify the reliability, logic parameters, and completeness of the system-generated report (Information Produced by Entity - IPE). Ensure GITCs cover the source database tables.";
  }

  // Insert Logic that: Total Control Period Population Size if this is below Required Sample Size - then go for Population size
  let finalSampleSize = baseRequiredSize;
  let isCensusTesting = false;
  const numericPop = parseInt(population, 10);
  if (!isNaN(numericPop) && numericPop > 0) {
    if (numericPop < baseRequiredSize) {
      finalSampleSize = numericPop;
      isCensusTesting = true;
    }
  }

  // Small population validation info (when not explicitly doing census testing)
  let populationWarning = null;
  if (!isNaN(numericPop) && numericPop > 0) {
    if (isCensusTesting) {
      populationWarning = {
        type: "error",
        message: `The population size (${numericPop}) is lower than the recommended statistical sample size (${baseRequiredSize}). Accordingly, the system has capped the required sample to exactly ${numericPop} (100% census testing).`
      };
    } else if (numericPop < 50 && frequency !== 'annual' && frequency !== 'quarterly') {
      populationWarning = {
        type: "info",
        message: `For small populations under 50, statistical sampling models lose mathematical efficiency. Consider testing a smaller subset (e.g., 10-25% of population) or performing alternative substantive procedures to confirm control effectiveness.`
      };
    }
  }

  // Selection method recommendation
  let selectionAdvice = "Random selection is the most statistically sound technique to guarantee every item has an equal probability of selection.";
  if (frequency === 'monthly') {
    selectionAdvice = "Haphazard or systematic selection is standard. Ensure you pick different dates/months throughout the year (e.g., select March reconciliation and September reconciliation).";
  } else if (frequency === 'quarterly') {
    selectionAdvice = "Test at least 1 interim quarter occurrence, and 1 period-end/Q4 occurrence to confirm Q4 balance-sheet effectiveness (+1 model).";
  } else if (frequency === 'annual') {
    selectionAdvice = "Testing 1 occurrence covers 100% of the annual cycle. The item should be tested at or very close to year-end.";
  }

  // Get dynamic recommendation name for the Callout card
  const getRecLabel = () => {
    if (controlType === 'automated') {
      return "Continuous Logic Match";
    }
    switch (frequency) {
      case 'annual': return "At Close / Q4 Lock";
      case 'quarterly': return "Q1-Q3 + Year End";
      case 'monthly': return "Monthly Close Log";
      case 'weekly': return "Weekly Payroll Gate";
      case 'daily': return "Daily Batch Verification";
      case 'recurring': return "Transaction Sampling";
    }
  };

  const getRecDesc = () => {
    if (controlType === 'automated') {
      return "Verify parameters once code is stabilized.";
    }
    return `Recommended interval for ${frequency} controls.`;
  };

  const getProcessLabel = (id: string) => {
    switch(id) {
      case 'sales': return "Sales & Receivables";
      case 'purchase': return "Purchases & Payables";
      case 'expenses': return "Operating Expenses";
      case 'other': return "General Ledger & Accounts";
      case 'custom': return customProcessName || "Custom Audit Area";
      default: return id || "Custom Audit Area";
    }
  };

  // Conclusion derivation
  const isEffective = exceptionsFound === 0;

  // Formatting helper to capitalize the first letter of each word
  const capitalizeText = (text: string) => {
    if (!text) return '';
    return text
      .split(' ')
      .map(part => {
        if (!part) return '';
        const clean = part.replace(/^[^a-zA-Z0-9]+/, '');
        const prefix = part.slice(0, part.length - clean.length);
        if (!clean) return part;
        return prefix + clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
      })
      .join(' ');
  };

  // Standalone premium Excel formatted working paper download for professional records
  const handleExportExcelReport = () => {
    const pAreaLabel = getProcessLabel(processArea);
    const conclusionStatement = isEffective 
      ? `Based on the statistical sampling completed, the control is evaluated as Operating Effectively. No deviations or exceptions were identified in the verified sample pool of ${finalSampleSize} transaction traces for ${pAreaLabel} activities.`
      : `ATTENTION: INOPERABLE CONTROL DETECTED! Finding ${exceptionsFound} deviation(s) exceeds control tolerances. The control is not operating effectively. Expand the sample size, trace compensating steps, and escalate immediately.`;

    const excelRows = [
      ["AUDIT WORKING PAPER REPORT", ""],
      ["========================================", ""],
      ["CLIENT & CONTROL METADATA", ""],
      ["Client Entity / Corporation", capitalizeText(clientName || "Acme Global Limited")],
      ["Audit Reference Period", fiscalYear.toUpperCase()],
      ["", ""],
      ["CONTROL ARCHITECTURE & PARAMETERS", ""],
      ["Selected Process Area", capitalizeText(pAreaLabel)],
      ["Control Architecture Type", capitalizeText(controlType.replace('_', ' '))],
      ["Control Frequency", capitalizeText(FREQUENCY_INFO[frequency].name)],
      ["Estimated Population Interval", capitalizeText(FREQUENCY_INFO[frequency].estPopulation)],
      ["Specified Population Count", population || "Not Specified / Standard Lookup Mode"],
      ["", ""],
      ["RISK ASSESSMENT & SIZING", ""],
      ["Assessed Risk of Failure", capitalizeText(risk)],
      ["Expected Deviation Status", deviationsExpected ? "Exceptions Anticipated (Risk Adjusted)" : "Zero Exceptions Assumed"],
      ["Calculated Recommended Sample Size", `${finalSampleSize} Items`],
      ["Selection Advice", selectionAdvice],
      ["", ""],
      ["TESTING EVALUATION & CONCLUSION", ""],
      ["Tested Exceptions Found", `${exceptionsFound} Failures`],
      ["Control Operational Status", isEffective ? "Effective" : "Not Effective (Failed)"],
      ["Conclusion Statement", conclusionStatement],
      ["", ""],
      ["SIGN-OFF CERTIFICATION", ""],
      ["Prepared By", capitalizeText(preparedBy || "Not Specified")],
      ["Prepared Date", preparedDate],
      ["Reviewed By", capitalizeText(reviewedBy || "Not Specified")],
      ["Reviewed Date", reviewedDate]
    ];

    // Create a worksheet
    const ws = XLSX.utils.aoa_to_sheet(excelRows);

    // Apply proper auto-fitting for columns
    const maxColA = excelRows.reduce((max, row) => Math.max(max, row[0] ? String(row[0]).length : 0), 10);
    const maxColB = excelRows.reduce((max, row) => Math.max(max, row[1] ? String(row[1]).length : 0), 10);
    
    ws['!cols'] = [
      { wch: Math.min(maxColA + 3, 50) },
      { wch: Math.min(maxColB + 3, 85) }
    ];

    // Create a workbook and append the worksheet
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Audit Working Paper");

    // Download Workbook
    const fileName = `VIRO_TOC_Working_Paper_${pAreaLabel.replace(/\s+/g, '_')}_${fiscalYear.replace(/\s+/g, '_')}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // Direct premium PDF report compiler powered by jsPDF (no layout bugs, works perfectly in sandbox iframes)
  const handleExportPDFReport = () => {
    const doc = new jsPDF('p', 'mm', 'a4');
    const pAreaLabel = getProcessLabel(processArea);
    const docRef = `WP-TOC-${processArea.toUpperCase()}-${new Date().getFullYear()}`;

    // Helper functions for typography and lines
    const drawLine = (x1: number, y1: number, x2: number, y2: number, color = '#cbd5e1', width = 0.2) => {
      doc.setDrawColor(color);
      doc.setLineWidth(width);
      doc.line(x1, y1, x2, y2);
    };

    const drawHeader = () => {
      // Background and elegant border
      doc.setDrawColor('#94a3b8');
      doc.setLineWidth(0.8);
      doc.rect(8, 8, 194, 281); // Double border outer
      doc.setLineWidth(0.2);
      doc.rect(9, 9, 192, 279); // Double border inner

      // Primary Title Box
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor('#0f172a');
      doc.text("CONTROL COMPLIANCE AUDIT WORKING PAPER", 105, 18, { align: 'center' });

      // Subtitle
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor('#475569');
      doc.text("Basis of Control Test & Sample Selection (TOC)", 105, 23, { align: 'center' });

      // Document Reference
      doc.setFont("courier", "bold");
      doc.setFontSize(8);
      doc.setTextColor('#64748b');
      doc.text(`Document Reference: ${docRef}`, 105, 28, { align: 'center' });

      // Horizontal separator line
      drawLine(15, 31, 195, 31, '#1e293b', 0.6);
    };

    drawHeader();

    // 1. CLIENT & AUDIT METADATA BLOCK (Only client & period, names kept once at bottom)
    doc.setFillColor('#f8fafc');
    doc.setDrawColor('#cbd5e1');
    doc.setLineWidth(0.2);
    doc.rect(15, 35, 180, 20, 'FD'); // Fill and Draw rectangle

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor('#64748b');
    doc.text("CLIENT ENTITY / CORPORATION", 18, 40);
    doc.text("AUDIT REFERENCE PERIOD", 110, 40);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor('#1f2937');
    doc.text(capitalizeText(clientName || "Acme Global Limited"), 18, 45);
    doc.text(fiscalYear.toUpperCase(), 110, 45);

    // Section 1: Process Category & Control Architecture
    let currentY = 66;
    
    const drawSectionTitle = (title: string) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor('#0f172a');
      doc.text(title, 15, currentY);
      drawLine(15, currentY + 2, 195, currentY + 2, '#94a3b8', 0.4);
      currentY += 8;
    };

    drawSectionTitle("1. TARGET PROCESS & CONTROL ARCHITECTURE");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor('#334155');

    const addMetadataRow = (label1: string, val1: string, label2: string, val2: string) => {
      doc.setFont("helvetica", "bold");
      doc.text(label1, 15, currentY);
      doc.text(label2, 110, currentY);
      doc.setFont("helvetica", "normal");
      doc.text(val1, 55, currentY);
      doc.text(val2, 158, currentY);
      currentY += 6;
    };

    addMetadataRow("Selected Process Area:", capitalizeText(pAreaLabel), "Control Type:", capitalizeText(controlType.replace('_', ' ')));
    addMetadataRow("Control Frequency:", capitalizeText(FREQUENCY_INFO[frequency].name), "Population Interval:", capitalizeText(FREQUENCY_INFO[frequency].estPopulation));
    
    doc.setFont("helvetica", "bold");
    doc.text("Specified Population:", 15, currentY);
    doc.setFont("helvetica", "normal");
    doc.text(population || "Not Specified / Standard Lookup Mode", 55, currentY);
    currentY += 12;

    // Section 2: Statistical Risk Assessment
    drawSectionTitle("2. STATISTICAL RISK ASSESSMENT");
    
    doc.setFont("helvetica", "bold");
    doc.text("Assessed Risk of Failure:", 15, currentY);
    doc.setTextColor(risk === 'lower' ? '#059669' : '#b91c1c');
    doc.text(capitalizeText(risk), 60, currentY);
    doc.setTextColor('#334155');
    
    doc.setFont("helvetica", "bold");
    doc.text("Expected Deviation Status:", 110, currentY);
    doc.setFont("helvetica", "normal");
    doc.text(deviationsExpected ? "Exceptions Anticipated (Risk Adjusted)" : "Zero Exceptions Assumed", 158, currentY);
    currentY += 6;

    if (controlType === 'automated') {
      doc.setFont("helvetica", "bold");
      doc.text("General IT Controls (GITC):", 15, currentY);
      doc.setFont("helvetica", "normal");
      doc.text(gitcEffective ? "Operating Effectively" : "Ineffective / Weak (Log analysis enforced)", 68, currentY);
      currentY += 6;
    }
    currentY += 12;

    // Section 3: Sampling Basis & Statistical Sizing
    drawSectionTitle("3. SAMPLING BASIS & STATISTICAL SIZING");

    // Elegant Hero Box for Sample Size
    doc.setFillColor('#f0f9ff');
    doc.setDrawColor('#bae6fd');
    doc.setLineWidth(0.2);
    doc.rect(15, currentY, 180, 16, 'FD');

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor('#0369a1');
    doc.text("CALCULATED RECOMMENDED SAMPLE SIZE", 18, currentY + 6);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text("Formulated under recommended regulatory audit sampling metrics", 18, currentY + 11);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor('#0c4a6e');
    doc.text(`${finalSampleSize} ITEMS`, 190, currentY + 10.5, { align: 'right' });

    currentY += 22;

    // Selection Advice Text Block
    doc.setFillColor('#f8fafc');
    doc.setDrawColor('#e2e8f0');
    doc.rect(15, currentY, 180, 24, 'F');
    drawLine(15, currentY, 15, currentY + 24, '#4f46e5', 1.5); // cobalt accent line

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor('#334155');
    doc.text("Selection Advice & Statistical Sizing Context:", 18, currentY + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor('#475569');
    
    const fullAdviceText = `Selection Advice: ${selectionAdvice} ${customAdviceText ? 'Reasoning Note: ' + customAdviceText : ''}`;
    const wrappedAdvice = doc.splitTextToSize(fullAdviceText, 172);
    doc.text(wrappedAdvice, 18, currentY + 10);

    currentY += 34;

    // Section 4: Auditor Analysis & Conclusion (Checklist traces section removed)
    drawSectionTitle("4. AUDITOR ANALYSIS & CONCLUSION");

    const conclColorBg = isEffective ? '#f0fdf4' : '#fef2f2';
    const conclColorBorder = isEffective ? '#bbf7d0' : '#fecaca';
    const conclTextColor = isEffective ? '#166534' : '#991b1b';

    doc.setFillColor(conclColorBg);
    doc.setDrawColor(conclColorBorder);
    doc.setLineWidth(0.4);
    doc.rect(15, currentY, 180, 22, 'FD');

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(conclTextColor);
    doc.text(isEffective ? "CONTROL STATUS: OPERATING EFFECTIVELY" : "CONTROL STATUS: NOT OPERATING EFFECTIVELY (FAILED)", 18, currentY + 6);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const conclusionStatement = isEffective 
      ? `Based on the statistical sampling completed, the control is evaluated as OPERATING EFFECTIVELY. No deviations or exceptions were identified in the verified sample pool of ${finalSampleSize} transaction traces for ${pAreaLabel} activities.`
      : `ATTENTION: INOPERABLE CONTROL DETECTED! Finding ${exceptionsFound} deviation(s) exceeds control tolerances. The control is not operating effectively. Expand the sample size, trace compensating steps, and escalate immediately.`;
    
    const wrappedConclusion = doc.splitTextToSize(conclusionStatement, 172);
    doc.text(wrappedConclusion, 18, currentY + 11);

    currentY += 40;

    // Signatures Block at bottom (y = 246)
    const sigY = 246;
    drawLine(15, sigY, 195, sigY, '#cbd5e1', 0.2);

    // Left Signature
    drawLine(25, sigY + 14, 85, sigY + 14, '#94a3b8', 0.3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor('#1f2937');
    doc.text(capitalizeText(preparedBy || "Auditor / Analyst"), 55, sigY + 18, { align: 'center' });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor('#64748b');
    doc.text(`PREPARED BY SIGNATURE (Date: ${preparedDate})`, 55, sigY + 21, { align: 'center' });

    // Right Signature
    drawLine(125, sigY + 14, 185, sigY + 14, '#94a3b8', 0.3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor('#1f2937');
    doc.text(capitalizeText(reviewedBy || "Engagement Partner"), 155, sigY + 18, { align: 'center' });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor('#64748b');
    doc.text(`REVIEWED BY SIGNATURE (Date: ${reviewedDate})`, 155, sigY + 21, { align: 'center' });

    // Save elegant PDF
    const fileName = `VIRO_TOC_Working_Paper_${pAreaLabel.replace(/\s+/g, '_')}_${fiscalYear.replace(/\s+/g, '_')}.pdf`;
    doc.save(fileName);
  };

  return (
    <div className="space-y-8">
      {/* 1. INTERACTIVE DASHBOARD SECTION - HIDDEN IN PRINT MODE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 print:hidden" id="calculator-section">
      
      {/* Left Input Panel: 7 cols */}
      <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-6 border-b border-slate-101 dark:border-zinc-800 pb-4">
            <div className="flex items-center space-x-3">
              <span className="p-2.5 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-xl">
                <Calculator className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-semibold text-slate-800 dark:text-white text-lg">Input Parameters</h2>
                <p className="text-xs text-slate-500">Configure control characteristics and system parameters</p>
              </div>
            </div>
            
            <button 
              onClick={handleReset}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 transition-colors flex items-center space-x-1.5 py-1.5 px-3 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-850 border border-slate-200 dark:border-zinc-800"
            >
              <RefreshCw className="w-3" />
              <span>Reset parameters</span>
            </button>
          </div>

          {/* WORKING PAPER METADATA SETTINGS PANEL (Custom User Details) */}
          <div className="mb-6 p-5 bg-slate-50/50 dark:bg-zinc-850/55 border border-slate-200 dark:border-zinc-800 rounded-2xl space-y-4">
            <span className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
              Working Paper Customizer (For Output PDF &amp; Sheet)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wpaper-client" className="block text-[10px] font-semibold text-slate-500 dark:text-zinc-500 mb-1">Company / Client</label>
                <input
                  id="wpaper-client"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-slate-755 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                />
              </div>
              <div>
                <label htmlFor="wpaper-year" className="block text-[10px] font-semibold text-slate-500 dark:text-zinc-500 mb-1">Audit Fiscal Year</label>
                <input
                  id="wpaper-year"
                  type="text"
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-slate-755 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200/50 pt-3">
              <div className="space-y-2">
                <div>
                  <label htmlFor="wpaper-prepared-by" className="block text-[10px] font-semibold text-slate-500 dark:text-zinc-500 mb-1">Prepared By</label>
                  <input
                    id="wpaper-prepared-by"
                    type="text"
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-slate-755 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                  />
                </div>
                <div>
                  <label htmlFor="wpaper-prepared-date" className="block text-[10px] font-semibold text-slate-500 dark:text-zinc-500 mb-1">Prepared Date</label>
                  <input
                    id="wpaper-prepared-date"
                    type="date"
                    value={preparedDate}
                    onChange={(e) => setPreparedDate(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-slate-755 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <label htmlFor="wpaper-reviewed-by" className="block text-[10px] font-semibold text-slate-500 dark:text-zinc-500 mb-1">Reviewed By</label>
                  <input
                    id="wpaper-reviewed-by"
                    type="text"
                    value={reviewedBy}
                    onChange={(e) => setReviewedBy(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-slate-755 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                  />
                </div>
                <div>
                  <label htmlFor="wpaper-reviewed-date" className="block text-[10px] font-semibold text-slate-500 dark:text-zinc-500 mb-1">Reviewed Date</label>
                  <input
                    id="wpaper-reviewed-date"
                    type="date"
                    value={reviewedDate}
                    onChange={(e) => setReviewedDate(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-slate-755 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* PROCESS AREA PANEL (Sales, Purchase, Expenses, Custom) REQUIRED */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Process Area under Audit
              </label>
              <span className="text-[9px] text-indigo-600 font-bold bg-indigo-50 dark:bg-indigo-950/20 px-2 py-0.5 rounded-full">
                Active Preset Linked
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { id: 'sales', label: 'Sales / AR', desc: 'Higher Risk, Recurring' },
                { id: 'purchase', label: 'Purchase / AP', desc: 'Lower Risk, Automated' },
                { id: 'expenses', label: 'Expenses', desc: 'Higher Risk, Weekly' },
                { id: 'other', label: 'Other GL', desc: 'Lower Risk, Monthly' },
                { id: 'custom', label: 'Custom Area', desc: 'Manual Entry Area' }
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProcessArea(p.id as any)}
                  className={`text-xs p-3 rounded-2xl border text-center flex flex-col justify-center items-center transition-all ${
                    processArea === p.id
                      ? 'border-indigo-650 bg-indigo-50/70 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 font-bold scale-[1.02] ring-2 ring-indigo-500/10'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 text-slate-650 dark:text-zinc-350 bg-slate-50/50 dark:bg-zinc-850'
                  }`}
                >
                  <span className="font-bold">{p.label}</span>
                  <span className="text-[8px] text-slate-400 dark:text-zinc-500 font-normal mt-0.5">{p.desc}</span>
                </button>
              ))}
            </div>

            {/* Custom Process Specifiers Form - ONLY fields rendered when "Custom Area" is selected */}
            {processArea === 'custom' && (
              <div className="mt-4 p-4 bg-slate-50/70 dark:bg-zinc-850/60 border border-slate-200 dark:border-zinc-800 rounded-2xl grid grid-cols-1 gap-4">
                <div>
                  <label htmlFor="custom-process-name-field" className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                    Custom Process Area Title
                  </label>
                  <input
                    id="custom-process-name-field"
                    type="text"
                    value={customProcessName}
                    onChange={(e) => setCustomProcessName(e.target.value)}
                    placeholder="e.g. Fixed Assets Depreciation, Inventory Control"
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm"
                  />
                </div>
                <div>
                  <label htmlFor="custom-steps-textbox" className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                    Custom Checklist Traces (One procedure per line)
                  </label>
                  <textarea
                    id="custom-steps-textbox"
                    rows={3}
                    value={customTestStepsText}
                    onChange={(e) => setCustomTestStepsText(e.target.value)}
                    placeholder="Enter manual audit verification sequences..."
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 shadow-sm font-sans whitespace-pre"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Quick Scenario Pre-selectors */}
          <div className="mb-6">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2.5">
              Template Scenario Preset
            </label>
            <div className="flex flex-wrap gap-2">
              {AUDIT_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleSelectScenario(s.id)}
                  className={`text-xs px-3.5 py-2 rounded-xl border transition-all truncate text-left max-w-xs ${
                    activeScenarioId === s.id
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-800 dark:text-indigo-300 font-bold'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-slate-350 dark:hover:border-zinc-700 text-slate-600 dark:text-zinc-300 bg-slate-50/50 dark:bg-zinc-850'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            {/* Control Type Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Control Architecture Type
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { value: 'manual', label: 'Manual Control', desc: 'Rely on human checklist or review' },
                  { value: 'automated', label: 'Automated Control', desc: 'Fully coded ERP system match rules' },
                  { value: 'it_dependent', label: 'IT-Dependent Manual', desc: 'Manual sign-off on database reports' }
                ].map((type) => (
                  <button
                    key={type.value}
                    onClick={() => {
                      setControlType(type.value as ControlType);
                      setActiveScenarioId('');
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      controlType === type.value
                        ? 'border-indigo-650 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 font-bold ring-2 ring-indigo-550/10 scale-[1.01]'
                        : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-750 text-slate-650 dark:text-zinc-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{type.label}</div>
                    <div className="text-[10px] text-slate-400 dark:text-zinc-550 mt-0.5 leading-tight">{type.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Total Control Period Population Size (Crucial validation) - rendered BEFORE frequency */}
            <div>
              <label htmlFor="population-input" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Total Control Period Population Size <span className="text-slate-450 dark:text-zinc-550 font-normal">(Crucial validation)</span>
              </label>
              <input
                id="population-input"
                type="number"
                placeholder="Enter exact population size... (e.g. 100, 2500)"
                value={population}
                onChange={(e) => handlePopulationChange(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-850 border border-slate-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-slate-750 dark:text-zinc-200 outline-none focus:ring-1 focus:ring-indigo-500 appearance-none shadow-sm"
              />
            </div>

            {/* Frequency Selection (Auto-updated based on population size above) */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="frequency" className="block text-xs font-bold text-slate-500 uppercase tracking-wider font-semibold">
                  Frequency of Control Activity
                </label>
                {autoFrequencyBadge && (
                  <span className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full animate-pulse transition-all">
                    {autoFrequencyBadge}
                  </span>
                )}
              </div>
              <select
                id="frequency"
                value={frequency}
                onChange={(e) => {
                  setFrequency(e.target.value as ControlFrequency);
                  setActiveScenarioId('');
                }}
                className="w-full bg-slate-50 dark:bg-zinc-850 border border-slate-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-slate-705 dark:text-zinc-200 outline-none focus:ring-2 focus:ring-indigo-500 shadow-inner text-xs"
              >
                <option value="annual">Annual (1x per year)</option>
                <option value="quarterly">Quarterly (4x per year)</option>
                <option value="monthly">Monthly (12x per year)</option>
                <option value="weekly">Weekly (52x per year)</option>
                <option value="daily">Daily (250+ per year)</option>
                <option value="recurring">Recurring manual control (multiple times per day)</option>
              </select>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1.5 leading-snug">
                Estimated Population: {FREQUENCY_INFO[frequency].estPopulation}
              </p>
            </div>

            {/* Risk of Failure Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Assessed Risk of Control Failure
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={() => {
                    setRisk('lower');
                    setActiveScenarioId('');
                  }}
                  className={`flex flex-col p-4 rounded-2xl border text-left transition-all ${
                    risk === 'lower'
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-slate-900 dark:text-emerald-100 ring-2 ring-emerald-500/10 font-bold scale-[1.01]'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-650 dark:text-zinc-450'
                  }`}
                >
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Lower Risk of Failure</div>
                  <div className="text-[10px] text-slate-505 dark:text-zinc-500 mt-0.5 leading-relaxed">Experienced operators, robust oversight steps, and pristine historical reliability</div>
                </button>

                <button
                  onClick={() => {
                    setRisk('higher');
                    setActiveScenarioId('');
                  }}
                  className={`flex flex-col p-4 rounded-2xl border text-left transition-all ${
                    risk === 'higher'
                      ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 text-slate-900 dark:text-rose-100 ring-2 ring-rose-500/10 font-bold scale-[1.01]'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-rose-300 dark:hover:border-rose-900 text-slate-650 dark:text-zinc-450'
                  }`}
                >
                  <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">Higher Risk of Failure</div>
                  <div className="text-[10px] text-slate-505 dark:text-zinc-500 mt-0.5 leading-relaxed">Highly subjective estimates, new software parameters, or complex transaction cycles</div>
                </button>
              </div>
            </div>

            {/* General IT Controls (GITC) - conditional on Automated control */}
            {controlType === 'automated' && (
              <div className="p-4 bg-slate-50 dark:bg-zinc-850/50 rounded-2xl border border-slate-200 dark:border-zinc-800">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-700 dark:text-zinc-200 uppercase tracking-wide">Are General IT Controls (GITC) Effective?</h4>
                    <p className="text-[10px] text-slate-450 dark:text-zinc-500 mt-0.5">Change authorization, secure credentials, promotion segment blocks</p>
                  </div>
                  
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={() => setGitcEffective(true)}
                      className={`text-xs px-3.5 py-2 rounded-xl border transition-all ${
                        gitcEffective
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-emerald-300 font-bold'
                          : 'border-slate-200 dark:border-zinc-800 text-slate-400'
                      }`}
                    >
                      Effective
                    </button>
                    <button
                      onClick={() => setGitcEffective(false)}
                      className={`text-xs px-3.5 py-2 rounded-xl border transition-all ${
                        !gitcEffective
                          ? 'border-rose-600 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold'
                          : 'border-slate-200 dark:border-zinc-800 text-slate-400'
                      }`}
                    >
                      Weak / Deficient
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Expected Deviations Question */}
            <div className="flex items-center justify-between p-4 bg-amber-500/5 rounded-2xl border border-amber-550/15">
              <div className="flex items-start space-x-3.5">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-zinc-200 uppercase tracking-wider">Exception expectation status</h4>
                  <p className="text-[10px] text-slate-455 mt-1 leading-normal">Guidance lookup models assume 0 discrepancies exist in samples.</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  onClick={() => setDeviationsExpected(false)}
                  className={`text-xs px-3.5 py-2 rounded-xl transition-all ${
                    !deviationsExpected
                      ? 'bg-slate-250 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-bold border border-slate-300 dark:border-zinc-700'
                      : 'text-slate-400 hover:bg-slate-100'
                  }`}
                >
                  No
                </button>
                <button
                  onClick={() => setDeviationsExpected(true)}
                  className={`text-xs px-3.5 py-2 rounded-xl transition-all ${
                    deviationsExpected
                      ? 'bg-amber-500 text-white font-bold shadow-md'
                      : 'text-slate-400 hover:bg-slate-150'
                  }`}
                >
                  Yes
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Result Panel: 5 cols */}
      <div className="lg:col-span-5 flex flex-col space-y-6">
        
        {/* EXPORT WORKING PAPERS - PREMIUM DUAL TRIGGER ACTIONS */}
        <div className="bg-slate-50 dark:bg-zinc-850 border border-slate-200 dark:border-zinc-800 p-4 rounded-3xl flex flex-col space-y-2">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center mb-1">
            Export Audit Working Paper
          </div>
           <button
            type="button"
            onClick={handleExportExcelReport}
            className="w-full bg-gradient-to-r from-emerald-650 to-emerald-600 hover:from-emerald-750 hover:to-emerald-700 text-white font-bold py-3.5 px-6 rounded-2xl flex items-center justify-center space-x-2.5 transition-all shadow-md group border border-emerald-600/30 hover:scale-[1.015]"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-100 group-hover:scale-110 transition-transform" />
            <span className="font-display text-sm tracking-wide">Export Excel Report</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDFReport}
            className="w-full bg-indigo-600 hover:bg-indigo-705 text-white font-bold py-3 px-6 rounded-2xl flex items-center justify-center space-x-2 transition-all text-xs hover:scale-[1.005]"
          >
            <Printer className="w-4 h-4" />
            <span>Export PDF Report</span>
          </button>
        </div>
        
        {/* Double-Visual Callout Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          
          {/* Card 1: Required Sample Size */}
          <div className="bg-indigo-600 rounded-3xl p-6 text-white relative overflow-hidden h-[240px] flex flex-col justify-center shadow-lg transition-transform hover:scale-[1.01] duration-300">
            <div className="relative z-10">
              <p className="text-indigo-200 font-bold uppercase tracking-widest text-[10px] mb-1">Required Sample Size</p>
              <h3 className="text-7xl font-sans font-black tracking-tight" id="calculated-sample-size">
                {finalSampleSize}
              </h3>
              <p className="mt-4 text-indigo-150 text-xs flex items-center gap-1.5 font-medium">
                <span className={`inline-block w-2.5 h-2.5 rounded-full ${isCensusTesting ? 'bg-amber-400' : 'bg-emerald-400'}`}></span>
                {isCensusTesting ? 'Census Testing (100%)' : 'Confidence Level: 95%'}
              </p>
            </div>
            <div className="absolute -right-12 -bottom-12 w-40 h-40 bg-indigo-500 rounded-full opacity-40"></div>
            <div className="absolute -right-4 -top-4 w-20 h-24 bg-indigo-400 rounded-full opacity-20"></div>
          </div>

          {/* Card 2: Recommended Interval frequency */}
          <div className="bg-emerald-600 rounded-3xl p-6 text-white h-[240px] flex flex-col justify-center relative shadow-lg overflow-hidden transition-transform hover:scale-[1.01] duration-300">
            <div className="relative z-10">
              <p className="text-emerald-100 font-bold uppercase tracking-widest text-[10px] mb-1">Testing Frequency</p>
              <h3 className="text-3xl font-extrabold leading-tight tracking-tight">
                {getRecLabel()}
              </h3>
              <p className="mt-3 text-emerald-100 text-[11px] leading-relaxed opacity-95 font-medium">
                {getRecDesc()}
              </p>
            </div>
            <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-emerald-555 rounded-full opacity-30"></div>
          </div>
        </div>

        {/* AUDITOR'S TESTING EVALUATION & CONCLUSION (NEW REQUIREMENT) */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-md">
          <div className="flex items-center space-x-2.5 mb-4 pb-3 border-b border-slate-100 dark:border-zinc-800">
            <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-bold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
              Testing Evaluation &amp; Conclusion
            </h3>
          </div>

          <p className="text-xs text-slate-500 mb-4 leading-relaxed">
            Record the actual testing findings after looking up <strong>{finalSampleSize}</strong> items for your <strong>{getProcessLabel(processArea)}</strong> audit:
          </p>

          <div className="space-y-4 mb-5">
            {/* Range picker or counter for deviations */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Tested Exceptions / Deviations Found:
                </span>
                <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full ${exceptionsFound > 0 ? 'bg-rose-50 text-rose-650' : 'bg-emerald-50 text-emerald-650'}`}>
                  {exceptionsFound} Failures
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setExceptionsFound(prev => Math.max(0, prev - 1))}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 py-2 rounded-xl text-sm font-bold transition-all"
                >
                  - Decrement
                </button>
                <button
                  type="button"
                  onClick={() => setExceptionsFound(prev => prev + 1)}
                  className="flex-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 py-2 rounded-xl text-sm font-bold transition-all border border-indigo-100 dark:border-zinc-800"
                >
                  + Add Deviation
                </button>
              </div>
            </div>
          </div>

          {/* Core Dynamic Conclusion Box */}
          <div className={`p-5 rounded-2xl border transition-all ${
            isEffective 
              ? 'bg-emerald-50/40 border-emerald-500/30 text-emerald-950 dark:bg-emerald-950/10 dark:border-emerald-900/40 dark:text-emerald-300' 
              : 'bg-rose-50/40 border-rose-500/30 text-rose-950 dark:bg-rose-950/10 dark:border-rose-900/40 dark:text-rose-300'
          }`}>
            <div className="flex items-start space-x-3">
              {isEffective ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-650 dark:text-rose-450 shrink-0 mt-0.5" />
              )}
              <div className="text-xs">
                <div className="font-extrabold uppercase tracking-wider text-[11px] mb-1">
                  Audit Conclusion: Controls {isEffective ? "EFFECTIVE" : "NOT EFFECTIVE (FAILED)"}
                </div>
                <p className="leading-relaxed opacity-90">
                  {isEffective ? (
                    <span>
                      The control operates with satisfactory effectiveness. No deviations were discovered in the verified sample pool of {finalSampleSize} transactions for {getProcessLabel(processArea)} activities.
                    </span>
                  ) : (
                    <span>
                      <strong>Inoperable Control Detected!</strong> Under Section SIA 5 standards, finding {exceptionsFound} deviation(s) exceeds control tolerances. The control is <strong>not operating effectively</strong>. Expand the test, trace compensating steps, or report as a control deficiency.
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Context and Warning Cards */}
        {deviationsExpected && (
          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-850/50 rounded-2xl p-5 text-amber-900 dark:text-amber-250 flex space-x-3.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="text-xs">
              <h4 className="font-bold mb-1 uppercase tracking-wider">Deviations Expected Flagged!</h4>
              <p className="leading-relaxed text-slate-650 dark:text-zinc-350">
                The minimum sample size lookup of <strong>{finalSampleSize}</strong> assumes <strong>0 exceptions</strong> will be found. If you expect deviations, statistically you must either expand the sample size significantly (often doubling/tripling the base size) or assess the control as weak and design alternate substantive tests of transactions.
              </p>
            </div>
          </div>
        )}

        {populationWarning && (
          <div className={`border rounded-2xl p-5 flex space-x-3.5 ${
            populationWarning.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/30 text-rose-900 dark:text-rose-350'
              : 'bg-blue-50 dark:bg-zinc-850 border-blue-200 dark:border-zinc-800 text-blue-900 dark:text-blue-100'
          }`}>
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${populationWarning.type === 'error' ? 'text-rose-500' : 'text-blue-500'}`} />
            <div className="text-xs">
              <h4 className="font-bold mb-1">{populationWarning.type === 'error' ? 'Census Population Regulation' : 'Small Population Alert'}</h4>
              <p className="leading-relaxed opacity-90 text-slate-650 dark:text-zinc-350">{populationWarning.message}</p>
            </div>
          </div>
        )}

        {/* Calculated Reasoning panel */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
          <h3 className="text-slate-800 dark:text-white font-bold mb-4 uppercase tracking-wider text-xs">Calculated Reasoning (Logic Model)</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2.5 border-b border-slate-100 dark:border-zinc-800 text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Process Area Category</span>
              <span className="font-mono font-bold text-slate-800 dark:text-zinc-200 capitalize">
                {getProcessLabel(processArea)}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5 border-b border-slate-100 dark:border-zinc-800 text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Base Requirement</span>
              <span className="font-mono font-bold text-slate-800 dark:text-zinc-200">
                {frequency === 'recurring' ? "25 Samples" : frequency === 'daily' ? "15 Samples" : `${baseRequiredSize} Lookups`}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5 border-b border-slate-101 dark:border-zinc-800 text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Risk Adjustment Factor ({risk})</span>
              <span className={`font-mono font-bold ${risk === 'lower' ? 'text-emerald-600' : 'text-rose-650'}`}>
                {risk === 'lower' ? "Optimize / Low Failure Rate" : "Elevated / No Discount"}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5 text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Architecture Mode</span>
              <span className="font-mono font-bold text-slate-800 dark:text-zinc-200 capitalize">
                {controlType.replace('_', ' ')}
              </span>
            </div>
          </div>
          {customAdviceText && (
            <div className="mt-4 p-4 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-700">
              <p className="text-slate-500 dark:text-zinc-400 italic text-[11px] leading-relaxed">
                {customAdviceText}
              </p>
            </div>
          )}
        </div>

        {/* Detailed selection advice footnotes */}
        <div className="bg-slate-50 dark:bg-zinc-850 rounded-3xl p-5 border border-slate-150 dark:border-zinc-800 text-xs text-slate-650 dark:text-zinc-400 leading-relaxed shadow-sm">
          <strong className="block text-slate-800 dark:text-white font-bold mb-2">Auditor Sampling Implementation Guide:</strong>
          <ul className="list-disc pl-4 space-y-1">
            <li>Ensure the sample population includes all items throughout the entire auditing window.</li>
            <li>Randomization: Avoid bias (Haphazard and Block selections are discouraged for statistical compliance).</li>
            <li>{selectionAdvice}</li>
          </ul>
        </div>

      </div>
    </div>

    {/* 2. CHOSEN REGULATORY PDF PRINTABLE MEMORANDUM REPORT */}
    <div className="hidden print:block bg-white text-slate-900 p-8 max-w-4xl mx-auto border-4 border-double border-slate-400 rounded-3xl pb-12" id="printable-working-paper">
      {/* Header Block */}
      <div className="text-center pb-6 border-b-2 border-slate-800 mb-6 font-sans">
        <h1 className="text-2xl font-black tracking-tight uppercase text-slate-900">Control Compliance Audit Working Paper</h1>
        <h2 className="text-xs font-bold tracking-wider text-slate-600 uppercase mt-1">Basis of Control Test &amp; Sample Selection</h2>
        <div className="text-xs text-slate-500 font-mono mt-2">Document Reference: WP-TOC-{processArea.toUpperCase()}-{new Date().getFullYear()}</div>
      </div>

      {/* Metadata Details Table */}
      <div className="grid grid-cols-2 gap-4 mb-6 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200 font-sans">
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-500">Client Entity / Corporation:</div>
          <div className="font-extrabold text-slate-800">{clientName || "Acme Global Limited"}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-500">Audit Reference Period:</div>
          <div className="font-extrabold text-slate-800">{fiscalYear || "FY 2026-27"}</div>
        </div>
        <div className="mt-2 text-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500">Prepared By:</div>
          <div className="font-bold text-slate-800">{preparedBy}</div>
          <div className="text-[10px] text-slate-500">{preparedDate}</div>
        </div>
        <div className="mt-2 text-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500">Reviewed By:</div>
          <div className="font-bold text-slate-800">{reviewedBy}</div>
          <div className="text-[10px] text-slate-500">{reviewedDate}</div>
        </div>
      </div>

      {/* Section 1: Process Category & Control Architecture */}
      <div className="mb-6 font-sans">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-400 pb-1 mb-2.5">1. Target Process &amp; Control Architecture</h3>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><strong>Selected Process Area:</strong> <span className="capitalize font-semibold text-slate-800">{getProcessLabel(processArea)}</span></div>
          <div><strong>Control Architecture Type:</strong> <span className="capitalize font-semibold text-slate-800">{controlType.replace('_', ' ')}</span></div>
          <div><strong>Control Frequency:</strong> <span className="capitalize font-semibold text-slate-800">{FREQUENCY_INFO[frequency].name}</span></div>
          <div><strong>Estimated Population Interval:</strong> <span className="font-semibold text-slate-800">{FREQUENCY_INFO[frequency].estPopulation}</span></div>
          <div><strong>Specified Population Count:</strong> <span className="font-semibold text-slate-800">{population || "Not Specified / Standard Lookup Mode"}</span></div>
        </div>
      </div>

      {/* Section 2: Audit Risk Attributes */}
      <div className="mb-6 font-sans">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-400 pb-1 mb-2.5">2. Statistical Risk Assessment</h3>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><strong>Assessed Risk of Failure:</strong> <span className="uppercase font-extrabold text-indigo-705 text-indigo-700">{risk}</span></div>
          <div><strong>Expected Deviation Status:</strong> <span className="font-semibold text-slate-800">{deviationsExpected ? "Exceptions Anticipated (Risk Adjusted)" : "Zero Exceptions Assumed"}</span></div>
          {controlType === 'automated' && (
            <div className="col-span-2">
              <strong>GITC Status:</strong> <span className={`font-bold ${gitcEffective ? 'text-emerald-700' : 'text-rose-700'}`}>{gitcEffective ? 'Operating Effectively' : 'Ineffective / Weak (Enforced full testing log expansion)'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Section 3: Sizing Basis */}
      <div className="mb-6 font-sans">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-400 pb-1 mb-3">3. Sampling Basis &amp; Statistical Sizing</h3>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex justify-between items-center mb-3">
          <div>
            <div className="text-xs font-bold text-slate-705">Calculated Recommended Sample Size</div>
            <div className="text-[10px] text-slate-500">Formulated under recommended audit sampling metrics</div>
          </div>
          <div className="text-2xl font-black tracking-tight text-slate-900 p-2.5 bg-indigo-50 border border-indigo-200 rounded-xl">{finalSampleSize} Items</div>
        </div>
        <div className="text-xs leading-relaxed space-y-1.5 p-3 italic bg-slate-50 text-slate-650 rounded-xl border-l-4 border-indigo-500">
          <div><strong>Selection Advice:</strong> {selectionAdvice}</div>
          {customAdviceText && <div><strong>Calculated Reasoning Note:</strong> {customAdviceText}</div>}
        </div>
      </div>

      {/* Section 4: Conclusion */}
      <div className="mb-8 font-sans">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-400 pb-1 mb-3">4. Auditor Analysis &amp; Conclusion</h3>
        <div className={`p-4 rounded-xl border-2 ${isEffective ? 'bg-emerald-50/50 text-emerald-900 border-emerald-400' : 'bg-rose-50/50 text-rose-900 border-rose-400'}`}>
          <div className="font-extrabold uppercase text-[10px] tracking-wider mb-1">
            STATEMENT OF CONTROL OPERATIONAL EFFECTIVENESS
          </div>
          <p className="text-xs leading-relaxed font-semibold">
            {isEffective ? (
              <span>
                Based on the statistical sampling completed, the control is evaluated as <strong>OPERATING EFFECTIVELY</strong>. No deviations or exceptions were identified in the verified sample pool of {finalSampleSize} transaction traces for {getProcessLabel(processArea)} activities.
              </span>
            ) : (
              <span>
                <strong>ATTENTION: INOPERABLE CONTROL DETECTED!</strong> Finding {exceptionsFound} deviation(s) exceeds control tolerances. The control is <strong>not operating effectively</strong>. Expand the sample size, trace compensating steps, and escalate immediately.
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Signature Blocks */}
      <div className="mt-12 pt-8 border-t border-slate-350 grid grid-cols-2 gap-8 text-xs text-center font-sans">
        <div>
          <div className="h-10 border-b border-slate-400 border-dashed mx-6 mb-1"></div>
          <div className="font-bold text-slate-800">{preparedBy}</div>
          <div className="text-[9px] text-slate-500 uppercase tracking-widest font-normal">Prepared By Signature (Date: {preparedDate})</div>
        </div>
        <div>
          <div className="h-10 border-b border-slate-400 border-dashed mx-6 mb-1"></div>
          <div className="font-bold text-slate-800">{reviewedBy}</div>
          <div className="text-[9px] text-slate-500 uppercase tracking-widest font-normal">Reviewed By Signature (Date: {reviewedDate})</div>
        </div>
      </div>
    </div>
  </div>
);
}
