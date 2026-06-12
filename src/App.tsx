/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import SamplingCalculator from './components/SamplingCalculator';
import { Compass } from 'lucide-react';

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-300">
      
      {/* Top Professional Header Bar */}
      <header className="border-b border-indigo-500/10 bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-950 px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0 shadow-md text-white print:hidden">
        <div className="flex items-center space-x-3.5">
          <span className="p-3 bg-indigo-500/25 border border-indigo-500/30 text-white rounded-2xl shadow-inner transition-transform hover:rotate-6">
            <Compass className="w-5 h-5 text-indigo-300" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight font-display text-white">
              VIRO TOC
            </h1>
          </div>
        </div>
      </header>

      {/* Primary Dashboard Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Dynamic active screen rendering card */}
        <section className="fade-in">
          <SamplingCalculator />
        </section>

      </main>

      {/* Humble professional design attribution footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216]/55 mt-16 py-8 text-center text-xs text-zinc-400 print:hidden">
        <p className="font-medium">
          VIRO TOC — Professional internal audit & control evaluation companion.
        </p>
        <p className="text-[10px] mt-1.5 opacity-90">
          Formulas, thresholds, and severity assessments are calculated using objective statistical models.
        </p>
      </footer>

    </div>
  );
}
