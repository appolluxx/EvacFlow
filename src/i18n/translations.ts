import { BottleneckSeverity } from '../analytics/BottleneckAnalyzer';
import { BottleneckComparisonItem, OptimizationCandidate } from '../types/results';

export type Language = 'en' | 'th';

export function formatTargetLabelByLang(label: string, lang: Language): string {
  if (lang === 'en') return label;
  return label
    .replace(/^Stairwell\s+/i, 'บันได ')
    .replace(/Exit\s+(\d+)/gi, 'ทางออก $1')
    .replace(/West Courtyard/gi, 'ลานตะวันตก')
    .replace(/Sports Field/gi, 'สนามกีฬา');
}

export function formatEdgeLabelByLang(label: string, lang: Language): string {
  if (lang === 'en') return label;
  return label
    .replace(/Stairwell\s+([A-Z]+)\s+Landing/gi, 'ชานพักบันได $1')
    .replace(/([A-Z]+)\s+Stair Access/gi, 'ทางเข้าบันได $1')
    .replace(/([A-Z]+)\s+Corridor Junction/gi, 'ทางแยกโถง $1')
    .replace(/North Corridor West/gi, 'โถงเหนือฝั่งตะวันตก')
    .replace(/South Corridor West/gi, 'โถงใต้ฝั่งตะวันตก')
    .replace(/North Corridor\s+(\d+)/gi, 'โถงเหนือ $1')
    .replace(/South Corridor\s+(\d+)/gi, 'โถงใต้ $1')
    .replace(/West Corridor\s+(\d+)/gi, 'โถงตะวันตก $1')
    .replace(/East Corridor\s+(\d+)/gi, 'โถงตะวันออก $1')
    .replace(/Main Corridor/gi, 'โถงทางเดินหลัก')
    .replace(/Room\s+(\d+)/gi, 'ห้อง $1')
    .replace(/Exit\s+(\d+)/gi, 'ทางออก $1')
    .replace(/\(Fl\.(\d+)\)/gi, '(ชั้น $1)')
    .replace(/Fl\.(\d+)/gi, 'ชั้น $1');
}

export function formatRoomLabelByLang(label: string, lang: Language): string {
  if (lang === 'en') return label;
  return label.replace(/^Room\s+/i, 'ห้อง ');
}

export function formatZoneLabelByLang(zoneId: string, lang: Language): string {
  if (lang === 'en') {
    const map: Record<string, string> = {
      ZONE_GREEN: 'Green Zone (NW)',
      ZONE_BLUE: 'Blue Zone (NE)',
      ZONE_PINK: 'Pink Zone (SW)',
      ZONE_ORANGE: 'Orange Zone (SE)',
      ZONE_WEST: 'West Zone',
      ZONE_EAST: 'East Zone',
    };
    return map[zoneId] ?? zoneId;
  }
  const mapTh: Record<string, string> = {
    ZONE_GREEN: 'โซนสีเขียว (NW)',
    ZONE_BLUE: 'โซนสีน้ำเงิน (NE)',
    ZONE_PINK: 'โซนสีชมพู (SW)',
    ZONE_ORANGE: 'โซนสีส้ม (SE)',
    ZONE_WEST: 'โซนตะวันตก',
    ZONE_EAST: 'โซนตะวันออก',
  };
  return mapTh[zoneId] ?? zoneId;
}

export function formatBuildingNameByLang(id: string, defaultName: string, lang: Language): string {
  if (lang === 'en') return defaultName;
  if (id === 'building-6-courtyard-model') {
    return 'อาคาร 6 แผนผัง 4 โซน (Courtyard Layout)';
  }
  if (id === 'synthetic-school-3f-756') {
    return 'อาคารเรียนมาตรฐาน 3 ชั้น (756 คน)';
  }
  return defaultName;
}

export function formatScenarioNameByLang(scenario: string, lang: Language): string {
  if (lang === 'en') {
    if (scenario === 'BASELINE') return 'Baseline';
    if (scenario === 'ZONING') return 'Zoning';
    if (scenario === 'STAGGERED') return 'Staggered';
    return scenario;
  }
  if (scenario === 'BASELINE') return 'พื้นฐาน (Baseline)';
  if (scenario === 'ZONING') return 'แบ่งโซน (Zoning)';
  if (scenario === 'STAGGERED') return 'ปล่อยเป็นรอบ (Staggered)';
  return scenario;
}

