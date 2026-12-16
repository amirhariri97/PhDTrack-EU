import { describe, expect, it } from 'vitest';
import {
  autoMapColumns,
  exportPositionsToCsv,
  mapRowsToPositions,
  normalizeDateString,
  parseCsvText,
} from '../csv';
import { Position } from '../../types/phd';

describe('Google Sheets CSV import & export', () => {
  it('auto-maps typical spreadsheet column headers', () => {
    const headers = [
      'Position Title',
      'University',
      'Country',
      'Due Date',
      'Application Link',
      'Stage',
      'Scheme',
      'Priority',
      'Notes',
    ];
    const mapping = autoMapColumns(headers);
    expect(mapping.title).toBe('Position Title');
    expect(mapping.university).toBe('University');
    expect(mapping.country).toBe('Country');
    expect(mapping.deadline).toBe('Due Date');
    expect(mapping.url).toBe('Application Link');
    expect(mapping.status).toBe('Stage');
    expect(mapping.positionType).toBe('Scheme');
    expect(mapping.priority).toBe('Priority');
    expect(mapping.notes).toBe('Notes');
  });

  it('normalizes ISO, European DD/MM/YYYY, and rolling deadlines', () => {
    expect(normalizeDateString('2027-01-15')).toEqual({
      deadline: '2027-01-15',
      isRolling: false,
    });
    expect(normalizeDateString('15/01/2027')).toEqual({
      deadline: '2027-01-15',
      isRolling: false,
    });
    expect(normalizeDateString('Rolling until filled')).toEqual({
      deadline: null,
      isRolling: true,
    });
  });

  it('parses CSV rows into normalized PositionInput records and skips empty rows', () => {
    const csv = [
      'Title,University,Country,Deadline,Status,Type,Priority,Tags',
      'PhD in NLP,ETH Zurich,Switzerland,15/01/2027,In Progress,Doctoral School,High,"NLP, AI"',
      'DAAD Grant,TUM,Germany,Rolling,Applied,DAAD Fellowship,Medium,DAAD',
      ',,France,,,,,',
    ].join('\n');

    const parsed = parseCsvText(csv);
    const mapping = autoMapColumns(parsed.headers);
    const { valid, skipped } = mapRowsToPositions(parsed.rows, mapping);

    expect(skipped).toBe(1);
    expect(valid).toHaveLength(2);
    expect(valid[0]).toMatchObject({
      title: 'PhD in NLP',
      university: 'ETH Zurich',
      country: 'Switzerland',
      deadline: '2027-01-15',
      isRollingDeadline: false,
      status: 'preparing',
      positionType: 'doctoral_program',
      priority: 'high',
      tags: ['NLP', 'AI'],
    });
    expect(valid[1]).toMatchObject({
      status: 'submitted',
      positionType: 'fellowship',
      isRollingDeadline: true,
    });
  });

  it('auto-detects the real header row when row 1 is a Google Sheets title banner', () => {
    const csv = [
      'Apply TRACKER,,,,,,,,',
      'University,Position Title,Country,Deadline,Status,Link',
      'ETH Zurich,PhD in ML,Switzerland,2027-01-20,Preparing,https://ethz.ch',
    ].join('\n');

    const parsed = parseCsvText(csv);
    expect(parsed.headerRowIndex).toBe(1);
    expect(parsed.headers.slice(0, 6)).toEqual([
      'University',
      'Position Title',
      'Country',
      'Deadline',
      'Status',
      'Link',
    ]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].University).toBe('ETH Zurich');
  });

  it('maps Google Sheet Applied (Y/N/blank) and Result (Reject/blank) columns accurately', () => {
    const csv = [
      'Title,University,Applied,Result',
      'PhD A,Polimi,Y,Reject',
      'PhD B,Unibo,N,',
      'PhD C,Polito,,',
    ].join('\n');

    const parsed = parseCsvText(csv);
    const mapping = autoMapColumns(parsed.headers);
    expect(mapping.status).toBe('Applied');
    expect(mapping.result).toBe('Result');

    const { valid } = mapRowsToPositions(parsed.rows, mapping);
    expect(valid[0]).toMatchObject({ status: 'submitted', result: 'rejected' });
    expect(valid[1]).toMatchObject({ status: 'withdrawn', result: 'pending' });
    expect(valid[2]).toMatchObject({ status: 'saved', result: 'pending' });
  });

  it('exports positions back to valid CSV', () => {
    const pos: Position = {
      id: '1',
      title: 'PhD Robotics',
      university: 'TU Delft',
      country: 'Netherlands',
      city: 'Delft',
      positionType: 'advertised_position',
      status: 'saved',
      result: 'pending',
      deadline: '2027-02-01',
      isRollingDeadline: false,
      url: 'https://tudelft.nl',
      fitScore: 4,
      priority: 'high',
      pros: 'Great lab',
      cons: '',
      alignmentNotes: '',
      tags: ['Robotics'],
      notes: 'Note',
      createdAt: '',
      updatedAt: '',
      checklist: [
        { id: 'c1', positionId: '1', label: 'CV', isDone: true, sortOrder: 0 },
      ],
      events: [],
    };
    const csv = exportPositionsToCsv([pos]);
    expect(csv).toContain('TU Delft');
    expect(csv).toContain('1/1');
  });
});
