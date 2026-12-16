import { describe, expect, it } from 'vitest';
import {
  computePositionEnrichment,
  inferLocation,
  inferPositionType,
} from '../euLocations';
import { Position } from '../../types/phd';

describe('EU university location & metadata inference', () => {
  it('resolves Italian and EU university abbreviations and typos', () => {
    expect(inferLocation('Polimi')).toEqual({ country: 'Italy', city: 'Milan' });
    expect(inferLocation('Unibo')).toEqual({ country: 'Italy', city: 'Bologna' });
    expect(inferLocation('University of trnto')).toEqual({ country: 'Italy', city: 'Trento' });
    expect(inferLocation('Amesterdam University')).toEqual({ country: 'Netherlands', city: 'Amsterdam' });
    expect(inferLocation('Univeristy of Genova')).toEqual({ country: 'Italy', city: 'Genoa' });
    expect(inferLocation('Mesina')).toEqual({ country: 'Italy', city: 'Messina' });
    expect(inferLocation('Forschungszentrum Jülich')).toEqual({ country: 'Germany', city: 'Jülich' });
    expect(inferLocation('KIT Uni', 'https://jobs.pse.kit.edu')).toEqual({ country: 'Germany', city: 'Karlsruhe' });
    expect(inferLocation('DTU')).toEqual({ country: 'Denmark', city: 'Kongens Lyngby' });
    expect(inferLocation('NTNU', 'https://jobbnorge.no')).toEqual({ country: 'Norway', city: 'Trondheim' });
    expect(inferLocation('Aalto uni')).toEqual({ country: 'Finland', city: 'Espoo' });
    expect(inferLocation('Erasmus i guess', 'https://fmach.it')).toEqual({ country: 'Italy', city: "San Michele all'Adige" });
    expect(inferLocation('Erasmus (Spain-France)')).toEqual({ country: 'Spain / France', city: '' });
  });

  it('infers fellowship and doctoral program types', () => {
    expect(inferPositionType('Research Grant', 'Alexander von Humboldt')).toBe('fellowship');
    expect(inferPositionType('Dottorato in AI', 'Polimi')).toBe('doctoral_program');
    expect(inferPositionType('PhD Researcher in Water', 'TU Delft')).toBe('advertised_position');
  });

  it('enriches missing location, cleans non-URL notes, and adjusts deadline priority', () => {
    const pos: Position = {
      id: '1',
      title: 'PhD in Hydrology',
      university: 'Atlantic Technological University',
      country: 'Unknown',
      city: '',
      positionType: 'advertised_position',
      status: 'saved',
      result: 'pending',
      deadline: '2026-12-20',
      isRollingDeadline: false,
      url: 'supposed to email to show interrest',
      fitScore: 3,
      priority: 'medium',
      pros: '',
      cons: '',
      alignmentNotes: '',
      tags: [],
      notes: '',
      createdAt: '',
      updatedAt: '',
      checklist: [],
      events: [],
    };

    const patch = computePositionEnrichment(pos, new Date(2026, 11, 16));
    expect(patch).toMatchObject({
      country: 'Ireland',
      city: 'Galway',
      url: '',
      notes: 'supposed to email to show interrest',
      priority: 'high',
    });
  });
});