export function formatOptimizerCandidateCopy(
  cand: OptimizationCandidate,
  lang: Language
): { name: string; description: string } {
  if (lang === 'en') {
    return { name: cand.name, description: cand.description };
  }
  if (cand.id === 'baseline-shortest') {
    return {
      name: 'พื้นฐาน (ออกพร้อมกันทางใกล้สุด)',
      description: 'ทุกห้องเริ่มอพยพพร้อมกันทันทีโดยใช้เส้นทางสั้นที่สุดไปยังทางออก',
    };
  }
  if (cand.id === 'balanced-zoning') {
    return {
      name: 'แบ่งโซนบันไดแบบสมดุล (Balanced Zoning)',
      description: 'จัดสรรโซนอาคารใหม่ให้กระจายโหลดคนเข้าแต่ละบันไดใกล้เคียงกันมากขึ้น',
    };
  }
  if (cand.id === 'balanced-room-routing') {
    return {
      name: 'เกลี่ยเส้นทางรายห้อง (Balanced Stairwell Re-Routing)',
      description: 'ย้ายห้องช่วงรอยต่อจากบันไดที่แน่นเกินไปไปยังบันไดและทางออกที่ยังมีพื้นที่ว่าง',
    };
  }
  const floorMatch = cand.id.match(/^staggered-floor-(\d+)$/);
  if (floorMatch) {
    return {
      name: `ปล่อยทีละชั้น (+${floorMatch[1]} วินาที/ชั้น)`,
      description: `ปล่อยชั้นล่างออกก่อนแล้วเว้นระยะชั้นบนขึ้นไปทีละ +${floorMatch[1]} วินาที`,
    };
  }
  const waveMatch = cand.id.match(/^wave-balanced-(\d+)-(\d+)$/);
  if (waveMatch) {
    const perWave = Number(waveMatch[1]);
    const gap = Number(waveMatch[2]);
    return {
      name:
        perWave === 1
          ? `แผนประสานเส้นทางและปล่อยทีละห้อง (+${gap}s/รอบ)`
          : `แผนประสานเส้นทางและปล่อยทีละ ${perWave} ห้อง (+${gap}s/รอบ)`,
      description:
        'เฉลี่ยภาระทุกบันไดให้สมดุลและจัดลำดับปล่อยห้องจากใกล้ทางออกที่สุดไล่ออกไปด้านใน',
    };
  }
  return { name: cand.name, description: cand.description };
}

export function formatBottleneckNarrativeByLang(
  severity: BottleneckSeverity,
  isStair: boolean,
  peakDensityPpm2: number,
  maxQueueLength: number,
  defaultFactor: string,
  defaultPrompt: string,
  lang: Language
): { factor: string; prompt: string; severityLabel: string } {
  if (lang === 'en') {
    return {
      factor: defaultFactor,
      prompt: defaultPrompt,
      severityLabel: severity,
    };
  }
  const densityStr = peakDensityPpm2.toFixed(2);
  if (severity === 'CRITICAL') {
    return {
      severityLabel: 'วิกฤต',
      factor: `แออัดระดับวิกฤต (${densityStr} คน/ตร.ม.)`,
      prompt: isStair
        ? 'ควรปรับขนาดทางเข้าบันไดหรือใช้แผนปล่อยเป็นรอบ (Wave) เพื่อลดการมาถึงพร้อมกัน'
        : 'ควรเกลี่ยเส้นทางโซนห้องหรือตรวจจุดบรรจบหน้าประตูห้องที่ไหลเข้าสู่โถงนี้',
    };
  }
  if (severity === 'HIGH') {
    return {
      severityLabel: 'สูง',
      factor:
        maxQueueLength > 5
          ? `คิวสะสมสูง (รอคิวสูงสุด ${maxQueueLength} คน)`
          : `ความหนาแน่นสูง (${densityStr} คน/ตร.ม.)`,
      prompt: isStair
        ? 'เฝ้าระวังจุดรวมกระแสคนข้ามชั้นบริเวณทางขึ้นลงบันไดช่วงพีค'
        : 'ตรวจสอบจังหวะการออกจากห้องใกล้เคียงที่ไหลมารวมกันในโถงช่วงนี้',
    };
  }
  if (severity === 'MODERATE') {
    return {
      severityLabel: 'ปานกลาง',
      factor: 'การจราจรหนาแน่นปานกลาง',
      prompt: 'มีจังหวะชะลอตัวเล็กน้อย แต่ยังอยู่ในเกณฑ์ไหลตัวได้ต่อเนื่อง',
    };
  }
  return {
    severityLabel: 'ต่ำ',
    factor: 'เคลื่อนตัวคล่องปกติ',
    prompt: 'ไม่พบความล่าช้าหรือคอขวดมีนัยสำคัญในทางเดินช่วงนี้',
  };
}

export function formatDiffStatusLabel(
  status: BottleneckComparisonItem['status'],
  lang: Language
): string {
  if (lang === 'en') return status;
  switch (status) {
    case 'RESOLVED':
      return 'คลี่คลายแล้ว';
    case 'RELIEVED':
      return 'ลดความแออัด';
    case 'IMPROVED':
      return 'ดีขึ้น';
    default:
      return 'ใกล้เคียงเดิม';
  }
}

