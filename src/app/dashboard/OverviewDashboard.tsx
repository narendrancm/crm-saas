'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface OverviewDashboardProps {
  userName: string;
  leads: any[];
  deals: any[];
  openLeadsCount: number;
  tasksDueTodayCount: number;
}

export default function OverviewDashboard({
  userName,
  leads,
  deals,
  openLeadsCount,
  tasksDueTodayCount,
}: OverviewDashboardProps) {
  // Spotlight Carousel State
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  // Leads Filter Tab State
  const [leadFilter, setLeadFilter] = useState<'all' | 'new' | 'hot' | 'stale'>('all');

  // Chart Toggle State (Revenue vs Closed Deals)
  const [chartSet, setChartSet] = useState<'revenue' | 'deals'>('revenue');

  // Setup Weekly Chart Data dynamically based on deals
  const [chartData, setChartData] = useState<{
    revenue: { points: string; coordinates: { x: number; y: number; label: string }[] };
    deals: { points: string; coordinates: { x: number; y: number; label: string }[] };
  }>({
    revenue: { points: '', coordinates: [] },
    deals: { points: '', coordinates: [] },
  });

  // Calculate the weekly trend data
  useEffect(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const last7Days: { dateStr: string; dayName: string; revenue: number; count: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Days.push({
        dateStr: d.toDateString(),
        dayName: days[d.getDay()],
        revenue: 0,
        count: 0,
      });
    }

    // Populate data from won deals
    deals.forEach((deal) => {
      if (deal.stage === 'WON') {
        const dealDateStr = new Date(deal.createdAt).toDateString();
        const dayMatch = last7Days.find((day) => day.dateStr === dealDateStr);
        if (dayMatch) {
          dayMatch.revenue += parseFloat(deal.value);
          dayMatch.count += 1;
        }
      }
    });

    const xCoordinates = [40, 143, 247, 350, 453, 557, 660];

    // Build Revenue Coordinates (Y range: 20 to 180)
    const maxRev = Math.max(...last7Days.map((d) => d.revenue), 1000);
    const revCoords = last7Days.map((day, idx) => {
      const x = xCoordinates[idx];
      const ratio = day.revenue / maxRev;
      const y = 180 - ratio * 140; // max range height = 140px
      const label = day.revenue > 0 ? `$${(day.revenue / 1000).toFixed(1)}k` : '$0';
      return { x, y, label };
    });

    // Build Closed Deals Count Coordinates
    const maxCount = Math.max(...last7Days.map((d) => d.count), 3);
    const countCoords = last7Days.map((day, idx) => {
      const x = xCoordinates[idx];
      const ratio = day.count / maxCount;
      const y = 180 - ratio * 140;
      const label = String(day.count);
      return { x, y, label };
    });

    setChartData({
      revenue: {
        points: revCoords.map((c) => `${c.x},${c.y}`).join(' '),
        coordinates: revCoords,
      },
      deals: {
        points: countCoords.map((c) => `${c.x},${c.y}`).join(' '),
        coordinates: countCoords,
      },
    });
  }, [deals]);

  // Carousel deals data compilation
  const spotlightDeals = deals.map((d) => ({
    id: d.id,
    title: d.title,
    sub: `${d.contact?.company?.name || 'Independent'} · ${d.contact?.firstName} ${d.contact?.lastName || ''}`,
    confidence: d.lead?.confidence || 60,
    badge: d.title[0].toUpperCase(),
    color: d.stage === 'WON' ? '#10B981' : d.stage === 'LOST' ? '#EF4444' : '#7C6FF0',
  }));

  // Handlers for Spotlight carousel
  const nextSpotlight = () => {
    if (spotlightDeals.length === 0) return;
    setSpotlightIndex((prev) => (prev + 1) % spotlightDeals.length);
  };

  const prevSpotlight = () => {
    if (spotlightDeals.length === 0) return;
    setSpotlightIndex((prev) => (prev - 1 + spotlightDeals.length) % spotlightDeals.length);
  };

  const activeSpotlight = spotlightDeals[spotlightIndex];
  const ringCircumference = 2 * Math.PI * 19; // ~119.4

  // Filter Leads function
  const filteredLeads = leads.filter((lead) => {
    if (leadFilter === 'all') return true;
    if (leadFilter === 'new') return lead.status === 'NEW';
    if (leadFilter === 'hot') return parseFloat(lead.value) >= 5000 || lead.confidence >= 65;
    if (leadFilter === 'stale') return lead.confidence <= 30;
    return true;
  });

  // Render pipeline elements
  const currentChart = chartSet === 'revenue' ? chartData.revenue : chartData.deals;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-6 items-start font-sans">
      
      {/* LEFT COLUMN */}
      <div className="flex flex-col gap-6">
        {/* Welcome Card */}
        <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-6 flex justify-between items-center shadow-sm dark:shadow-none transition-colors">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-850 dark:text-white">
              Hello {userName}!
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Here's what needs your attention today.
            </p>
          </div>
          <svg className="w-20 h-20 text-slate-800 dark:text-white shrink-0 hidden sm:block" viewBox="0 0 140 150">
            <line x1="70" y1="10" x2="70" y2="24" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <circle cx="70" cy="8" r="5" fill="currentColor" />
            <rect x="30" y="24" width="80" height="60" rx="22" fill="currentColor" />
            <rect x="42" y="38" width="56" height="34" rx="14" fill="#FFFFFF" />
            <circle cx="60" cy="55" r="4.5" fill="currentColor" />
            <circle cx="80" cy="55" r="4.5" fill="currentColor" />
            <path d="M58 63q12 8 24 0" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
            <rect x="38" y="86" width="64" height="50" rx="20" fill="currentColor" />
            <path d="M100 100q22 -4 26 -22" stroke="currentColor" strokeWidth="8" fill="none" strokeLinecap="round" />
            <circle cx="128" cy="76" r="7" fill="currentColor" />
          </svg>
        </div>

        {/* Spotlight Carousel Card */}
        <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-6 shadow-sm dark:shadow-none flex flex-col md:flex-row items-center gap-6 justify-between transition-colors">
          {spotlightDeals.length === 0 ? (
            <div className="py-6 text-center text-slate-500 w-full">
              No deals available in the sales pipeline to display in spotlight.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 w-full md:w-auto">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-extrabold text-lg shadow-sm shrink-0"
                  style={{ background: activeSpotlight.color }}
                >
                  {activeSpotlight.badge}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-slate-850 dark:text-white text-base truncate">
                    {activeSpotlight.title}
                  </p>
                  <p className="text-slate-400 text-xs truncate mt-0.5">
                    {activeSpotlight.sub}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0 w-full justify-between md:w-auto md:justify-end">
                {/* SVG Progress Ring */}
                <div className="relative w-12 h-12">
                  <svg viewBox="0 0 46 46" className="w-12 h-12 transform -rotate-90">
                    <circle cx="23" cy="23" r="19" fill="none" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="4" />
                    <circle
                      cx="23"
                      cy="23"
                      r="19"
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-900 dark:text-slate-100 transition-all duration-350"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - activeSpotlight.confidence / 100)}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-850 dark:text-slate-200">
                    {activeSpotlight.confidence}%
                  </span>
                </div>

                <Link
                  href="/dashboard/deals"
                  className="bg-slate-900 text-white dark:bg-white dark:text-slate-950 px-5 py-2.5 rounded-full font-bold text-xs hover:opacity-95 shadow-md cursor-pointer transition-opacity"
                >
                  View deal
                </Link>

                {/* Arrows */}
                <div className="flex gap-2">
                  <button
                    onClick={prevSpotlight}
                    className="w-9 h-9 border border-slate-200 dark:border-slate-800 rounded-full flex items-center justify-center bg-white dark:bg-slate-900 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    onClick={nextSpotlight}
                    className="w-9 h-9 border border-slate-200 dark:border-slate-800 rounded-full flex items-center justify-center bg-white dark:bg-slate-900 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shadow-sm"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Leads Card */}
        <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-6 shadow-sm dark:shadow-none transition-colors">
          <h2 className="text-lg font-black text-slate-850 dark:text-white mb-4">Leads Pipeline</h2>
          
          {/* Tabs filters */}
          <div className="flex border-b border-slate-200 dark:border-slate-900 mb-6 gap-6 overflow-x-auto scrollbar-none">
            <button
              onClick={() => setLeadFilter('all')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                leadFilter === 'all'
                  ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-650'
              }`}
            >
              All leads
            </button>
            <button
              onClick={() => setLeadFilter('new')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                leadFilter === 'new'
                  ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-650'
              }`}
            >
              New
            </button>
            <button
              onClick={() => setLeadFilter('hot')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                leadFilter === 'hot'
                  ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-650'
              }`}
            >
              Hot
            </button>
            <button
              onClick={() => setLeadFilter('stale')}
              className={`pb-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                leadFilter === 'stale'
                  ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-650'
              }`}
            >
              Stale
            </button>
          </div>

          {/* Leads rows */}
          <div className="divide-y divide-slate-100 dark:divide-slate-900/60">
            {filteredLeads.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                No leads match this category.
              </div>
            ) : (
              filteredLeads.map((lead) => (
                <div key={lead.id} className="py-4 flex items-center justify-between gap-4 group">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs bg-violet-500/10 text-violet-500 dark:bg-violet-500/20 dark:text-violet-400 shrink-0 shadow-sm">
                      {lead.title[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{lead.title}</p>
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">
                        {lead.contact?.company?.name || 'No company account'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    {/* Value Badge */}
                    <div className="flex items-center gap-1.5 text-xs text-slate-650 dark:text-slate-350 font-semibold">
                      <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {parseFloat(lead.value).toLocaleString()}
                    </div>

                    {/* Confidence Score Flame */}
                    <div className="flex items-center gap-1.5 text-xs text-orange-600 dark:text-orange-400 font-bold">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {lead.confidence}
                    </div>

                    <Link
                      href="/dashboard/leads"
                      className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-300 px-4 py-1.5 rounded-full font-bold text-[10px] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shadow-sm transition-all"
                    >
                      View lead
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN */}
      <div className="flex flex-col gap-6">
        {/* Statistics row */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-5 shadow-sm dark:shadow-none transition-colors">
            <p className="text-3xl font-black text-slate-850 dark:text-white">{openLeadsCount}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">Open leads</p>
          </div>
          <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-5 shadow-sm dark:shadow-none transition-colors">
            <p className="text-3xl font-black text-slate-850 dark:text-white">{tasksDueTodayCount}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">Tasks due today</p>
          </div>
        </div>

        {/* Pipeline Chart Card */}
        <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-6 shadow-sm dark:shadow-none transition-colors">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-black text-slate-850 dark:text-white uppercase tracking-wider">Your Pipeline</h2>
            <div className="flex gap-4">
              <button
                onClick={() => setChartSet('revenue')}
                className={`text-xs font-bold cursor-pointer transition-all ${
                  chartSet === 'revenue' ? 'text-slate-850 dark:text-white underline' : 'text-slate-400'
                }`}
              >
                Revenue
              </button>
              <button
                onClick={() => setChartSet('deals')}
                className={`text-xs font-bold cursor-pointer transition-all ${
                  chartSet === 'deals' ? 'text-slate-850 dark:text-white underline' : 'text-slate-400'
                }`}
              >
                Deals closed
              </button>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-full text-xs font-semibold text-slate-650 dark:text-slate-400 mb-6 bg-slate-50 dark:bg-slate-900/40">
            Weekly Trend
            <svg className="w-3 h-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {/* SVG Pipeline Line Chart */}
          <div className="w-full overflow-x-auto scrollbar-none">
            <svg viewBox="0 0 700 230" className="w-full h-auto block min-w-[380px]">
              {/* Grid Lines */}
              <line x1="30" y1="180" x2="690" y2="180" stroke="currentColor" className="text-slate-100 dark:text-slate-850" />
              <line x1="30" y1="126.7" x2="690" y2="126.7" stroke="currentColor" className="text-slate-100 dark:text-slate-850" />
              <line x1="30" y1="73.3" x2="690" y2="73.3" stroke="currentColor" className="text-slate-100 dark:text-slate-850" />
              <line x1="30" y1="20" x2="690" y2="20" stroke="currentColor" className="text-slate-100 dark:text-slate-850" />
              
              {/* Y Axis Labels */}
              <text x="10" y="183" className="text-[10px] font-bold fill-slate-400">0</text>
              <text x="10" y="130" className="text-[10px] font-bold fill-slate-400">Low</text>
              <text x="10" y="77" className="text-[10px] font-bold fill-slate-400">Mid</text>
              <text x="10" y="24" className="text-[10px] font-bold fill-slate-400">Max</text>

              {/* Chart Line Path */}
              {currentChart.points && (
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  className="text-slate-850 dark:text-slate-100 transition-all duration-300"
                  points={currentChart.points}
                />
              )}

              {/* Dots & Labels on points */}
              {currentChart.coordinates.map((c, i) => (
                <g key={i}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="4.5"
                    fill="currentColor"
                    className="text-slate-900 dark:text-white"
                  />
                  {c.y < 170 && (
                    <text
                      x={c.x}
                      y={c.y - 12}
                      textAnchor="middle"
                      className="text-[11px] font-bold fill-slate-900 dark:fill-white font-mono"
                    >
                      {c.label}
                    </text>
                  )}
                </g>
              ))}

              {/* X Axis Labels */}
              <text x="40" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">mon</text>
              <text x="143" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">tue</text>
              <text x="247" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">wed</text>
              <text x="350" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">thu</text>
              <text x="453" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">fri</text>
              <text x="557" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">sat</text>
              <text x="660" y="205" textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase">sun</text>
            </svg>
          </div>
        </div>

        {/* Upsell PRO Card */}
        <div className="bg-white dark:bg-[#0b0c16]/55 border border-slate-200 dark:border-slate-800/60 rounded-3xl p-6 shadow-sm dark:shadow-none flex items-center gap-4 transition-colors">
          <div className="w-11 h-11 rounded-xl bg-slate-950 dark:bg-slate-900 text-white flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-extrabold text-sm text-slate-850 dark:text-white">Unlock Unlimited AI</h3>
            <p className="text-slate-400 text-xs mt-0.5">Unlimited drafts & summaries — $19/mo.</p>
            <button className="bg-slate-900 text-white dark:bg-white dark:text-slate-950 px-4 py-2 rounded-full font-bold text-[10px] hover:opacity-90 mt-3 cursor-pointer shadow">
              Go Pro
            </button>
          </div>
        </div>
      </div>
      
    </div>
  );
}
