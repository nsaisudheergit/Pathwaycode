import React, { useState } from 'react';
import {
  Cloud,
  Database,
  Server,
  ShieldCheck,
  FileDown,
  Layers,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  AWS_DYNAMODB_SCHEMA_SNIPPET,
  AWS_ENDPOINT_MAPPINGS,
  AWS_RDS_SCHEMA_SNIPPET,
  AWS_SERVICE_MAPPINGS,
} from '../data/cohortBenchmarkData';
import { downloadAwsArchitectureBrief } from '../utils/readinessExport';

type BlueprintSection = 'mapping' | 'schemas' | 'endpoints' | 'roadmap';

export const AwsReadinessPanel: React.FC = () => {
  const [section, setSection] = useState<BlueprintSection>('mapping');

  return (
    <div className="space-y-5">
      {/* Header & Section Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Production Architecture Blueprint
              </span>
              <span aria-hidden="true">·</span>
              <span>Prototype (localStorage + Express) to Managed AWS</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Backend &amp; AWS Readiness Map
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-2xl">
              Step-by-step migration plan for moving session persistence, user &amp; cohort records, and Gemini AI/RAG endpoints onto managed AWS infrastructure.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadAwsArchitectureBrief}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5 text-indigo-600" />
              <span>Download Architecture Brief (.md)</span>
            </button>
          </div>
        </div>

        {/* Interactive Sub-Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'mapping', label: 'AWS Service Mapping' },
              { id: 'endpoints', label: 'API & RAG Endpoints' },
              { id: 'schemas', label: 'DynamoDB & RDS Schemas' },
              { id: 'roadmap', label: '3-Phase Cutover Plan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                section === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Service Mapping Table */}
      {section === 'mapping' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Identity &amp; RBAC</span>
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1.5">
                Amazon Cognito
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Student, Faculty &amp; Placement Cell JWT groups
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Database className="w-4 h-4 text-emerald-600" />
                <span>Session Telemetry</span>
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1.5">
                DynamoDB + RDS PostgreSQL
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                High-write sessions + relational cohort rollups
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Server className="w-4 h-4 text-blue-600" />
                <span>Serverless APIs</span>
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1.5">
                API Gateway + AWS Lambda
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Replaces Express routes in server.ts
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Cloud className="w-4 h-4 text-teal-600" />
                <span>AI &amp; Grounded RAG</span>
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1.5">
                Bedrock + OpenSearch
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Managed vector store + Secrets Manager
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 pr-4">Layer</th>
                  <th className="py-2.5 pr-4">Current Prototype Implementation</th>
                  <th className="py-2.5 pr-4">Target AWS Service</th>
                  <th className="py-2.5 pr-4">Partitioning &amp; Integration Pattern</th>
                  <th className="py-2.5 text-right">Cutover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {AWS_SERVICE_MAPPINGS.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-4 font-bold text-slate-900 whitespace-nowrap">
                      {row.domainLayer}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 max-w-xs leading-snug">
                      {row.currentPrototype}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-indigo-700 whitespace-nowrap">
                      {row.targetAwsService}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 max-w-md leading-snug">
                      {row.dataAndRoutingPattern}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.migrationPriority}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. API & RAG Endpoints Map */}
      {section === 'endpoints' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Express to API Gateway + Lambda Route Migration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Maps every current /api/* endpoint in server.ts and client analytics store to authenticated serverless handlers
            </p>
          </div>

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 pr-4">Endpoint</th>
                  <th className="py-2.5 pr-4">Current Source</th>
                  <th className="py-2.5 pr-4">AWS Target</th>
                  <th className="py-2.5 pr-4">Cognito Auth Scope</th>
                  <th className="py-2.5">Persistence / AI Flow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {AWS_ENDPOINT_MAPPINGS.map((ep) => (
                  <tr key={ep.route} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-4 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {ep.route}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                      {ep.currentHandler}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-indigo-700 whitespace-nowrap">
                      {ep.awsTarget}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 whitespace-nowrap">
                      {ep.authScope}
                    </td>
                    <td className="py-3 text-slate-600 leading-snug">
                      {ep.persistenceOrAi}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. DynamoDB & RDS Schemas */}
      {section === 'schemas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                DynamoDB Session &amp; Streak Schema
              </h3>
              <span className="text-xs font-mono text-slate-500">
                Replaces localStorage v2
              </span>
            </div>
            <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto leading-relaxed font-mono">
              {AWS_DYNAMODB_SCHEMA_SNIPPET}
            </pre>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Amazon RDS (PostgreSQL) Cohort Schema
              </h3>
              <span className="text-xs font-mono text-slate-500">
                Batch &amp; Profile Core
              </span>
            </div>
            <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto leading-relaxed font-mono">
              {AWS_RDS_SCHEMA_SNIPPET}
            </pre>
          </div>
        </div>
      )}

      {/* 4. 3-Phase Cutover Plan */}
      {section === 'roadmap' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-indigo-700 font-mono">PHASE 01</span>
              <span className="text-slate-500">Weeks 1–2</span>
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Auth &amp; Session Persistence
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Deploy Vite SPA to S3 + CloudFront with Cognito login</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Move analyticsStorage.ts writes from localStorage to DynamoDB via API Gateway + Lambda</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Store AI API keys in AWS Secrets Manager</span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-indigo-700 font-mono">PHASE 02</span>
              <span className="text-slate-500">Weeks 3–4</span>
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Placement Cell Cohort Pipeline
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>Provision Amazon RDS PostgreSQL for student profiles, batches &amp; drives</span>
              </li>
              <li className="flex items-start gap-2">
                <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>Enable DynamoDB Streams -&gt; Lambda rollup to keep batch averages live</span>
              </li>
              <li className="flex items-start gap-2">
                <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>Generate pre-signed S3 readiness snapshots for placement officers</span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-indigo-700 font-mono">PHASE 03</span>
              <span className="text-slate-500">Weeks 5–6</span>
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Managed Bedrock RAG &amp; Scale
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                <span>Ingest specialization guides from ragKnowledgeBase.ts into S3 + Bedrock Knowledge Bases</span>
              </li>
              <li className="flex items-start gap-2">
                <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                <span>Back vector retrieval with OpenSearch Serverless for semantic grounding</span>
              </li>
              <li className="flex items-start gap-2">
                <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                <span>Add CloudWatch alarms &amp; SQS dead-letter queues for async interview scoring</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
