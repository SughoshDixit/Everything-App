import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { computeWeeklyMomentum } from '../utils/milestonesTracker';
import { registerAuthenticActivities, getRoutePointsForWorkout } from '../utils/routeGeometryGenerator';
import { GeminiAiService } from '../services/geminiAiService';
import type { GpsActivityLog } from '../types';

describe('v2.3.0 Upgrades: Weekly Momentum, Lazy Route Matching & Gemini Proxy', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('computes real Mon-Sun buckets, delta %, and highlights today dynamically', () => {
    // Wednesday 2026-12-02 -> weekday index 2 (Mon=0, Tue=1, Wed=2)
    const now = new Date(2026, 11, 2, 10, 0, 0);

    const gps: GpsActivityLog[] = [
      {
        id: 'gps_mon',
        userId: 'men',
        activityType: 'run',
        title: 'Monday Tempo',
        date: '2026-11-30',
        startTime: new Date(2026, 10, 30, 6, 30).getTime(),
        endTime: new Date(2026, 10, 30, 7, 15).getTime(),
        durationSeconds: 2700,
        distanceKm: 6.2,
        avgSpeedKmh: 8.3,
        topSpeedKmh: 16.5,
        avgPaceMinKm: '4:35',
        elevationGainMeters: 42,
        caloriesBurned: 410,
        heartPointsEarned: 28,
        stepsCount: 7800,
        routePoints: [],
        splits: [],
        milestonesReached: [],
      },
      {
        id: 'gps_last_week',
        userId: 'men',
        activityType: 'run',
        title: 'Last Week Run',
        date: '2026-11-24',
        startTime: new Date(2026, 10, 24, 6, 30).getTime(),
        endTime: new Date(2026, 10, 24, 7, 0).getTime(),
        durationSeconds: 1800,
        distanceKm: 5.0,
        avgSpeedKmh: 10.0,
        topSpeedKmh: 14.2,
        avgPaceMinKm: '5:00',
        elevationGainMeters: 20,
        caloriesBurned: 300,
        heartPointsEarned: 20,
        stepsCount: 6100,
        routePoints: [],
        splits: [],
        milestonesReached: [],
      },
    ];

    const posts = [
      // Duplicate of gps_mon should not be double-counted
      {
        id: 'post_dup',
        date: 'Nov 30, 2026',
        totalDistanceKm: 6.2,
        gpsActivity: { id: 'gps_mon', distanceKm: 6.2 },
      },
      // Additional Wednesday session
      {
        id: 'post_wed',
        date: '2026-12-02',
        totalDistanceKm: 3.8,
      },
    ];

    const momentum = computeWeeklyMomentum(gps, posts, now);
    expect(momentum.todayWeekdayIndex).toBe(2);
    expect(momentum.usesLatestArchiveWeek).toBe(false);
    expect(momentum.thisWeekTotalKm).toBe(10);
    expect(momentum.lastWeekTotalKm).toBe(5);
    expect(momentum.deltaPct).toBe(100);
    expect(momentum.thisWeekDays[0].distance).toBe(6.2);
    expect(momentum.thisWeekDays[2].distance).toBe(3.8);
    expect(momentum.thisWeekDays[2].isToday).toBe(true);
    expect(momentum.thisWeekDays[3].isToday).toBe(false);
  });

  it('anchors to the latest active training block if no sessions exist in the current week', () => {
    const now = new Date(2026, 11, 2, 10, 0, 0);
    const posts = [
      { id: 'old_1', date: '2026-09-28', totalDistanceKm: 8.5 },
      { id: 'old_2', date: '2026-09-30', totalDistanceKm: 5.5 },
    ];

    const momentum = computeWeeklyMomentum([], posts, now);
    expect(momentum.usesLatestArchiveWeek).toBe(true);
    expect(momentum.thisWeekTotalKm).toBe(14);
  });

  it('matches asynchronously registered authentic GPS activities in routeGeometryGenerator', () => {
    const sampleRoute = [
      { latitude: 12.91, longitude: 77.51, altitude: 900, speed: 3.5, accuracy: 3, timestamp: 1000 },
      { latitude: 12.92, longitude: 77.52, altitude: 910, speed: 3.6, accuracy: 3, timestamp: 2000 },
      { latitude: 12.93, longitude: 77.53, altitude: 920, speed: 3.7, accuracy: 3, timestamp: 3000 },
    ];

    registerAuthenticActivities([
      {
        id: 'lazy_act_1',
        userId: 'men',
        activityType: 'run',
        title: 'Custom Lazy Loaded Loop',
        date: '2026-12-01',
        startTime: 1000,
        endTime: 3000,
        durationSeconds: 1800,
        distanceKm: 5.0,
        avgSpeedKmh: 10.0,
        topSpeedKmh: 15,
        avgPaceMinKm: '4:40',
        elevationGainMeters: 30,
        caloriesBurned: 350,
        heartPointsEarned: 25,
        stepsCount: 6000,
        routePoints: sampleRoute,
        splits: [],
        milestonesReached: [],
      },
    ]);

    const resolved = getRoutePointsForWorkout({
      id: 99,
      title: 'Custom Lazy Loaded Loop',
      sport: 'Running',
      date: 'DEC 01',
      distance: '5.00',
      time: '30:00',
      pace: '4:40',
      color: '#fc4c02',
      route: 'M0 0',
      location: 'Bengaluru',
    });

    expect(resolved).toHaveLength(3);
    expect(resolved[0].latitude).toBe(12.91);
  });

  it('routes askAi and runHarnessQuery through VITE_GEMINI_PROXY_URL when configured', async () => {
    vi.stubEnv('VITE_GEMINI_PROXY_URL', 'https://asia-south1-kuchh-bhii.cloudfunctions.net/geminiProxy');
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Proxy coach response confirmed.' }] } }]
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const chatMsg = await GeminiAiService.askAi(
      'Give me a split strategy',
      [],
      { athleteName: 'Sughosh', streakCount: 15, recentPace: '4:35 /km' },
      { model: 'gemini-3.5-flash', temperature: 0.7 }
    );

    expect(chatMsg.badge).toContain('Proxy');
    expect(chatMsg.text).toBe('Proxy coach response confirmed.');
    expect(chatMsg.modelUsed).toBe('gemini-3.5-flash');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe('https://asia-south1-kuchh-bhii.cloudfunctions.net/geminiProxy');
    const sentBody = JSON.parse(calledInit.body as string);
    expect(sentBody.model).toBe('gemini-3.5-flash');
    expect(sentBody.generationConfig.temperature).toBe(0.7);
  });
});
