import { describe, it, expect } from 'vitest';
import {
  TRANSLATIONS,
  formatTargetLabelByLang,
  formatEdgeLabelByLang,
  formatRoomLabelByLang,
  formatZoneLabelByLang,
  formatBuildingNameByLang,
  formatScenarioNameByLang,
  formatOptimizerCandidateCopy,
  formatBottleneckNarrativeByLang,
  formatDiffStatusLabel,
} from '../src/i18n/translations';
import { OptimizationCandidate } from '../src/types/results';

function makeDummyCandidate(id: string, name: string, description: string): OptimizationCandidate {
  return {
    id,
    name,
    categoryLabel: 'Balanced',
    description,
    scenario: 'STAGGERED',
    floorDelaysS: { 1: 0, 2: 10 },
    zoneAssignments: {},
    roomStairAssignments: {},
    roomExitAssignments: {},
    roomDelaysS: {},
    completed: true,
    totalEvacuationTimeS: 62.5,
    peakDensityPpm2: 2.1,
    maxIndividualWaitS: 4.0,
    meanQueueWaitS: 1.2,
    criticalEdgeCount: 0,
    congestedEdgeCount: 1,
    cumulativeCongestionS: 8.5,
    totalQueueDepth: 3,
    bottleneckScore: 14,
    timeSeries: [],
  };
}

describe('i18n translations dictionary & formatters', () => {
  it('has identical key sets and non-empty strings for EN and TH dictionaries', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const thKeys = Object.keys(TRANSLATIONS.th).sort();

    expect(thKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const enVal = TRANSLATIONS.en[key as keyof typeof TRANSLATIONS.en];
      const thVal = TRANSLATIONS.th[key as keyof typeof TRANSLATIONS.th];
      expect(typeof enVal).toBe('string');
      expect(typeof thVal).toBe('string');
      expect(enVal.trim().length, `EN key "${key}" should be non-empty`).toBeGreaterThan(0);
      expect(thVal.trim().length, `TH key "${key}" should be non-empty`).toBeGreaterThan(0);
    }
  });

  it('formats scenarios, zones, buildings, rooms, and targets accurately in EN and TH', () => {
    expect(formatScenarioNameByLang('BASELINE', 'en')).toBe('Baseline');
    expect(formatScenarioNameByLang('BASELINE', 'th')).toContain('พื้นฐาน');
    expect(formatScenarioNameByLang('ZONING', 'th')).toContain('แบ่งโซน');
    expect(formatScenarioNameByLang('STAGGERED', 'th')).toContain('ปล่อยเป็นรอบ');

    expect(formatZoneLabelByLang('ZONE_GREEN', 'en')).toBe('Green Zone (NW)');
    expect(formatZoneLabelByLang('ZONE_GREEN', 'th')).toBe('โซนสีเขียว (NW)');

    expect(formatBuildingNameByLang('building-6-courtyard-model', 'Raw Name', 'en')).toBe('Raw Name');
    expect(formatBuildingNameByLang('building-6-courtyard-model', 'Raw Name', 'th')).toContain('อาคาร 6');
    expect(formatBuildingNameByLang('synthetic-school-3f-756', 'Raw Name', 'th')).toContain('756');

    expect(formatRoomLabelByLang('Room 214', 'en')).toBe('Room 214');
    expect(formatRoomLabelByLang('Room 214', 'th')).toBe('ห้อง 214');

    expect(formatTargetLabelByLang('Stairwell B', 'th')).toBe('บันได B');
    expect(formatTargetLabelByLang('Exit 3 (West Courtyard)', 'th')).toBe('ทางออก 3 (ลานตะวันตก)');
    expect(formatEdgeLabelByLang('Stairwell A Landing (Fl.2)', 'th')).toBe('ชานพักบันได A (ชั้น 2)');
  });

  it('formats optimizer candidates, diff statuses, and bottleneck narratives by language', () => {
    const waveCandidate = makeDummyCandidate(
      'wave-balanced-4-6',
      'EN Name',
      'EN Description'
    );
    expect(formatOptimizerCandidateCopy(waveCandidate, 'en')).toEqual({
      name: 'EN Name',
      description: 'EN Description',
    });
    const waveTh = formatOptimizerCandidateCopy(waveCandidate, 'th');
    expect(waveTh.name).toContain('4 ห้อง');
    expect(waveTh.name).toContain('+6s');

    const floorCandidate = makeDummyCandidate('staggered-floor-15', 'Floor 15', 'Floor desc');
    expect(formatOptimizerCandidateCopy(floorCandidate, 'th').name).toContain('+15 วินาที');

    expect(formatDiffStatusLabel('RESOLVED', 'en')).toBe('RESOLVED');
    expect(formatDiffStatusLabel('RESOLVED', 'th')).toBe('คลี่คลายแล้ว');
    expect(formatDiffStatusLabel('RELIEVED', 'th')).toBe('ลดความแออัด');

    const criticalTh = formatBottleneckNarrativeByLang(
      'CRITICAL',
      true,
      3.42,
      18,
      'Raw Factor',
      'Raw Prompt',
      'th'
    );
    expect(criticalTh.severityLabel).toBe('วิกฤต');
    expect(criticalTh.factor).toContain('3.42');
    expect(criticalTh.prompt).toContain('Wave');
  });
});