export const TRANSLATIONS = {
  en: {
    pageTitle: 'EvacFlow — 2D Building Evacuation Simulator',
    buildingModelAria: 'Building Model',
    optBuilding6: 'Courtyard 4-Zone School (Building 6 Layout)',
    optDefaultSchool: 'Standard 3-Story School (756 Occupants)',
    importedPrefix: 'Imported:',
    graphLabel: 'Graph',
    validText: 'Valid',
    issuesCountSuffix: 'Issue(s)',
    importJson: 'Import JSON',
    importJsonTitle: 'Import building JSON',
    exportJson: 'Export JSON',
    exportJsonTitle: 'Export building JSON',
    runCsv: 'Run CSV',
    runCsvTitle: 'Export full scenario run metrics as CSV',
    optimizeBtn: 'Optimize',
    optimizeBtnTitle: 'Find least-bottleneck evacuation plan',
    batchCompare: 'Batch Compare',
    batchCompareTitle: 'Batch compare strategies',
    dismissNotice: 'Dismiss notification',
    validationErrTitle: 'Building Graph Validation Errors — Fix before running simulation',
    modelSwitched: 'Model switched',
    importFailedDefault: 'Invalid building JSON.',
    optimalPlanApplied: 'Optimal plan applied',
    defaultPlanRestored: 'Default plan restored',
    zoneUpdated: 'Zone updated',
    delayUpdated: 'Delay updated',
    seedUpdated: 'Seed updated',
    speedUpdated: 'Speed updated',
    footerDataset: 'Dataset:',
    footerDisclaimer:
      'Simplified research prototype (not empirically validated or an official emergency plan).',
    // TransportBar
    startSim: 'Start Simulation',
    pause: 'Pause',
    resume: 'Resume',
    replay: 'Replay',
    step: 'Step',
    stepTitle: 'Advance 0.1 seconds',
    reset: 'Reset',
    resetTitle: 'Reset simulation to t = 0.0s (R)',
    playbackSpeedAria: 'Playback speed',
    floorViewAria: 'Floor view',
    allFloors: 'All Floors',
    floorPrefix: 'Fl.',
    heatmapPrefix: 'Heatmap',
    onLabel: 'On',
    offLabel: 'Off',
    heatmapTitle: 'Toggle density heatmap (H)',
    timeLabel: 'Time:',
    evacuatedLabel: 'Evacuated:',
    // StrategyPanel
    evacStrategyTitle: 'Evacuation Strategy',
    optimizedBannerPrefix: 'Optimized:',
    resetShort: 'Reset',
    baselineTitle: 'Baseline (Simultaneous)',
    baselineDesc: 'All occupants depart together using the shortest route to any exit.',
    zoningTitle: 'Zoning (Assigned Stairs)',
    zoningDesc: 'Each building zone is routed strictly through its assigned stairwell.',
    staggeredTitle: 'Staggered (Phased Floors)',
    staggeredDesc: 'Shortest routes with delayed departure timing configured per floor.',
    zoneAssignmentsTitle: 'Zone Stairwell Assignments',
    roomWavesActiveTitle: 'Per-Room Departure Waves Active',
    roomWavesActiveDesc:
      'Individual room departure waves (+0s onward) are active on top of floor base timings — see Escape Action Plan below or click Reset to edit uniform floor delays.',
    floorDelaysTitle: 'Floor Departure Delays',
    secondsUnitShort: 'seconds',
    floorWord: 'Floor',
    delayCaveat: 'Analysis parameter only — not a directive for real emergencies.',
    randomSeedLabel: 'Random Seed',
    generateSeedTitle: 'Generate random seed',
    physicsToggleLabel: 'Walking Speed & Stair Parameters',
    minSpeedLabel: 'Min Speed (m/s)',
    maxSpeedLabel: 'Max Speed (m/s)',
    stairFactorLabel: 'Stair Speed Factor',
    liveStatusTitle: 'Live Occupant Status',
    statusReady: 'Ready',
    statusRunning: 'Running',
    statusPaused: 'Paused',
    statusCompleted: 'Completed',
    evacuatedWord: 'Evacuated',
    waitingWord: 'Waiting',
    movingWord: 'Moving',
    queuedWord: 'Queued',
    exitedWord: 'Exited',
    // BuildingCanvas
    canvasAria: '2D building evacuation simulation floor plan',
    allFloorsOverview: 'All Floors Overview',
    floorSinglePrefix: 'Floor',
    panZoomHint: 'Drag to pan, scroll to zoom',
    optimalPlanBadge: 'Optimal Plan Active',
    segmentPrefix: 'Segment:',
    clearSegmentAria: 'Clear highlighted segment',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fitScreen: 'Fit floor plan to screen',
    occupantsLegendTitle: 'Occupants:',
    waitingStartLegend: 'Waiting to start',
    movingLegend: 'Moving',
    queuedLegend: 'Queued (waiting for space)',
    densityLegendTitle: 'Crowd Density (model thresholds):',
    criticalWord: 'Critical',
    leftWord: 'left',
    // AnalyticsDashboard
    analyticsAria: 'Simulation analytics and results',
    totalEvacTime: 'Total Evacuation Time',
    elapsedSimTime: 'Elapsed Simulation Time',
    peakCrowdDensity: 'Peak Crowd Density',
    currentMaxPrefix: 'Current max:',
    longestQueueWait: 'Longest Queue Wait',
    avgWaitPrefix: 'Average wait event:',
    queuedNowPrefix: 'Queued now:',
    congestedPassages: 'Congested Passages',
    locationsUnit: 'locations',
    activeNowPrefix: 'Active now',
    densityLow: 'Low',
    densityModerate: 'Moderate',
    densityHigh: 'High',
    densityCritical: 'Critical',
    personsPerM2: 'persons/m²',
    findOptimalCta: 'Find Least-Bottleneck Plan',
    viewRerunOptimalCta: 'View / Re-run Optimal Plan',
    optimizingLabel: 'Optimizing...',
    evacCurveTitle: 'Evacuation Progress Over Time',
    evacCurveSub: 'Cumulative number of occupants reaching an exit',
    curveCsvBtn: 'Curve CSV',
    strategyComparisonTitle: 'Strategy Comparison (Batch Results)',
    strategyComparisonSub: 'Average completion time using identical paired random seeds',
    rerunBatch: 'Re-run Batch',
    runBatch: 'Run Batch',
    runBatchPrompt:
      'Run a multi-seed batch experiment to compare Baseline, Zoning, and Staggered evacuation times, peak densities, and queue waits.',
    run10IterBtn: 'Run 10-Iteration Comparison',
    strategyCol: 'Strategy',
    avgTimeCol: 'Avg Time (± SD)',
    vsBaselineCol: 'vs. Baseline',
    peakDensityCol: 'Peak Density',
    completedCol: 'Completed',
    referenceText: 'Reference',
    incompleteText: 'Incomplete',
    fasterWord: 'faster',
    slowerWord: 'slower',
    similarWord: 'Similar (~0%)',
    bottleneckSectionTitle: 'Where Congestion Occurred (Bottleneck Ranking)',
    bottleneckSectionSub:
      'Passages ranked by peak density, queue depth, and duration above 2.0 persons/m² · Select any item to inspect on the floor plan',
    bottlenecksCsvBtn: 'Bottlenecks CSV',
    noTrafficMsg:
      'No passage traffic recorded yet. Start the simulation to track crowd density and queue bottlenecks.',
    rankCol: 'Rank',
    locationCol: 'Location',
    typeCol: 'Type',
    severityCol: 'Severity',
    timeAbove2Col: 'Time >= 2.0 p/m²',
    maxQueueCol: 'Max Queue',
    findingNextCheckCol: 'Finding & Next Check',
    stairwellType: 'Stairwell',
    corridorType: 'Corridor',
    personUnit: 'person',
    peopleUnit: 'people',
    // BatchModal
    batchModalTitle: 'Batch Strategy Comparison (Paired Seeds)',
    batchIterLabel: 'Iterations per strategy',
    batchSeedLabel: 'Starting Random Seed',
    seedsUsedPrefix: 'Seeds used:',
    throughWord: 'through',
    rawRunsCsv: 'Raw Runs CSV',
    summaryCsv: 'Summary CSV',
    meanTimeSdCol: 'Mean Time (± SD)',
    meanPeakDensityCol: 'Mean Peak Density',
    meanMaxWaitCol: 'Mean Max Wait',
    batchCaveat:
      'Results are conditioned on the current building graph, speeds, delays, and zone assignments. Lower modeled evacuation time does not independently establish real-world safety.',
    cancelRun: 'Cancel Run',
    closeBtn: 'Close',
    rerunAll3: 'Re-run All 3 Strategies',
    runAll3: 'Run All 3 Strategies',
    // OptimizationPanel
    optimizerTitle: 'Least-Bottleneck Escape Optimizer',
    optimizerSub:
      'Automatically tests balanced stairwell routing, phased floors, and metered departure waves to eliminate corridor bottlenecks and minimize queue waits.',
    restoreDefaultPlan: 'Restore Default Plan',
    planCsvBtn: 'Plan CSV',
    reportJsonBtn: 'Report JSON',
    findOptimalBtn: 'Find Optimal Escape Plan',
    rerunOptimizerBtn: 'Re-run Optimizer',
    checksLabel: 'checks',
    computeLeastBottleneck: 'Compute Least-Bottleneck Plan',
    bestBalancedBadge: 'Best Balanced Plan',
    replayAppliedBtn: 'Replay Applied Plan on 2D Map',
    applyWatchBtn: 'Apply & Watch on 2D Map',
    criticalSegsTitle: 'Critical Segments (>=3.0 p/m²)',
    cumCongTimeTitle: 'Cumulative Congestion Time',
    curveCompareTitle: 'Baseline vs. Optimized Evacuation Curve',
    stairBalanceTitle: 'Stairwell & Exit Occupant Load Balance',
    stairBalanceSub: 'Re-balances overloaded stairs to prevent converging queue pileups',
    baselineShareLegend: 'Baseline share',
    optimizedShareLegend: 'Optimized share',
    tabActionPlan: 'Escape Action Plan',
    tabBottleneckDiff: 'Bottleneck Relief Diff',
    tabAllStrategies: 'All Tested Strategies',
    roomsUnit: 'rooms',
    filterRerouted: 'Filter Re-routed Only',
    showingRerouted: 'Showing Re-routed',
    waveTimingCol: 'Wave / Timing',
    roomCol: 'Room',
    floorCol: 'Floor',
    occupantsCol: 'Occupants',
    assignedRouteCol: 'Assigned Escape Route',
    reroutedBadge: 'Re-routed',
    waveWord: 'Wave',
    passageCol: 'Passage',
    densityBeforeAfterCol: 'Peak Density (Before -> After)',
    durationAbove2Col: 'Duration >= 2.0 p/m²',
    statusCol: 'Status',
    candidateCol: 'Candidate Strategy',
    totalTimeCol: 'Total Time',
    criticalEdgesCol: 'Critical Edges',
    congTimeCol: 'Congestion Time',
    actionCol: 'Action',
    optimalBadge: 'Optimal',
    activeBtn: 'Active',
    applyPlanBtn: 'Apply Plan',
    activeOnMapBtn: 'Active on 2D Map',
  },
  th: {
    pageTitle: 'EvacFlow — ระบบจำลองการอพยพอาคาร 2 มิติ',
    buildingModelAria: 'เลือกแบบจำลองอาคาร',
    optBuilding6: 'อาคาร 6 แผนผัง 4 โซน (Courtyard Layout)',
    optDefaultSchool: 'อาคารเรียนมาตรฐาน 3 ชั้น (756 คน)',
    importedPrefix: 'นำเข้า:',
    graphLabel: 'กราฟ',
    validText: 'พร้อมใช้งาน',
    issuesCountSuffix: 'ปัญหา',
    importJson: 'นำเข้า JSON',
    importJsonTitle: 'นำเข้าไฟล์โครงสร้างอาคาร JSON',
    exportJson: 'ส่งออก JSON',
    exportJsonTitle: 'ส่งออกโครงสร้างอาคาร JSON',
    runCsv: 'ผลลัพธ์ CSV',
    runCsvTitle: 'ส่งออกสรุปผลรอบปัจจุบันเป็น CSV',
    optimizeBtn: 'หาทางหนีดีสุด',
    optimizeBtnTitle: 'ประมวลผลหาแผนอพยพที่ลดคอขวดได้มากที่สุด',
    batchCompare: 'เทียบกลยุทธ์',
    batchCompareTitle: 'รันเปรียบเทียบหลายกลยุทธ์พร้อมกัน',
    dismissNotice: 'ปิดการแจ้งเตือน',
    validationErrTitle: 'พบข้อผิดพลาดของกราฟอาคาร — โปรดแก้ไขก่อนเริ่มจำลอง',
    modelSwitched: 'เปลี่ยนอาคารแล้ว',
    importFailedDefault: 'ไฟล์ JSON อาคารไม่ถูกต้อง',
    optimalPlanApplied: 'ใช้แผนลดคอขวดแล้ว',
    defaultPlanRestored: 'คืนค่าแผนเริ่มต้นแล้ว',
    zoneUpdated: 'อัปเดตโซนแล้ว',
    delayUpdated: 'อัปเดตดีเลย์แล้ว',
    seedUpdated: 'อัปเดต Seed แล้ว',
    speedUpdated: 'อัปเดตความเร็วแล้ว',
    footerDataset: 'ชุดข้อมูล:',
    footerDisclaimer:
      'ต้นแบบเพื่อการวิจัยเชิงแนวคิด (ยังไม่ได้ผ่านการรับรองเชิงประจักษ์และไม่ใช่แผนเผชิญเหตุอย่างเป็นทางการ)',
    // TransportBar
    startSim: 'เริ่มจำลอง',
    pause: 'หยุดชั่วคราว',
    resume: 'เล่นต่อ',
    replay: 'เล่นซ้ำ',
    step: 'ทีละขั้น',
    stepTitle: 'เดินหน้าทีละ 0.1 วินาที',
    reset: 'รีเซ็ต',
    resetTitle: 'รีเซ็ตกลับเวลา 0.0 วินาที (R)',
    playbackSpeedAria: 'ความเร็วในการแสดงผล',
    floorViewAria: 'มุมมองชั้นอาคาร',
    allFloors: 'ทุกชั้น',
    floorPrefix: 'ชั้น',
    heatmapPrefix: 'แผนที่ความหนาแน่น',
    onLabel: 'เปิด',
    offLabel: 'ปิด',
    heatmapTitle: 'เปิด/ปิดแผนที่ความหนาแน่น (H)',
    timeLabel: 'เวลา:',
    evacuatedLabel: 'อพยพแล้ว:',
    // StrategyPanel
    evacStrategyTitle: 'กลยุทธ์การอพยพ',
    optimizedBannerPrefix: 'ใช้แผนที่ปรับปรุง:',
    resetShort: 'คืนค่า',
    baselineTitle: 'พื้นฐาน (ออกพร้อมกัน)',
    baselineDesc: 'ทุกคนเริ่มอพยพพร้อมกันและใช้เส้นทางที่สั้นที่สุดสู่ทางออกที่ใกล้ที่สุด',
    zoningTitle: 'แบ่งโซน (กำหนดบันได)',
    zoningDesc: 'กำหนดเส้นทางแต่ละโซนให้ลงเฉพาะบันไดที่ได้รับมอบหมาย',
    staggeredTitle: 'ปล่อยเป็นรอบ (แยกตามชั้น)',
    staggeredDesc: 'ใช้เส้นทางสั้นที่สุดร่วมกับการหน่วงเวลาปล่อยตัวตามชั้น',
    zoneAssignmentsTitle: 'การจับคู่โซนกับบันไดหนีไฟ',
    roomWavesActiveTitle: 'กำลังใช้แผนปล่อยเป็นรอบรายห้อง',
    roomWavesActiveDesc:
      'ระบบกำลังใช้จังหวะปล่อยตัวรายห้อง (Wave +0 วินาทีขึ้นไป) แทนดีเลย์แบบเท่ากันทั้งชั้น — ดูตารางแผนรายห้องด้านล่างหรือกด คืนค่า เพื่อตั้งเวลาเอง',
    floorDelaysTitle: 'เวลาหน่วงการปล่อยแต่ละชั้น',
    secondsUnitShort: 'วินาที',
    floorWord: 'ชั้น',
    delayCaveat: 'ใช้เพื่อการวิเคราะห์เปรียบเทียบเท่านั้น — ไม่ใช่ข้อปฏิบัติในเหตุจริง',
    randomSeedLabel: 'ค่า Random Seed',
    generateSeedTitle: 'สุ่มค่า Seed ใหม่',
    physicsToggleLabel: 'ตั้งค่าความเร็วเดินและบันได',
    minSpeedLabel: 'ความเร็วต่ำสุด (ม./วิ)',
    maxSpeedLabel: 'ความเร็วสูงสุด (ม./วิ)',
    stairFactorLabel: 'ตัวคูณความเร็วลงบันได',
    liveStatusTitle: 'สถานะผู้อพยพแบบเรียลไทม์',
    statusReady: 'พร้อมเริ่ม',
    statusRunning: 'กำลังจำลอง',
    statusPaused: 'หยุดชั่วคราว',
    statusCompleted: 'เสร็จสิ้น',
    evacuatedWord: 'อพยพสำเร็จ',
    waitingWord: 'รอในห้อง',
    movingWord: 'กำลังเดิน',
    queuedWord: 'ติดคิวรอ',
    exitedWord: 'ออกแล้ว',
    // BuildingCanvas
    canvasAria: 'แผนผังจำลองการอพยพอาคาร 2 มิติ',
    allFloorsOverview: 'ภาพรวมทุกชั้น',
    floorSinglePrefix: 'ชั้น',
    panZoomHint: 'ลากเพื่อเลื่อน · สโครลเพื่อซูม',
    optimalPlanBadge: 'กำลังใช้แผนลดคอขวด',
    segmentPrefix: 'จุดที่เลือก:',
    clearSegmentAria: 'ยกเลิกการไฮไลต์เส้นทาง',
    zoomIn: 'ซูมเข้า',
    zoomOut: 'ซูมออก',
    fitScreen: 'ปรับขนาดพอดีจอ',
    occupantsLegendTitle: 'ผู้อพยพ:',
    waitingStartLegend: 'รอเริ่มในห้อง',
    movingLegend: 'กำลังเคลื่อนที่',
    queuedLegend: 'ติดคิว (รอพื้นที่ว่าง)',
    densityLegendTitle: 'เกณฑ์ความหนาแน่น:',
    criticalWord: 'วิกฤต',
    leftWord: 'เหลือ',
    // AnalyticsDashboard
    analyticsAria: 'ผลการวิเคราะห์และตัวชี้วัดการอพยพ',
    totalEvacTime: 'เวลาอพยพรวมทั้งหมด',
    elapsedSimTime: 'เวลาจำลองที่ผ่านมา',
    peakCrowdDensity: 'ความหนาแน่นสูงสุด',
    currentMaxPrefix: 'สูงสุดขณะนี้:',
    longestQueueWait: 'เวลารอคิวนานที่สุด',
    avgWaitPrefix: 'เฉลี่ยต่อการติดคิว:',
    queuedNowPrefix: 'ติดคิวอยู่:',
    congestedPassages: 'ทางเดินที่เกิดความแออัด',
    locationsUnit: 'จุด',
    activeNowPrefix: 'กำลังแออัดขณะนี้',
    densityLow: 'คล่องตัว',
    densityModerate: 'ปานกลาง',
    densityHigh: 'สูง',
    densityCritical: 'วิกฤต',
    personsPerM2: 'คน/ตร.ม.',
    findOptimalCta: 'ประมวลผลหาวิธีหนีลดคอขวด',
    viewRerunOptimalCta: 'ดู / ประมวลผลหาทางหนีใหม่',
    optimizingLabel: 'กำลังประมวลผล...',
    evacCurveTitle: 'กราฟความคืบหน้าการอพยพตามเวลา',
    evacCurveSub: 'จำนวนผู้อพยพสะสมที่ออกสู่ทางออกสำเร็จ',
    curveCsvBtn: 'โหลดกราฟ CSV',
    strategyComparisonTitle: 'เปรียบเทียบกลยุทธ์ (Batch Results)',
    strategyComparisonSub: 'ค่าเฉลี่ยเวลาอพยพเมื่อทดสอบด้วยกลุ่ม Seed เดียวกัน',
    rerunBatch: 'รันเทียบอีกครั้ง',
    runBatch: 'เริ่มรันเปรียบเทียบ',
    runBatchPrompt:
      'รันการทดลองหลายรอบด้วย Seed คู่ขนานเพื่อเปรียบเทียบเวลาอพยพ ความหนาแน่นสูงสุด และเวลารอคิวระหว่าง Baseline, Zoning และ Staggered',
    run10IterBtn: 'รันเทียบ 10 รอบต่อกลยุทธ์',
    strategyCol: 'กลยุทธ์',
    avgTimeCol: 'เวลาเฉลี่ย (± SD)',
    vsBaselineCol: 'เทียบกับ Baseline',
    peakDensityCol: 'ความหนาแน่นสูงสุด',
    completedCol: 'สำเร็จ',
    referenceText: 'ค่าอ้างอิง',
    incompleteText: 'ไม่สมบูรณ์',
    fasterWord: 'เร็วขึ้น',
    slowerWord: 'ช้าลง',
    similarWord: 'ใกล้เคียงเดิม (~0%)',
    bottleneckSectionTitle: 'อันดับจุดคอขวดและความแออัด (Bottleneck Ranking)',
    bottleneckSectionSub:
      'เรียงลำดับตามความหนาแน่นสูงสุด คิวสะสม และเวลาที่เกิน 2.0 คน/ตร.ม. · ชี้หรือคลิกแถวเพื่อดูตำแหน่งบนผัง',
    bottlenecksCsvBtn: 'โหลดจุดคอขวด CSV',
    noTrafficMsg:
      'ยังไม่มีข้อมูลการจราจรบนทางเดิน กด เริ่มจำลอง เพื่อติดตามจุดคอขวดและความหนาแน่นแบบเรียลไทม์',
    rankCol: 'อันดับ',
    locationCol: 'ตำแหน่ง',
    typeCol: 'ประเภท',
    severityCol: 'ระดับ',
    timeAbove2Col: 'เวลา >= 2.0 คน/ตร.ม.',
    maxQueueCol: 'คิวสูงสุด',
    findingNextCheckCol: 'สาเหตุและข้อแนะนำ',
    stairwellType: 'บันได',
    corridorType: 'โถงทางเดิน',
    personUnit: 'คน',
    peopleUnit: 'คน',
    // BatchModal
    batchModalTitle: 'รันเปรียบเทียบกลยุทธ์แบบ Seed คู่ขนาน',
    batchIterLabel: 'จำนวนรอบต่อกลยุทธ์',
    batchSeedLabel: 'ค่า Random Seed เริ่มต้น',
    seedsUsedPrefix: 'ใช้ Seed ช่วง:',
    throughWord: 'ถึง',
    rawRunsCsv: 'ข้อมูลดิบทุกรอบ CSV',
    summaryCsv: 'ตารางสรุป CSV',
    meanTimeSdCol: 'เวลาเฉลี่ย (± SD)',
    meanPeakDensityCol: 'ความหนาแน่นเฉลี่ย',
    meanMaxWaitCol: 'รอคิวสูงสุดเฉลี่ย',
    batchCaveat:
      'ผลลัพธ์ขึ้นอยู่กับโครงสร้างกราฟ ความเร็ว ดีเลย์ และการแบ่งโซนปัจจุบัน เวลาจำลองที่ต่ำลงไม่ได้รับประกันความปลอดภัยในสถานการณ์จริงโดยลำพัง',
    cancelRun: 'ยกเลิกการรัน',
    closeBtn: 'ปิดหน้าต่าง',
    rerunAll3: 'รันเทียบทั้ง 3 กลยุทธ์อีกครั้ง',
    runAll3: 'เริ่มรันทั้ง 3 กลยุทธ์',
    // OptimizationPanel
    optimizerTitle: 'ระบบวิเคราะห์และหาแผนอพยพลดคอขวด',
    optimizerSub:
      'ทดสอบการเกลี่ยบันได การแยกชั้น และการปล่อยห้องเป็น Wave ด้วยเอนจินจริงเพื่อหาวิธีอพยพที่ลดคิวและความแออัดได้มากที่สุด',
    restoreDefaultPlan: 'คืนค่าแผนเริ่มต้น',
    planCsvBtn: 'โหลดแผน CSV',
    reportJsonBtn: 'รายงาน JSON',
    findOptimalBtn: 'หาแผนอพยพลดคอขวด',
    rerunOptimizerBtn: 'ประมวลผลใหม่อีกครั้ง',
    checksLabel: 'แผนที่ทดสอบ',
    computeLeastBottleneck: 'ประมวลผลหาแผนลดคอขวดทันที',
    bestBalancedBadge: 'แผนที่ดีและสมดุลที่สุด',
    replayAppliedBtn: 'เล่นแผนที่เลือกซ้ำบนผัง 2 มิติ',
    applyWatchBtn: 'นำแผนนี้ไปใช้และดูบนผัง 2 มิติ',
    criticalSegsTitle: 'ช่วงวิกฤต (>=3.0 คน/ตร.ม.)',
    cumCongTimeTitle: 'เวลารวมที่ทางเดินแออัด',
    curveCompareTitle: 'กราฟเทียบ Baseline กับแผนที่ปรับปรุงแล้ว',
    stairBalanceTitle: 'สมดุลภาระบันไดและทางออก (ก่อน → หลัง)',
    stairBalanceSub: 'กระจายจำนวนผู้อพยพจากบันไดที่แน่นเกินไปสู่จุดที่ยังมีพื้นที่ว่าง',
    baselineShareLegend: 'สัดส่วนเดิม (Baseline)',
    optimizedShareLegend: 'สัดส่วนใหม่ (Optimized)',
    tabActionPlan: 'แผนปล่อยตัวรายห้อง',
    tabBottleneckDiff: 'เทียบจุดคอขวด (ก่อน → หลัง)',
    tabAllStrategies: 'กลยุทธ์ที่ทดสอบทั้งหมด',
    roomsUnit: 'ห้อง',
    filterRerouted: 'ดูเฉพาะห้องที่เปลี่ยนเส้นทาง',
    showingRerouted: 'แสดงเฉพาะห้องเปลี่ยนเส้นทาง',
    waveTimingCol: 'รอบ / เวลาปล่อยตัว',
    roomCol: 'ห้อง',
    floorCol: 'ชั้น',
    occupantsCol: 'จำนวนคน',
    assignedRouteCol: 'เส้นทางหนีไฟที่กำหนด',
    reroutedBadge: 'เปลี่ยนเส้นทาง',
    waveWord: 'รอบที่',
    passageCol: 'ทางเดิน / บันได',
    densityBeforeAfterCol: 'ความหนาแน่นสูงสุด (ก่อน → หลัง)',
    durationAbove2Col: 'ระยะเวลา >= 2.0 คน/ตร.ม.',
    statusCol: 'สถานะ',
    candidateCol: 'แผนกลยุทธ์ที่ทดสอบ',
    totalTimeCol: 'เวลาอพยพรวม',
    criticalEdgesCol: 'จุดวิกฤต',
    congTimeCol: 'ภาระความแออัดรวม',
    actionCol: 'ดำเนินการ',
    optimalBadge: 'ดีที่สุด',
    activeBtn: 'กำลังใช้งาน',
    applyPlanBtn: 'เลือกใช้แผนนี้',
    activeOnMapBtn: 'กำลังใช้งานบนผัง 2 มิติ',
  },
} as const;

export type TranslationDict = { [K in keyof typeof TRANSLATIONS.en]: string };
