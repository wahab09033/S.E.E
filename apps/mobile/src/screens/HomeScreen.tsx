import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  computeInsightsMetrics,
  computeLivePowerMix,
  formatNaira,
  getBandFromRate,
  getPowerSetupLabel
} from '@see/core';

export function HomeScreen({ snapshot, palette, isTablet }: any) {
  const s = snapshot.state.system;
  const t = snapshot.telemetry;
  const band = getBandFromRate(s.tariffRate);
  const metrics = computeInsightsMetrics({
    devices: snapshot.state.devices,
    powerSetup: s.powerSetup,
    tariffRate: s.tariffRate,
    meterBalanceNgn: s.meterBalanceNgn,
    period: 'day',
    isBlackout: t.isBlackout,
    isSurge: t.isSurge
  });
  const mix = computeLivePowerMix({
    loadKw: t.loadKw,
    solarKw: t.solarKw,
    powerSetup: s.powerSetup,
    isBlackout: t.isBlackout
  });

  const primaryMetric = s.powerSetup.hasBattery
    ? `${t.batterySocPct}% LFP Reserve`
    : (s.meterType === 'postpaid'
      ? `${formatNaira(metrics.monthlyGridSpendNgn)} Est. Cycle`
      : `${metrics.estimatedRunwayDays}d Unit Runway`);

  return (
    <View style={[styles.wrap, isTablet && styles.tabletGrid]}>
      <View style={[styles.surface, { backgroundColor: palette.card, borderColor: palette.border, flex: 1 }]}>
        <Text style={[styles.eyebrow, { color: palette.mutedForeground }]}>
          {s.discoCode} · BAND {band} · {getPowerSetupLabel(s.powerSetup).toUpperCase()}
        </Text>
        <Text style={[styles.h1, { color: palette.foreground }]}>{s.holderName}’s Home</Text>

        <View style={[styles.row, { borderTopColor: palette.border }]}>
          <Text style={{ color: palette.mutedForeground }}>Primary Status</Text>
          <Text style={[styles.val, { color: palette.accent }]}>{primaryMetric}</Text>
        </View>
        <View style={[styles.row, { borderTopColor: palette.border }]}>
          <Text style={{ color: palette.mutedForeground }}>Live Home Load</Text>
          <Text style={[styles.val, { color: palette.foreground }]}>{t.loadKw.toFixed(2)} kW</Text>
        </View>
        <View style={[styles.row, { borderTopColor: palette.border }]}>
          <Text style={{ color: palette.mutedForeground }}>Est. Daily Grid Spend</Text>
          <Text style={[styles.val, { color: palette.foreground }]}>{formatNaira(metrics.dailyGridCostNgn)}</Text>
        </View>
        <View style={[styles.row, { borderTopColor: palette.border }]}>
          <Text style={{ color: palette.mutedForeground }}>Supply Mix</Text>
          <Text style={[styles.val, { color: palette.foreground }]}>
            {s.powerSetup.hasSolar ? `Solar ${mix.solarPct}% · ` : ''}Grid {mix.gridPct}%
          </Text>
        </View>
      </View>

      <View style={[styles.darkCard, { flex: 1 }]}>
        <Text style={styles.darkEyebrow}>
          {s.meterType === 'postpaid' ? 'POSTPAID ACCOUNT' : 'PREPAID STS METER'}
        </Text>
        <Text style={styles.darkAmount}>
          {s.meterType === 'postpaid' ? formatNaira(metrics.monthlyGridSpendNgn) : formatNaira(s.meterBalanceNgn)}
        </Text>
        <Text style={styles.darkMuted}>
          {s.discoName} · Meter {s.meterNumber} · {metrics.kwhLeft} kWh left
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  tabletGrid: { flexDirection: 'row', alignItems: 'flex-start' },
  surface: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  h1: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1 },
  val: { fontSize: 15, fontWeight: '800' },
  darkCard: { backgroundColor: '#0B0F0D', borderColor: '#2E3230', borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  darkEyebrow: { color: '#B6F05A', fontSize: 12, fontWeight: '800' },
  darkAmount: { color: '#F4F1E8', fontSize: 24, fontWeight: '800' },
  darkMuted: { color: '#C2C7C3', fontSize: 12 }
});
